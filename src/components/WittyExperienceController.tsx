'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Sparkles, X } from 'lucide-react';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';
import {
  KONAMI_BURST_EVENT,
  advanceKonamiBuffer,
  getAwayTabTitle,
} from '../lib/witty';
import { EDITORIAL_EASE } from './EditorialReveal';
import { useSiteExperience } from './SiteExperienceProvider';

/**
 * Lightweight client controller for two subtle portfolio Easter eggs:
 * 1. Dynamic browser tab title on `visibilitychange` (restores exact original title on return).
 * 2. Classic Konami code (`↑ ↑ ↓ ↓ ← → ← → B A`) triggering a zero-G PlayStation particle
 *    hyper-spin burst and a dismissible monochrome studio achievement toast.
 */
export default function WittyExperienceController() {
  const { effectiveRecruiterClean } = useSiteExperience();
  const prefersReducedMotion = useSafeReducedMotion();
  const [konamiToastOpen, setKonamiToastOpen] = useState(false);
  const [konamiUnlockCount, setKonamiUnlockCount] = useState(0);

  const originalTitleRef = useRef<string | null>(null);
  const awayCountRef = useRef(0);
  const konamiBufferRef = useRef<string[]>([]);
  const toastTimerRef = useRef<number | null>(null);

  // 1. Witty dynamic tab title when visitor switches away
  useEffect(() => {
    if (effectiveRecruiterClean) return;
    originalTitleRef.current = document.title;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (originalTitleRef.current === null) {
          originalTitleRef.current = document.title;
        }
        document.title = getAwayTabTitle(awayCountRef.current);
        awayCountRef.current += 1;
      } else if (originalTitleRef.current !== null) {
        document.title = originalTitleRef.current;
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (originalTitleRef.current !== null) {
        document.title = originalTitleRef.current;
      }
    };
  }, [effectiveRecruiterClean]);

  // 2. Classic Konami sequence listener -> triggers particle burst + monochrome toast
  useEffect(() => {
    if (effectiveRecruiterClean) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      const result = advanceKonamiBuffer(konamiBufferRef.current, event.code);
      konamiBufferRef.current = result.nextBuffer;

      if (result.matched) {
        window.dispatchEvent(new CustomEvent(KONAMI_BURST_EVENT));
        setKonamiUnlockCount((c) => c + 1);
        setKonamiToastOpen(true);

        if (toastTimerRef.current !== null) {
          window.clearTimeout(toastTimerRef.current);
        }
        toastTimerRef.current = window.setTimeout(() => {
          setKonamiToastOpen(false);
        }, 5200);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [effectiveRecruiterClean]);

  if (effectiveRecruiterClean) return null;

  const handleDismiss = () => {
    setKonamiToastOpen(false);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
  };

  return (
    <AnimatePresence>
      {konamiToastOpen && (
        <motion.aside
          key="konami-achievement-toast"
          role="status"
          aria-live="polite"
          data-testid="konami-toast"
          initial={
            prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 14 }
          }
          animate={{ opacity: 1, y: 0 }}
          exit={
            prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }
          }
          transition={{
            duration: prefersReducedMotion ? 0 : 0.24,
            ease: EDITORIAL_EASE,
          }}
          className="fixed left-4 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-40 flex max-w-[calc(100vw-5.5rem)] items-center gap-3 border border-[#27272A] bg-[#09090B]/98 px-4 py-3 text-white dark:border-[#E4E4E7] dark:bg-[#FAFAFA]/98 dark:text-[#09090B] sm:left-6 sm:bottom-6 sm:max-w-sm"
        >
          <Sparkles className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[11px] font-medium tracking-tight">
              Konami unlocked
              {konamiUnlockCount > 1 ? ` · ×${konamiUnlockCount}` : ''}
            </p>
            <p className="mt-0.5 text-xs text-[#A1A1AA] dark:text-[#52525B]">
              {konamiUnlockCount > 1
                ? 'Still testing cheat codes. Respect.'
                : 'PlayStation shapes briefly in zero-G.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss achievement notice"
            className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-[#27272A] text-[#A1A1AA] transition-colors hover:border-white hover:text-white dark:border-[#D4D4D8] dark:text-[#52525B] dark:hover:border-[#09090B] dark:hover:text-[#09090B]"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
