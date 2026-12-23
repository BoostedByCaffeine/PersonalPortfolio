import type { CmsAtmosphereExperienceConfig } from '../lib/siteExperience';
import {
  buildThemeCssOverrides,
  isNonDefaultThemeScheme,
  type CmsThemeSchemeConfig,
} from '../lib/themeAndParticles';

interface ThemeStyleInjectorProps {
  themeConfig: CmsThemeSchemeConfig;
  atmosphere?: CmsAtmosphereExperienceConfig;
}

const TYPOGRAPHY_CSS_MAP: Readonly<
  Record<
    CmsAtmosphereExperienceConfig['typographyPair'],
    { display: string; body: string; mono: string }
  >
> = {
  'editorial-serif': {
    display: 'var(--font-serif), "Fraunces", Georgia, serif',
    body: 'var(--font-sans), "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    mono: 'var(--font-mono), "JetBrains Mono", ui-monospace, monospace',
  },
  'mono-grotesque': {
    display: 'var(--font-grotesk), "Space Grotesk", ui-sans-serif, system-ui, sans-serif',
    body: 'var(--font-grotesk), "Space Grotesk", ui-sans-serif, system-ui, sans-serif',
    mono: 'var(--font-ibm-mono), "IBM Plex Mono", ui-monospace, monospace',
  },
  'neo-industrial': {
    display: 'var(--font-grotesk), "Space Grotesk", ui-sans-serif, system-ui, sans-serif',
    body: 'var(--font-sans), "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    mono: 'var(--font-mono), "JetBrains Mono", ui-monospace, monospace',
  },
  'studio-humanist': {
    display: 'var(--font-newsreader), "Newsreader", Georgia, serif',
    body: 'var(--font-newsreader), "Newsreader", Georgia, serif',
    mono: 'var(--font-ibm-mono), "IBM Plex Mono", ui-monospace, monospace',
  },
};

const TYPE_SCALE_MAP: Readonly<Record<CmsAtmosphereExperienceConfig['typeScale'], string>> = {
  compact: '0.94',
  balanced: '1',
  airy: '1.06',
};

/**
 * Injects strictly allowlist/regex-validated SSR CSS variable overrides (`--av-*`) for
 * theme presets, dark surface variants, typography pairings, type scale, and surface materials.
 */
export default function ThemeStyleInjector({
  themeConfig,
  atmosphere,
}: ThemeStyleInjectorProps) {
  const shouldInjectThemeCss = isNonDefaultThemeScheme(themeConfig);
  const themeCss = shouldInjectThemeCss ? buildThemeCssOverrides(themeConfig) : '';

  const pair =
    atmosphere && atmosphere.typographyPair in TYPOGRAPHY_CSS_MAP
      ? TYPOGRAPHY_CSS_MAP[atmosphere.typographyPair]
      : TYPOGRAPHY_CSS_MAP['editorial-serif'];
  const scale =
    atmosphere && atmosphere.typeScale in TYPE_SCALE_MAP
      ? TYPE_SCALE_MAP[atmosphere.typeScale]
      : '1';

  const atmosphereCss = atmosphere
    ? `:root{--av-font-display:${pair.display};--av-font-body:${pair.body};--av-font-mono:${pair.mono};--av-type-scale:${scale};}`
    : '';

  const combinedCss = `${themeCss}${atmosphereCss}`;

  // Apply owner default theme mode for first-time visitors with no stored choice
  const modeScript = `(function(){try{var k='av-portfolio-theme';var s=localStorage.getItem(k);var p=${JSON.stringify(
    themeConfig.defaultMode,
  )};var d=s?s==='dark':(p==='dark'||(p==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches));if(d){document.documentElement.classList.add('dark');}else{document.documentElement.classList.remove('dark');}}catch(e){}})();`;

  return (
    <>
      {combinedCss ? (
        <style
          id="av-theme-scheme-vars"
          dangerouslySetInnerHTML={{ __html: combinedCss }}
        />
      ) : null}
      <script dangerouslySetInnerHTML={{ __html: modeScript }} />
    </>
  );
}
