export const DEFAULT_PANEL_WIDTH = 340;
export const MIN_PANEL_WIDTH = 240;
export const MAX_PANEL_WIDTH = 600;

export function clampPanelWidth(width, min = MIN_PANEL_WIDTH, max = MAX_PANEL_WIDTH) {
  if (!Number.isFinite(width)) return DEFAULT_PANEL_WIDTH;
  return Math.min(Math.max(width, min), max);
}

export function computeResizedWidth({
  startX,
  startWidth,
  currentX,
  min = MIN_PANEL_WIDTH,
  max = MAX_PANEL_WIDTH,
}) {
  const delta = currentX - startX;
  return clampPanelWidth(startWidth + delta, min, max);
}
