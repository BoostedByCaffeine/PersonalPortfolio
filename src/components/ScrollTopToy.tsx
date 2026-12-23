'use client';

import { ArrowUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';
import RocketScrollTop from './RocketScrollTop';
import { useSiteExperience } from './SiteExperienceProvider';

export default function ScrollTopToy() {
  const { siteControls, effectiveRecruiterClean } = useSiteExperience();
  const prefersReducedMotion = useSafeReducedMotion();
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);

  const activeToy = effectiveRecruiterClean
    ? 'progress-ring'
    : siteControls.motion.scrollTopToy;

  useEffect(() => {
    if (activeToy === 'rocket') return;
    const onScroll = () => {
      const y = window.scrollY;
      const max = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      setProgress(Math.max(0, Math.min(1, y / max)));
      setVisible(y > 260);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [activeToy]);

  if (activeToy === 'rocket') {
    return <RocketScrollTop />;
  }

  const handleScrollTop = () => {
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  if (!visible) return null;

  const pct = Math.round(progress * 100);
  const circumference = 2 * Math.PI * 19;
  const dashOffset = circumference * (1 - progress);

  return (
    <button
      type="button"
      onClick={handleScrollTop}
      aria-label={`Scroll back to top (${pct}%)`}
      className="fixed right-4 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-40 cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 sm:right-6 sm:bottom-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--av-ink)]"
    >
      {activeToy === 'progress-ring' && (
        <span className="relative flex h-11 w-11 items-center justify-center rounded-full border border-[var(--av-border)] bg-[var(--av-surface)]/95 text-[var(--av-ink)] shadow-sm">
          <svg
            width="44"
            height="44"
            viewBox="0 0 44 44"
            className="absolute inset-0 -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="22"
              cy="22"
              r="19"
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.14"
              strokeWidth="2"
            />
            <circle
              cx="22"
              cy="22"
              r="19"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <ArrowUp className="h-4 w-4" strokeWidth={1.75} />
        </span>
      )}

      {activeToy === 'cassette-spool' && (
        <span className="flex items-center gap-2 rounded-sm border border-[var(--av-border)] bg-[var(--av-surface)] px-3 py-2 font-mono text-[10px] text-[var(--av-ink)] shadow-md">
          <span
            aria-hidden="true"
            style={{ transform: `rotate(${Math.round(progress * 720)}deg)` }}
            className="inline-flex h-5 w-5 items-center justify-center rounded-full border-2 border-dashed border-current"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
          </span>
          <span className="tabular-nums">RW {String(pct).padStart(2, '0')}%</span>
        </span>
      )}

      {activeToy === 'elevator-dial' && (
        <span className="flex h-12 w-12 flex-col items-center justify-center rounded-full border border-[var(--av-ink)]/40 bg-[var(--av-surface)] font-mono text-[10px] text-[var(--av-ink)] shadow-md">
          <span className="text-[8px] uppercase tracking-widest text-[var(--av-muted)]">
            FL
          </span>
          <span className="tabular-nums font-semibold">
            {String(Math.max(1, Math.min(6, Math.ceil((1 - progress) * 6)))).padStart(2, '0')}
          </span>
        </span>
      )}

      {activeToy === 'thermal-feed' && (
        <span className="flex flex-col items-center border border-[var(--av-border)] bg-[#F7F5F0] px-2.5 py-2 font-mono text-[9.5px] text-[#18181B] shadow-md dark:bg-[#18181B] dark:text-[#F4F4F5]">
          <span className="tabular-nums font-semibold">↑ {pct}%</span>
          <span className="mt-0.5 h-px w-8 border-t border-dashed border-current opacity-50" />
          <span className="mt-0.5 text-[8px] uppercase tracking-wider opacity-70">
            TOP
          </span>
        </span>
      )}
    </button>
  );
}
