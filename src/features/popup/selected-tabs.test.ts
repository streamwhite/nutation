import { describe, expect, it } from 'vitest';
import {
  joinPageInfoTexts,
  normalizePopupTabs,
  partitionTranslatableTabs,
  summarizeMultiTabResults,
  toMultiTabResult,
} from '@/features/popup/selected-tabs';

describe('normalizePopupTabs', () => {
  it('keeps tabs with numeric ids', () => {
    expect(normalizePopupTabs([
      { id: 1, url: 'https://a.example' },
      { url: 'https://missing-id.example' },
      { id: 2 },
    ])).toEqual([
      { id: 1, url: 'https://a.example' },
      { id: 2, url: '' },
    ]);
  });
});

describe('partitionTranslatableTabs', () => {
  it('splits restricted browser pages from website tabs', () => {
    const result = partitionTranslatableTabs([
      { id: 1, url: 'https://news.example' },
      { id: 2, url: 'chrome://extensions/' },
      { id: 3, url: 'https://docs.example' },
    ]);
    expect(result.translatable.map((tab) => tab.id)).toEqual([1, 3]);
    expect(result.restricted.map((tab) => tab.id)).toEqual([2]);
  });
});

describe('summarizeMultiTabResults', () => {
  it('reports started and failed counts', () => {
    const summary = summarizeMultiTabResults([
      { ok: true, tabId: 1 },
      { ok: false, tabId: 2, error: 'Content script unavailable' },
      { ok: true, tabId: 3 },
    ]);
    expect(summary.started).toBe(2);
    expect(summary.failed).toBe(1);
    expect(summary.firstError).toBe('Content script unavailable');
    expect(summary.firstFailedTabId).toBe(2);
  });
});

describe('toMultiTabResult', () => {
  it('treats a content-script failure response as a failed tab', () => {
    expect(toMultiTabResult({
      ok: true,
      tabId: 7,
      value: { ok: false, error: 'Top frame only' },
    })).toEqual({ ok: false, tabId: 7, error: 'Top frame only' });
  });

  it('keeps successful responses as started tabs', () => {
    expect(toMultiTabResult({ ok: true, tabId: 7, value: { ok: true } }))
      .toEqual({ ok: true, tabId: 7 });
  });

  it('passes transport errors through', () => {
    expect(toMultiTabResult({ ok: false, tabId: 7, error: 'No frames' }))
      .toEqual({ ok: false, tabId: 7, error: 'No frames' });
  });
});

describe('joinPageInfoTexts', () => {
  it('joins non-empty page info blocks with a blank line', () => {
    expect(joinPageInfoTexts([' Title: link ', '', 'Other page']))
      .toBe('Title: link\n\nOther page');
  });
});
