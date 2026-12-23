import { advanceSecretTapWindow } from './secretTapTrigger';

export const AQUAFLASK_CLICK_WINDOW_MS = 4000;
export const AQUAFLASK_REQUIRED_CLICKS = 3;

export interface AquaFlaskTriggerResult {
  readonly triggered: boolean;
  readonly count: number;
  readonly nextTimestamps: readonly number[];
}

/**
 * Thin backward-compatible wrapper around `advanceSecretTapWindow` for the
 * classic workbench 3D AquaFlask trigger.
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

  const result = advanceSecretTapWindow(timestampsMs, nowMs, {
    windowMs: safeWindow,
    requiredTaps: safeRequired,
  });

  return {
    triggered: result.triggered,
    count: result.count,
    nextTimestamps: result.nextTimestamps,
  };
}
