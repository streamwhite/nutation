export type ViewportPosition = 'above' | 'below' | 'near' | 'outside';

export function getViewportPosition(
  element: Element,
  marginPx: number,
): ViewportPosition {
  const rect = element.getBoundingClientRect();
  const viewportHeight = window.innerHeight || 0;
  const viewportWidth = window.innerWidth || 0;
  if (rect.top > viewportHeight + marginPx) {
    return 'below';
  }
  if (rect.bottom < -marginPx) {
    return 'above';
  }
  if (rect.right < -marginPx || rect.left > viewportWidth + marginPx) {
    return 'outside';
  }
  return 'near';
}
