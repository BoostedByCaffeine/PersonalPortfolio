export const AQUAFLASK_CLICK_WINDOW_MS = 4000;
export const AQUAFLASK_REQUIRED_CLICKS = 3;

export interface AquaFlaskTriggerResult {
  readonly triggered: boolean;
  readonly count: number;
  readonly nextTimestamps: readonly number[];
}

/**
 * Tracks silent clicks/taps on the 3D AquaFlask mesh inside a rolling 4000ms window.
 * On the 3rd click within the window, triggers the hidden AdminAuthModal and resets cleanly.
 */
export function advanceAquaFlaskClickWindow(
  timestampsMs: readonly number[],
  nowMs: number,
  windowMs = AQUAFLASK_CLICK_WINDOW_MS,
  requiredClicks = AQUAFLASK_REQUIRED_CLICKS,
): AquaFlaskTriggerResult {
  const safeWindow =
    Number.isFinite(windowMs) && windowMs > 0
      ? windowMs
      : AQUAFLASK_CLICK_WINDOW_MS;
  const safeRequired =
    Number.isFinite(requiredClicks) && requiredClicks >= 1
      ? Math.floor(requiredClicks)
      : AQUAFLASK_REQUIRED_CLICKS;

  if (!Number.isFinite(nowMs)) {
    return { triggered: false, count: 0, nextTimestamps: [] };
  }

  const cutoff = nowMs - safeWindow;
  const recent = timestampsMs.filter(
    (ts) => Number.isFinite(ts) && ts >= cutoff && ts <= nowMs,
  );
  recent.push(nowMs);

  if (recent.length >= safeRequired) {
    return {
      triggered: true,
      count: 0,
      nextTimestamps: [],
    };
  }

  return {
    triggered: false,
    count: recent.length,
    nextTimestamps: recent,
  };
}
