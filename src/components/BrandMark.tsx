'use client';

import { useSyncExternalStore } from 'react';
import {
  BRAND_MARK_GEOMETRY,
  resolveBrandMarkState,
  type BrandMarkState,
} from '../lib/brandMark';

interface BrandMarkProps {
  /** Optional controlled state; omit to use scroll + hover/focus behavior. */
  state?: BrandMarkState;
  /** External hover state from parent link wrapper. */
  isHovered?: boolean;
  /** External focus state from parent link wrapper. */
  isFocused?: boolean;
  /** Optional scroll threshold in px before morphing into compact AV monogram. */
  scrollThreshold?: number;
  className?: string;
}

function subscribeScroll(callback: () => void) {
  window.addEventListener('scroll', callback, { passive: true });
  return () => window.removeEventListener('scroll', callback);
}

function getScrollYSnapshot() {
  return window.scrollY;
}

function getServerScrollYSnapshot() {
  return 0;
}

function subscribeReducedMotion(callback: () => void) {
  const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  mediaQuery.addEventListener('change', callback);
  return () => mediaQuery.removeEventListener('change', callback);
}

function getReducedMotionSnapshot() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getServerReducedMotionSnapshot() {
  return false;
}

/**
 * Interactive geometric SVG logo morphing bidirectionally between `< / >`
 * (with an inner vertical crossbar inside `<`) and the joined `AV` monogram
 * ligature. All motion runs on GPU-composited CSS `transform` transitions only.
 */
export default function BrandMark({
  state: controlledState,
  isHovered = false,
  isFocused = false,
  scrollThreshold = BRAND_MARK_GEOMETRY.scrollThresholdPx,
  className = 'h-8 w-[88px]',
}: BrandMarkProps) {
  const scrollY = useSyncExternalStore(
    subscribeScroll,
    getScrollYSnapshot,
    getServerScrollYSnapshot,
  );
  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getServerReducedMotionSnapshot,
  );

  const resolvedState: BrandMarkState =
    controlledState ??
    resolveBrandMarkState({
      scrollY,
      isHovered,
      isFocused,
      prefersReducedMotion,
      scrollThreshold,
    });

  return (
    <svg
      viewBox={BRAND_MARK_GEOMETRY.viewBox}
      fill="none"
      aria-hidden="true"
      data-testid="brand-mark"
      data-state={resolvedState}
      className={`brand-mark block shrink-0 text-current ${className}`}
    >
      {/* Group 1: Left `<` + vertical crossbar -> rotates +90deg CW & translates inward into `A` */}
      <g
        transform={`translate(${BRAND_MARK_GEOMETRY.monogramCenterA}, ${BRAND_MARK_GEOMETRY.centerY})`}
      >
        <g className="brand-mark-part brand-mark-a">
          <path
            d="M -10 10 L 0 -10 L 10 10"
            stroke="currentColor"
            strokeWidth={2.2}
            strokeLinecap="butt"
            strokeLinejoin="miter"
            strokeMiterlimit={6}
          />
          <path
            d="M -6.6 3.5 L 6.6 3.5"
            stroke="currentColor"
            strokeWidth={2.2}
            strokeLinecap="butt"
          />
        </g>
      </g>

      {/* Group 2: Center `/` -> rotates -53.13deg CCW directly onto the shared A/V diagonal seam */}
      <g
        transform={`translate(${BRAND_MARK_GEOMETRY.monogramCenterSlash}, ${BRAND_MARK_GEOMETRY.centerY})`}
      >
        <g className="brand-mark-part brand-mark-slash">
          <path
            d="M -5 10 L 5 -10"
            stroke="currentColor"
            strokeWidth={2.2}
            strokeLinecap="butt"
          />
        </g>
      </g>

      {/* Group 3: Right `>` -> rotates +90deg CW & translates inward into `V` sharing A's right leg */}
      <g
        transform={`translate(${BRAND_MARK_GEOMETRY.monogramCenterV}, ${BRAND_MARK_GEOMETRY.centerY})`}
      >
        <g className="brand-mark-part brand-mark-v">
          <path
            d="M -10 -10 L 0 10 L 10 -10"
            stroke="currentColor"
            strokeWidth={2.2}
            strokeLinecap="butt"
            strokeLinejoin="miter"
            strokeMiterlimit={6}
          />
        </g>
      </g>
    </svg>
  );
}
