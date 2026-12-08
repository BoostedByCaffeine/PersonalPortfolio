'use client';

import { useId } from 'react';
import { useChristmasTheme } from '../lib/seasonal';

export type SnowCapVariant =
  | 'wide'
  | 'card-0'
  | 'card-1'
  | 'card-2'
  | 'ledger'
  | 'button-cap';

interface SnowCapSpec {
  viewBox: string;
  heightClass: string;
  positionClass: string;
  fillPath: string;
  lipPath: string;
  motes: readonly [number, number, number][];
}

const SNOW_CAP_SPECS: Record<SnowCapVariant, SnowCapSpec> = {
  wide: {
    viewBox: '0 0 400 22',
    heightClass: 'h-[18px] sm:h-[22px]',
    positionClass: '-top-[12px] sm:-top-[14px] inset-x-0',
    fillPath:
      'M 0 20 C 18 11, 46 6, 84 10 C 122 14, 152 3, 198 6 C 242 9, 272 15, 314 9 C 348 4, 382 9, 400 19 L 400 22 L 0 22 Z',
    lipPath:
      'M 0 20 C 18 11, 46 6, 84 10 C 122 14, 152 3, 198 6 C 242 9, 272 15, 314 9 C 348 4, 382 9, 400 19',
    motes: [
      [78, 12, 1.5],
      [204, 8, 1.8],
      [322, 11, 1.4],
    ],
  },
  'card-0': {
    viewBox: '0 0 240 18',
    heightClass: 'h-[16px] sm:h-[18px]',
    positionClass: '-top-[10px] sm:-top-[12px] inset-x-0',
    fillPath:
      'M 0 16 C 22 6, 56 3, 94 8 C 128 12, 166 5, 202 8 C 222 10, 232 13, 240 16 L 240 18 L 0 18 Z',
    lipPath:
      'M 0 16 C 22 6, 56 3, 94 8 C 128 12, 166 5, 202 8 C 222 10, 232 13, 240 16',
    motes: [
      [56, 7, 1.4],
      [142, 9, 1.6],
      [206, 10, 1.3],
    ],
  },
  'card-1': {
    viewBox: '0 0 240 18',
    heightClass: 'h-[16px] sm:h-[18px]',
    positionClass: '-top-[10px] sm:-top-[12px] inset-x-0',
    fillPath:
      'M 0 16 C 18 11, 42 12, 74 7 C 110 2, 146 6, 178 11 C 204 14, 224 9, 240 16 L 240 18 L 0 18 Z',
    lipPath:
      'M 0 16 C 18 11, 42 12, 74 7 C 110 2, 146 6, 178 11 C 204 14, 224 9, 240 16',
    motes: [
      [88, 6, 1.5],
      [154, 9, 1.4],
      [216, 11, 1.5],
    ],
  },
  'card-2': {
    viewBox: '0 0 240 18',
    heightClass: 'h-[16px] sm:h-[18px]',
    positionClass: '-top-[10px] sm:-top-[12px] inset-x-0',
    fillPath:
      'M 0 16 C 28 9, 64 11, 102 6 C 138 2, 174 3, 206 9 C 222 12, 233 13, 240 16 L 240 18 L 0 18 Z',
    lipPath:
      'M 0 16 C 28 9, 64 11, 102 6 C 138 2, 174 3, 206 9 C 222 12, 233 13, 240 16',
    motes: [
      [44, 11, 1.3],
      [136, 5, 1.6],
      [198, 10, 1.4],
    ],
  },
  ledger: {
    viewBox: '0 0 360 18',
    heightClass: 'h-[16px] sm:h-[20px]',
    positionClass: '-top-[10px] sm:-top-[12px] inset-x-0',
    fillPath:
      'M 0 16 C 30 8, 70 6, 114 10 C 156 14, 198 4, 248 6 C 292 8, 326 12, 360 16 L 360 18 L 0 18 Z',
    lipPath:
      'M 0 16 C 30 8, 70 6, 114 10 C 156 14, 198 4, 248 6 C 292 8, 326 12, 360 16',
    motes: [
      [74, 8, 1.5],
      [226, 7, 1.7],
      [314, 11, 1.4],
    ],
  },
  'button-cap': {
    viewBox: '0 0 44 12',
    heightClass: 'h-[10px]',
    positionClass: '-top-[5px] left-1/2 w-[34px] -translate-x-1/2',
    fillPath:
      'M 2 10 C 7 4, 15 2, 23 3.5 C 30 4.6, 37 3.2, 42 10 L 42 12 L 2 12 Z',
    lipPath:
      'M 2 10 C 7 4, 15 2, 23 3.5 C 30 4.6, 37 3.2, 42 10',
    motes: [
      [14, 5, 1],
      [28, 6, 1.1],
      [34, 7, 0.9],
    ],
  },
};

