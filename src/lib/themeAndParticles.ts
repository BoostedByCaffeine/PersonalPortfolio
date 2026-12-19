export type ParticlePresetId =
  | 'ps-wireframes'
  | 'polyhedra'
  | 'constellation'
  | 'code-glyphs'
  | 'orbital-bokeh'
  | 'custom-mix';

export type ParticleMotionMode = 'float' | 'orbit' | 'rise' | 'wave';
export type ParticleCursorMode = 'repel' | 'attract' | 'swirl' | 'off';

export type CustomMixShapeKey =
  | 'cross'
  | 'circle'
  | 'triangle'
  | 'square'
  | 'cube'
  | 'octahedron'
  | 'glyph';

export type SiteThemePresetId =
  | 'monochrome'
  | 'warm-archival'
  | 'midnight-slate'
  | 'amber-braun'
  | 'emerald-terminal'
  | 'oled-noir';

export type DarkSurfaceVariantId =
  | 'obsidian'
  | 'pure-oled'
  | 'midnight-navy'
  | 'warm-espresso'
  | 'phosphor-charcoal';

export type DefaultThemePolicy = 'system' | 'light' | 'dark';

export interface ThemeTokenPalette {
  bg: string;
  surface: string;
  surfaceSubtle: string;
  border: string;
  ink: string;
  muted: string;
  accent: string;
  accentInk: string;
}

export interface ParticlePaletteConfig {
  mode: 'theme-auto' | 'custom';
  primaryLight: string;
  primaryDark: string;
  secondaryColor: string;
  accentColor: string;
}

export interface CmsParticleConfig {
  enabled: boolean;
  preset: ParticlePresetId;
  motionMode: ParticleMotionMode;
  cursorMode: ParticleCursorMode;
  density: number; // 8..80
  speed: number; // 0.2..2.5
  scale: number; // 0.5..1.8
  opacity: number; // 0.05..0.65
  customShapes: CustomMixShapeKey[];
  palette: ParticlePaletteConfig;
}

export interface CmsThemeSchemeConfig {
  preset: SiteThemePresetId;
  darkVariant: DarkSurfaceVariantId;
  defaultMode: DefaultThemePolicy;
  customAccentHex: string | null;
  useCustomTokens: boolean;
  customLightTokens: Partial<ThemeTokenPalette>;
  customDarkTokens: Partial<ThemeTokenPalette>;
}

export interface CmsThemeAndParticlesConfig {
  theme: CmsThemeSchemeConfig;
  particles: CmsParticleConfig;
}

export const PARTICLE_PRESET_OPTIONS: readonly {
  readonly id: ParticlePresetId;
  readonly label: string;
  readonly description: string;
}[] = [
  {
    id: 'ps-wireframes',
    label: 'PS Wireframes',
    description: 'Extruded 3D ×, ○, △, □ symbols drifting in perspective depth.',
  },
  {
    id: 'polyhedra',
    label: '3D Polyhedra',
    description: 'Architectural cubes, octahedra, tetrahedra & hexagonal prisms.',
  },
  {
    id: 'constellation',
    label: 'Constellation Mesh',
    description: 'Depth-layered nodes dynamically linked by crisp proximity hairlines.',
  },
  {
    id: 'code-glyphs',
    label: 'Code & Pixel Glyphs',
    description: 'Monospace </>, { }, 01, ::, [], and + tokens tilted in space.',
  },
  {
    id: 'orbital-bokeh',
    label: 'Orbital Bokeh',
    description: 'Soft luminous dust motes pulsing gently across depth layers.',
  },
  {
    id: 'custom-mix',
    label: 'Custom Mix',
    description: 'Combine any subset of wireframes, polyhedra, and code glyphs.',
  },
] as const;

export const CUSTOM_MIX_SHAPE_OPTIONS: readonly {
  readonly key: CustomMixShapeKey;
  readonly label: string;
}[] = [
  { key: 'cross', label: '× Cross' },
  { key: 'circle', label: '○ Circle' },
  { key: 'triangle', label: '△ Triangle' },
  { key: 'square', label: '□ Square' },
  { key: 'cube', label: 'Cube' },
  { key: 'octahedron', label: 'Octahedron' },
  { key: 'glyph', label: '</> Glyphs' },
] as const;

