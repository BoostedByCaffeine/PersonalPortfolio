export const AVATAR_WACKY_DURATION_MS = 750;
export const AVATAR_MAX_GAZE_X = 14.5;
export const AVATAR_MAX_GAZE_Y = 8.5;
export const AVATAR_MAX_TILT_DEG = 6.5;

export interface GazeOffset {
  dx: number;
  dy: number;
}

export interface HeadTiltAngles {
  rotateX: number;
  rotateY: number;
}

/**
 * Computes clamped eyeball gaze offset in 0..1000 SVG viewBox coordinates
 * from a global pointer position relative to the portrait center.
 * Uses smooth radial saturation (tanh-like curve) so distant cursor positions
 * still feel natural without harsh edge snapping.
 */
export function computeEyeGazeOffset(
  pointerX: number,
  pointerY: number,
  originX: number,
  originY: number,
  reachPx = 280,
  maxX = AVATAR_MAX_GAZE_X,
  maxY = AVATAR_MAX_GAZE_Y,
): GazeOffset {
  if (
    !Number.isFinite(pointerX) ||
    !Number.isFinite(pointerY) ||
    !Number.isFinite(originX) ||
    !Number.isFinite(originY) ||
    reachPx <= 0
  ) {
    return { dx: 0, dy: 0 };
  }

  const rawDx = pointerX - originX;
  const rawDy = pointerY - originY;
  const dist = Math.hypot(rawDx, rawDy);
  if (dist < 0.001) {
    return { dx: 0, dy: 0 };
  }

  // Smooth magnitude saturation [0..1)
  const magnitude = Math.tanh(dist / reachPx);
  const unitX = rawDx / dist;
  const unitY = rawDy / dist;

  return {
    dx: Math.max(-maxX, Math.min(maxX, unitX * magnitude * maxX)),
    dy: Math.max(-maxY, Math.min(maxY, unitY * magnitude * maxY)),
  };
}

/**
 * Computes subtle 3D card/head tilt angles (degrees) from local normalized pointer
 * coordinates `normX, normY` in [-1, 1] over the avatar card.
 */
export function computeHeadTilt(
  normX: number,
  normY: number,
  maxDeg = AVATAR_MAX_TILT_DEG,
): HeadTiltAngles {
  if (!Number.isFinite(normX) || !Number.isFinite(normY) || maxDeg <= 0) {
    return { rotateX: 0, rotateY: 0 };
  }
  const cx = Math.max(-1, Math.min(1, normX));
  const cy = Math.max(-1, Math.min(1, normY));
  return {
    rotateX: cy === 0 ? 0 : -cy * maxDeg,
    rotateY: cx === 0 ? 0 : cx * maxDeg,
  };
}

/**
 * Computes the next natural blink delay (ms) given a uniform random value in [0, 1).
 */
export function getNextBlinkDelayMs(random01: number): number {
  const clamped = Math.max(0, Math.min(0.9999, Number.isFinite(random01) ? random01 : 0.5));
  return Math.round(3100 + clamped * 3300);
}
