'use client';

import { useRef, useSyncExternalStore, type ReactNode } from 'react';
import {
  motion,
  useInView,
  useScroll,
  useTransform,
} from 'motion/react';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';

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
  const y = useTransform(scrollYProgress, [0, 1], [-offset, offset]);

  return (
    <div ref={ref} className={className}>
      <motion.div style={{ y }} className="h-full w-full">
        {children}
      </motion.div>
    </div>
  );
}

/**
 * Passive scroll-linked vertical parallax wrapper using useScroll + useTransform.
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
