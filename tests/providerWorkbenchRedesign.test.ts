import { describe, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import en from '@/i18n/locales/en.json';
import type { ProviderRecentUsageMap } from '@/components/providers/utils';
import {
  claudeToResource,
  apiKeyFunToResource,
  geminiToResource,
  openaiToResource,
} from '@/features/providers/adapters';
import { BrandTabs } from '@/features/providers/components/BrandTabs';
import { ProviderPicker } from '@/features/providers/components/ProviderPicker';
import { ResourceCard } from '@/features/providers/components/ResourceCard';
import { FormDisclosure } from '@/features/providers/sheets/forms/FormSection';
import {
  collectGroupModels,
  getConnectionFormTarget,
  getResourceDisplayName,
  matchesResourceFilter,
  resolveResourceUsage,
  selectVisibleResources,
  visibleProviderGroups,
} from '@/features/providers/resourceView';
import type { ProviderGroup, ProviderResource } from '@/features/providers/types';

const i18n = createInstance();
await i18n.init({ lng: 'en', resources: { en: { translation: en } } });
const render = (element: ReturnType<typeof createElement>) =>
  renderToStaticMarkup(createElement(I18nextProvider, { i18n }, element));

const emptyUsage: ProviderRecentUsageMap = new Map();

const gemini = (overrides: Record<string, unknown>, index: number) =>
  geminiToResource({ apiKey: `AIzaSyFIXTURE${index}`, ...overrides }, index);

const alpha = gemini(
  {
    baseUrl: 'https://alpha.example.com',
    prefix: 'team',
    priority: 5,
    models: [{ name: 'gemini-pro' }],
    source: { group: { name: 'alpha' } },
  },
  0
);
const beta = gemini(
  {
    baseUrl: 'https://beta.example.com',
    priority: 1,
    models: [{ name: 'gemini-flash' }],
    source: { group: { name: 'beta' } },
  },
  1
);
const disabled = gemini({ excludedModels: ['*'], source: { group: { name: 'gamma' } } }, 2);

const group = (id: ProviderGroup['id'], resources: ProviderResource[] = []): ProviderGroup => ({
  id,
  resources,
});

describe('resource view logic', () => {
  test('filter matches identity, endpoint and prefix case-insensitively', () => {
    expect(matchesResourceFilter(alpha, '')).toBe(true);
    expect(matchesResourceFilter(alpha, 'ALPHA.example')).toBe(true);
    expect(matchesResourceFilter(alpha, 'team')).toBe(true);
    expect(matchesResourceFilter(beta, 'team')).toBe(false);
  });

  test('visible resources apply text and model filters, then a stable sort', () => {
    const resources = [beta, alpha, disabled];
    const query = {
      filter: '',
      statusFilter: 'all',
      selectedModels: new Set<string>(),
      sortBy: 'name',
      sortDir: 'asc',
    } as const;
    expect(selectVisibleResources(resources, query, emptyUsage).map((r) => r.name)).toEqual([
      'alpha',
      'beta',
      'gamma',
    ]);
    expect(
      selectVisibleResources(
        resources,
        { ...query, sortBy: 'priority', sortDir: 'desc' },
        emptyUsage
      ).map((r) => r.name)
    ).toEqual(['alpha', 'beta', 'gamma']);
    expect(
      selectVisibleResources(
        resources,
        { ...query, selectedModels: new Set(['gemini-flash']) },
        emptyUsage
      ).map((r) => r.name)
    ).toEqual(['beta']);
    expect(collectGroupModels(group('gemini', resources))).toEqual(['gemini-flash', 'gemini-pro']);
  });

  test('status combines with search and model filters on compatible and grouped resources', () => {
    const compatible = (name: string, disabled: boolean, model: string) =>
      openaiToResource(
        {
          name,
          disabled,
          baseUrl: 'https://gateway.invalid/v1',
          apiKeyEntries: [{ apiKey: 'fixture' }],
          models: [{ name: model }],
        },
        0
      );
    const on = compatible('Pool A', false, 'chat');
    const off = compatible('Pool B', true, 'chat');
    const other = compatible('Pool C', true, 'image');
    const grouped = apiKeyFunToResource({
      openai: [],
      claude: [],
      gemini: [],
      codex: [{ config: { apiKey: 'fixture', excludedModels: ['*'] }, index: 0 }],
    })!;
    const query = {
      filter: 'pool',
      statusFilter: 'disabled',
      selectedModels: new Set(['chat']),
      sortBy: 'name',
      sortDir: 'asc',
    } as const;
    const items = [on, off, other, grouped];
    expect(selectVisibleResources(items, query, emptyUsage)).toEqual([off]);
    expect(
      selectVisibleResources(items, { ...query, statusFilter: 'enabled' }, emptyUsage)
    ).toEqual([on]);
    expect(
      selectVisibleResources(
        [grouped],
        { ...query, filter: '', selectedModels: new Set() },
        emptyUsage
      )
    ).toEqual([grouped]);
  });

  test('sponsor bundles carry no request health; others always resolve a status bar', () => {
    const apiKeyFun = apiKeyFunToResource({
      openai: [],
      claude: [],
      codex: [{ config: { apiKey: 'fixture-key', baseUrl: 'https://ai.api.tm/v1' }, index: 0 }],
      gemini: [],
    });
    expect(apiKeyFun).not.toBeNull();
    expect(resolveResourceUsage(apiKeyFun!, emptyUsage)).toBeNull();
    const usage = resolveResourceUsage(alpha, emptyUsage);
    expect(usage).toMatchObject({ success: 0, failure: 0 });
    expect(usage!.statusData.blockDetails.length).toBeGreaterThan(0);
    expect(getResourceDisplayName(alpha)).toBe('alpha');
  });
});

describe('resource card', () => {
  const card = (resource: ProviderResource, disableMutations = false) =>
    render(
      createElement(ResourceCard, {
        resource,
        selected: false,
        disableMutations,
        usage: resolveResourceUsage(resource, emptyUsage),
        onView: () => {},
        onEdit: () => {},
        onDelete: () => {},
        onToggleDisabled: () => {},
      })
    );

  test('shows identity, endpoint, prefix and capability chips with named actions', () => {
    const html = card(alpha);
    expect(html).toMatch(/<article[^>]*aria-labelledby="([^"]+)"/);
    expect(html).toContain('>alpha</button>');
    expect(html).toContain('https://alpha.example.com');
    expect(html).toContain('team');
    expect(html).toContain(en.providersPage.card.requests);
    for (const action of ['view', 'edit', 'delete'] as const) {
      expect(html).toContain(`aria-label="${en.providersPage.actions[action]}"`);
    }
    expect(html).not.toContain(en.providersPage.status.disabled);
  });

  test('disabled resources show their state and mutations lock while busy', () => {
    const html = card(disabled, true);
    expect(html).toContain(en.providersPage.status.disabled);
    const edit = new RegExp(`<button[^>]*aria-label="${en.providersPage.actions.edit}"[^>]*>`);
    expect(edit.exec(html)![0]).toContain('disabled=""');
    const view = new RegExp(`<button[^>]*aria-label="${en.providersPage.actions.view}"[^>]*>`);
    expect(view.exec(html)![0]).not.toContain('disabled=""');
  });

  test('claude without a base URL shows the default endpoint; OpenAI shows key count', () => {
    expect(card(claudeToResource({ apiKey: 'sk-ant-fixture' }, 0))).toContain(
      'https://api.anthropic.com'
    );
    const openai = openaiToResource(
      {
        name: 'router',
        baseUrl: 'https://router.example.com/v1',
        apiKeyEntries: [{ apiKey: 'sk-one' }, { apiKey: 'sk-two' }],
      },
      0
    );
    const html = card(openai);
    expect(html).toContain('+1');
    expect(html).toContain(en.providersPage.table.metrics.keys);
  });
  test('sponsor bundles show their resolved endpoint instead of repeating protocols', () => {
    const apiKeyFun = apiKeyFunToResource({
      openai: [],
      claude: [],
      codex: [{ config: { apiKey: 'fixture-key', baseUrl: 'https://ai.api.tm/v1' }, index: 0 }],
      gemini: [],
    })!;
    const html = card(apiKeyFun);
    expect(html).toMatch(/title="https:\/\/ai\.api\.tm[^"]*"/);
    expect(html).not.toContain(en.providersPage.card.requests);
  });
});

