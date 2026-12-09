export type MobileCameraState = 'mobile-overview' | 'mobile-crt-focus';

export const DESKTOP_CAMERA_FOV = 36;
export const MOBILE_OVERVIEW_FOV = 48;
export const MOBILE_CRT_FOCUS_FOV = 36;

export const MOBILE_YAW_MAX_DEG = 28;
export const MOBILE_YAW_MAX_RAD = (MOBILE_YAW_MAX_DEG * Math.PI) / 180;
export const MOBILE_CAMERA_TRANSITION_SEC = 0.55;

export interface CameraVec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface MobileCameraPose {
  readonly position: CameraVec3;
  readonly target: CameraVec3;
  readonly fov: number;
  readonly yawRad: number;
}

export const MOBILE_OVERVIEW_TARGET: CameraVec3 = {
  x: 0.02,
  y: 0.94,
  z: -0.18,
};

/**
 * Cubic ease-out curve for the 550ms mobile overview <-> CRT focus camera glide.
 */
export function easeOutCubic(t: number): number {
  if (!Number.isFinite(t)) return 0;
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3);
}

/**
 * Clamps horizontal mobile overview orbit yaw strictly within ±28°.
 */
export function clampMobileOverviewYaw(yawRad: number): number {
  if (!Number.isFinite(yawRad)) return 0;
  return Math.max(-MOBILE_YAW_MAX_RAD, Math.min(MOBILE_YAW_MAX_RAD, yawRad));
}

/**
 * Computes an aspect-fitted portrait/mobile full-desk overview camera pose at
 * FOV 48° so the CRT monitor, architect lamp, keyboard, Usagi figure, floppy
 * racks, and wall posters all remain cleanly framed across mobile viewports.
 */
export function computeMobileOverviewPose(
  aspect: number,
  yawRad = 0,
): MobileCameraPose {
  const safeAspect =
    Number.isFinite(aspect) && aspect > 0
      ? Math.max(0.55, Math.min(2.2, aspect))
      : 0.95;
  const clampedYaw = clampMobileOverviewYaw(yawRad);

  const halfFovRad = ((MOBILE_OVERVIEW_FOV * Math.PI) / 180) / 2;
  const halfTanV = Math.tan(halfFovRad);
  const halfTanH = halfTanV * safeAspect;

  // Frame full desk width (arcade floppy case on left through architect lamp on right)
  // plus wall poster gallery above the desk across portrait & landscape mobile ratios.
  const horizontalDist = 2.18 / halfTanH;
  const verticalDist = 1.62 / halfTanV;
  const distance = Math.max(
    3.85,
    Math.min(6.4, Math.max(horizontalDist, verticalDist)),
  );

  return {
    position: {
      x: MOBILE_OVERVIEW_TARGET.x + Math.sin(clampedYaw) * distance,
      y: MOBILE_OVERVIEW_TARGET.y + 0.56,
      z: MOBILE_OVERVIEW_TARGET.z + Math.cos(clampedYaw) * distance,
    },
    target: MOBILE_OVERVIEW_TARGET,
    fov: MOBILE_OVERVIEW_FOV,
    yawRad: clampedYaw,
  };
}
