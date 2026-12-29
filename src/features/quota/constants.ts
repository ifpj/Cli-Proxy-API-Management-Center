import type { QuotaProviderType } from './providers/types';

/** The All tab groups files in tab order before applying the selected sort. */
export const QUOTA_TAB_ORDER: readonly QuotaProviderType[] = [
  'claude',
  'antigravity',
  'codex',
  'xai',
  'kimi',
  'devin',
  'copilot',
  'meta',
  'google-ultra',
  'plugin',
];

export type QuotaTabId = 'all' | QuotaProviderType;

/** The page size also caps the number of concurrent quota refreshes. */
export const QUOTA_PAGE_SIZE = 20;

/** Keep the stored 'default' value for sessions that selected provider and filename order. */
export const QUOTA_SORT_MODES = ['priority', 'soonest', 'default'] as const;

export type QuotaSortMode = (typeof QUOTA_SORT_MODES)[number];

/** Card layout (Even rows / Stacked / Compact), kept in localStorage across sessions. */
export const QUOTA_CARD_LAYOUT_KEY = 'quotaPage.cardLayout';

/** Column minimums and gaps for the Stacked and Compact layouts; Even rows uses `.grid`. */
export const QUOTA_STACKED_COLUMNS = { minColumnWidth: 340, gap: 16 } as const;
export const QUOTA_COMPACT_COLUMNS = { minColumnWidth: 260, gap: 10 } as const;

/** Match the 360ms stagger budget in useRevealGroup. */
export const CARD_ENTRANCE_BUDGET_MS = 360;