export interface CardSnowCapProps {
  variant: SnowCapVariant;
  className?: string;
}

/**
 * Pure SVG + CSS sculpted editorial monochrome snow drift perched along the
 * top border of selected portfolio cards and the Scroll-to-Top button.
 * Renders zero DOM when Christmas Mode is off or outside Dec 1 – Jan 6.
 */
export default function CardSnowCap({ variant, className = '' }: CardSnowCapProps) {
  const { isChristmasEnabled } = useChristmasTheme();
  const uid = useId().replace(/:/g, '');

  if (!isChristmasEnabled) {
    return null;
  }

  const spec = SNOW_CAP_SPECS[variant];
  const lightGradId = `snow-cap-light-${uid}`;
  const darkGradId = `snow-cap-dark-${uid}`;

  return (
    <div
      aria-hidden="true"
      data-testid={`card-snow-cap-${variant}`}
      className={`pointer-events-none absolute z-20 select-none ${spec.positionClass} ${className}`}
    >
      <svg
        viewBox={spec.viewBox}
        preserveAspectRatio="none"
        className={`snow-cap-drift block w-full overflow-visible ${spec.heightClass}`}
      >
        <defs>
          <linearGradient id={lightGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="72%" stopColor="#F4F4F5" />
            <stop offset="100%" stopColor="#E4E4E7" />
          </linearGradient>
          <linearGradient id={darkGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FAFAFA" />
            <stop offset="72%" stopColor="#E4E4E7" />
            <stop offset="100%" stopColor="#D4D4D8" />
          </linearGradient>
        </defs>

        {/* Light-mode sculpted drift with subtle neutral edge definition against #FAFAFA */}
        <path
          d={spec.fillPath}
          fill={`url(#${lightGradId})`}
          className="dark:hidden"
        />
        <path
          d={spec.lipPath}
          fill="none"
          stroke="rgba(113, 113, 122, 0.52)"
          strokeWidth="1.1"
          vectorEffect="non-scaling-stroke"
          className="dark:hidden"
        />

        {/* Dark-mode sculpted drift with crisp monochrome luminance against #111113 */}
        <path
          d={spec.fillPath}
          fill={`url(#${darkGradId})`}
          className="hidden dark:block"
        />
        <path
          d={spec.lipPath}
          fill="none"
          stroke="rgba(255, 255, 255, 0.28)"
          strokeWidth="0.9"
          vectorEffect="non-scaling-stroke"
          className="hidden dark:block"
        />

        {/* Subtle desktop hover snow dust motes */}
        {spec.motes.map(([cx, cy, r], index) => (
          <circle
            key={index}
            cx={cx}
            cy={cy}
            r={r}
            className={`snow-dust-mote opacity-0 fill-[#A1A1AA] dark:fill-[#FAFAFA] ${
              index === 1
                ? 'snow-dust-mote-delay-1'
                : index === 2
                  ? 'snow-dust-mote-delay-2'
                  : ''
            }`}
          />
        ))}
      </svg>
    </div>
  );
}
