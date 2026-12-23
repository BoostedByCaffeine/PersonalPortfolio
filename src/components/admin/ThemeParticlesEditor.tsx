'use client';

import { ChevronDown, ChevronRight, Loader2, Palette, Save, Sparkles } from 'lucide-react';
import { useCallback, useState } from 'react';
import type { CmsProfileData } from '../../lib/cmsTypes';
import {
  DEFAULT_THEME_AND_PARTICLES_CONFIG,
  PARTICLE_PRESET_OPTIONS,
  SITE_THEME_PRESETS,
  DARK_SURFACE_VARIANTS,
  CUSTOM_MIX_SHAPE_OPTIONS,
  computeContrastRatio,
  resolveEffectiveThemePalettes,
  type CmsThemeAndParticlesConfig,
  type CustomMixShapeKey,
  type DarkSurfaceVariantId,
  type DefaultThemePolicy,
  type ParticleCursorMode,
  type ParticleMotionMode,
  type ParticlePresetId,
  type SiteThemePresetId,
  type ThemeTokenPalette,
} from '../../lib/themeAndParticles';
import type {
  AmbientPackMode,
  CmsAtmosphereExperienceConfig,
  ScanlineScopeMode,
  SurfaceMaterialMode,
  TypeScaleMode,
  TypographyPairMode,
} from '../../lib/siteExperience';
import GeometricParticlesBackdrop from '../GeometricParticlesBackdrop';
import {
  ADMIN_INPUT_CLASS,
  ADMIN_PRIMARY_BTN_CLASS,
  ADMIN_SECONDARY_BTN_CLASS,
  AdminAnimatedNotice,
  AdminElevatedCard,
} from './AdminMotionPrimitives';

interface ThemeParticlesEditorProps {
  profile: CmsProfileData;
  supabaseConfigured: boolean;
  onProfileSaved: (updated: CmsProfileData) => void;
  onAuthExpired: () => void;
}

