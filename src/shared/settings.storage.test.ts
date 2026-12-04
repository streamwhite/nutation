import { describe, expect, it, vi, beforeEach } from 'vitest';
import { STORAGE_KEYS } from '@/shared/constants';

const storage = new Map<string, unknown>();

vi.mock('wxt/browser', () => ({
  browser: {
    storage: {
      local: {
        set: vi.fn(async (value: Record<string, unknown>) => {
          for (const [key, entry] of Object.entries(value)) {
            storage.set(key, entry);
          }
        }),
        get: vi.fn(async (key: string) => ({
          [key]: storage.get(key),
        })),
      },
    },
  },
}));

describe('saveSettings', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('persists settings to browser storage', async () => {
    const { saveSettings } = await import('@/shared/settings');
    const saved = await saveSettings({
      provider: 'openrouter',
      allowChinaDataTransfer: false,
      baseUrl: 'https://openrouter.ai/api/v1',
      apiKey: 'secret',
      model: 'deepseek/deepseek-v4-flash',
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
    });

    expect(saved.baseUrl).toBe('https://openrouter.ai/api/v1');
    expect(saved.model).toBe('deepseek/deepseek-v4-flash');
    expect(storage.get(STORAGE_KEYS.SETTINGS)).toMatchObject({
      provider: 'openrouter',
      baseUrl: 'https://openrouter.ai/api/v1',
    });
  });
});

describe('loadSettings model normalization', () => {
  beforeEach(() => {
    storage.clear();
  });

  it('persists stripped models/ prefix back to storage', async () => {
    storage.set(STORAGE_KEYS.SETTINGS, {
      provider: 'gemini',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
      apiKey: 'secret',
      model: 'models/gemini-2.5-flash-lite',
      targetLang: 'zh-CN',
    });

    const { loadSettings } = await import('@/shared/settings');
    const loaded = await loadSettings();

    expect(loaded.model).toBe('gemini-2.5-flash-lite');
    expect(storage.get(STORAGE_KEYS.SETTINGS)).toMatchObject({
      model: 'gemini-2.5-flash-lite',
    });
  });

  it('persists user-selected gemini model without rewriting to default', async () => {
    const { saveSettings } = await import('@/shared/settings');
    const saved = await saveSettings({
      provider: 'gemini',
      allowChinaDataTransfer: false,
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
      apiKey: 'secret',
      model: 'gemini-3.1-flash-lite',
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
    });

    expect(saved.model).toBe('gemini-3.1-flash-lite');
    expect(storage.get(STORAGE_KEYS.SETTINGS)).toMatchObject({
      model: 'gemini-3.1-flash-lite',
    });
  });
});

describe('parseSettings provider persistence', () => {
  it('keeps custom provider and base url together', async () => {
    const { parseSettings } = await import('@/shared/settings');
    const parsed = parseSettings({
      provider: 'custom',
      baseUrl: 'https://my-proxy.example/v1',
      model: 'my-model',
      apiKey: 'key',
      targetLang: 'en',
    });

    expect(parsed.provider).toBe('custom');
    expect(parsed.baseUrl).toBe('https://my-proxy.example/v1/chat/completions');
    expect(parsed.model).toBe('my-model');
  });
});
