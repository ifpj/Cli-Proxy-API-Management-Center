/**
 * Normalized view models for the AI provider workbench.
 */

import type {
  GeminiKeyConfig,
  OpenAIProviderConfig,
  ProviderKeyConfig,
  ProviderSource,
} from '@/types';
import type { MemberModes } from '@/services/api/nativeProviderGroups';
import type { ThinkingLevel } from './thinkingLevels';
import type { RuntimePolicyDraft } from './runtimePolicy';
import type { ModelOptionsInput } from './modelOptions';
import type { NativeKeyOptions, ProviderBehaviorOptions } from '@/types/provider';

export type ProviderBrand =
  | 'gemini'
  | 'interactions'
  | 'codex'
  | 'meta'
  | 'xai'
  | 'claude'
  | 'vertex'
  | 'openaiCompatibility'
  | 'apikeyFun'
  | 'fennoAI'
  | 'qiniuCloud'
  | 'aiCodeMirror'
  | 'modelGo';

export type SponsorProviderBrand =
  'apikeyFun' | 'fennoAI' | 'qiniuCloud' | 'aiCodeMirror' | 'modelGo';

export const PROVIDER_SORT_BY_VALUES = ['name', 'priority', 'recent-success'] as const;
export type ProviderSortBy = (typeof PROVIDER_SORT_BY_VALUES)[number];

export const SORT_DIR_VALUES = ['asc', 'desc'] as const;
export type SortDir = (typeof SORT_DIR_VALUES)[number];

export type ProviderResourceSelector =
  | { brand: 'gemini'; apiKey: string; baseUrl?: string; index: number }
  | { brand: 'interactions'; apiKey: string; baseUrl?: string; index: number }
  | { brand: 'codex'; apiKey: string; baseUrl?: string; index: number }
  | { brand: 'meta'; apiKey: string; baseUrl?: string; index: number }
  | { brand: 'xai'; apiKey: string; baseUrl?: string; index: number }
  | { brand: 'claude'; apiKey: string; baseUrl?: string; index: number }
  | { brand: 'vertex'; apiKey: string; baseUrl?: string; index: number }
  | { brand: 'openaiCompatibility'; name: string; index: number }
  | {
      brand: 'apikeyFun';
      openaiIndices: number[];
      claudeIndices: number[];
      codexIndices: number[];
      geminiIndices: number[];
    }
  | {
      brand: 'fennoAI';
      openaiIndices: number[];
      claudeIndices: number[];
      codexIndices: number[];
      geminiIndices: number[];
    }
  | {
      brand: 'qiniuCloud';
      openaiIndices: number[];
      claudeIndices: number[];
      codexIndices: number[];
      geminiIndices: number[];
    }
  | {
      brand: 'aiCodeMirror';
      openaiIndices: number[];
      claudeIndices: number[];
      codexIndices: number[];
      geminiIndices: number[];
    }
  | {
      brand: 'modelGo';
      openaiIndices: number[];
      claudeIndices: number[];
      codexIndices: number[];
      geminiIndices: number[];
    };

export interface ProviderResourceFlags {
  cloakEnabled?: boolean;
  claudeCodeCliProfile?: boolean;
  websockets?: boolean;
  protocols?: string[];
}

export interface ProviderResource {
  /** Stable ID for React keys and selection. */
  id: string;
  brand: ProviderBrand;
  /** Index in the source array. */
  originalIndex: number;
  /** Display name for OpenAI-compatible connections. */
  name: string | null;
  /** Fallback label or masked API key. */
  identifier: string;
  /** Masked API key for display. */
  apiKeyPreview: string | null;
  /** Key used by the selector. Multi-key OpenAI connections use null. */
  apiKey: string | null;
  authIndex: string | null;
  baseUrl: string | null;
  proxyUrl: string | null;
  prefix: string | null;
  modelCount: number;
  /** Unique model names for search and filtering. */
  models: string[];
  /** Sort priority, defaulting to zero. */
  priority: number;
  headerCount: number;
  excludedModelCount: number;
  /** Number of key entries, displayed for OpenAI-compatible connections. */
  apiKeyEntryCount: number;
  /** Disabled state as determined by the provider. */
  disabled: boolean;
  /** Provider capabilities. */
  flags: ProviderResourceFlags;
  /** Identifies the resource for updates and deletion. */
  selector: ProviderResourceSelector;
  /** Original configuration used to initialize the edit form. */
  raw: unknown;
}

