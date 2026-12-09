'use client';

import { useMemo } from 'react';
import { formatOdometerDigits } from '../../lib/telemetry';
import { useSafeReducedMotion } from '../../lib/useSafeReducedMotion';

const DIGIT_STRIP = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export interface WorkbenchVisitorOdometerProps {
  visits: number | null;
  configured: boolean;
  loading: boolean;
  /** 'canvas' matches the dark 3D desktop HUD; 'bar' matches the theme-aware mobile utility bar */
  surface?: 'canvas' | 'bar';
  /** Compact mode trims horizontal padding & hides label on ultra-narrow viewports */
  compact?: boolean;
}

/**
 * Mechanical 5-tile Split-Flap / Odometer Visitor Counter for the 3D Workbench HUD.
 * Displays a subtle live indicator dot, tabular VISITORS label, and individual framed
 * digit drums that smoothly roll into place when Supabase telemetry resolves.
 */
export default function WorkbenchVisitorOdometer({
  visits,
  configured,
  loading,
  surface = 'canvas',
  compact = false,
}: WorkbenchVisitorOdometerProps) {
  const prefersReducedMotion = useSafeReducedMotion();

  const digits = useMemo(
    () => formatOdometerDigits(visits, { loading }),
    [visits, loading],
  );

  const isLive = configured && visits !== null;
  const ariaLabel =
    visits !== null
      ? `${visits.toLocaleString('en-US')} total portfolio visitors`
      : loading
        ? 'Loading portfolio visitor count'
        : 'Portfolio visitor counter offline';

  const containerSurfaceClass =
    surface === 'canvas'
      ? 'h-9 border-[#2E2E34] bg-[#121215]/96 text-[#E4E4E7]'
      : 'h-9 border-[#D4D4D8] bg-white text-[#18181B] dark:border-[#2E2E34] dark:bg-[#141417] dark:text-[#E4E4E7]';

  const tileSurfaceClass =
    surface === 'canvas'
      ? 'border-[#33333A] bg-[#0B0B0E] text-[#FAFAFA] shadow-[inset_0_1px_1px_rgba(255,255,255,0.06),inset_0_-1px_2px_rgba(0,0,0,0.7)]'
      : 'border-[#D4D4D8] bg-[#F6F5F2] text-[#09090B] shadow-[inset_0_1px_0_rgba(255,255,255,0.85),inset_0_-1px_1px_rgba(9,9,11,0.06)] dark:border-[#2E2E34] dark:bg-[#0B0B0E] dark:text-[#FAFAFA] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.06),inset_0_-1px_2px_rgba(0,0,0,0.7)]';

  const flapSeamClass =
    surface === 'canvas'
      ? 'bg-black/55'
      : 'bg-[#09090B]/12 dark:bg-black/60';

  const labelColorClass =
    surface === 'canvas'
      ? 'text-[#A1A1AA]'
      : 'text-[#71717A] dark:text-[#A1A1AA]';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={ariaLabel}
      data-testid="workbench-visitor-odometer"
      className={`inline-flex shrink-0 items-center rounded-sm border font-mono select-none ${
        compact ? 'gap-1.5 px-2' : 'gap-2 px-2.5'
      } ${containerSurfaceClass}`}
    >
      {/* Subtle live telemetry indicator dot */}
      <span
        aria-hidden="true"
        className={`h-[5px] w-[5px] shrink-0 rounded-full transition-colors duration-300 ${
          isLive
            ? 'bg-[#34D399] shadow-[0_0_5px_rgba(52,211,153,0.75)]'
            : loading
              ? 'bg-[#A1A1AA] animate-pulse'
              : 'bg-[#52525B]'
        }`}
      />

      <span
        className={`${
          compact ? 'hidden min-[380px]:inline text-[9.5px]' : 'text-[10px]'
        } tracking-[0.08em] uppercase ${labelColorClass}`}
      >
        VISITORS
      </span>

      {/* 5 individual framed tabular split-flap / odometer digit tiles */}
      <div
        aria-hidden="true"
        className="inline-flex items-center gap-[2px]"
      >
        {digits.map((char, idx) => {
          const numericDigit = Number.parseInt(char, 10);
          const isNumeric = Number.isFinite(numericDigit);

          return (
            <span
              key={idx}
              data-testid="odometer-digit-tile"
              className={`relative inline-flex ${
                compact ? 'h-[21px] w-[15px] text-[10.5px]' : 'h-[22px] w-[17px] text-[11px]'
              } items-center justify-center overflow-hidden rounded-[2px] border font-semibold tabular-nums leading-none ${tileSurfaceClass}`}
            >
              {isNumeric ? (
                <span
                  className="flex flex-col items-center will-change-transform"
                  style={{
                    height: '1000%',
                    transform: `translate3d(0, -${numericDigit * 10}%, 0)`,
                    transitionProperty: prefersReducedMotion
                      ? 'none'
                      : 'transform',
                    transitionDuration: prefersReducedMotion
                      ? '0ms'
                      : `${500 + idx * 65}ms`,
                    transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                    alignSelf: 'flex-start',
                    width: '100%',
                  }}
                >
                  {DIGIT_STRIP.map((slot) => (
                    <span
                      key={slot}
                      className="flex h-[10%] w-full items-center justify-center"
                    >
                      {slot}
                    </span>
                  ))}
                </span>
              ) : (
                <span>{char}</span>
              )}
              {/* Crisp 1px split-flap center hinge hairline */}
              <span
                className={`pointer-events-none absolute inset-x-0 top-1/2 h-px ${flapSeamClass}`}
              />
            </span>
          );
        })}
      </div>
    </div>
  );
}
