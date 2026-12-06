import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BRAND_MARK_GEOMETRY,
  getOppositeBrandMarkState,
  resolveBrandMarkState,
  rotatePointSvg,
} from './brandMark';

test('resolveBrandMarkState starts in code state below 80px and folds into monogram at or past 80px', () => {
  assert.equal(
    resolveBrandMarkState({
      scrollY: 0,
      isHovered: false,
      isFocused: false,
      prefersReducedMotion: false,
    }),
    'code',
  );
  assert.equal(
    resolveBrandMarkState({
      scrollY: 79,
      isHovered: false,
      isFocused: false,
      prefersReducedMotion: false,
    }),
    'code',
  );
  assert.equal(
    resolveBrandMarkState({
      scrollY: 80,
      isHovered: false,
      isFocused: false,
      prefersReducedMotion: false,
    }),
    'monogram',
  );
  assert.equal(
    resolveBrandMarkState({
      scrollY: 320,
      isHovered: false,
      isFocused: false,
      prefersReducedMotion: false,
    }),
    'monogram',
  );
});

test('hover or keyboard focus temporarily toggles BrandMark to the opposite state', () => {
  assert.equal(
    resolveBrandMarkState({
      scrollY: 0,
      isHovered: true,
      isFocused: false,
      prefersReducedMotion: false,
    }),
    'monogram',
  );
  assert.equal(
    resolveBrandMarkState({
      scrollY: 20,
      isHovered: false,
      isFocused: true,
      prefersReducedMotion: false,
    }),
    'monogram',
  );
  assert.equal(
    resolveBrandMarkState({
      scrollY: 160,
      isHovered: true,
      isFocused: false,
      prefersReducedMotion: false,
    }),
    'code',
  );
  assert.equal(
    resolveBrandMarkState({
      scrollY: 160,
      isHovered: false,
      isFocused: true,
      prefersReducedMotion: false,
    }),
    'code',
  );
  assert.equal(getOppositeBrandMarkState('code'), 'monogram');
  assert.equal(getOppositeBrandMarkState('monogram'), 'code');
});

test('prefersReducedMotion always locks BrandMark to static monogram state', () => {
  assert.equal(
    resolveBrandMarkState({
      scrollY: 0,
      isHovered: false,
      isFocused: false,
      prefersReducedMotion: true,
    }),
    'monogram',
  );
  assert.equal(
    resolveBrandMarkState({
      scrollY: 0,
      isHovered: true,
      isFocused: true,
      prefersReducedMotion: true,
    }),
    'monogram',
  );
  assert.equal(
    resolveBrandMarkState({
      scrollY: 500,
      isHovered: true,
      isFocused: false,
      prefersReducedMotion: true,
    }),
    'monogram',
  );
});

test('Group 2 slash rotates counter-clockwise onto the exact shared A/V central diagonal seam', () => {
  const {
    monogramCenterA,
    monogramCenterSlash,
    monogramCenterV,
    centerY,
    halfWidth,
    halfHeight,
    slashMonogramAngleDeg,
  } = BRAND_MARK_GEOMETRY;

  // Shared diagonal endpoints in world coordinates:
  // Right leg of A: (monogramCenterA, centerY - halfHeight) -> (monogramCenterA + halfWidth, centerY + halfHeight)
  // Left leg of V:  (monogramCenterV - halfWidth, centerY - halfHeight) -> (monogramCenterV, centerY + halfHeight)
  assert.equal(monogramCenterA, monogramCenterV - halfWidth);
  assert.equal(monogramCenterA + halfWidth, monogramCenterV);

  const seamTopX = monogramCenterA;
  const seamTopY = centerY - halfHeight;
  const seamBottomX = monogramCenterV;
  const seamBottomY = centerY + halfHeight;

  // Slash '/' in local coordinates around (monogramCenterSlash, centerY):
  // bottom-left (-5, +10) to top-right (+5, -10)
  const rotatedTopRight = rotatePointSvg(5, -10, slashMonogramAngleDeg);
  const rotatedBottomLeft = rotatePointSvg(-5, 10, slashMonogramAngleDeg);

  assert.ok(
    Math.abs(monogramCenterSlash + rotatedTopRight.x - seamTopX) < 1e-9,
  );
  assert.ok(Math.abs(centerY + rotatedTopRight.y - seamTopY) < 1e-9);
  assert.ok(
    Math.abs(monogramCenterSlash + rotatedBottomLeft.x - seamBottomX) < 1e-9,
  );
  assert.ok(Math.abs(centerY + rotatedBottomLeft.y - seamBottomY) < 1e-9);

  // Confirm exact equal diagonal length between A/V legs and center slash
  const avLegLength = Math.hypot(halfWidth, halfHeight * 2);
  const slashLength = Math.hypot(10, 20);
  assert.equal(avLegLength, slashLength);
});
