import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeThemeRippleGeometry,
  FROST_BURST_PARTICLES,
  getToggledTheme,
  parseStoredTheme,
  resolveInitialTheme,
} from './theme';

test('parseStoredTheme accepts only light or dark values', () => {
  assert.equal(parseStoredTheme('light'), 'light');
  assert.equal(parseStoredTheme('dark'), 'dark');
  assert.equal(parseStoredTheme('auto'), null);
  assert.equal(parseStoredTheme(null), null);
});

test('resolveInitialTheme prioritizes valid stored preference over system setting', () => {
  assert.equal(resolveInitialTheme('dark', false), 'dark');
  assert.equal(resolveInitialTheme('light', true), 'light');
  assert.equal(resolveInitialTheme(null, true), 'dark');
  assert.equal(resolveInitialTheme(undefined, false), 'light');
});

test('getToggledTheme switches cleanly between light and dark', () => {
  assert.equal(getToggledTheme('light'), 'dark');
  assert.equal(getToggledTheme('dark'), 'light');
});

test('computeThemeRippleGeometry centers on switch button and covers farthest viewport corner', () => {
  const geom = computeThemeRippleGeometry(
    { left: 1000, top: 16, width: 32, height: 28 },
    1280,
    720,
  );
  assert.equal(geom.x, 1016);
  assert.equal(geom.y, 30);
  // Farthest corner from (1016, 30) in 1280x720 is bottom-left (0, 720)
  assert.ok(Math.abs(geom.endRadius - Math.hypot(1016, 690)) < 1e-6);
});

test('FROST_BURST_PARTICLES defines 6-8 outward monochrome pixel-snowflake vectors', () => {
  assert.ok(
    FROST_BURST_PARTICLES.length >= 6 && FROST_BURST_PARTICLES.length <= 8,
  );
  for (const p of FROST_BURST_PARTICLES) {
    assert.ok(Math.hypot(p.dx, p.dy) >= 16);
    assert.ok(p.size >= 3 && p.size <= 6);
    assert.ok(Number.isFinite(p.delayMs) && p.delayMs >= 0);
  }
});
