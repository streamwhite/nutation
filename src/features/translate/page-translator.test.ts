import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ExtensionSettings } from '@/shared/settings';

const { collectTextNodes, collectTextNodesInChunks } = vi.hoisted(() => ({
  collectTextNodes: vi.fn(() => []),
  collectTextNodesInChunks: vi.fn().mockResolvedValue(0),
}));
const translateBatch = vi.hoisted(() => vi.fn());
const { observeMutations, observeVisibleElements } = vi.hoisted(() => ({
  observeMutations: vi.fn(() => ({ disconnect: vi.fn() })),
  observeVisibleElements: vi.fn(() => ({ disconnect: vi.fn() })),
}));

vi.mock('@/features/dom/collect-text', () => ({
  collectTextNodes,
  collectTextNodesInChunks,
}));

vi.mock('@/features/translate/in-page-translate', () => ({
  InPageTranslator: class {
    warmProvider = vi.fn();
    getCacheStats = () => ({ hits: 0, lookups: 0 });
    translate = translateBatch;
  },
}));

vi.mock('@/features/dom/observers', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/dom/observers')>();
  return {
    ...actual,
    observeMutations,
    observeVisibleElements,
  };
});

const settings: ExtensionSettings = {
  provider: 'openai',
  baseUrl: 'https://api.openai.com/v1',
  apiKey: 'test-key',
  allowChinaDataTransfer: false,
  model: 'test-model',
  targetLang: 'zh-CN',
  autoRecoverContentScript: true,
  translationMode: 'bulk',
  translateOnOpen: true,
  translateOnOpenRules: [],
  summaryPosition: 'right',
  summaryFontSizePx: 16,
  cacheMaxEntries: 1_000,
  copyIncludeTitle: true,
  copyIncludeDescription: true,
  copyIncludeLink: true,
  copySeparator: ':',
  uiLocale: 'auto',
  uiFontSizePx: 16,
};

afterEach(() => {
  document.body.innerHTML = '';
  document.documentElement.lang = '';
  collectTextNodes.mockClear();
  collectTextNodesInChunks.mockClear();
  collectTextNodesInChunks.mockResolvedValue(0);
  translateBatch.mockReset();
  observeMutations.mockClear();
  observeVisibleElements.mockClear();
});

describe('PageTranslator bulk collection', () => {
  it('starts with a viewport scan and moves the full scan off the initial pass', async () => {
    document.documentElement.lang = 'en';
    document.body.innerHTML = '<main><article><p>Page text</p></article></main>';
    const { PageTranslator } = await import('@/features/translate/page-translator');
    const translator = new PageTranslator();

    await translator.start('zh-CN', settings);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(collectTextNodes).toHaveBeenCalledWith(
      expect.any(Element),
      expect.objectContaining({ viewportMarginPx: 0 }),
    );
    expect(collectTextNodesInChunks).toHaveBeenCalledTimes(1);
    translator.stop();
  });

  it('does not rescan the page on every scroll event', async () => {
    document.documentElement.lang = 'en';
    document.body.innerHTML = '<main><article><p>Page text</p></article></main>';
    const { PageTranslator } = await import('@/features/translate/page-translator');
    const translator = new PageTranslator();

    await translator.start('zh-CN', settings);
    await new Promise((resolve) => setTimeout(resolve, 0));
    window.dispatchEvent(new Event('scroll'));
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(collectTextNodes).toHaveBeenCalledTimes(1);
    translator.stop();
  });

  it('fast-translates visible text, then sends the rest in a full-page batch', async () => {
    document.documentElement.lang = 'en';
    document.body.innerHTML = `
      <main><article>
        <p id="visible">Visible text</p>
        <p id="below-one">Below text one</p>
        <p id="below-two">Below text two</p>
      </article></main>
    `;
    const chunks = ['visible', 'below-one', 'below-two'].map((id) => {
      const node = document.getElementById(id)!.firstChild as Text;
      return { node, text: node.textContent ?? '' };
    });
    collectTextNodes.mockReturnValue([chunks[0]]);
    collectTextNodesInChunks.mockImplementation(async (_root, _options, onBatch) => {
      onBatch(chunks);
      return 1;
    });
    translateBatch.mockImplementation(async (batch, onPartial) => {
      const translations = batch.map((item) => ({ id: item.id, text: `译:${item.text}` }));
      onPartial(translations);
      return { translations, fromCache: 0, fromApi: batch.length };
    });

    const { PageTranslator } = await import('@/features/translate/page-translator');
    const translator = new PageTranslator();
    await translator.start('zh-CN', settings);
    await vi.waitFor(() => {
      expect(translator.getStatus().translatedCount).toBe(3);
    });

    expect(translateBatch.mock.calls.map(([batch]) => batch.length)).toEqual([1, 2]);
    expect(document.getElementById('below-two')?.textContent).toBe('译:Below text two');
    translator.stop();
  });
});