export const SITE_THEME_PRESETS: Record<
  SiteThemePresetId,
  {
    readonly id: SiteThemePresetId;
    readonly label: string;
    readonly description: string;
    readonly light: ThemeTokenPalette;
    readonly dark: ThemeTokenPalette;
  }
> = {
  monochrome: {
    id: 'monochrome',
    label: 'Editorial Monochrome',
    description: 'Pure studio gallery contrast in zinc, paper white, and obsidian.',
    light: {
      bg: '#FAFAFA',
      surface: '#FFFFFF',
      surfaceSubtle: '#F3F2EE',
      border: '#E4E4E7',
      ink: '#18181B',
      muted: '#71717A',
      accent: '#09090B',
      accentInk: '#FAFAFA',
    },
    dark: {
      bg: '#09090B',
      surface: '#111113',
      surfaceSubtle: '#141418',
      border: '#27272A',
      ink: '#E4E4E7',
      muted: '#A1A1AA',
      accent: '#FAFAFA',
      accentInk: '#09090B',
    },
  },
  'warm-archival': {
    id: 'warm-archival',
    label: 'Warm Archival Paper',
    description: 'Museum catalog ivory, warm graphite ink, and espresso accent.',
    light: {
      bg: '#F6F3EC',
      surface: '#FDFBF6',
      surfaceSubtle: '#ECE7DC',
      border: '#DAD2C4',
      ink: '#221E1A',
      muted: '#6E665C',
      accent: '#7C4D2B',
      accentInk: '#FDFBF6',
    },
    dark: {
      bg: '#12100D',
      surface: '#191612',
      surfaceSubtle: '#201C16',
      border: '#322C24',
      ink: '#ECE6DC',
      muted: '#A89F92',
      accent: '#D8A26F',
      accentInk: '#12100D',
    },
  },
  'midnight-slate': {
    id: 'midnight-slate',
    label: 'Midnight Slate',
    description: 'Architectural blueprint slate paired with cool electric cobalt.',
    light: {
      bg: '#F4F7FB',
      surface: '#FFFFFF',
      surfaceSubtle: '#E8EEF6',
      border: '#D5DEE9',
      ink: '#0F172A',
      muted: '#475569',
      accent: '#1D4ED8',
      accentInk: '#FFFFFF',
    },
    dark: {
      bg: '#090E1A',
      surface: '#0F172A',
      surfaceSubtle: '#131D33',
      border: '#24324D',
      ink: '#E2E8F0',
      muted: '#94A3B8',
      accent: '#60A5FA',
      accentInk: '#090E1A',
    },
  },
  'amber-braun': {
    id: 'amber-braun',
    label: 'Amber Braun Studio',
    description: 'Dieter Rams inspired stone neutrals with warm tactile amber.',
    light: {
      bg: '#F5F4F0',
      surface: '#FFFFFF',
      surfaceSubtle: '#EAE7E0',
      border: '#D7D3C9',
      ink: '#1C1917',
      muted: '#57534E',
      accent: '#C2590A',
      accentInk: '#FFFFFF',
    },
    dark: {
      bg: '#0E0D0B',
      surface: '#161411',
      surfaceSubtle: '#1C1915',
      border: '#2E2A23',
      ink: '#F5F5F4',
      muted: '#A8A29E',
      accent: '#F59E0B',
      accentInk: '#0E0D0B',
    },
  },
  'emerald-terminal': {
    id: 'emerald-terminal',
    label: 'Emerald Terminal',
    description: 'Lab-grade phosphor emerald inspired by CRT oscilloscopes.',
    light: {
      bg: '#F4F7F5',
      surface: '#FFFFFF',
      surfaceSubtle: '#E6EFEA',
      border: '#CEDBD3',
      ink: '#0F1F17',
      muted: '#4A6355',
      accent: '#047857',
      accentInk: '#FFFFFF',
    },
    dark: {
      bg: '#070D0A',
      surface: '#0D1712',
      surfaceSubtle: '#111F18',
      border: '#1F3529',
      ink: '#DCFCE7',
      muted: '#86B89A',
      accent: '#34D399',
      accentInk: '#070D0A',
    },
  },
  'oled-noir': {
    id: 'oled-noir',
    label: 'OLED Pure Black',
    description: 'True #000000 contrast canvas with ultra-crisp hairline edges.',
    light: {
      bg: '#FFFFFF',
      surface: '#FAFAFA',
      surfaceSubtle: '#F4F4F5',
      border: '#E4E4E7',
      ink: '#09090B',
      muted: '#52525B',
      accent: '#09090B',
      accentInk: '#FFFFFF',
    },
    dark: {
      bg: '#000000',
      surface: '#09090B',
      surfaceSubtle: '#111114',
      border: '#222226',
      ink: '#FAFAFA',
      muted: '#A1A1AA',
      accent: '#FFFFFF',
      accentInk: '#000000',
    },
  },
};

