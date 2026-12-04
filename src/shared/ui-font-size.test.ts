import { describe, expect, it } from 'vitest';
import {
  DEFAULT_UI_FONT_SIZE_PX,
  MAX_UI_FONT_SIZE_PX,
  MIN_UI_FONT_SIZE_PX,
  UI_FONT_SIZE_OPTIONS_PX,
  resolveUiFontSizePx,
} from '@/shared/ui-font-size';

describe('resolveUiFontSizePx', () => {
  it('falls back to the default for missing or invalid values', () => {
    expect(resolveUiFontSizePx(undefined)).toBe(DEFAULT_UI_FONT_SIZE_PX);
    expect(resolveUiFontSizePx(null)).toBe(DEFAULT_UI_FONT_SIZE_PX);
    expect(resolveUiFontSizePx('')).toBe(DEFAULT_UI_FONT_SIZE_PX);
    expect(resolveUiFontSizePx('nope')).toBe(DEFAULT_UI_FONT_SIZE_PX);
    expect(resolveUiFontSizePx(Number.NaN)).toBe(DEFAULT_UI_FONT_SIZE_PX);
  });

  it('accepts numbers and numeric strings', () => {
    expect(resolveUiFontSizePx(18)).toBe(18);
    expect(resolveUiFontSizePx('20')).toBe(20);
    expect(resolveUiFontSizePx(17.6)).toBe(18);
  });

  it('clamps to the supported range', () => {
    expect(resolveUiFontSizePx(0)).toBe(MIN_UI_FONT_SIZE_PX);
    expect(resolveUiFontSizePx(999)).toBe(MAX_UI_FONT_SIZE_PX);
  });

  it('covers every integer size in the supported range', () => {
    expect(UI_FONT_SIZE_OPTIONS_PX[0]).toBe(MIN_UI_FONT_SIZE_PX);
    expect(UI_FONT_SIZE_OPTIONS_PX.at(-1)).toBe(MAX_UI_FONT_SIZE_PX);
    expect(UI_FONT_SIZE_OPTIONS_PX).toContain(DEFAULT_UI_FONT_SIZE_PX);
  });
});
