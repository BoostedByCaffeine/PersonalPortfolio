import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_SHOWCASE_LAYOUT,
  DESIGN_EDITORIAL_LAYOUT_OPTIONS,
  ORIGINAL_SHOWCASE_LAYOUT,
  SELECTED_WORK_LAYOUT_OPTIONS,
  getShowcaseSpringTransition,
  mergeShowcaseLayoutConfig,
  stepCarouselIndex,
} from './showcaseLayout';

test('default and original showcase layout presets are distinct and valid', () => {
  assert.equal(DEFAULT_SHOWCASE_LAYOUT.selectedWorkLayout, 'miniature-carousel');
  assert.equal(DEFAULT_SHOWCASE_LAYOUT.designEditorialLayout, 'miniature-rail');
  assert.equal(ORIGINAL_SHOWCASE_LAYOUT.selectedWorkLayout, 'editorial-split');
  assert.equal(ORIGINAL_SHOWCASE_LAYOUT.designEditorialLayout, 'archival-grid');
  assert.equal(SELECTED_WORK_LAYOUT_OPTIONS.length, 4);
  assert.equal(DESIGN_EDITORIAL_LAYOUT_OPTIONS.length, 4);
});

test('mergeShowcaseLayoutConfig sanitizes invalid values and preserves valid overrides', () => {
  const merged = mergeShowcaseLayoutConfig({
    selectedWorkLayout: 'folio-stack',
    designEditorialLayout: 'bogus-layout',
    frameStyle: 'frameless-hairline',
    motionProfile: 'not-a-profile',
    showScreenStrip: false,
    showNavigationRail: 'yes',
  });

  assert.equal(merged.selectedWorkLayout, 'folio-stack');
  assert.equal(
    merged.designEditorialLayout,
    DEFAULT_SHOWCASE_LAYOUT.designEditorialLayout,
  );
  assert.equal(merged.frameStyle, 'frameless-hairline');
  assert.equal(merged.motionProfile, DEFAULT_SHOWCASE_LAYOUT.motionProfile);
  assert.equal(merged.showScreenStrip, false);
  assert.equal(merged.showNavigationRail, DEFAULT_SHOWCASE_LAYOUT.showNavigationRail);
});

test('mergeShowcaseLayoutConfig falls back cleanly for non-objects', () => {
  assert.deepEqual(mergeShowcaseLayoutConfig(null), DEFAULT_SHOWCASE_LAYOUT);
  assert.deepEqual(mergeShowcaseLayoutConfig('invalid'), DEFAULT_SHOWCASE_LAYOUT);
  assert.deepEqual(
    mergeShowcaseLayoutConfig(undefined, ORIGINAL_SHOWCASE_LAYOUT),
    ORIGINAL_SHOWCASE_LAYOUT,
  );
});

test('stepCarouselIndex supports circular wrap and bounded clamping', () => {
  assert.equal(stepCarouselIndex(0, -1, 4, true), 3);
  assert.equal(stepCarouselIndex(3, 1, 4, true), 0);
  assert.equal(stepCarouselIndex(1, 2, 4, true), 3);
  assert.equal(stepCarouselIndex(0, -1, 4, false), 0);
  assert.equal(stepCarouselIndex(3, 2, 4, false), 3);
  assert.equal(stepCarouselIndex(2, 1, 0, true), 0);
});

test('getShowcaseSpringTransition downgrades to instant duration on reduced motion', () => {
  assert.deepEqual(getShowcaseSpringTransition('fluid-spring', true), {
    duration: 0,
  });
  assert.deepEqual(getShowcaseSpringTransition('crisp-editorial', true), {
    duration: 0,
  });
  const spring = getShowcaseSpringTransition('fluid-spring', false) as {
    type?: string;
    stiffness?: number;
  };
  assert.equal(spring.type, 'spring');
  assert.equal(typeof spring.stiffness, 'number');
});
