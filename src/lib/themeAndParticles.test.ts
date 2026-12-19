import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createPresetParticleField,
  resolveShapesForPreset,
} from './particles';
import {
  buildThemeCssOverrides,
  computeContrastRatio,
  mergeThemeAndParticlesConfig,
  PARTICLE_PRESET_OPTIONS,
  SITE_THEME_PRESETS,
} from './themeAndParticles';

test('all 6 particle presets build deterministic fields within density bounds', () => {
  assert.equal(PARTICLE_PRESET_OPTIONS.length, 6);
  for (const preset of PARTICLE_PRESET_OPTIONS) {
    const cfg = mergeThemeAndParticlesConfig({
      particles: {
        preset: preset.id,
        density: 24,
        customShapes: ['cube', 'glyph'],
      },
    });
    const field = createPresetParticleField(cfg.particles, false, 42);
    assert.equal(field.length, 24);
    assert.ok(resolveShapesForPreset(preset.id, cfg.particles.customShapes).length > 0);
  }
});

test('mergeThemeAndParticlesConfig clamps unsafe numbers and rejects invalid hex colors', () => {
  const merged = mergeThemeAndParticlesConfig({
    theme: {
      preset: 'invalid-preset',
      customAccentHex: 'url(javascript:alert(1))',
    },
    particles: {
      density: 999,
      speed: -5,
      opacity: 9,
      palette: {
        mode: 'custom',
        accentColor: 'not-a-hex',
      },
    },
  });
  assert.equal(merged.theme.preset, 'monochrome');
  assert.equal(merged.theme.customAccentHex, null);
  assert.equal(merged.particles.density, 80);
  assert.equal(merged.particles.speed, 0.2);
  assert.equal(merged.particles.opacity, 0.65);
  assert.equal(merged.particles.palette.accentColor, '#3B82F6');
});

test('curated theme presets pass WCAG AA (>=4.5:1) ink contrast in light & dark modes', () => {
  for (const preset of Object.values(SITE_THEME_PRESETS)) {
    assert.ok(
      computeContrastRatio(preset.light.ink, preset.light.bg) >= 4.5,
      `${preset.id} light failed AA`,
    );
    assert.ok(
      computeContrastRatio(preset.dark.ink, preset.dark.bg) >= 4.5,
      `${preset.id} dark failed AA`,
    );
  }
});

test('buildThemeCssOverrides emits strictly validated :root and html.dark CSS vars', () => {
  const cfg = mergeThemeAndParticlesConfig({
    theme: { preset: 'amber-braun', darkVariant: 'midnight-navy' },
  });
  const css = buildThemeCssOverrides(cfg.theme);
  assert.ok(css.includes(':root{--av-bg:#F5F4F0;'));
  assert.ok(css.includes('html.dark{--av-bg:#070B14;'));
  assert.ok(!css.includes('javascript:'));
});
