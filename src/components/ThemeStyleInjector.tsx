import {
  buildThemeCssOverrides,
  isNonDefaultThemeScheme,
  type CmsThemeSchemeConfig,
} from '../lib/themeAndParticles';

interface ThemeStyleInjectorProps {
  themeConfig: CmsThemeSchemeConfig;
}

/**
 * Injects strictly regex-validated SSR CSS variable overrides (`--av-*`) for
 * owner-selected Light/Dark theme presets, independent dark surface variants,
 * and optional custom hex tokens—preventing any flash of unstyled surfaces.
 */
export default function ThemeStyleInjector({
  themeConfig,
}: ThemeStyleInjectorProps) {
  const shouldInjectCss = isNonDefaultThemeScheme(themeConfig);
  const cssText = shouldInjectCss ? buildThemeCssOverrides(themeConfig) : '';

  // Also apply owner default theme mode for first-time visitors with no stored choice
  const modeScript = `(function(){try{var k='av-portfolio-theme';var s=localStorage.getItem(k);var p=${JSON.stringify(
    themeConfig.defaultMode,
  )};var d=s?s==='dark':(p==='dark'||(p==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches));if(d){document.documentElement.classList.add('dark');}else{document.documentElement.classList.remove('dark');}}catch(e){}})();`;

  return (
    <>
      {shouldInjectCss ? (
        <style
          id="av-theme-scheme-vars"
          dangerouslySetInnerHTML={{ __html: cssText }}
        />
      ) : null}
      <script dangerouslySetInnerHTML={{ __html: modeScript }} />
    </>
  );
}
