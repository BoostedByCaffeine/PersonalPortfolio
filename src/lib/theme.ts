export type ThemeMode = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'av-portfolio-theme';

export function parseStoredTheme(raw: string | null | undefined): ThemeMode | null {
  if (raw === 'light' || raw === 'dark') {
    return raw;
  }
  return null;
}

export function resolveInitialTheme(
  stored: string | null | undefined,
  systemPrefersDark: boolean,
): ThemeMode {
  const parsed = parseStoredTheme(stored);
  if (parsed) return parsed;
  return systemPrefersDark ? 'dark' : 'light';
}

export function getToggledTheme(current: ThemeMode): ThemeMode {
  return current === 'dark' ? 'light' : 'dark';
}

export interface RippleTriggerRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ThemeRippleGeometry {
  x: number;
  y: number;
  endRadius: number;
}

/**
 * Computes the exact viewport origin (x, y) at the switch center and the radial
 * distance required for a circular clip-path View Transition to clear the farthest
 * viewport corner cleanly.
 */
export function computeThemeRippleGeometry(
  triggerRect: RippleTriggerRect,
  viewportWidth: number,
  viewportHeight: number,
): ThemeRippleGeometry {
  const safeW = Number.isFinite(viewportWidth) ? Math.max(0, viewportWidth) : 0;
  const safeH = Number.isFinite(viewportHeight)
    ? Math.max(0, viewportHeight)
    : 0;
  const x = triggerRect.left + triggerRect.width / 2;
  const y = triggerRect.top + triggerRect.height / 2;
  const maxDx = Math.max(Math.abs(x), Math.abs(safeW - x));
  const maxDy = Math.max(Math.abs(y), Math.abs(safeH - y));
  return {
    x,
    y,
    endRadius: Math.hypot(maxDx, maxDy),
  };
}

export interface FrostBurstParticle {
  readonly id: number;
  readonly dx: number;
  readonly dy: number;
  readonly size: number;
  readonly delayMs: number;
  readonly rotateDeg: number;
}

/**
 * Deterministic 7-particle monochrome pixel-snowflake micro-burst radiating
 * outward from the Winter switch keycap when toggled ON.
 */
export const FROST_BURST_PARTICLES: readonly FrostBurstParticle[] = [
  { id: 0, dx: -24, dy: -16, size: 5, delayMs: 0, rotateDeg: 45 },
  { id: 1, dx: -6, dy: -26, size: 4, delayMs: 25, rotateDeg: 90 },
  { id: 2, dx: 16, dy: -22, size: 5, delayMs: 10, rotateDeg: -45 },
  { id: 3, dx: 27, dy: -3, size: 4, delayMs: 35, rotateDeg: 60 },
  { id: 4, dx: 20, dy: 19, size: 5, delayMs: 15, rotateDeg: 30 },
  { id: 5, dx: -8, dy: 25, size: 4, delayMs: 30, rotateDeg: -60 },
  { id: 6, dx: -26, dy: 11, size: 5, delayMs: 20, rotateDeg: -30 },
] as const;