export const DARK_SURFACE_VARIANTS: Record<
  DarkSurfaceVariantId,
  {
    readonly id: DarkSurfaceVariantId;
    readonly label: string;
    readonly bg: string;
    readonly surface: string;
    readonly surfaceSubtle: string;
    readonly border: string;
  }
> = {
  obsidian: {
    id: 'obsidian',
    label: 'Obsidian Zinc',
    bg: '#09090B',
    surface: '#111113',
    surfaceSubtle: '#141418',
    border: '#27272A',
  },
  'pure-oled': {
    id: 'pure-oled',
    label: 'Pure OLED Black',
    bg: '#000000',
    surface: '#08080A',
    surfaceSubtle: '#101014',
    border: '#222227',
  },
  'midnight-navy': {
    id: 'midnight-navy',
    label: 'Midnight Navy',
    bg: '#070B14',
    surface: '#0D1424',
    surfaceSubtle: '#111B30',
    border: '#20304F',
  },
  'warm-espresso': {
    id: 'warm-espresso',
    label: 'Warm Espresso',
    bg: '#100D0A',
    surface: '#17130F',
    surfaceSubtle: '#1F1A14',
    border: '#332A22',
  },
  'phosphor-charcoal': {
    id: 'phosphor-charcoal',
    label: 'Phosphor Charcoal',
    bg: '#080D0B',
    surface: '#0F1814',
    surfaceSubtle: '#14201B',
    border: '#22362D',
  },
};

export const DEFAULT_THEME_AND_PARTICLES_CONFIG: CmsThemeAndParticlesConfig = {
  theme: {
    preset: 'monochrome',
    darkVariant: 'obsidian',
    defaultMode: 'system',
    customAccentHex: null,
    useCustomTokens: false,
    customLightTokens: {},
    customDarkTokens: {},
  },
  particles: {
    enabled: true,
    preset: 'ps-wireframes',
    motionMode: 'float',
    cursorMode: 'repel',
    density: 36,
    speed: 1,
    scale: 1,
    opacity: 0.16,
    customShapes: ['cross', 'circle', 'triangle', 'square'],
    palette: {
      mode: 'theme-auto',
      primaryLight: '#18181B',
      primaryDark: '#E4E4E7',
      secondaryColor: '#71717A',
      accentColor: '#3B82F6',
    },
  },
};

const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export function isValidHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR_PATTERN.test(value.trim());
}

export function normalizeHexColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (HEX_COLOR_PATTERN.test(trimmed)) return trimmed.toUpperCase();
  return fallback;
}

