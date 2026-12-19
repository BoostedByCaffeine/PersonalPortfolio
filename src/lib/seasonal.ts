import { useCallback, useEffect, useSyncExternalStore } from 'react';

export const CHRISTMAS_STORAGE_KEY = 'av-portfolio-xmas-mode';
export const CHRISTMAS_CHANGE_EVENT = 'av-portfolio-xmas-change';

export type ChristmasPreference = 'on' | 'off';
export type ChristmasUrlOverride = 'on' | 'off' | null;

export interface ChristmasThemeState {
  readonly isSeasonActive: boolean;
  readonly isChristmasEnabled: boolean;
}

const STATE_OUT_OF_SEASON: ChristmasThemeState = Object.freeze({
  isSeasonActive: false,
  isChristmasEnabled: false,
});

const STATE_SEASON_OFF: ChristmasThemeState = Object.freeze({
  isSeasonActive: true,
  isChristmasEnabled: false,
});

const STATE_SEASON_ON: ChristmasThemeState = Object.freeze({
  isSeasonActive: true,
  isChristmasEnabled: true,
});

/**
 * Returns true strictly within the seasonal Christmas window:
 * December 1 (month 11, day 1) through January 6 (month 0, day 6), inclusive.
 */
export function isChristmasSeason(date: Date = new Date()): boolean {
  const month = date.getMonth();
  const day = date.getDate();
  return month === 11 || (month === 0 && day <= 6);
}

/**
 * Parses a persisted localStorage value into a strict `'on' | 'off' | null`.
 */
export function parseStoredChristmasPreference(
  raw: string | null | undefined,
): ChristmasPreference | null {
  if (raw === 'on' || raw === 'off') {
    return raw;
  }
  return null;
}

/**
 * Parses an optional URL query override (`?xmas=1|on|true` or `?xmas=0|off|false`)
 * so the seasonal mode and post-season auto-removal can be previewed on any calendar date.
 */
export function parseChristmasUrlOverride(
  search: string | null | undefined,
): ChristmasUrlOverride {
  if (!search) return null;
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const raw = params.get('xmas')?.trim().toLowerCase();
  if (!raw) return null;
  if (raw === '1' || raw === 'on' || raw === 'true') return 'on';
  if (raw === '0' || raw === 'off' || raw === 'false') return 'off';
  return null;
}

/**
 * Resolves the effective seasonal state from calendar date, optional URL override,
 * and optional user toggle preference.
 * Outside Dec 1 – Jan 6 (unless overridden via `?xmas=1`), all seasonal visuals
 * and controls are completely inactive regardless of stale storage.
 */
export function resolveChristmasState(
  stored: ChristmasPreference | null,
  date: Date = new Date(),
  search?: string | null,
): ChristmasThemeState {
  const urlOverride = parseChristmasUrlOverride(search);

  if (urlOverride === 'off') {
    return STATE_OUT_OF_SEASON;
  }

  const seasonActive = urlOverride === 'on' || isChristmasSeason(date);
  if (!seasonActive) {
    return STATE_OUT_OF_SEASON;
  }

  return stored === 'off' ? STATE_SEASON_OFF : STATE_SEASON_ON;
}

function readClientChristmasSnapshot(): ChristmasThemeState {
  if (typeof window === 'undefined') {
    return STATE_OUT_OF_SEASON;
  }

  let stored: ChristmasPreference | null = null;
  try {
    stored = parseStoredChristmasPreference(
      window.localStorage.getItem(CHRISTMAS_STORAGE_KEY),
    );
  } catch {
    stored = null;
  }

  const ownerOverride =
    typeof document !== 'undefined'
      ? document.documentElement.dataset.winterOverride
      : undefined;
  if (ownerOverride === 'force-off') {
    return STATE_OUT_OF_SEASON;
  }
  if (ownerOverride === 'force-on') {
    return stored === 'off' ? STATE_SEASON_OFF : STATE_SEASON_ON;
  }

  return resolveChristmasState(stored, new Date(), window.location.search);
}

function getServerChristmasSnapshot(): ChristmasThemeState {
  return STATE_OUT_OF_SEASON;
}

function subscribeChristmasStore(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === CHRISTMAS_STORAGE_KEY) {
      onStoreChange();
    }
  };

  window.addEventListener(CHRISTMAS_CHANGE_EVENT, onStoreChange);
  window.addEventListener('storage', handleStorage);
  window.addEventListener('popstate', onStoreChange);

  return () => {
    window.removeEventListener(CHRISTMAS_CHANGE_EVENT, onStoreChange);
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener('popstate', onStoreChange);
  };
}

export interface UseChristmasThemeResult {
  isSeasonActive: boolean;
  isChristmasEnabled: boolean;
  setChristmasEnabled: (enabled: boolean) => void;
  toggleChristmas: () => void;
}

/**
 * React hook exposing seasonal Editorial Christmas Mode state with automatic
 * Dec 1 – Jan 6 activation, `?xmas=1`/`?xmas=0` preview override, post-season
 * stale-storage cleanup, and `<html data-christmas="on|off">` synchronization.
 */
export function useChristmasTheme(): UseChristmasThemeResult {
  const state = useSyncExternalStore(
    subscribeChristmasStore,
    readClientChristmasSnapshot,
    getServerChristmasSnapshot,
  );

  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;

    document.documentElement.dataset.christmas = state.isChristmasEnabled
      ? 'on'
      : 'off';

    // Automatic post-season cleanup: remove stale localStorage preference outside season
    const urlOverride = parseChristmasUrlOverride(window.location.search);
    if (!state.isSeasonActive && urlOverride === null) {
      try {
        window.localStorage.removeItem(CHRISTMAS_STORAGE_KEY);
      } catch {
        // Ignore storage restrictions
      }
    }
  }, [state.isSeasonActive, state.isChristmasEnabled]);

  const setChristmasEnabled = useCallback((enabled: boolean) => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(CHRISTMAS_STORAGE_KEY, enabled ? 'on' : 'off');
    } catch {
      // Ignore storage restrictions
    }
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.christmas = enabled ? 'on' : 'off';
    }
    window.dispatchEvent(new CustomEvent(CHRISTMAS_CHANGE_EVENT));
  }, []);

  const toggleChristmas = useCallback(() => {
    setChristmasEnabled(!state.isChristmasEnabled);
  }, [setChristmasEnabled, state.isChristmasEnabled]);

  return {
    isSeasonActive: state.isSeasonActive,
    isChristmasEnabled: state.isChristmasEnabled,
    setChristmasEnabled,
    toggleChristmas,
  };
}
