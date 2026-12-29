import { describe, expect, test } from 'bun:test';
import { visibleProviderGroups } from '@/features/providers/resourceView';
import { buildProviderGroups } from '@/features/providers/useProviderWorkbench';
import { normalizeConfigResponse } from '@/services/api/transformers';

const connection = (name: string, baseUrl: string) => ({
  name,
  'base-url': baseUrl,
  keys: [{ 'api-key': 'fixture-key' }],
});

describe('relay provider grouping', () => {
  for (const [name, root] of [
    ['fennoAI', 'https://api.fenno.ai'],
    ['qiniuCloud', 'https://api.qnaigc.com'],
    ['qiniuCloud', 'https://api.modelink.ai'],
    ['aiCodeMirror', 'https://api.aicodemirror.ai'],
    ['aiCodeMirror', 'https://api.claudecode.net.cn'],
    ['modelGo', 'https://api.modelgo.ai'],
  ] as const) {
    test(root + ' keeps each connection in the original protocol editor', () => {
      const config = normalizeConfigResponse({
        'api-keys': {
          'openai-compatibility': [
            connection('other', 'https://other.invalid/v1'),
            connection(name, root + '/v1/'),
          ],
          codex: [connection('responses', root + '/v1')],
          claude: [connection('messages', root)],
          gemini: [connection('generate', root)],
        },
      });
      const groups = buildProviderGroups(config);
      expect(groups.map((group) => group.id)).not.toContain(name);
      const openAI = groups.find((group) => group.id === 'openaiCompatibility')!;
      expect(openAI.resources).toHaveLength(2);
      expect(openAI.resources[1].raw).toBe(config.openaiCompatibility![1]);
      expect(openAI.resources[1].selector).toEqual({
        brand: 'openaiCompatibility',
        name,
        index: 1,
      });
      for (const [brand, keys] of [
        ['claude', config.claudeApiKeys],
        ['codex', config.codexApiKeys],
        ['gemini', config.geminiApiKeys],
      ] as const) {
        const group = groups.find((item) => item.id === brand)!;
        expect(group.nativeSections).toHaveLength(1);
        expect(group.nativeSections![0].members[0].raw).toBe(keys![0]);
      }
      expect(groups.flatMap((group) => group.resources)).toHaveLength(5);
    });
  }

  test('only configured APIKEY.FUN connections get a dedicated tab', () => {
    const defaults = visibleProviderGroups(buildProviderGroups({})).map((group) => group.id);
    expect(defaults).toEqual([
      'gemini',
      'interactions',
      'codex',
      'meta',
      'xai',
      'claude',
      'vertex',
      'openaiCompatibility',
    ]);
    const config = normalizeConfigResponse({
      'api-keys': {
        'openai-compatibility': [
          connection('relay', 'https://ai.api.tm/v1'),
          connection('other', 'https://api.modelgo.ai/v1'),
        ],
        claude: [connection('messages', 'https://ai.api.tm')],
        codex: [connection('responses', 'https://ai.api.tm/v1')],
      },
    });
    const groups = visibleProviderGroups(buildProviderGroups(config));
    expect(groups.map((group) => group.id)).toEqual([...defaults, 'apikeyFun']);
    const bundle = groups.find((group) => group.id === 'apikeyFun')!.resources;
    expect(bundle).toHaveLength(1);
    expect(bundle[0].selector).toMatchObject({
      openaiIndices: [0],
      claudeIndices: [0],
      codexIndices: [0],
    });
    expect(groups.find((group) => group.id === 'openaiCompatibility')!.resources).toMatchObject([
      { name: 'other', originalIndex: 1 },
    ]);
  });
});
