import { describe, expect, it } from 'vitest';
import {
  SUMMARY_FONT_SIZE_OPTIONS_PX,
  resolveSummaryFontSizePx,
} from '@/shared/summary-font-size';

describe('resolveSummaryFontSizePx', () => {
  it('falls back when unset or invalid', () => {
    expect(resolveSummaryFontSizePx(undefined)).toBe(16);
    expect(resolveSummaryFontSizePx('abc')).toBe(16);
    expect(resolveSummaryFontSizePx(null)).toBe(16);
  });

  it('clamps to the allowed range', () => {
    expect(resolveSummaryFontSizePx('4')).toBe(12);
    expect(resolveSummaryFontSizePx('100')).toBe(28);
  });

  it('accepts any value in the option list', () => {
    for (const size of SUMMARY_FONT_SIZE_OPTIONS_PX) {
      expect(resolveSummaryFontSizePx(size)).toBe(size);
    }
  });
});
