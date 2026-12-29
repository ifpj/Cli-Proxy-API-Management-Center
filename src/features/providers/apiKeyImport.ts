import type { ApiKeyEntryInput } from './types';

/** The edit form leaves an unchanged password blank and keeps its saved value separately. */
export const effectiveApiKey = (entry: ApiKeyEntryInput): string =>
  entry.apiKey.trim() || entry.existingApiKey?.trim() || '';

/** Only remove the untouched placeholder created for an empty connection. */
const isPlaceholder = (entry: ApiKeyEntryInput): boolean =>
  !effectiveApiKey(entry) &&
  entry.sourceIndex === undefined &&
  !entry.authIndex &&
  !entry.proxyUrl.trim() &&
  entry.weight === undefined;

export function planApiKeyImport(entries: ApiKeyEntryInput[], text: string) {
  const existing = new Set(entries.map(effectiveApiKey));
  const seen = new Set<string>();
  const additions: ApiKeyEntryInput[] = [];
  let existingCount = 0;
  let duplicateCount = 0;
  for (const key of text.split(/[\s,;，；]+/u)) {
    if (!key) continue;
    if (seen.has(key)) {
      duplicateCount++;
      continue;
    }
    seen.add(key);
    if (existing.has(key)) {
      existingCount++;
      continue;
    }
    additions.push({ apiKey: key, proxyUrl: '' });
  }

  const base = entries.length === 1 && isPlaceholder(entries[0]) ? [] : entries;
  return {
    entries: additions.length ? [...base, ...additions] : entries,
    addedCount: additions.length,
    existingCount,
    duplicateCount,
  };
}
