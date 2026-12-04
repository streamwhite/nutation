import { describe, expect, it, vi, beforeEach } from 'vitest';
import { clearTranslationCache } from '@/features/translate/cache';
import type { ExtensionSettings } from '@/shared/settings';

const translateBatchViaBackground = vi.fn();
const sendMessage = vi.fn().mockResolvedValue({ ok: true });

vi.mock('@/features/translate/background-translate', () => ({
  translateBatchViaBackground,
}));

vi.stubGlobal('browser', {
  runtime: {
    sendMessage,
  },
});

const settings: ExtensionSettings = {
  provider: 'gemini',
  baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
  apiKey: 'test-key',
  allowChinaDataTransfer: false,
  model: 'gemini-2.5-flash-lite',
  targetLang: 'zh-CN',
  autoRecoverContentScript: true,
  translationMode: 'bulk',
  translateOnOpen: true,
  translateOnOpenRules: [],
  summaryPosition: 'right',
  summaryFontSizePx: 16,
  cacheMaxEntries: 1_000_000,
  copyIncludeTitle: true,
  copyIncludeDescription: true,
  copyIncludeLink: true,
  copySeparator: ':',
  uiLocale: 'auto',
  uiFontSizePx: 16,
};

describe('InPageTranslator', () => {
  beforeEach(async () => {
    translateBatchViaBackground.mockReset();
    sendMessage.mockClear();
    await clearTranslationCache();
  });

  it('routes gemini through background without reloading settings', async () => {
    translateBatchViaBackground.mockResolvedValue([{ id: '0', text: '你好' }]);

    const { InPageTranslator } = await import('@/features/translate/in-page-translate');
    const timing = {
      record: vi.fn(),
      start: vi.fn(),
      end: vi.fn(),
    };
    const translator = new InPageTranslator(
      settings,
      'zh-CN',
      timing as never,
    );

    const result = await translator.translate([{ id: '0', text: 'hello' }]);

    expect(translateBatchViaBackground).toHaveBeenCalledWith(
      settings,
      [{ id: '0', text: 'hello' }],
      'zh-CN',
    );
    expect(result.translations).toEqual([{ id: '0', text: '你好' }]);
    expect(result.fromApi).toBe(1);
    expect(timing.start).toHaveBeenCalledWith('cache_lookup');
    expect(timing.start).toHaveBeenCalledWith('api_request');
  });

  it('converts traditional chinese with opencc and skips the llm', async () => {
    const { InPageTranslator } = await import('@/features/translate/in-page-translate');
    const timing = {
      record: vi.fn(),
      start: vi.fn(),
      end: vi.fn(),
    };
    const translator = new InPageTranslator(settings, 'zh-CN', timing as never);

    const result = await translator.translate([
      { id: '0', text: '軟體', sourceLang: 'zh-Hant-TW' },
    ]);

    expect(translateBatchViaBackground).not.toHaveBeenCalled();
    expect(result.translations).toEqual([{ id: '0', text: '软件' }]);
    expect(result.fromApi).toBe(0);
    expect(timing.start).toHaveBeenCalledWith('opencc_convert');
  });

  it('converts simplified chinese to traditional with opencc', async () => {
    const { InPageTranslator } = await import('@/features/translate/in-page-translate');
    const timing = {
      record: vi.fn(),
      start: vi.fn(),
      end: vi.fn(),
    };
    const translator = new InPageTranslator(settings, 'zh-TW', timing as never);

    const result = await translator.translate([
      { id: '0', text: '软件', sourceLang: 'zh-CN' },
    ]);

    expect(translateBatchViaBackground).not.toHaveBeenCalled();
    expect(result.translations).toEqual([{ id: '0', text: '軟體' }]);
    expect(result.fromApi).toBe(0);
  });

  it('converts mixed chinese via opencc when the page language is chinese', async () => {
    const { InPageTranslator } = await import('@/features/translate/in-page-translate');
    const timing = {
      record: vi.fn(),
      start: vi.fn(),
      end: vi.fn(),
    };
    const translator = new InPageTranslator(settings, 'zh-CN', timing as never, 'zh-TW');

    const result = await translator.translate([
      { id: '0', text: 'iPhone 15 Pro 開箱評測' },
    ]);

    expect(translateBatchViaBackground).not.toHaveBeenCalled();
    expect(result.translations).toEqual([{ id: '0', text: 'iPhone 15 Pro 开箱评测' }]);
    expect(result.fromApi).toBe(0);
  });

  it('warms gemini once through background', async () => {
    const { InPageTranslator } = await import('@/features/translate/in-page-translate');
    const timing = {
      record: vi.fn(),
      start: vi.fn(),
      end: vi.fn(),
    };
    const translator = new InPageTranslator(settings, 'zh-CN', timing as never);

    translator.warmProvider();
    translator.warmProvider();

    expect(sendMessage).toHaveBeenCalledTimes(1);
    expect(sendMessage).toHaveBeenCalledWith({
      type: 'WARM_PROVIDER',
      settings,
    });
  });

  it('reuses cache for duplicate strings across concurrent batches', async () => {
    const api = Promise.withResolvers<Array<{ id: string; text: string }>>();
    translateBatchViaBackground.mockImplementation(() => api.promise);

    const { InPageTranslator } = await import('@/features/translate/in-page-translate');
    const timing = {
      record: vi.fn(),
      start: vi.fn(),
      end: vi.fn(),
    };
    const translator = new InPageTranslator(settings, 'zh-CN', timing as never);

    const first = translator.translate([{ id: '0', text: 'Same headline' }]);
    const second = translator.translate([{ id: '1', text: 'Same headline' }]);

    await vi.waitFor(() => {
      expect(translateBatchViaBackground).toHaveBeenCalledTimes(1);
    });
    api.resolve([{ id: '0', text: '同一标题' }]);

    const [firstResult, secondResult] = await Promise.all([first, second]);
    expect(firstResult.translations).toEqual([{ id: '0', text: '同一标题' }]);
    expect(secondResult.translations).toEqual([{ id: '1', text: '同一标题' }]);

    const stats = translator.getCacheStats();
    expect(stats.lookups).toBe(2);
    expect(stats.hits).toBeGreaterThanOrEqual(1);
  });

  it('reuses session cache for a later duplicate lookup', async () => {
    translateBatchViaBackground.mockResolvedValue([{ id: '0', text: '同一标题' }]);

    const { InPageTranslator } = await import('@/features/translate/in-page-translate');
    const timing = {
      record: vi.fn(),
      start: vi.fn(),
      end: vi.fn(),
    };
    const translator = new InPageTranslator(settings, 'zh-CN', timing as never);

    await translator.translate([{ id: '0', text: 'Same headline' }]);
    const second = await translator.translate([{ id: '1', text: 'Same headline' }]);

    expect(translateBatchViaBackground).toHaveBeenCalledTimes(1);
    expect(second.translations).toEqual([{ id: '1', text: '同一标题' }]);
    expect(second.fromCache).toBe(1);
    expect(translator.getCacheStats().lookups).toBe(2);
    expect(translator.getCacheStats().hits).toBeGreaterThanOrEqual(1);
  });

  it('emits cached translations before waiting for the network', async () => {
    translateBatchViaBackground.mockResolvedValueOnce([{ id: '0', text: '同一标题' }]);

    const { InPageTranslator } = await import('@/features/translate/in-page-translate');
    const timing = {
      record: vi.fn(),
      start: vi.fn(),
      end: vi.fn(),
    };
    const translator = new InPageTranslator(settings, 'zh-CN', timing as never);

    await translator.translate([{ id: '0', text: 'Same headline' }]);

    const api = Promise.withResolvers<Array<{ id: string; text: string }>>();
    translateBatchViaBackground.mockImplementationOnce(() => api.promise);

    const partials: Array<Array<{ id: string; text: string }>> = [];
    const pending = translator.translate(
      [
        { id: '0', text: 'Same headline' },
        { id: '1', text: 'New headline' },
      ],
      (items) => partials.push(items),
    );

    expect(partials).toEqual([[{ id: '0', text: '同一标题' }]]);

    api.resolve([{ id: '1', text: '新标题' }]);
    const result = await pending;

    expect(result.translations).toEqual([
      { id: '0', text: '同一标题' },
      { id: '1', text: '新标题' },
    ]);
    expect(result.fromCache).toBe(1);
    expect(result.fromApi).toBe(1);
  });

  it('skips the llm when the text is already the target language', async () => {
    const { InPageTranslator } = await import('@/features/translate/in-page-translate');
    const timing = {
      record: vi.fn(),
      start: vi.fn(),
      end: vi.fn(),
    };
    const translator = new InPageTranslator(settings, 'en', timing as never);

    const result = await translator.translate([
      { id: '0', text: 'Hello world', sourceLang: 'en-US' },
    ]);

    expect(translateBatchViaBackground).not.toHaveBeenCalled();
    expect(result.translations).toEqual([{ id: '0', text: 'Hello world' }]);
    expect(result.fromApi).toBe(0);
    expect(result.fromCache).toBe(0);
  });

  it('falls back to the page language when an item has no source language', async () => {
    const { InPageTranslator } = await import('@/features/translate/in-page-translate');
    const timing = {
      record: vi.fn(),
      start: vi.fn(),
      end: vi.fn(),
    };
    const translator = new InPageTranslator(settings, 'fr', timing as never, 'fr-FR');

    const result = await translator.translate([
      { id: '0', text: 'Bonjour le monde' },
    ]);

    expect(translateBatchViaBackground).not.toHaveBeenCalled();
    expect(result.translations).toEqual([{ id: '0', text: 'Bonjour le monde' }]);
    expect(result.fromApi).toBe(0);
  });

  it('only sends items that are not already the target language to the llm', async () => {
    translateBatchViaBackground.mockResolvedValue([{ id: '1', text: '你好' }]);

    const { InPageTranslator } = await import('@/features/translate/in-page-translate');
    const timing = {
      record: vi.fn(),
      start: vi.fn(),
      end: vi.fn(),
    };
    const translator = new InPageTranslator(settings, 'en', timing as never);

    const result = await translator.translate([
      { id: '0', text: 'Already English', sourceLang: 'en' },
      { id: '1', text: '你好', sourceLang: 'zh-CN' },
    ]);

    expect(translateBatchViaBackground).toHaveBeenCalledTimes(1);
    expect(translateBatchViaBackground).toHaveBeenCalledWith(
      settings,
      [{ id: '1', text: '你好', sourceLang: 'zh-CN' }],
      'en',
    );
    expect(result.translations).toEqual(expect.arrayContaining([
      { id: '0', text: 'Already English' },
      { id: '1', text: '你好' },
    ]));
    expect(result.fromApi).toBe(1);
  });
});
