'use client';

import { useSyncExternalStore, type MouseEvent } from 'react';
import { Moon, Sun } from 'lucide-react';
import { dispatchWorkbenchAudioCue } from '../lib/telemetry';
import {
  computeThemeRippleGeometry,
  getToggledTheme,
  THEME_STORAGE_KEY,
  type ThemeMode,
} from '../lib/theme';

interface ViewTransitionLike {
  ready: Promise<void>;
  finished?: Promise<void>;
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (callback: () => void) => ViewTransitionLike;
};

function subscribeTheme(callback: () => void) {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  });
  const mql = window.matchMedia('(prefers-color-scheme: dark)');
  const onSystemChange = (event: MediaQueryListEvent) => {
    try {
      if (!window.localStorage.getItem(THEME_STORAGE_KEY)) {
        document.documentElement.classList.toggle('dark', event.matches);
      }
    } catch {
      document.documentElement.classList.toggle('dark', event.matches);
    }
    callback();
  };
  mql.addEventListener('change', onSystemChange);

  return () => {
    observer.disconnect();
    mql.removeEventListener('change', onSystemChange);
  };
}

function getThemeSnapshot(): ThemeMode {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

function getServerThemeSnapshot(): ThemeMode {
  return 'light';
}

export default function ThemeToggle() {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot,
  );

  const handleToggle = (event: MouseEvent<HTMLButtonElement>) => {
    const next = getToggledTheme(theme);

    // Subtle pocket-hardware mechanical micro-click via AudioSynth if workbench audio is enabled
    dispatchWorkbenchAudioCue('switch-click');

    const applyTheme = () => {
      document.documentElement.classList.toggle('dark', next === 'dark');
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage quota / privacy mode restrictions
      }
    };

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const docWithTransition = document as DocumentWithViewTransition;

    if (
      typeof docWithTransition.startViewTransition !== 'function' ||
      prefersReducedMotion
    ) {
      applyTheme();
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const { x, y, endRadius } = computeThemeRippleGeometry(
      rect,
      window.innerWidth,
      window.innerHeight,
    );

    const clearTransitionGuard = () => {
      delete document.documentElement.dataset.themeTransitioning;
    };

    try {
      // Suppress CSS color-transition lag during snapshot capture for a razor-sharp circular wipe
      document.documentElement.dataset.themeTransitioning = 'true';
      const transition = docWithTransition.startViewTransition(() => {
        applyTheme();
      });

      transition.ready
        .then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${endRadius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 460,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              pseudoElement: '::view-transition-new(root)',
            },
          );
        })
        .catch(() => {
          clearTransitionGuard();
        });

      if (transition.finished) {
        transition.finished.finally(clearTransitionGuard);
      } else {
        window.setTimeout(clearTransitionGuard, 500);
      }
    } catch {
      clearTransitionGuard();
      applyTheme();
    }
  };

  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={handleToggle}
      data-testid="theme-toggle"
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="studio-switch-keycap relative inline-flex h-[28px] w-[30px] shrink-0 cursor-pointer items-center justify-center rounded-[2.5px] border border-[#D4D4D8] bg-[#FAF9F6] text-[#18181B] transition-[transform,background-color,border-color,color,box-shadow] duration-100 hover:border-[#09090B] hover:bg-white active:translate-y-[1px] dark:border-[#2E2E34] dark:bg-[#17171B] dark:text-[#E4E4E7] dark:hover:border-[#FAFAFA] dark:hover:bg-[#1F1F24] sm:w-[32px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
    >
      {/* Miniature 3px warm amber hardware status LED */}
      <span
        aria-hidden="true"
        data-testid="theme-status-led"
        className={`pointer-events-none absolute top-[3px] right-[3px] h-[3px] w-[3px] rounded-full transition-all duration-200 ${
          isDark
            ? 'bg-[#FBBF24] shadow-[0_0_4px_rgba(251,191,36,0.85)]'
            : 'bg-[#D97706] shadow-[0_0_3px_rgba(217,119,6,0.45)]'
        }`}
      />
      {isDark ? (
        <Sun className="h-3.5 w-3.5" strokeWidth={1.65} aria-hidden="true" />
      ) : (
        <Moon className="h-3.5 w-3.5" strokeWidth={1.65} aria-hidden="true" />
      )}
    </button>
  );
}
