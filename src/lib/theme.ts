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