describe('brand tabs', () => {
  test('preserve keyboard navigation without advertising unconfigured relays', () => {
    const html = render(
      createElement(BrandTabs, {
        groups: visibleProviderGroups([
          group('gemini', [alpha, beta]),
          group('codex', [disabled]),
          group('claude'),
          group('apikeyFun'),
        ]),
        activeBrand: 'gemini',
        onSelect: () => {},
        tabId: (brand: string) => `tab-${brand}`,
        panelId: 'panel',
      })
    );
    expect(html).toContain('role="tablist"');
    const tabs = [...html.matchAll(/<button[^>]*role="tab"[^>]*>/g)].map((m) => m[0]);
    expect(tabs).toHaveLength(3);
    expect(html.match(/<button\b/g)).toHaveLength(tabs.length);
    expect(html).not.toContain('tab-apikeyFun');
    expect(html).not.toContain('>0</span>');
    const active = tabs.find((tab) => tab.includes('id="tab-gemini"'))!;
    expect(active).toContain('aria-selected="true"');
    expect(active).toContain('tabindex="0"');
    expect(active).toContain('aria-controls="panel"');
    expect(tabs.find((tab) => tab.includes('id="tab-codex"'))).toContain('tabindex="-1"');
  });
});

describe('provider picker', () => {
  const catalogue = [
    group('gemini', [alpha]),
    group('codex'),
    group('openaiCompatibility'),
    group('apikeyFun'),
  ];

  for (const variant of ['sheet', 'page'] as const) {
    test(variant + ' lists only official and custom APIs without registration links', () => {
      const html = render(
        createElement(ProviderPicker, { groups: catalogue, variant, onPick: () => {} })
      );
      expect(html.match(/<button\b/g)).toHaveLength(3);
      expect(html).not.toMatch(/<a\b/);
      for (const brand of ['gemini', 'codex', 'openaiCompatibility'] as const) {
        expect(html).toContain(en.providersPage.providerNames[brand]);
      }
      expect(html).not.toContain(en.providersPage.providerNames.apikeyFun);
    });
  }

  test('edits the full connected partner bundle but allows another ordinary connection', () => {
    const bundle = apiKeyFunToResource({
      openai: [],
      gemini: [],
      claude: [{ config: { apiKey: 'fixture-claude' }, index: 0 }],
      codex: [{ config: { apiKey: 'fixture-codex' }, index: 0 }],
    })!;
    const partner = group('apikeyFun', [bundle]);
    expect(getConnectionFormTarget(partner)).toEqual({ mode: 'edit', resource: bundle });
    expect(getConnectionFormTarget(group('apikeyFun'))).toEqual({ mode: 'create', resource: null });
    expect(getConnectionFormTarget(group('gemini', [alpha])).mode).toBe('create');
    expect(visibleProviderGroups([partner])).toEqual([partner]);
    const html = render(createElement(ProviderPicker, { groups: [partner], onPick: () => {} }));
    expect(html).not.toContain('APIKEY.FUN');
  });

  test('marks connected brands and keeps the custom entry last', () => {
    const html = render(createElement(ProviderPicker, { groups: catalogue, onPick: () => {} }));
    expect(html).toContain(en.providersPage.picker.connected.replace('{{count}}', '1'));
    expect(html.indexOf(en.providersPage.picker.custom)).toBeGreaterThan(
      html.indexOf(en.providersPage.picker.official)
    );
    expect(html.lastIndexOf(en.providersPage.providerNames.openaiCompatibility)).toBeGreaterThan(
      html.indexOf(en.providersPage.picker.custom)
    );
  });
});

describe('form disclosure', () => {
  test('keeps collapsed content in the DOM and summarises with a count', () => {
    const html = render(createElement(FormDisclosure, { label: 'Models', count: 3 }, 'inner'));
    expect(html).toMatch(/^<details/);
    expect(html).not.toContain(' open=""');
    expect(html).toContain('>Models</span>');
    expect(html).toContain('>3</span>');
    expect(html).toContain('inner');
    expect(
      render(createElement(FormDisclosure, { label: 'Keys', defaultOpen: true }, 'x'))
    ).toContain(' open=""');
  });
});
