'use client';

import type { SectionDividerMode } from '../lib/siteExperience';
import { useSiteExperience } from './SiteExperienceProvider';

interface SectionDividerProps {
  mode?: SectionDividerMode;
  marqueeText?: string;
}

export default function SectionDivider({
  mode,
  marqueeText,
}: SectionDividerProps) {
  const { siteControls, effectiveRecruiterClean } = useSiteExperience();
  const activeMode = effectiveRecruiterClean
    ? 'hairline'
    : (mode ?? siteControls.microControls.sectionDivider);
  const text = (marqueeText ?? siteControls.microControls.marqueeText).trim();

  if (activeMode === 'open') {
    return <div aria-hidden="true" className="h-10 sm:h-14" />;
  }

  if (activeMode === 'receipt-tear') {
    return (
      <div
        aria-hidden="true"
        className="relative w-full overflow-hidden py-1 text-[var(--av-border)]"
      >
        <svg
          viewBox="0 0 1200 18"
          preserveAspectRatio="none"
          className="block h-3.5 w-full"
        >
          <path
            d="M0,9 L15,2 L30,15 L45,2 L60,15 L75,2 L90,15 L105,2 L120,15 L135,2 L150,15 L165,2 L180,15 L195,2 L210,15 L225,2 L240,15 L255,2 L270,15 L285,2 L300,15 L315,2 L330,15 L345,2 L360,15 L375,2 L390,15 L405,2 L420,15 L435,2 L450,15 L465,2 L480,15 L495,2 L510,15 L525,2 L540,15 L555,2 L570,15 L585,2 L600,15 L615,2 L630,15 L645,2 L660,15 L675,2 L690,15 L705,2 L720,15 L735,2 L750,15 L765,2 L780,15 L795,2 L810,15 L825,2 L840,15 L855,2 L870,15 L885,2 L900,15 L915,2 L930,15 L945,2 L960,15 L975,2 L990,15 L1005,2 L1020,15 L1035,2 L1050,15 L1065,2 L1080,15 L1095,2 L1110,15 L1125,2 L1140,15 L1155,2 L1170,15 L1185,2 L1200,9"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.25"
          />
        </svg>
      </div>
    );
  }

  if (activeMode === 'ruler-ticks') {
    return (
      <div
        aria-hidden="true"
        className="w-full border-y border-[var(--av-border)]/70 py-1.5"
      >
        <div
          style={{
            backgroundImage:
              'repeating-linear-gradient(to right, var(--av-border) 0, var(--av-border) 1px, transparent 1px, transparent 24px)',
          }}
          className="h-2.5 w-full opacity-80"
        />
      </div>
    );
  }

  if (activeMode === 'status-marquee') {
    const repeated = `${text}  ///  `.repeat(8);
    return (
      <div
        aria-hidden="true"
        className="w-full overflow-hidden border-y border-[var(--av-border)] bg-[var(--av-surface-subtle)] py-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[var(--av-muted)]"
      >
        <div className="av-marquee-track">
          <span className="shrink-0 pr-6 whitespace-nowrap">{repeated}</span>
          <span className="shrink-0 pr-6 whitespace-nowrap">{repeated}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="h-px w-full bg-[var(--av-border)]"
    />
  );
}
