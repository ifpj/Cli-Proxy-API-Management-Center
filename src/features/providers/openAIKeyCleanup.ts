import { effectiveApiKey } from './apiKeyImport';
import type { ConnectivityStatus } from './sheets/forms/useConnectivityTest';
import type { ApiKeyEntryInput } from './types';

/** Null keeps the test action visible. An empty set means every test finished without a key-specific 401. */
export function unauthorizedKeyIndexes(
  entries: readonly ApiKeyEntryInput[],
  statuses: readonly ConnectivityStatus[]
): Set<number> | null {
  if (!entries.length || statuses.length !== entries.length) return null;
  const indexes = new Set<number>();
  for (const [index, entry] of entries.entries()) {
    if (!effectiveApiKey(entry) && !entry.authIndex?.trim()) return null;
    const status = statuses[index];
    if (
      !status ||
      status.keyStatusCode === undefined ||
      (status.state !== 'success' && status.state !== 'error')
    )
      return null;
    if (status.state === 'error' && status.keyStatusCode === 401) indexes.add(index);
  }
  return indexes;
}
