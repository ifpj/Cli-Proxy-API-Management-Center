import { expect, test } from 'bun:test';
import { planApiKeyImport } from '@/features/providers/apiKeyImport';
import type { ApiKeyEntryInput } from '@/features/providers/types';
import { buildOpenAIConfig } from '@/features/providers/useProviderWorkbench';

const saved = {
  apiKey: '',
  existingApiKey: 'fixture-a',
  sourceIndex: 3,
  proxyUrl: 'http://proxy.invalid',
  weight: 4,
  authIndex: 'fixture-index',
};

test('deduplicates the pasted batch and current draft by exact key in input order', () => {
  const entries = [saved, { apiKey: ' fixture-b ', proxyUrl: 'direct' }];
  const result = planApiKeyImport(
    entries,
    ' fixture-a\r\nfixture-b,fixture-c;fixture-d，fixture-c；fixture-e\tFixture-a fixture-a '
  );
  expect(result).toMatchObject({ addedCount: 4, existingCount: 2, duplicateCount: 2 });
  expect(result.entries.slice(2).map((entry) => entry.apiKey)).toEqual([
    'fixture-c',
    'fixture-d',
    'fixture-e',
    'Fixture-a',
  ]);
  expect(result.entries[0]).toBe(saved);
  expect(result.entries[1]).toBe(entries[1]);
  expect(entries).toHaveLength(2);

  const config = buildOpenAIConfig({
    name: 'fixture',
    baseUrl: 'https://fixture.invalid/v1',
    apiKey: '',
    prefix: '',
    proxyUrl: '',
    disabled: false,
    headers: [],
    excludedModelsText: '',
    models: [],
    apiKeyEntries: result.entries,
  });
  expect(config.apiKeyEntries[0]).toEqual({
    apiKey: 'fixture-a',
    proxyUrl: saved.proxyUrl,
    sourceIndex: 3,
    weight: 4,
    authIndex: saved.authIndex,
  });
  expect(config.apiKeyEntries[2]).toEqual({ apiKey: 'fixture-c' });
});

test('uses the edited value and preserves pre-existing parallel proxy entries', () => {
  const entries = [
    { ...saved, apiKey: 'fixture-replacement' },
    { ...saved, sourceIndex: 4, proxyUrl: 'direct', apiKey: 'fixture-replacement' },
  ];
  const plan = planApiKeyImport(entries, 'fixture-replacement fixture-a');
  expect(plan.existingCount).toBe(1);
  expect(plan.entries).toEqual([...entries, { apiKey: 'fixture-a', proxyUrl: '' }]);
  expect(planApiKeyImport(plan.entries, 'fixture-a,fixture-replacement').entries).toBe(
    plan.entries
  );
});

test('empty or entirely repeated input never changes the draft', () => {
  const entries = [saved];
  expect(planApiKeyImport(entries, '\n , ;，；\t').entries).toBe(entries);
  const repeated = planApiKeyImport(entries, 'fixture-a\nfixture-a');
  expect(repeated).toMatchObject({ addedCount: 0, existingCount: 1, duplicateCount: 1 });
  expect(repeated.entries).toBe(entries);
});

test('replaces only the empty starting row and keeps any partially configured row', () => {
  const blank: ApiKeyEntryInput = { apiKey: '', proxyUrl: '' };
  const expected = [
    { apiKey: 'first', proxyUrl: '' },
    { apiKey: 'second', proxyUrl: '' },
  ];
  expect(planApiKeyImport([], 'first second').entries).toEqual(expected);
  expect(planApiKeyImport([blank], 'first second').entries).toEqual(expected);
  for (const patch of [
    { proxyUrl: 'direct' },
    { weight: 2 },
    { sourceIndex: 0 },
    { authIndex: 'ref' },
  ]) {
    const row = { ...blank, ...patch };
    expect(planApiKeyImport([row], 'first second').entries).toEqual([row, ...expected]);
  }
});
