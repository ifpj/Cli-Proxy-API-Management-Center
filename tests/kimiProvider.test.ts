import { afterEach, describe, expect, test } from 'bun:test';
import {
  buildCodexResponsesEndpoint,
  buildOpenAIChatCompletionsEndpoint,
} from '@/components/providers/utils';
import { buildProviderGroups } from '@/features/providers/useProviderWorkbench';
import { apiCallApi } from '@/services/api/apiCall';
import { modelsApi } from '@/services/api/models';
import { normalizeConfigResponse } from '@/services/api/transformers';

const originalApiCallRequest = apiCallApi.request;

afterEach(() => {
  apiCallApi.request = originalApiCallRequest;
});

describe('Moonshot API key connections', () => {
  test('the empty provider catalogue has no dedicated Kimi entry', () => {
    expect(buildProviderGroups({}).map((group) => group.id)).not.toContain('kimi');
  });

  for (const origin of ['https://api.moonshot.cn', 'https://api.moonshot.ai']) {
    test(origin + ' keeps each connection in its configured protocol editor', () => {
      const endpoint = origin + '/v1';
      const config = normalizeConfigResponse({
        'api-keys': {
          'openai-compatibility': [
            { name: 'other', 'base-url': 'https://other.invalid', keys: [{ 'api-key': 'a' }] },
            {
              name: 'kimi',
              'base-url': endpoint,
              prefix: 'moon',
              priority: 7,
              keys: [{ 'api-key': 'fixture-openai' }],
              models: [{ name: 'kimi-k2', alias: 'chat' }],
            },
          ],
          claude: [
            {
              name: 'claude-pool',
              'base-url': origin + '/anthropic',
              keys: [{ 'api-key': 'fixture-claude' }],
            },
          ],
          codex: [
            { name: 'codex-pool', 'base-url': endpoint, keys: [{ 'api-key': 'fixture-codex' }] },
          ],
        },
      });
      const groups = buildProviderGroups(config);
      const openAI = groups.find((group) => group.id === 'openaiCompatibility')!;
      expect(openAI.resources).toHaveLength(2);
      expect(openAI.resources[1]).toMatchObject({
        selector: { brand: 'openaiCompatibility', name: 'kimi', index: 1 },
        baseUrl: endpoint,
        prefix: 'moon',
        priority: 7,
      });
      expect(openAI.resources[1].raw).toBe(config.openaiCompatibility![1]);
      for (const brand of ['claude', 'codex'] as const) {
        const group = groups.find((item) => item.id === brand)!;
        expect(group.nativeSections).toHaveLength(1);
        expect(group.nativeSections![0].members[0].selector).toMatchObject({ brand, index: 0 });
        expect(group.resources[0].raw).toBe(
          brand === 'claude' ? config.claudeApiKeys![0] : config.codexApiKeys![0]
        );
      }
      expect(groups.flatMap((group) => group.resources)).toHaveLength(4);
    });

    test(origin + ' keeps the legacy base URL and the user-supplied name', () => {
      const groups = buildProviderGroups({
        openaiCompatibility: [
          { name: 'custom', baseUrl: origin, apiKeyEntries: [{ apiKey: 'fixture' }] },
        ],
      });
      expect(groups.find((group) => group.id === 'openaiCompatibility')!.resources).toMatchObject([
        { name: 'custom', baseUrl: origin },
      ]);
    });

    test(origin + ' uses standard chat, responses and model discovery endpoints', async () => {
      const endpoint = origin + '/v1';
      expect(buildOpenAIChatCompletionsEndpoint(endpoint)).toBe(endpoint + '/chat/completions');
      expect(buildCodexResponsesEndpoint(endpoint)).toBe(endpoint + '/responses');

      let requestedUrl = '';
      apiCallApi.request = (async (payload) => {
        requestedUrl = payload.url;
        return { statusCode: 200, header: {}, bodyText: '', body: { data: [] } };
      }) as typeof apiCallApi.request;

      await modelsApi.fetchModelsViaApiCall(endpoint, 'test-key');
      expect(requestedUrl).toBe(endpoint + '/models');
    });
  }
});
