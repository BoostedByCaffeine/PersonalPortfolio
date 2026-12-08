'use client';

import { Snowflake } from 'lucide-react';
import { useChristmasTheme } from '../lib/seasonal';

/**
 * Quiet editorial seasonal toggle rendered strictly during December 1 – January 6
 * (or when previewing via `?xmas=1`). Automatically returns `null` outside the
 * seasonal window so zero seasonal chrome remains after January 6.
 */
export default function WinterToggle() {
  const { isSeasonActive, isChristmasEnabled, toggleChristmas } =
    useChristmasTheme();

  if (!isSeasonActive) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={toggleChristmas}
      aria-pressed={isChristmasEnabled}
      aria-label={
        isChristmasEnabled ? 'Disable winter edition' : 'Enable winter edition'
      }
      title={
        isChristmasEnabled
          ? 'Winter edition: On (click to turn off)'
          : 'Winter edition: Off (click to turn on)'
      }
      data-testid="christmas-toggle"
      className={`inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-sm border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
        isChristmasEnabled
          ? 'border-[#18181B] bg-[#F4F4F5] text-[#09090B] hover:bg-[#E4E4E7] dark:border-[#FAFAFA] dark:bg-[#18181B] dark:text-[#FAFAFA] dark:hover:bg-[#27272A]'
          : 'border-[#E4E4E7] bg-white text-[#71717A] hover:border-[#09090B] hover:text-[#18181B] dark:border-[#27272A] dark:bg-[#111113] dark:text-[#71717A] dark:hover:border-[#FAFAFA] dark:hover:text-[#E4E4E7]'
      }`}
    >
      <Snowflake className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
    </button>
  );
}
