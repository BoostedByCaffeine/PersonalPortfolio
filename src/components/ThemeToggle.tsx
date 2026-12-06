'use client';

import { useSyncExternalStore, type MouseEvent } from 'react';
import { Moon, Sun } from 'lucide-react';
import {
  getToggledTheme,
  THEME_STORAGE_KEY,
  type ThemeMode,
} from '../lib/theme';

interface ViewTransitionLike {
  ready: Promise<void>;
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
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );

    try {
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
              duration: 450,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              pseudoElement: '::view-transition-new(root)',
            },
          );
        })
        .catch(() => {
          // Safely ignore aborted view transitions during rapid toggling
        });
    } catch {
      applyTheme();
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={
        theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
      }
      title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-[#E4E4E7] bg-white text-[#18181B] transition-colors duration-150 hover:border-[#09090B] hover:bg-[#FAFAFA] dark:border-[#27272A] dark:bg-[#111113] dark:text-[#E4E4E7] dark:hover:border-[#FAFAFA] dark:hover:bg-[#18181B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
    >
      {theme === 'dark' ? (
        <Sun className="h-4 w-4" strokeWidth={1.5} />
      ) : (
        <Moon className="h-4 w-4" strokeWidth={1.5} />
      )}
    </button>
  );
}