export interface NativeSection {
  source: ProviderSource;
  name: string;
  baseUrl?: string;
  prefix?: string;
  keyCount: number;
  members: ProviderResource[];
}

export interface ProviderGroup {
  ambiguousProtocols?: SponsorProtocol[];
  nativeSections?: NativeSection[];
  id: ProviderBrand;
  resources: ProviderResource[];
}

export interface ProviderSnapshot {
  fetchedAt: string;
  groups: ProviderGroup[];
}

export interface SponsorProviderRaw {
  openai: Array<{ config: OpenAIProviderConfig; index: number }>;
  claude: Array<{ config: ProviderKeyConfig; index: number }>;
  codex: Array<{ config: ProviderKeyConfig; index: number }>;
  gemini: Array<{ config: GeminiKeyConfig; index: number }>;
}

/**
 * Shared fields for provider forms.
 * Each provider enables its own advanced settings.
 */
export interface ModelEntryInput extends ModelOptionsInput {
  /** Only used by the OAuth alias editor. */
  fork?: boolean;
  sourceIndex?: number | null;
  name: string;
  alias?: string;
  priority?: number;
  image?: boolean;
  /** Original backend value, preserved until the standard-level selector is changed. */
  thinkingJson?: string;
  thinkingLevels?: ThinkingLevel[];
  thinkingLevelsTouched?: boolean;
}

export type SponsorProtocol = 'openai' | 'codex' | 'claude' | 'gemini';

export interface SponsorKeyEntryInput extends ProviderBehaviorOptions {
  protocol: SponsorProtocol;
  apiKey: string;
  existingApiKey?: string;
  baseUrl: string;
  proxyUrl: string;
  prefix: string;
  disabled: boolean;
  disableCooling?: boolean;
  runtimePolicy?: RuntimePolicyDraft;
  priority?: number;
  weight?: number;
  models: ModelEntryInput[];
}

export interface ApiKeyEntryInput {
  sourceIndex?: number;
  apiKey: string;
  existingApiKey?: string;
  savedProxyUrl?: string;
  proxyUrl: string;
  weight?: number;
  authIndex?: string;
}

export interface CloakInput {
  mode: string;
  strictMode: boolean;
  sensitiveWordsText: string;
  sensitiveWordsReplace: Record<string, string>;
  sensitivePatternsReplace: { pattern: string; replacement: string }[];
  cacheUserId: boolean;
}

export interface ProviderEntryFormInput extends ProviderBehaviorOptions, NativeKeyOptions {
  memberModes?: MemberModes;
  /** OpenAI-compatible connections supply keys through apiKeyEntries. */
  apiKey: string;
  /** Required for OpenAI-compatible connections. */
  name: string;
  baseUrl: string;
  proxyUrl: string;
  prefix: string;
  disabled: boolean;
  disableCooling?: boolean;
  runtimePolicy?: RuntimePolicyDraft;
  priority?: number;
  weight?: number;

  /** Advanced options. */
  models: ModelEntryInput[];
  headers: Array<{ key: string; value: string }>;
  excludedModelsText: string;

  /** Codex only. */
  websockets?: boolean;
  /** Claude only. */
  cloak?: CloakInput;
  fingerprintProfile?: string;
  /** Temporary selection for connectivity tests only; never persisted in backend config. */
  testModel?: string;
  apiKeyEntries?: ApiKeyEntryInput[];
  /** APIKEY.FUN stores one grouped key per platform protocol. */
  sponsorKeyEntries?: SponsorKeyEntryInput[];
}
