'use client';

import { useRef, useSyncExternalStore, type ReactNode } from 'react';
import {
  motion,
  useInView,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from 'motion/react';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';
import { clampVelocitySkew } from '../lib/witty';

export type EditorialRevealVariant = 'fade-up' | 'curtain' | 'line' | 'hairline';

interface EditorialRevealProps {
  children?: ReactNode;
  className?: string;
  delay?: number;
  yOffset?: number;
  variant?: EditorialRevealVariant;
}

export const EDITORIAL_EASE: [number, number, number, number] = [
  0.22, 1, 0.36, 1,
];

/**
 * Scroll-triggered architectural entrance wrapper powered by motion/react.
 * Uses an unclipped outer sentinel with useInView(amount: 'some') so curtain
 * and sticky elements always reveal reliably without clip-path observer stalls,
 * and uses hydration-safe reduced-motion handling.
 */
export default function EditorialReveal({
  children,
  className,
  delay = 0,
  yOffset = 20,
  variant = 'fade-up',
}: EditorialRevealProps) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const isInView = useInView(sentinelRef, { once: true, amount: 'some' });
  const prefersReducedMotion = useSafeReducedMotion();
  const revealed = prefersReducedMotion || isInView;

  if (variant === 'hairline') {
    return (
      <div ref={sentinelRef} className={children ? className : undefined}>
        <motion.div
          aria-hidden={!children}
          initial={false}
          animate={{ scaleX: revealed ? 1 : 0 }}
          transition={{
            duration: prefersReducedMotion ? 0 : 0.65,
            delay: prefersReducedMotion ? 0 : delay,
            ease: EDITORIAL_EASE,
          }}
          className={`origin-left ${
            children
              ? ''
              : `h-px w-full bg-[#E4E4E7] dark:bg-[#27272A] ${className ?? ''}`
          }`}
        >
          {children}
        </motion.div>
      </div>
    );
  }

  if (variant === 'line') {
    return (
      <div ref={sentinelRef} className={`overflow-hidden ${className ?? ''}`}>
        <motion.div
          initial={{ y: '105%' }}
          animate={{ y: revealed ? '0%' : '105%' }}
          transition={{
            duration: prefersReducedMotion ? 0 : 0.62,
            delay: prefersReducedMotion ? 0 : delay,
            ease: EDITORIAL_EASE,
          }}
        >
          {children}
        </motion.div>
      </div>
    );
  }

  if (variant === 'curtain') {
    return (
      <div ref={sentinelRef} className={`overflow-hidden ${className ?? ''}`}>
        <motion.div
          initial={{ clipPath: 'inset(0% 0% 100% 0%)' }}
          animate={{
            clipPath: revealed
              ? 'inset(0% 0% 0% 0%)'
              : 'inset(0% 0% 100% 0%)',
          }}
          transition={{
            duration: prefersReducedMotion ? 0 : 0.72,
            delay: prefersReducedMotion ? 0 : delay,
            ease: EDITORIAL_EASE,
          }}
          className="h-full w-full"
        >
          <motion.div
            initial={{ scale: 1.05 }}
            animate={{ scale: revealed ? 1 : 1.05 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.78,
              delay: prefersReducedMotion ? 0 : delay,
              ease: EDITORIAL_EASE,
            }}
            className="h-full w-full"
          >
            {children}
          </motion.div>
        </motion.div>
      </div>
    );
  }

  return (
    <div ref={sentinelRef} className={className}>
      <motion.div
        initial={{ opacity: 0, y: yOffset }}
        animate={{ opacity: revealed ? 1 : 0, y: revealed ? 0 : yOffset }}
        transition={{
          duration: prefersReducedMotion ? 0 : 0.6,
          delay: prefersReducedMotion ? 0 : delay,
          ease: EDITORIAL_EASE,
        }}
        className="h-full w-full"
      >
        {children}
      </motion.div>
    </div>
  );
}

function subscribeDesktopViewport(callback: () => void) {
  const mql = window.matchMedia('(min-width: 1024px)');
  mql.addEventListener('change', callback);
  return () => mql.removeEventListener('change', callback);
}

function getDesktopViewportSnapshot() {
  return window.matchMedia('(min-width: 1024px)').matches;
}

function getServerDesktopViewportSnapshot() {
  return false;
}

function subscribeFinePointer(callback: () => void) {
  const mql = window.matchMedia('(hover: hover) and (pointer: fine)');
  mql.addEventListener('change', callback);
  return () => mql.removeEventListener('change', callback);
}

function getFinePointerSnapshot() {
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

function getServerFinePointerSnapshot() {
  return false;
}

interface EditorialParallaxProps {
  children: ReactNode;
  className?: string;
  /** Vertical parallax amplitude in pixels (default 16). */
  offset?: number;
  /** When true, applies parallax only at lg+ (1024px+) viewports. */
  desktopOnly?: boolean;
}

function ActiveEditorialParallax({
  children,
  className,
  offset,
}: {
  children: ReactNode;
  className?: string;
  offset: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const rawY = useTransform(scrollYProgress, [0, 1], [-offset, offset]);
  const y = useSpring(rawY, { stiffness: 160, damping: 28, mass: 0.3 });

  return (
    <div ref={ref} className={className}>
      <motion.div style={{ y }} className="h-full w-full">
        {children}
      </motion.div>
    </div>
  );
}

/**
 * Passive scroll-linked vertical parallax wrapper using spring-smoothed useScroll + useTransform.
 * Avoids attaching scroll listeners entirely when disabled via reduced-motion or mobile viewports.
 */
export function EditorialParallax({
  children,
  className,
  offset = 16,
  desktopOnly = false,
}: EditorialParallaxProps) {
  const prefersReducedMotion = useSafeReducedMotion();
  const isDesktop = useSyncExternalStore(
    subscribeDesktopViewport,
    getDesktopViewportSnapshot,
    getServerDesktopViewportSnapshot,
  );

  if (prefersReducedMotion || (desktopOnly && !isDesktop) || offset === 0) {
    return <div className={className}>{children}</div>;
  }

  return (
    <ActiveEditorialParallax className={className} offset={offset}>
      {children}
    </ActiveEditorialParallax>
  );
}

function ActiveVelocitySkewCard({
  children,
  className,
  maxDeg,
}: {
  children: ReactNode;
  className?: string;
  maxDeg: number;
}) {
  const { scrollY } = useScroll();
  const scrollVelocity = useVelocity(scrollY);
  const rawSkew = useTransform(scrollVelocity, (v) =>
    clampVelocitySkew(v, maxDeg),
  );
  const skewY = useSpring(rawSkew, {
    stiffness: 260,
    damping: 28,
    mass: 0.35,
  });

  return (
    <motion.div
      style={{ skewY, transformOrigin: 'center center' }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Spring-damped scroll velocity skew wrapper for editorial project cards.
 * Responds to scroll momentum with a tight, tactile skewY lean (±2.1deg max)
 * on fine-pointer desktop devices and cleanly no-ops on touch or reduced motion.
 */
export function VelocitySkewCard({
  children,
  className,
  maxDeg = 2.1,
}: {
  children: ReactNode;
  className?: string;
  maxDeg?: number;
}) {
  const prefersReducedMotion = useSafeReducedMotion();
  const isFinePointer = useSyncExternalStore(
    subscribeFinePointer,
    getFinePointerSnapshot,
    getServerFinePointerSnapshot,
  );

  if (prefersReducedMotion || !isFinePointer) {
    return <div className={className}>{children}</div>;
  }

  return (
    <ActiveVelocitySkewCard className={className} maxDeg={maxDeg}>
      {children}
    </ActiveVelocitySkewCard>
  );
}

/**
 * Kinetic vertical odometer numeral for section headers (`02.`, `03.`, `04.`, `05.`, `06.`).
 * Rolls cleanly into place on viewport entry with tabular numerals.
 */
export function KineticSectionNumber({
  value,
  className = '',
}: {
  value: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const isInView = useInView(ref, { once: true, amount: 'some' });
  const prefersReducedMotion = useSafeReducedMotion();
  const revealed = prefersReducedMotion || isInView;

  return (
    <span
      ref={ref}
      className={`inline-flex overflow-hidden align-baseline font-mono text-xs tabular-nums text-[#71717A] dark:text-[#A1A1AA] ${className}`}
    >
      <motion.span
        initial={prefersReducedMotion ? false : { y: '115%', opacity: 0 }}
        animate={revealed ? { y: '0%', opacity: 1 } : { y: '115%', opacity: 0 }}
        transition={{
          duration: prefersReducedMotion ? 0 : 0.56,
          ease: EDITORIAL_EASE,
        }}
        className="inline-block"
      >
        {value}
      </motion.span>
    </span>
  );
}

/**
 * Subtle magnetic cursor micro-pull (±4px) for primary CTAs on fine-pointer desktop devices.
 */
export function MagneticHover({
  children,
  className,
  strength = 4,
}: {
  children: ReactNode;
  className?: string;
  strength?: number;
}) {
  const prefersReducedMotion = useSafeReducedMotion();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 320, damping: 24, mass: 0.22 });
  const springY = useSpring(y, { stiffness: 320, damping: 24, mass: 0.22 });

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || event.pointerType !== 'mouse') return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    x.set(Math.max(-strength, Math.min(strength, dx * 0.12)));
    y.set(Math.max(-strength, Math.min(strength, dy * 0.16)));
  };

  const handlePointerLeave = () => {
    x.set(0);
    y.set(0);
  };

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{ x: springX, y: springY }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
