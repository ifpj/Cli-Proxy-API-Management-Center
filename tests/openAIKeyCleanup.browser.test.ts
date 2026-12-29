import { expect, test } from 'bun:test';

const origin = process.env.SYSTEM_TEST_ORIGIN;
const playwright = process.env.SYSTEM_TEST_PLAYWRIGHT;

test.skipIf(!origin || !playwright)(
  'only current 401 results are removed from the provider draft, including collapsed rows',
  async () => {
    const { chromium } = await import(playwright!);
    const browser = await chromium.launch({ channel: 'chrome' });
    const pending = Promise.withResolvers<void>();
    const started = Promise.withResolvers<void>();
    try {
      const page = await browser.newPage({ locale: 'en-US', reducedMotion: 'reduce' });
      const keys = Array.from({ length: 12 }, (_, index) => ({
        'api-key': 'fixture-' + index,
        'proxy-url': 'http://proxy-' + index + '.invalid',
        weight: index + 1,
      }));
      const group = {
        name: 'Pool',
        'base-url': 'https://example.invalid/v1',
        disabled: false,
        models: [{ name: 'fixture' }],
        keys,
      };
      const writes: unknown[] = [];
      let delay = true;
      await page.route(
        '**/v8/management/**',
        async (route: {
          request(): { method(): string; url(): string; postDataJSON(): { proxy_url?: string } };
          fulfill(response: object): Promise<void>;
        }) => {
          const request = route.request();
          const path = new URL(request.url()).pathname;
          if (path.endsWith('/requests/api-call')) {
            const index = keys.findIndex(
              (key) => key['proxy-url'] === request.postDataJSON().proxy_url
            );
            if (index === 11 && delay) {
              started.resolve();
              await pending.promise;
            }
            const status = index === 0 || index === 11 ? 401 : index === 1 ? 403 : 200;
            return route.fulfill({
              json: { status_code: status, body: { message: 'fixture 401' } },
            });
          }
          if (request.method() !== 'GET') writes.push(request.postDataJSON());
          return route.fulfill({
            headers: { etag: '"v1"' },
            json: path.endsWith('/config')
              ? { 'api-keys': { 'openai-compatibility': [group] } }
              : {},
          });
        }
      );
      await page.goto(origin + '/#/ai-providers');
      await page.locator('input[type=password]').fill('fixture-only');
      await page.getByRole('button', { name: 'Login', exact: true }).click();
      await page.locator('article').getByRole('button', { name: 'Edit', exact: true }).click();
      const all = page.getByRole('button', { name: 'Test all', exact: true });
      const cleanup = page.getByRole('button', { name: /Delete 401 keys/ });
      await all.click();
      await started.promise;
      expect(await cleanup.count()).toBe(0);
      expect(await all.isDisabled()).toBe(true);

      // An edit while the last request is pending must invalidate its eventual response.
      await page.getByRole('button', { name: /^Key #12/ }).click();
      await page.locator('input[type=password]').first().fill('replacement');
      delay = false;
      pending.resolve();
      await page.waitForFunction(() =>
        Array.from(document.querySelectorAll('button')).some(
          (button) => button.textContent?.trim() === 'Test all' && !button.disabled
        )
      );
      expect(await cleanup.count()).toBe(0);
      await page.getByRole('button', { name: 'Test', exact: true }).first().click();
      await cleanup.waitFor();
      expect(await cleanup.innerText()).toContain('(2)');
      await cleanup.click();
      expect(await cleanup.isDisabled()).toBe(true);
      expect(await cleanup.innerText()).toContain('(0)');
      expect(writes).toHaveLength(0);
      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await cleanup.waitFor({ state: 'hidden' });
      expect(writes).toEqual([[{ ...group, keys: keys.slice(1, -1) }]]);
    } finally {
      pending.resolve();
      await browser.close();
    }
  },
  40_000
);
