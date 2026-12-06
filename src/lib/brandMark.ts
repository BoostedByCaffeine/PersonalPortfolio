export type BrandMarkState = 'code' | 'monogram';

export interface BrandMarkStateInput {
  scrollY: number;
  isHovered: boolean;
  isFocused: boolean;
  prefersReducedMotion: boolean;
  scrollThreshold?: number;
}

/**
 * Exact shared Euclidean geometry on viewBox="0 0 88 32".
 *
 * Upright A (center x=39, y=16) and upright V (center x=49, y=16) each span
 * 20x20 units (half-width 10, half-height 10) so their shared central diagonal
 * runs from (39, 6) to (49, 26), centered at (44, 16).
 *
 * Because dx/dy = 10/20 = 1/2, rotating the center slash `/` by
 * -2 * atan(1/2) = -atan(4/3) = -53.13010235deg (exact 3-4-5 cosine 0.6,
 * sine -0.8) maps its endpoints directly onto (39, 6) and (49, 26).
 */
export const BRAND_MARK_GEOMETRY = {
  viewBox: '0 0 88 32',
  width: 88,
  height: 32,
  centerY: 16,
  halfWidth: 10,
  halfHeight: 10,
  monogramCenterA: 39,
  monogramCenterSlash: 44,
  monogramCenterV: 49,
  codeOffsetX: 20,
  slashMonogramAngleDeg: -((Math.atan2(4, 3) * 180) / Math.PI),
  scrollThresholdPx: 80,
} as const;

export function getOppositeBrandMarkState(
  state: BrandMarkState,
): BrandMarkState {
  return state === 'code' ? 'monogram' : 'code';
}

/**
 * Pure state machine for the sticky navbar BrandMark:
 * - Reduced motion: always displays static 'monogram' (AV).
 * - Default scroll behavior: 'code' (< / >) when scrollY < 80, 'monogram' (AV) when scrolled >= 80.
 * - Hover or keyboard focus temporarily toggles to the opposite state.
 */
export function resolveBrandMarkState({
  scrollY,
  isHovered,
  isFocused,
  prefersReducedMotion,
  scrollThreshold = BRAND_MARK_GEOMETRY.scrollThresholdPx,
}: BrandMarkStateInput): BrandMarkState {
  if (prefersReducedMotion) {
    return 'monogram';
  }

  const baseState: BrandMarkState =
    scrollY >= scrollThreshold ? 'monogram' : 'code';

  return isHovered || isFocused
    ? getOppositeBrandMarkState(baseState)
    : baseState;
}

/**
 * Rotates a 2D point around (0, 0) in SVG (y-down) coordinates by angleDeg.
 */
export function rotatePointSvg(
  x: number,
  y: number,
  angleDeg: number,
): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: x * cos - y * sin,
    y: x * sin + y * cos,
  };
}
