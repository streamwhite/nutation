export const DEFAULT_SUMMARY_FONT_SIZE_PX = 16;
export const MIN_SUMMARY_FONT_SIZE_PX = 12;
export const MAX_SUMMARY_FONT_SIZE_PX = 28;
export const SUMMARY_FONT_SIZE_STEP_PX = 2;

export const SUMMARY_FONT_SIZE_OPTIONS_PX: readonly number[] = Array.from(
  {
    length: (MAX_SUMMARY_FONT_SIZE_PX - MIN_SUMMARY_FONT_SIZE_PX)
      / SUMMARY_FONT_SIZE_STEP_PX + 1,
  },
  (_, index) => MIN_SUMMARY_FONT_SIZE_PX + index * SUMMARY_FONT_SIZE_STEP_PX,
);

function clampSummaryFontSizePx(px: number): number {
  return Math.min(
    MAX_SUMMARY_FONT_SIZE_PX,
    Math.max(MIN_SUMMARY_FONT_SIZE_PX, Math.round(px)),
  );
}

export function resolveSummaryFontSizePx(
  value: unknown,
  fallback = DEFAULT_SUMMARY_FONT_SIZE_PX,
): number {
  const parsed = typeof value === 'string' && value.trim() !== ''
    ? Number(value)
    : value;
  const fallbackPx = Number.isFinite(fallback)
    ? fallback
    : DEFAULT_SUMMARY_FONT_SIZE_PX;

  if (typeof parsed !== 'number' || !Number.isFinite(parsed)) {
    return clampSummaryFontSizePx(fallbackPx);
  }
  return clampSummaryFontSizePx(parsed);
}
