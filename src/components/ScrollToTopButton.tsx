'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useScroll,
  useSpring,
} from 'motion/react';
import { ArrowUp } from 'lucide-react';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';
import CardSnowCap from './CardSnowCap';
import { EDITORIAL_EASE } from './EditorialReveal';

const SHOW_SCROLL_THRESHOLD = 420;

/**
 * Floating monochrome scroll-to-top button ringed by a live SVG circular scroll-progress arc.
 * Appears smoothly once the visitor scrolls past the 3D hero and hides automatically whenever
 * a dialog/drawer modal is open.
 */
export default function ScrollToTopButton() {
  const prefersReducedMotion = useSafeReducedMotion();
  const [visible, setVisible] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 30,
    mass: 0.25,
  });

  // Subtle fine-pointer magnetic micro-pull
  const magX = useMotionValue(0);
  const magY = useMotionValue(0);
  const smoothX = useSpring(magX, { stiffness: 320, damping: 24, mass: 0.2 });
  const smoothY = useSpring(magY, { stiffness: 320, damping: 24, mass: 0.2 });

  useEffect(() => {
    const syncVisibility = () => {
      setVisible(window.scrollY > SHOW_SCROLL_THRESHOLD);
    };

    syncVisibility();
    window.addEventListener('scroll', syncVisibility, { passive: true });
    return () => window.removeEventListener('scroll', syncVisibility);
  }, []);

  useEffect(() => {
    const checkModals = () => {
      const hasDialog = document.querySelector('[role="dialog"]') !== null;
      setModalOpen(hasDialog);
    };

    checkModals();
    const observer = new MutationObserver(checkModals);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['role'],
    });
    return () => observer.disconnect();
  }, []);

  const handlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (prefersReducedMotion || event.pointerType !== 'mouse') return;
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    magX.set(Math.max(-4, Math.min(4, dx * 0.22)));
    magY.set(Math.max(-4, Math.min(4, dy * 0.22)));
  };

  const handlePointerLeave = () => {
    magX.set(0);
    magY.set(0);
  };

  const handleScrollTop = () => {
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  const shouldShow = visible && !modalOpen;

  return (
    <AnimatePresence>
      {shouldShow && (
        <motion.div
          key="scroll-to-top-wrapper"
          initial={
            prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12, scale: 0.9 }
          }
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={
            prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.92 }
          }
          transition={{
            duration: prefersReducedMotion ? 0 : 0.22,
            ease: EDITORIAL_EASE,
          }}
          style={prefersReducedMotion ? undefined : { x: smoothX, y: smoothY }}
          className="fixed right-4 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-30 sm:right-6 sm:bottom-6"
        >
          <button
            ref={buttonRef}
            type="button"
            onClick={handleScrollTop}
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            aria-label="Scroll back to top"
            title="Back to top"
            data-testid="scroll-to-top-button"
            className="group relative inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-white/98 text-[#09090B] transition-colors duration-150 hover:bg-[#09090B] hover:text-white dark:bg-[#111113]/98 dark:text-[#FAFAFA] dark:hover:bg-[#FAFAFA] dark:hover:text-[#09090B] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
          >
            <CardSnowCap variant="button-cap" />
            {/* Live circular scroll progress ring */}
            <svg
              aria-hidden="true"
              viewBox="0 0 44 44"
              className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
            >
              <circle
                cx="22"
                cy="22"
                r="20.5"
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.18"
                strokeWidth="1.25"
              />
              <motion.circle
                cx="22"
                cy="22"
                r="20.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                style={{ pathLength: smoothProgress }}
              />
            </svg>

            <ArrowUp
              className="relative h-4 w-4 transition-transform duration-150 group-hover:-translate-y-0.5"
              strokeWidth={1.65}
            />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