export function hexToRgbTuple(hex: string): [number, number, number] {
  const safe = isValidHexColor(hex) ? hex.trim() : '#18181B';
  const r = Number.parseInt(safe.slice(1, 3), 16);
  const g = Number.parseInt(safe.slice(3, 5), 16);
  const b = Number.parseInt(safe.slice(5, 7), 16);
  return [r, g, b];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgbTuple(hex).map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Computes WCAG 2.1 contrast ratio between two #RRGGBB hex colors (1..21).
 */
export function computeContrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function pickReadableInkOnColor(hex: string): '#09090B' | '#FAFAFA' {
  const onDark = computeContrastRatio('#FAFAFA', hex);
  const onLight = computeContrastRatio('#09090B', hex);
  return onDark >= onLight ? '#FAFAFA' : '#09090B';
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

const VALID_PRESETS = new Set<string>(Object.keys(SITE_THEME_PRESETS));
const VALID_DARK_VARIANTS = new Set<string>(Object.keys(DARK_SURFACE_VARIANTS));
const VALID_DEFAULT_MODES = new Set<string>(['system', 'light', 'dark']);
const VALID_PARTICLE_PRESETS = new Set<string>(
  PARTICLE_PRESET_OPTIONS.map((o) => o.id),
);
const VALID_MOTION_MODES = new Set<string>(['float', 'orbit', 'rise', 'wave']);
const VALID_CURSOR_MODES = new Set<string>(['repel', 'attract', 'swirl', 'off']);
const VALID_CUSTOM_SHAPES = new Set<string>(
  CUSTOM_MIX_SHAPE_OPTIONS.map((o) => o.key),
);

function sanitizePartialPalette(raw: unknown): Partial<ThemeTokenPalette> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const rec = raw as Record<string, unknown>;
  const out: Partial<ThemeTokenPalette> = {};
  const keys: (keyof ThemeTokenPalette)[] = [
    'bg',
    'surface',
    'surfaceSubtle',
    'border',
    'ink',
    'muted',
    'accent',
    'accentInk',
  ];
  for (const key of keys) {
    if (isValidHexColor(rec[key])) {
      out[key] = rec[key].trim().toUpperCase();
    }
  }
  return out;
}

export function mergeThemeAndParticlesConfig(
  raw: unknown,
  fallback: CmsThemeAndParticlesConfig = DEFAULT_THEME_AND_PARTICLES_CONFIG,
): CmsThemeAndParticlesConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      theme: {
        ...fallback.theme,
        customLightTokens: { ...fallback.theme.customLightTokens },
        customDarkTokens: { ...fallback.theme.customDarkTokens },
      },
      particles: {
        ...fallback.particles,
        customShapes: [...fallback.particles.customShapes],
        palette: { ...fallback.particles.palette },
      },
    };
  }

  const rec = raw as Record<string, unknown>;
  const rawTheme = (rec.theme && typeof rec.theme === 'object'
    ? rec.theme
    : {}) as Record<string, unknown>;
  const rawParticles = (rec.particles && typeof rec.particles === 'object'
    ? rec.particles
    : {}) as Record<string, unknown>;
  const rawPalette = (rawParticles.palette &&
  typeof rawParticles.palette === 'object'
    ? rawParticles.palette
    : {}) as Record<string, unknown>;

  const rawDensity = Number(rawParticles.density);
  const rawSpeed = Number(rawParticles.speed);
  const rawScale = Number(rawParticles.scale);
  const rawOpacity = Number(rawParticles.opacity);

  const customShapes: CustomMixShapeKey[] = Array.isArray(
    rawParticles.customShapes,
  )
    ? Array.from(
        new Set(
          rawParticles.customShapes.filter(
            (item): item is CustomMixShapeKey =>
              typeof item === 'string' && VALID_CUSTOM_SHAPES.has(item),
          ),
        ),
      )
    : [...fallback.particles.customShapes];

  return {
    theme: {
      preset:
        typeof rawTheme.preset === 'string' && VALID_PRESETS.has(rawTheme.preset)
          ? (rawTheme.preset as SiteThemePresetId)
          : fallback.theme.preset,
      darkVariant:
        typeof rawTheme.darkVariant === 'string' &&
        VALID_DARK_VARIANTS.has(rawTheme.darkVariant)
          ? (rawTheme.darkVariant as DarkSurfaceVariantId)
          : fallback.theme.darkVariant,
      defaultMode:
        typeof rawTheme.defaultMode === 'string' &&
        VALID_DEFAULT_MODES.has(rawTheme.defaultMode)
          ? (rawTheme.defaultMode as DefaultThemePolicy)
          : fallback.theme.defaultMode,
      customAccentHex: isValidHexColor(rawTheme.customAccentHex)
        ? rawTheme.customAccentHex.trim().toUpperCase()
        : null,
      useCustomTokens:
        typeof rawTheme.useCustomTokens === 'boolean'
          ? rawTheme.useCustomTokens
          : fallback.theme.useCustomTokens,
      customLightTokens: sanitizePartialPalette(rawTheme.customLightTokens),
      customDarkTokens: sanitizePartialPalette(rawTheme.customDarkTokens),
    },
    particles: {
      enabled:
        typeof rawParticles.enabled === 'boolean'
          ? rawParticles.enabled
          : fallback.particles.enabled,
      preset:
        typeof rawParticles.preset === 'string' &&
        VALID_PARTICLE_PRESETS.has(rawParticles.preset)
          ? (rawParticles.preset as ParticlePresetId)
          : fallback.particles.preset,
      motionMode:
        typeof rawParticles.motionMode === 'string' &&
        VALID_MOTION_MODES.has(rawParticles.motionMode)
          ? (rawParticles.motionMode as ParticleMotionMode)
          : fallback.particles.motionMode,
      cursorMode:
        typeof rawParticles.cursorMode === 'string' &&
        VALID_CURSOR_MODES.has(rawParticles.cursorMode)
          ? (rawParticles.cursorMode as ParticleCursorMode)
          : fallback.particles.cursorMode,
      density: Number.isFinite(rawDensity)
        ? Math.round(clamp(rawDensity, 8, 80))
        : fallback.particles.density,
      speed: Number.isFinite(rawSpeed)
        ? Number(clamp(rawSpeed, 0.2, 2.5).toFixed(2))
        : fallback.particles.speed,
      scale: Number.isFinite(rawScale)
        ? Number(clamp(rawScale, 0.5, 1.8).toFixed(2))
        : fallback.particles.scale,
      opacity: Number.isFinite(rawOpacity)
        ? Number(clamp(rawOpacity, 0.05, 0.65).toFixed(2))
        : fallback.particles.opacity,
      customShapes:
        customShapes.length > 0 ? customShapes : ['cross', 'circle', 'triangle', 'square'],
      palette: {
        mode: rawPalette.mode === 'custom' ? 'custom' : 'theme-auto',
        primaryLight: normalizeHexColor(
          rawPalette.primaryLight,
          fallback.particles.palette.primaryLight,
        ),
        primaryDark: normalizeHexColor(
          rawPalette.primaryDark,
          fallback.particles.palette.primaryDark,
        ),
        secondaryColor: normalizeHexColor(
          rawPalette.secondaryColor,
          fallback.particles.palette.secondaryColor,
        ),
        accentColor: normalizeHexColor(
          rawPalette.accentColor,
          fallback.particles.palette.accentColor,
        ),
      },
    },
  };
}

