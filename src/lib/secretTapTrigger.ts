export type SecretTapFeedbackMode = 'stealth' | 'tactile';

export interface SecretTapTriggerConfig {
  requiredTaps: number;
  windowMs: number;
  feedbackMode: SecretTapFeedbackMode;
}

export const DEFAULT_SECRET_TRIGGER_CONFIG: SecretTapTriggerConfig = {
  requiredTaps: 3,
  windowMs: 2000,
  feedbackMode: 'stealth',
};

export interface SecretTapWindowResult {
  readonly triggered: boolean;
  readonly step: number;
  readonly count: number;
  readonly nextTimestamps: readonly number[];
}

export interface SecretTapWindowOptions {
  readonly windowMs?: number;
  readonly requiredTaps?: number;
}

/**
 * Pure rolling-window tap tracker shared across all 3D hero secret triggers
 * (AquaFlask, Calibration Port, Coin Return, Brass Thermometer).
 */
export function advanceSecretTapWindow(
  timestampsMs: readonly number[],
  nowMs: number,
  options: SecretTapWindowOptions = {},
): SecretTapWindowResult {
  const safeWindow =
    typeof options.windowMs === 'number' &&
    Number.isFinite(options.windowMs) &&
    options.windowMs > 0
      ? Math.round(options.windowMs)
      : DEFAULT_SECRET_TRIGGER_CONFIG.windowMs;
  const safeRequired =
    typeof options.requiredTaps === 'number' &&
    Number.isFinite(options.requiredTaps) &&
    options.requiredTaps >= 1
      ? Math.floor(options.requiredTaps)
      : DEFAULT_SECRET_TRIGGER_CONFIG.requiredTaps;

  if (!Number.isFinite(nowMs)) {
    return { triggered: false, step: 0, count: 0, nextTimestamps: [] };
  }

  const cutoff = nowMs - safeWindow;
  const recent = timestampsMs.filter(
    (ts) => Number.isFinite(ts) && ts >= cutoff && ts <= nowMs,
  );
  recent.push(nowMs);

  if (recent.length >= safeRequired) {
    return {
      triggered: true,
      step: safeRequired,
      count: 0,
      nextTimestamps: [],
    };
  }

  return {
    triggered: false,
    step: recent.length,
    count: recent.length,
    nextTimestamps: recent,
  };
}

export interface CreateSecretTapTriggerOptions {
  requiredTaps?: number;
  windowMs?: number;
  feedbackMode?: SecretTapFeedbackMode;
  onStep?: (step: number, feedbackMode: SecretTapFeedbackMode) => void;
  onUnlock: () => void;
}

export interface SecretTapTriggerController {
  tap: (nowMs?: number) => { triggered: boolean; step: number };
  reset: () => void;
  updateConfig: (next: Partial<SecretTapTriggerConfig>) => void;
  getConfig: () => SecretTapTriggerConfig;
}

function clampRequiredTaps(value: unknown, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(1, Math.min(8, Math.floor(num)));
}

function clampWindowMs(value: unknown, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(400, Math.min(10000, Math.round(num)));
}

/**
 * Stateful hero-agnostic secret tap trigger controller.
 * Tracks tap timestamps within `windowMs`, emits progressive micro-feedback via `onStep`,
 * and fires `onUnlock` when `requiredTaps` is reached.
 */
export function createSecretTapTrigger(
  options: CreateSecretTapTriggerOptions,
): SecretTapTriggerController {
  let config: SecretTapTriggerConfig = {
    requiredTaps: clampRequiredTaps(
      options.requiredTaps,
      DEFAULT_SECRET_TRIGGER_CONFIG.requiredTaps,
    ),
    windowMs: clampWindowMs(
      options.windowMs,
      DEFAULT_SECRET_TRIGGER_CONFIG.windowMs,
    ),
    feedbackMode:
      options.feedbackMode === 'tactile' ? 'tactile' : 'stealth',
  };
  let timestamps: readonly number[] = [];

  return {
    tap(nowMs = Date.now()) {
      const result = advanceSecretTapWindow(timestamps, nowMs, {
        windowMs: config.windowMs,
        requiredTaps: config.requiredTaps,
      });
      timestamps = result.nextTimestamps;

      if (result.step > 0) {
        options.onStep?.(result.step, config.feedbackMode);
      }

      if (result.triggered) {
        options.onUnlock();
      }

      return {
        triggered: result.triggered,
        step: result.step,
      };
    },
    reset() {
      timestamps = [];
    },
    updateConfig(next) {
      config = {
        requiredTaps:
          next.requiredTaps !== undefined
            ? clampRequiredTaps(next.requiredTaps, config.requiredTaps)
            : config.requiredTaps,
        windowMs:
          next.windowMs !== undefined
            ? clampWindowMs(next.windowMs, config.windowMs)
            : config.windowMs,
        feedbackMode:
          next.feedbackMode === 'tactile' || next.feedbackMode === 'stealth'
            ? next.feedbackMode
            : config.feedbackMode,
      };
    },
    getConfig() {
      return { ...config };
    },
  };
}
