import { expect, test } from 'bun:test';

const origin = process.env.SYSTEM_TEST_ORIGIN;
const playwright = process.env.SYSTEM_TEST_PLAYWRIGHT;

test.skipIf(!origin || !playwright)(
  'bulk import stages new OpenAI keys and keeps the original configuration until save',
  async () => {
    const { chromium } = await import(playwright!);
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
      const page = await browser.newPage({ locale: 'en-US', reducedMotion: 'reduce' });
      const original = {
        name: 'Pool',
        'base-url': 'https://example.invalid/v1',
        keys: [{ 'api-key': 'fixture-old', 'proxy-url': 'direct', weight: 4 }],
      };
      const writes: unknown[] = [];
      await page.route(
        '**/v8/management/**',
        (route: {
          request(): { method(): string; url(): string; postDataJSON(): unknown };
          fulfill(response: object): Promise<void>;
        }) => {
          const request = route.request();
          const path = new URL(request.url()).pathname;
          if (request.method() !== 'GET') writes.push({ path, data: request.postDataJSON() });
          return route.fulfill({
            headers: { etag: '"v1"' },
            json: path.endsWith('/config')
              ? { 'api-keys': { 'openai-compatibility': [original] } }
              : {},
          });
        }
      );

      await page.goto(origin + '/#/ai-providers');
      await page.locator('input[type=password]').fill('fixture-only');
      await page.getByRole('button', { name: 'Login', exact: true }).click();
      await page.locator('article').getByRole('button', { name: 'Edit', exact: true }).click();
      const trigger = page.getByRole('button', { name: 'Bulk import', exact: true });
      const dialog = page.getByRole('dialog', { name: 'Import API keys', exact: true });
      const input = dialog.locator('textarea');
      const confirm = dialog.getByRole('button', { name: 'Import keys', exact: true });
      const save = page.getByRole('button', { name: 'Save', exact: true });

      await trigger.click();
      await input.fill('fixture-old,fixture-old');
      expect(await confirm.isDisabled()).toBe(true);
      await input.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      expect(await trigger.isVisible()).toBe(true);
      expect(await save.isDisabled()).toBe(true);

      await trigger.click();
      await input.waitFor();
      expect(await input.inputValue()).toBe('');
      await input.fill('fixture-old\nfixture-new\nfixture-new');
      await confirm.click();
      await dialog.waitFor({ state: 'hidden' });
      expect(writes).toHaveLength(0);
      await save.click();
      await trigger.waitFor({ state: 'hidden' });
      expect(writes).toEqual([
        {
          path: '/v8/management/config/api-keys/openai-compatibility',
          data: [
            {
              ...original,
              disabled: false,
              keys: [...original.keys, { 'api-key': 'fixture-new' }],
            },
          ],
        },
      ]);
    } finally {
      await browser.close();
    }
  },
  30_000
);