export default function ThemeParticlesEditor({
  profile,
  supabaseConfigured,
  onProfileSaved,
  onAuthExpired,
}: ThemeParticlesEditorProps) {
  const [draft, setDraft] = useState<CmsThemeAndParticlesConfig>(() =>
    structuredClone(profile.themeAndParticles),
  );
  const [atmosphere, setAtmosphere] = useState<CmsAtmosphereExperienceConfig>(() =>
    structuredClone(profile.siteControls.atmosphere),
  );
  const [saving, setSaving] = useState(false);
  const [showAdvancedHex, setShowAdvancedHex] = useState(() => draft.theme.useCustomTokens);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const effective = resolveEffectiveThemePalettes(draft.theme);
  const lightContrast = computeContrastRatio(effective.light.ink, effective.light.bg);
  const darkContrast = computeContrastRatio(effective.dark.ink, effective.dark.bg);

  const toggleCustomShape = useCallback((shape: CustomMixShapeKey) => {
    setDraft((prev) => {
      const exists = prev.particles.customShapes.includes(shape);
      const next = exists
        ? prev.particles.customShapes.filter((s) => s !== shape)
        : [...prev.particles.customShapes, shape];
      if (next.length === 0) return prev;
      return {
        ...prev,
        particles: { ...prev.particles, customShapes: next },
      };
    });
  }, []);

  const handleSave = useCallback(async () => {
    if (saving || !supabaseConfigured) return;
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch('/api/admin/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          themeAndParticles: draft,
          siteControls: { atmosphere },
        }),
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        profile?: CmsProfileData;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.profile) {
        setError(data.error ?? 'Could not save theme & particle settings.');
        return;
      }
      onProfileSaved(data.profile);
      setNotice('Theme scheme & particle backdrop published live.');
    } catch {
      setError('Network error while saving theme & particles.');
    } finally {
      setSaving(false);
    }
  }, [atmosphere, draft, onAuthExpired, onProfileSaved, saving, supabaseConfigured]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-900/10 pb-5 dark:border-white/10">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
            ATMOSPHERE // THEME &amp; BACKDROP
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-normal tracking-tight text-[#09090B] dark:text-[#FAFAFA]">
            Particles &amp; Color Schemes
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setDraft(structuredClone(DEFAULT_THEME_AND_PARTICLES_CONFIG))
            }
            className={ADMIN_SECONDARY_BTN_CLASS}
          >
            Reset
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !supabaseConfigured}
            className={ADMIN_PRIMARY_BTN_CLASS}
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>{saving ? 'Saving...' : 'Save Theme & Particles'}</span>
          </button>
        </div>
      </div>

      <AdminAnimatedNotice variant="status" message={notice} onDismiss={() => setNotice(null)} />
      <AdminAnimatedNotice variant="error" message={error} onDismiss={() => setError(null)} />

      {/* Live Particle Preview */}
      <AdminElevatedCard className="overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-zinc-900/10 px-5 py-3 dark:border-white/10">
          <span className="inline-flex items-center gap-2 font-mono text-xs font-medium text-[#09090B] dark:text-white">
            <Sparkles className="h-3.5 w-3.5" />
            Live Backdrop Preview (move cursor inside)
          </span>
          <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
            <input
              type="checkbox"
              checked={draft.particles.enabled}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  particles: { ...prev.particles, enabled: e.target.checked },
                }))
              }
              className="accent-[#09090B] dark:accent-white"
            />
            <span>Enabled</span>
          </label>
        </div>
        <div className="relative h-56 w-full bg-[var(--av-bg)] dark:bg-[#09090B]">
          <GeometricParticlesBackdrop
            config={draft.particles}
            previewMode
          />
          <div className="pointer-events-none absolute right-3 bottom-3 rounded-full border border-zinc-900/15 bg-white/85 px-2.5 py-0.5 font-mono text-[10px] text-[#18181B] dark:border-white/15 dark:bg-black/70 dark:text-[#FAFAFA]">
            {draft.particles.preset} · {draft.particles.motionMode} · {draft.particles.cursorMode}
          </div>
        </div>
      </AdminElevatedCard>

      {/* 6 Particle Presets */}
      <AdminElevatedCard className="space-y-5 p-5">
        <p className="font-mono text-xs font-medium text-[#09090B] dark:text-white">
          01 // Floating Particle Presets
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PARTICLE_PRESET_OPTIONS.map((opt) => {
            const active = draft.particles.preset === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    particles: {
                      ...prev.particles,
                      preset: opt.id as ParticlePresetId,
                    },
                  }))
                }
                className={`cursor-pointer rounded-xl border p-3.5 text-left transition-all ${
                  active
                    ? 'border-[#09090B] bg-[#09090B] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                    : 'border-zinc-900/10 bg-[#F4F3EF]/60 text-[#18181B] hover:border-zinc-900/30 dark:border-white/10 dark:bg-[#0D0D11] dark:text-[#E4E4E7]'
                }`}
              >
                <p className="font-mono text-xs font-semibold">{opt.label}</p>
                <p
                  className={`mt-1 text-[11px] leading-snug ${
                    active ? 'opacity-80' : 'text-[#52525B] dark:text-[#A1A1AA]'
                  }`}
                >
                  {opt.description}
                </p>
              </button>
            );
          })}
        </div>

        {draft.particles.preset === 'custom-mix' ? (
          <div className="flex flex-wrap gap-2 border-t border-zinc-900/10 pt-4 dark:border-white/10">
            {CUSTOM_MIX_SHAPE_OPTIONS.map((s) => {
              const selected = draft.particles.customShapes.includes(s.key);
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => toggleCustomShape(s.key)}
                  className={`cursor-pointer rounded-full border px-3 py-1 font-mono text-[11px] ${
                    selected
                      ? 'border-[#09090B] bg-[#09090B] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                      : 'border-zinc-900/15 text-[#52525B] dark:border-white/15 dark:text-[#A1A1AA]'
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Physics & Motion Sliders */}
        <div className="grid grid-cols-1 gap-4 border-t border-zinc-900/10 pt-4 sm:grid-cols-2 lg:grid-cols-3 dark:border-white/10">
          <div>
            <label className="font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
              Motion Style
            </label>
            <select
              value={draft.particles.motionMode}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  particles: {
                    ...prev.particles,
                    motionMode: e.target.value as ParticleMotionMode,
                  },
                }))
              }
              className={`${ADMIN_INPUT_CLASS} mt-1.5`}
            >
              <option value="float">Gentle Float</option>
              <option value="orbit">Orbital Drift</option>
              <option value="rise">Rising Stream</option>
              <option value="wave">Harmonic Wave</option>
            </select>
          </div>

          <div>
            <label className="font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
              Cursor Reaction
            </label>
            <select
              value={draft.particles.cursorMode}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  particles: {
                    ...prev.particles,
                    cursorMode: e.target.value as ParticleCursorMode,
                  },
                }))
              }
              className={`${ADMIN_INPUT_CLASS} mt-1.5`}
            >
              <option value="repel">Repel</option>
              <option value="attract">Attract</option>
              <option value="swirl">Swirl Vortex</option>
              <option value="off">Off</option>
            </select>
          </div>

          <div>
            <label className="flex justify-between font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
              <span>Density</span>
              <span>{draft.particles.density}</span>
            </label>
            <input
              type="range"
              min={8}
              max={80}
              value={draft.particles.density}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  particles: {
                    ...prev.particles,
                    density: Number(e.target.value),
                  },
                }))
              }
              className="mt-3 w-full accent-[#09090B] dark:accent-white"
            />
          </div>

          <div>
            <label className="flex justify-between font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
              <span>Speed</span>
              <span>{draft.particles.speed}x</span>
            </label>
            <input
              type="range"
              min={0.2}
              max={2.5}
              step={0.1}
              value={draft.particles.speed}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  particles: {
                    ...prev.particles,
                    speed: Number(e.target.value),
                  },
                }))
              }
              className="mt-3 w-full accent-[#09090B] dark:accent-white"
            />
          </div>

          <div>
            <label className="flex justify-between font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
              <span>Scale</span>
              <span>{draft.particles.scale}x</span>
            </label>
            <input
              type="range"
              min={0.5}
              max={1.8}
              step={0.1}
              value={draft.particles.scale}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  particles: {
                    ...prev.particles,
                    scale: Number(e.target.value),
                  },
                }))
              }
              className="mt-3 w-full accent-[#09090B] dark:accent-white"
            />
          </div>

          <div>
            <label className="flex justify-between font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
              <span>Opacity</span>
              <span>{Math.round(draft.particles.opacity * 100)}%</span>
            </label>
            <input
              type="range"
              min={0.05}
              max={0.65}
              step={0.02}
              value={draft.particles.opacity}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  particles: {
                    ...prev.particles,
                    opacity: Number(e.target.value),
                  },
                }))
              }
              className="mt-3 w-full accent-[#09090B] dark:accent-white"
            />
          </div>
        </div>

        {/* Particle Colors */}
        <div className="space-y-3 border-t border-zinc-900/10 pt-4 dark:border-white/10">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
              Particle Color Palette
            </span>
            <select
              value={draft.particles.palette.mode}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  particles: {
                    ...prev.particles,
                    palette: {
                      ...prev.particles.palette,
                      mode: e.target.value === 'custom' ? 'custom' : 'theme-auto',
                    },
                  },
                }))
              }
              className={`${ADMIN_INPUT_CLASS} h-8 w-40`}
            >
              <option value="theme-auto">Auto Monochrome</option>
              <option value="custom">Custom Colors</option>
            </select>
          </div>
          {draft.particles.palette.mode === 'custom' ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(
                [
                  ['primaryLight', 'Light Mode'],
                  ['primaryDark', 'Dark Mode'],
                  ['secondaryColor', 'Secondary'],
                  ['accentColor', 'Accent'],
                ] as const
              ).map(([field, label]) => (
                <label
                  key={field}
                  className="flex items-center gap-2 rounded-xl border border-zinc-900/10 bg-[#F4F3EF]/60 p-2.5 dark:border-white/10 dark:bg-[#0D0D11]"
                >
                  <input
                    type="color"
                    value={draft.particles.palette[field]}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        particles: {
                          ...prev.particles,
                          palette: {
                            ...prev.particles.palette,
                            [field]: e.target.value.toUpperCase(),
                          },
                        },
                      }))
                    }
                    className="h-7 w-7 cursor-pointer rounded border-0 bg-transparent"
                  />
                  <span className="font-mono text-[10.5px] text-[#18181B] dark:text-[#E4E4E7]">
                    {label}
                  </span>
                </label>
              ))}
            </div>
          ) : null}
        </div>
      </AdminElevatedCard>

      {/* Site Color Schemes & Dark Mode Variants */}
      <AdminElevatedCard className="space-y-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono text-xs font-medium text-[#09090B] dark:text-white">
            <Palette className="h-4 w-4" />
            <span>02 // Site Color Schemes &amp; Dark Variants</span>
          </div>
          <div className="flex items-center gap-2 font-mono text-[10.5px]">
            <span
              className={`rounded-full px-2 py-0.5 ${
                lightContrast >= 4.5
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
              }`}
            >
              Light {lightContrast}:1
            </span>
            <span
              className={`rounded-full px-2 py-0.5 ${
                darkContrast >= 4.5
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
              }`}
            >
              Dark {darkContrast}:1
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Object.values(SITE_THEME_PRESETS).map((preset) => {
            const active = draft.theme.preset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    theme: {
                      ...prev.theme,
                      preset: preset.id as SiteThemePresetId,
                    },
                  }))
                }
                className={`cursor-pointer rounded-xl border p-3.5 text-left transition-all ${
                  active
                    ? 'border-[#09090B] ring-1 ring-[#09090B] dark:border-white dark:ring-white'
                    : 'border-zinc-900/10 hover:border-zinc-900/30 dark:border-white/10'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  {[
                    preset.light.bg,
                    preset.light.accent,
                    preset.dark.bg,
                    preset.dark.accent,
                  ].map((hex, idx) => (
                    <span
                      key={idx}
                      className="h-4 w-4 rounded-full border border-black/15"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
                <p className="mt-2.5 font-mono text-xs font-semibold text-[#09090B] dark:text-white">
                  {preset.label}
                </p>
                <p className="mt-0.5 text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                  {preset.description}
                </p>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-zinc-900/10 pt-4 sm:grid-cols-3 dark:border-white/10">
          <div>
            <label className="font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
              Dark Mode Surface Variant
            </label>
            <select
              value={draft.theme.darkVariant}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  theme: {
                    ...prev.theme,
                    darkVariant: e.target.value as DarkSurfaceVariantId,
                  },
                }))
              }
              className={`${ADMIN_INPUT_CLASS} mt-1.5`}
            >
              {Object.values(DARK_SURFACE_VARIANTS).map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label} ({v.bg})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
              Default Visitor Theme
            </label>
            <select
              value={draft.theme.defaultMode}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  theme: {
                    ...prev.theme,
                    defaultMode: e.target.value as DefaultThemePolicy,
                  },
                }))
              }
              className={`${ADMIN_INPUT_CLASS} mt-1.5`}
            >
              <option value="system">Match System</option>
              <option value="light">Default Light</option>
              <option value="dark">Default Dark</option>
            </select>
          </div>

          <div>
            <label className="font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
              Custom Accent Override
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                type="color"
                value={draft.theme.customAccentHex ?? effective.light.accent}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    theme: {
                      ...prev.theme,
                      customAccentHex: e.target.value.toUpperCase(),
                    },
                  }))
                }
                className="h-9.5 w-11 cursor-pointer rounded-lg border border-zinc-900/12 bg-white p-0.5 dark:border-white/12 dark:bg-[#0E0E12]"
              />
              <button
                type="button"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    theme: { ...prev.theme, customAccentHex: null },
                  }))
                }
                className={`${ADMIN_SECONDARY_BTN_CLASS} h-9.5 flex-1 text-[10.5px]`}
              >
                Use Preset Accent
              </button>
            </div>
          </div>
        </div>

        {/* Collapsible Advanced Custom Hex Token Overrides */}
        <div className="border-t border-zinc-900/10 pt-4 dark:border-white/10">
          <button
            type="button"
            onClick={() => setShowAdvancedHex((prev) => !prev)}
            className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[11px] font-medium text-[#52525B] transition-colors hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-white"
          >
            {showAdvancedHex ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
            <span>Advanced Custom Hex Tokens</span>
          </button>

          {showAdvancedHex ? (
            <div className="mt-3 space-y-4 rounded-xl border border-zinc-900/10 bg-[#F4F3EF]/50 p-4 dark:border-white/10 dark:bg-[#0D0D11]">
              <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-[11px] text-[#18181B] dark:text-[#E4E4E7]">
                <input
                  type="checkbox"
                  checked={draft.theme.useCustomTokens}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      theme: { ...prev.theme, useCustomTokens: e.target.checked },
                    }))
                  }
                  className="accent-[#09090B] dark:accent-white"
                />
                <span>Enable per-token custom hex overrides (Light &amp; Dark)</span>
              </label>

              {draft.theme.useCustomTokens ? (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {(
                    [
                      ['customLightTokens', 'Light Tokens', effective.light],
                      ['customDarkTokens', 'Dark Tokens', effective.dark],
                    ] as const
                  ).map(([bucket, heading, fallbackPalette]) => (
                    <div key={bucket} className="space-y-2.5">
                      <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[#71717A] dark:text-[#A1A1AA]">
                        {heading}
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        {(
                          [
                            ['bg', 'Background'],
                            ['surface', 'Surface'],
                            ['surfaceSubtle', 'Subtle Surface'],
                            ['border', 'Border'],
                            ['ink', 'Text Ink'],
                            ['muted', 'Muted Text'],
                            ['accent', 'Accent'],
                            ['accentInk', 'Accent Ink'],
                          ] as readonly (readonly [keyof ThemeTokenPalette, string])[]
                        ).map(([key, label]) => {
                          const currentValue =
                            draft.theme[bucket][key] ?? fallbackPalette[key];
                          return (
                            <label
                              key={key}
                              className="flex items-center gap-2 rounded-lg border border-zinc-900/10 bg-white/80 px-2 py-1.5 dark:border-white/10 dark:bg-[#141418]"
                            >
                              <input
                                type="color"
                                value={
                                  /^#[0-9a-fA-F]{6}$/.test(currentValue)
                                    ? currentValue
                                    : fallbackPalette[key]
                                }
                                onChange={(e) =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    theme: {
                                      ...prev.theme,
                                      [bucket]: {
                                        ...prev.theme[bucket],
                                        [key]: e.target.value.toUpperCase(),
                                      },
                                    },
                                  }))
                                }
                                className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent"
                              />
                              <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-[#18181B] dark:text-[#E4E4E7]">
                                {label}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </AdminElevatedCard>

      {/* Surface Material, Typography & Post-FX Atmosphere */}
      <AdminElevatedCard className="space-y-4 p-5">
        <div className="flex items-center gap-2 font-mono text-xs font-medium text-[#09090B] dark:text-white">
          <Palette className="h-4 w-4" />
          <span>Surface Material, Typography &amp; Optical Post-FX</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="space-y-1">
            <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
              Surface Material
            </span>
            <select
              value={atmosphere.surfaceMaterial}
              onChange={(e) =>
                setAtmosphere((prev) => ({
                  ...prev,
                  surfaceMaterial: e.target.value as SurfaceMaterialMode,
                }))
              }
              className={ADMIN_INPUT_CLASS}
            >
              <option value="matte-paper">Matte Paper (Default)</option>
              <option value="frosted-glass">Frosted Glass</option>
              <option value="blueprint-wireframe">Blueprint Wireframe</option>
              <option value="molded-hardware">Molded Hardware</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
              Typography Pairing
            </span>
            <select
              value={atmosphere.typographyPair}
              onChange={(e) =>
                setAtmosphere((prev) => ({
                  ...prev,
                  typographyPair: e.target.value as TypographyPairMode,
                }))
              }
              className={ADMIN_INPUT_CLASS}
            >
              <option value="editorial-serif">Editorial Serif (Default)</option>
              <option value="mono-grotesque">Mono Grotesque (Space + IBM)</option>
              <option value="neo-industrial">Neo Industrial (Space + JetBrains)</option>
              <option value="studio-humanist">Studio Humanist (Newsreader)</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
              Type Scale
            </span>
            <select
              value={atmosphere.typeScale}
              onChange={(e) =>
                setAtmosphere((prev) => ({
                  ...prev,
                  typeScale: e.target.value as TypeScaleMode,
                }))
              }
              className={ADMIN_INPUT_CLASS}
            >
              <option value="compact">Compact (0.94×)</option>
              <option value="balanced">Balanced (1.0×)</option>
              <option value="airy">Airy (1.07×)</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
              Ambient Backdrop Pack
            </span>
            <select
              value={atmosphere.ambientPack}
              onChange={(e) =>
                setAtmosphere((prev) => ({
                  ...prev,
                  ambientPack: e.target.value as AmbientPackMode,
                }))
              }
              className={ADMIN_INPUT_CLASS}
            >
              <option value="geometric">Geometric Particles (Default)</option>
              <option value="clean">Clean (No Canvas)</option>
              <option value="winter-snow">Winter Snow</option>
              <option value="monsoon-rain">Monsoon Rain</option>
              <option value="dust-motes">Sunlit Dust Motes</option>
              <option value="blueprint-drift">Blueprint Drift</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <label className="space-y-1">
            <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
              Film Grain Opacity: {atmosphere.filmGrainOpacity}%
            </span>
            <input
              type="range"
              min={0}
              max={12}
              step={1}
              value={atmosphere.filmGrainOpacity}
              onChange={(e) =>
                setAtmosphere((prev) => ({
                  ...prev,
                  filmGrainOpacity: Number(e.target.value),
                }))
              }
              className="w-full accent-[#09090B] dark:accent-white"
            />
          </label>

          <label className="space-y-1">
            <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
              Scanline Scope
            </span>
            <select
              value={atmosphere.scanlineScope}
              onChange={(e) =>
                setAtmosphere((prev) => ({
                  ...prev,
                  scanlineScope: e.target.value as ScanlineScopeMode,
                }))
              }
              className={ADMIN_INPUT_CLASS}
            >
              <option value="off">Off</option>
              <option value="hero-only">Hero Stage Only</option>
              <option value="full-page">Full Page</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
              Vignette Depth: {atmosphere.vignetteDepth}%
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={atmosphere.vignetteDepth}
              onChange={(e) =>
                setAtmosphere((prev) => ({
                  ...prev,
                  vignetteDepth: Number(e.target.value),
                }))
              }
              className="w-full accent-[#09090B] dark:accent-white"
            />
          </label>
        </div>
      </AdminElevatedCard>
    </div>
  );
}