/**
 * Resolves final effective Light and Dark CSS palettes from preset, dark surface variant,
 * optional accent override, and optional custom hex tokens.
 */
export function resolveEffectiveThemePalettes(
  config: CmsThemeSchemeConfig,
): { light: ThemeTokenPalette; dark: ThemeTokenPalette } {
  const preset = SITE_THEME_PRESETS[config.preset] ?? SITE_THEME_PRESETS.monochrome;
  const darkSurface =
    DARK_SURFACE_VARIANTS[config.darkVariant] ?? DARK_SURFACE_VARIANTS.obsidian;

  let light: ThemeTokenPalette = { ...preset.light };
  let dark: ThemeTokenPalette = {
    ...preset.dark,
    ...(config.darkVariant !== 'obsidian' || config.preset === 'monochrome'
      ? {
          bg: darkSurface.bg,
          surface: darkSurface.surface,
          surfaceSubtle: darkSurface.surfaceSubtle,
          border: darkSurface.border,
        }
      : {}),
  };

  if (config.customAccentHex && isValidHexColor(config.customAccentHex)) {
    const accent = config.customAccentHex.toUpperCase();
    const accentInk = pickReadableInkOnColor(accent);
    light = { ...light, accent, accentInk };
    dark = { ...dark, accent, accentInk };
  }

  if (config.useCustomTokens) {
    light = { ...light, ...sanitizePartialPalette(config.customLightTokens) };
    dark = { ...dark, ...sanitizePartialPalette(config.customDarkTokens) };
  }

  return { light, dark };
}

/**
 * Builds deterministic SSR CSS custom property overrides for `:root` and `html.dark`.
 * All hex values are strictly regex-validated (`^#[0-9A-F]{6}$`) so CSS injection is impossible.
 */
export function buildThemeCssOverrides(config: CmsThemeSchemeConfig): string {
  const { light, dark } = resolveEffectiveThemePalettes(config);
  const toVars = (p: ThemeTokenPalette) =>
    [
      `--av-bg:${p.bg}`,
      `--av-surface:${p.surface}`,
      `--av-surface-subtle:${p.surfaceSubtle}`,
      `--av-border:${p.border}`,
      `--av-ink:${p.ink}`,
      `--av-muted:${p.muted}`,
      `--av-accent:${p.accent}`,
      `--av-accent-ink:${p.accentInk}`,
    ].join(';');

  return `:root{${toVars(light)};}html.dark{${toVars(dark)};}`;
}

export function isNonDefaultThemeScheme(config: CmsThemeSchemeConfig): boolean {
  return (
    config.preset !== 'monochrome' ||
    config.darkVariant !== 'obsidian' ||
    config.customAccentHex !== null ||
    config.useCustomTokens
  );
}
