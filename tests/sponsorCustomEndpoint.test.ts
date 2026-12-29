import { describe, expect, test } from 'bun:test';
import { openaiToResource } from '../src/features/providers/adapters';
import {
  APIKEY_FUN_OPENAI_BASE_URL,
  APIKEY_FUN_PROVIDER_NAME,
  buildApiKeyFunRaw,
  getApiKeyFunUsageEndpoints,
  normalizeApiKeyFunUsagePayload,
} from '../src/features/providers/sponsor';
import { getSponsorProviderDefinition } from '../src/features/providers/sponsorDefinitions';
import { normalizeConfigResponse } from '../src/services/api/transformers';

const openAIConfig = (name: string, baseUrl: string) => ({
  openaiCompatibility: [
    {
      name,
      baseUrl,
      apiKeyEntries: [{ apiKey: 'test-key' }],
    },
  ],
});

const customOpenAIConfig = (name: string) => openAIConfig(name, 'https://gateway.example.com/v1');

const mixedOpenAIConfig = (name: string, officialBaseUrl: string) => ({
  openaiCompatibility: [
    {
      name,
      baseUrl: officialBaseUrl,
      apiKeyEntries: [{ apiKey: 'official-key' }],
    },
    {
      name,
      baseUrl: 'https://gateway.example.com/v1',
      apiKeyEntries: [{ apiKey: 'custom-key' }],
    },
  ],
});

describe('sponsor custom endpoint isolation', () => {
  test('APIKEY.FUN retains usage checks for both configured endpoints', () => {
    const definition = getSponsorProviderDefinition('apikeyFun');
    expect(definition.supportsUsageCheck).toBe(true);
    expect(getApiKeyFunUsageEndpoints('https://ai.api.tm/v1')).toEqual([
      'https://ai.api.tm/v1/usage',
    ]);
    expect(getApiKeyFunUsageEndpoints('https://slb.api.tm')).toEqual([
      'https://slb.api.tm/v1/usage',
      'https://ai.api.tm/v1/usage',
    ]);
    expect(
      normalizeApiKeyFunUsagePayload({ quota: { remaining: 12, used: 8, limit: 20 } })
    ).toMatchObject({ remaining: 12, used: 8, limit: 20, unit: 'USD' });
  });

  test('APIKEY.FUN defaults to global acceleration and resolves the mainland endpoint', () => {
    const definition = getSponsorProviderDefinition('apikeyFun');
    expect(definition.resolveBaseUrl(undefined)).toBe('https://ai.api.tm');
    expect(definition.resolveBaseUrl('https://slb.api.tm/v1')).toBe('https://slb.api.tm');
  });

  test('keeps APIKEY.FUN-named custom endpoints in the generic OpenAI group', () => {
    expect(buildApiKeyFunRaw(customOpenAIConfig(APIKEY_FUN_PROVIDER_NAME)).openai).toEqual([]);
  });

  test('keeps same-name custom entries outside sponsor delete targets', () => {
    expect(
      buildApiKeyFunRaw(
        mixedOpenAIConfig(APIKEY_FUN_PROVIDER_NAME, APIKEY_FUN_OPENAI_BASE_URL)
      ).openai.map((item) => item.index)
    ).toEqual([0]);
  });

  test('keeps backend indexes when normalization filters an unnamed item', () => {
    const config = normalizeConfigResponse({
      'api-keys': {
        'openai-compatibility': [
          { 'base-url': 'https://invalid.example.com/v1', keys: [] },
          {
            name: APIKEY_FUN_PROVIDER_NAME,
            'base-url': APIKEY_FUN_OPENAI_BASE_URL,
            keys: [{ 'api-key': 'official-a' }],
          },
          {
            name: APIKEY_FUN_PROVIDER_NAME,
            'base-url': 'https://gateway.example.com/v1',
            keys: [{ 'api-key': 'custom-key' }],
          },
          {
            name: APIKEY_FUN_PROVIDER_NAME,
            'base-url': APIKEY_FUN_OPENAI_BASE_URL,
            keys: [{ 'api-key': 'official-b' }],
          },
        ],
      },
    });

    expect(config.openaiCompatibility?.map((item) => item.sourceIndex)).toEqual([1, 2, 3]);
    expect(buildApiKeyFunRaw(config).openai.map((item) => item.index)).toEqual([1, 3]);
    expect(openaiToResource(config.openaiCompatibility![1], 1).originalIndex).toBe(2);
  });

  test('recognizes the APIKEY.FUN endpoint even with a custom name', () => {
    expect(
      buildApiKeyFunRaw(openAIConfig('custom-name', APIKEY_FUN_OPENAI_BASE_URL)).openai.length
    ).toBe(1);
  });
});
