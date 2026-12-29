import { describe, expect, test } from 'bun:test';
import { unauthorizedKeyIndexes } from '@/features/providers/openAIKeyCleanup';
import type { ConnectivityStatus } from '@/features/providers/sheets/forms/useConnectivityTest';
import type { ApiKeyEntryInput } from '@/features/providers/types';

const entry: ApiKeyEntryInput = { apiKey: '', existingApiKey: 'fixture', proxyUrl: 'direct' };
const result = (code: number | null): ConnectivityStatus => ({
  state: code === 200 ? 'success' : 'error',
  keyStatusCode: code,
  message: 'A message containing 401 is not a status code',
});

describe('OpenAI-compatible key cleanup', () => {
  test('requires a completed test for every row, including collapsed rows', () => {
    const entries = Array.from({ length: 12 }, () => ({ ...entry }));
    const statuses = entries.map(() => result(401));
    expect(unauthorizedKeyIndexes([], [])).toBeNull();
    expect(unauthorizedKeyIndexes(entries, statuses.slice(1))).toBeNull();
    expect(unauthorizedKeyIndexes([{ apiKey: '', proxyUrl: '' }], [result(401)])).toBeNull();
    for (const state of ['loading', 'idle', 'error'] as const) {
      statuses[0] = { state, message: 'local validation' };
      expect(unauthorizedKeyIndexes(entries, statuses)).toBeNull();
    }
    statuses[0] = result(401);
    expect(unauthorizedKeyIndexes(entries, statuses)?.size).toBe(12);
  });

  test('preserves successful, unverified and non-401 entries even with identical keys', () => {
    const statuses = [401, 403, 429, null, 500, 200, 401].map(result);
    const entries = statuses.map((_, index) => ({
      ...entry,
      sourceIndex: index,
      weight: index + 1,
    }));
    const remove = unauthorizedKeyIndexes(entries, statuses);
    expect(remove).toEqual(new Set([0, 6]));
    const kept = entries.filter((_, index) => !remove!.has(index));
    expect(kept.map((row) => row.sourceIndex)).toEqual([1, 2, 3, 4, 5]);
    expect(unauthorizedKeyIndexes(kept, statuses.slice(1, -1))).toEqual(new Set());
  });
});
