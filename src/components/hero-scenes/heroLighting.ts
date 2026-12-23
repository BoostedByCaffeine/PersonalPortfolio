import type { HeroTimeOfDay } from '../../lib/siteExperience';

export type ResolvedHeroTime = 'morning' | 'golden-hour' | 'rainy-twilight';

export interface HeroLightingPalette {
  readonly bgHex: string;
  readonly fogHex: string;
  readonly hemiSky: string;
  readonly hemiGround: string;
  readonly hemiIntensity: number;
  readonly keyColor: string;
  readonly keyIntensity: number;
  readonly rimColor: string;
  readonly rimIntensity: number;
  readonly accentHex: string;
}

export function resolveHeroTimeOfDay(
  setting: HeroTimeOfDay,
  hourOverride?: number,
): ResolvedHeroTime {
  if (setting !== 'auto-local') {
    return setting;
  }
  const hour =
    typeof hourOverride === 'number' && Number.isFinite(hourOverride)
      ? hourOverride
      : new Date().getHours();
  if (hour >= 5 && hour < 15) return 'morning';
  if (hour >= 15 && hour < 20) return 'golden-hour';
  return 'rainy-twilight';
}

export function getHeroLightingPreset(
  time: ResolvedHeroTime,
  isDark: boolean,
): HeroLightingPalette {
  if (time === 'morning') {
    return isDark
      ? {
          bgHex: '#12161E',
          fogHex: '#12161E',
          hemiSky: '#DCE8FF',
          hemiGround: '#2D3038',
          hemiIntensity: 1.05,
          keyColor: '#F8FBFF',
          keyIntensity: 2.3,
          rimColor: '#93C5FD',
          rimIntensity: 0.9,
          accentHex: '#60A5FA',
        }
      : {
          bgHex: '#EAEFF5',
          fogHex: '#EAEFF5',
          hemiSky: '#FFFFFF',
          hemiGround: '#C5CAD2',
          hemiIntensity: 1.35,
          keyColor: '#FFFDF8',
          keyIntensity: 2.4,
          rimColor: '#BFDBFE',
          rimIntensity: 0.85,
          accentHex: '#2563EB',
        };
  }

  if (time === 'rainy-twilight') {
    return {
      bgHex: isDark ? '#0B0F17' : '#1E2736',
      fogHex: isDark ? '#0B0F17' : '#1E2736',
      hemiSky: '#94A3B8',
      hemiGround: '#18202C',
      hemiIntensity: 0.82,
      keyColor: '#CBD5E1',
      keyIntensity: 1.55,
      rimColor: '#38BDF8',
      rimIntensity: 1.15,
      accentHex: '#F59E0B',
    };
  }

  // golden-hour
  return isDark
    ? {
        bgHex: '#181412',
        fogHex: '#181412',
        hemiSky: '#FDE6C4',
        hemiGround: '#2B221D',
        hemiIntensity: 0.95,
        keyColor: '#FFD6A5',
        keyIntensity: 2.45,
        rimColor: '#FDBA74',
        rimIntensity: 1.1,
        accentHex: '#F59E0B',
      }
    : {
        bgHex: '#EFE8DD',
        fogHex: '#EFE8DD',
        hemiSky: '#FFF6E8',
        hemiGround: '#B8A99A',
        hemiIntensity: 1.25,
        keyColor: '#FFE1B5',
        keyIntensity: 2.6,
        rimColor: '#F59E0B',
        rimIntensity: 0.85,
        accentHex: '#EA580C',
      };
}
