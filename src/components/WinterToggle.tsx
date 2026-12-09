'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Snowflake } from 'lucide-react';
import { useChristmasTheme } from '../lib/seasonal';
import { dispatchWorkbenchAudioCue } from '../lib/telemetry';
import { FROST_BURST_PARTICLES } from '../lib/theme';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';

/**
 * Tactile seasonal Winter keycap inside the Studio Switch Pod.
 * Rendered strictly during December 1 – January 6 (or `?xmas=1` preview).
 * Emits a brief 7-particle monochrome pixel-snowflake micro-burst when toggled ON,
 * illuminates its 3px cool frost status LED, and coats the keycap bezel in a
 * subtle frosted hairline rim.
 */
export default function WinterToggle() {
  const prefersReducedMotion = useSafeReducedMotion();
  const { isSeasonActive, isChristmasEnabled, toggleChristmas } =
    useChristmasTheme();
  const [burstKey, setBurstKey] = useState<number | null>(null);
  const burstTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
      }
    };
  }, []);

  if (!isSeasonActive) {
    return null;
  }

  const handleToggle = () => {
    const turningOn = !isChristmasEnabled;
    dispatchWorkbenchAudioCue('frost-click');
    toggleChristmas();

    if (turningOn && !prefersReducedMotion) {
      setBurstKey(Date.now());
      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
      }
      burstTimerRef.current = window.setTimeout(() => {
        setBurstKey(null);
        burstTimerRef.current = null;
      }, 540);
    }
  };

  return (
    <>
      <div className="relative overflow-visible">
        <button
          type="button"
          onClick={handleToggle}
          aria-pressed={isChristmasEnabled}
          aria-label={
            isChristmasEnabled
              ? 'Disable winter edition'
              : 'Enable winter edition'
          }
          title={
            isChristmasEnabled
              ? 'Winter edition: On (click to turn off)'
              : 'Winter edition: Off (click to turn on)'
          }
          data-testid="christmas-toggle"
          className={`studio-switch-keycap relative inline-flex h-[28px] w-[30px] shrink-0 cursor-pointer items-center justify-center rounded-[2.5px] border transition-[transform,background-color,border-color,color,box-shadow] duration-100 active:translate-y-[1px] sm:w-[32px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
            isChristmasEnabled
              ? 'border-[#93C5FD]/80 bg-[#F4F8FC] text-[#09090B] ring-1 ring-inset ring-white/90 hover:border-[#60A5FA] dark:border-[#BAE6FD]/60 dark:bg-[#161D24] dark:text-[#F0F9FF] dark:ring-[#E0F2FE]/25 dark:hover:border-[#E0F2FE]'
              : 'border-[#D4D4D8] bg-[#FAF9F6] text-[#71717A] hover:border-[#09090B] hover:bg-white hover:text-[#18181B] dark:border-[#2E2E34] dark:bg-[#17171B] dark:text-[#71717A] dark:hover:border-[#FAFAFA] dark:hover:bg-[#1F1F24] dark:hover:text-[#E4E4E7]'
          }`}
        >
          {/* Miniature 3px cool frost hardware status LED */}
          <span
            aria-hidden="true"
            data-testid="winter-status-led"
            className={`pointer-events-none absolute top-[3px] right-[3px] h-[3px] w-[3px] rounded-full transition-all duration-200 ${
              isChristmasEnabled
                ? 'bg-[#7DD3FC] shadow-[0_0_5px_rgba(125,211,252,0.95)] dark:bg-[#E0F2FE] dark:shadow-[0_0_5px_rgba(224,242,254,0.95)]'
                : 'bg-[#A1A1AA]/45 dark:bg-[#3F3F46]'
            }`}
          />
          <Snowflake
            className="h-3.5 w-3.5"
            strokeWidth={1.65}
            aria-hidden="true"
          />
        </button>

        {/* Brief 7-particle monochrome pixel-snowflake micro-burst radiating outward */}
        {burstKey !== null ? (
          <span
            key={burstKey}
            aria-hidden="true"
            data-testid="winter-frost-burst"
            className="pointer-events-none absolute top-1/2 left-1/2 z-50 h-0 w-0 overflow-visible"
          >
            {FROST_BURST_PARTICLES.map((particle) => {
              const style = {
                '--frost-dx': `${particle.dx}px`,
                '--frost-dy': `${particle.dy}px`,
                '--frost-rot': `${particle.rotateDeg}deg`,
                animationDelay: `${particle.delayMs}ms`,
              } as CSSProperties;

              return (
                <svg
                  key={particle.id}
                  viewBox="0 0 5 5"
                  width={particle.size}
                  height={particle.size}
                  style={style}
                  className="studio-frost-particle absolute top-0 left-0 fill-[#18181B] dark:fill-[#E0F2FE]"
                >
                  {/* Crisp 5x5 monochrome pixel-art snowflake cross */}
                  <rect x="2" y="0" width="1" height="5" />
                  <rect x="0" y="2" width="5" height="1" />
                  <rect x="1" y="1" width="1" height="1" opacity="0.55" />
                  <rect x="3" y="3" width="1" height="1" opacity="0.55" />
                </svg>
              );
            })}
          </span>
        ) : null}
      </div>

      {/* Subtle 1px vertical hardware divider between Winter & Theme keycaps */}
      <span
        aria-hidden="true"
        className="my-1 w-px self-stretch bg-[#D4D4D8]/90 dark:bg-[#27272A]"
      />
    </>
  );
}
