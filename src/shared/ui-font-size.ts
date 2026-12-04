export const DEFAULT_UI_FONT_SIZE_PX = 16;
export const MIN_UI_FONT_SIZE_PX = 12;
export const MAX_UI_FONT_SIZE_PX = 24;
export const UI_FONT_SIZE_STEP_PX = 1;

export const UI_FONT_SIZE_OPTIONS_PX: readonly number[] = Array.from(
  { length: (MAX_UI_FONT_SIZE_PX - MIN_UI_FONT_SIZE_PX) / UI_FONT_SIZE_STEP_PX + 1 },
  (_, index) => MIN_UI_FONT_SIZE_PX + index * UI_FONT_SIZE_STEP_PX,
);

function clampUiFontSizePx(px: number): number {
  return Math.min(MAX_UI_FONT_SIZE_PX, Math.max(MIN_UI_FONT_SIZE_PX, Math.round(px)));
}

export function resolveUiFontSizePx(
  value: unknown,
  fallback = DEFAULT_UI_FONT_SIZE_PX,
): number {
  const parsed = typeof value === 'string' && value.trim() !== ''
    ? Number(value)
    : value;
  const fallbackPx = Number.isFinite(fallback) ? fallback : DEFAULT_UI_FONT_SIZE_PX;

  if (typeof parsed !== 'number' || !Number.isFinite(parsed)) {
    return clampUiFontSizePx(fallbackPx);
  }
  return clampUiFontSizePx(parsed);
}

export function applyUiFontSize(px: number): void {
  const resolved = resolveUiFontSizePx(px);
  document.documentElement.style.fontSize = `${resolved}px`;
}
