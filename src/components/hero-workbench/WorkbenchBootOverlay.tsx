'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { BrandMarkState } from '../../lib/brandMark';
import { useSafeReducedMotion } from '../../lib/useSafeReducedMotion';
import BrandMark from '../BrandMark';

interface WorkbenchBootOverlayProps {
  ready: boolean;
}

const BOOT_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Looped `< / > <-> AV` BrandMark booting overlay for the 3D studio workbench.
 * Loops continuously while WebGL & scene geometry initialize, then parts cleanly
 * with a horizontal CRT scanline aperture reveal once the first 3D frame is painted.
 */
export default function WorkbenchBootOverlay({
  ready,
}: WorkbenchBootOverlayProps) {
  const prefersReducedMotion = useSafeReducedMotion();
  const [morphState, setMorphState] = useState<BrandMarkState>('code');

  useEffect(() => {
    if (ready || prefersReducedMotion) return;

    // Kick off first morph quickly so the visitor immediately sees the signature < / > -> AV motion
    const initialKick = window.setTimeout(() => {
      setMorphState('monogram');
    }, 180);

    const intervalId = window.setInterval(() => {
      setMorphState((prev) => (prev === 'code' ? 'monogram' : 'code'));
    }, 760);

    return () => {
      window.clearTimeout(initialKick);
      window.clearInterval(intervalId);
    };
  }, [ready, prefersReducedMotion]);

  const activeMarkState: BrandMarkState = prefersReducedMotion
    ? 'monogram'
    : morphState;

  return (
    <AnimatePresence>
      {!ready && (
        <motion.div
          key="workbench-boot-overlay"
          data-testid="workbench-boot-overlay"
          aria-live="polite"
          aria-label="Initializing interactive 3D studio workbench"
          initial={{ opacity: 1 }}
          exit={
            prefersReducedMotion
              ? { opacity: 0, transition: { duration: 0.08 } }
              : {
                  opacity: 0,
                  transition: { duration: 0.34, delay: 0.14, ease: BOOT_EASE },
                }
          }
          className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center overflow-hidden bg-[#111114]"
        >
          {/* Upper & lower matte shutters that part vertically on CRT wake */}
          <motion.div
            aria-hidden="true"
            initial={{ y: '0%' }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { y: '-100%', transition: { duration: 0.42, ease: BOOT_EASE } }
            }
            className="pointer-events-none absolute inset-x-0 top-0 h-1/2 border-b border-[#27272A]/80 bg-[#111114]"
          />
          <motion.div
            aria-hidden="true"
            initial={{ y: '0%' }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { y: '100%', transition: { duration: 0.42, ease: BOOT_EASE } }
            }
            className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 border-t border-[#27272A]/80 bg-[#111114]"
          />

          {/* Crisp 1px horizontal CRT phosphor scanline flash on reveal */}
          {!prefersReducedMotion && (
            <motion.div
              aria-hidden="true"
              initial={{ scaleX: 0, opacity: 0 }}
              exit={{
                scaleX: [0.15, 1, 1],
                opacity: [0.95, 0.85, 0],
                transition: { duration: 0.36, ease: BOOT_EASE },
              }}
              className="pointer-events-none absolute inset-x-0 top-1/2 z-20 h-px -translate-y-1/2 bg-[#FAFAFA]"
            />
          )}

          {/* Subtle monochrome CRT scanline texture */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage:
                'repeating-linear-gradient(0deg, #ffffff 0px, #ffffff 1px, transparent 1px, transparent 3px)',
            }}
          />

          {/* Centered looped BrandMark + minimal monochrome progress hairline */}
          <motion.div
            initial={{ opacity: 1, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : {
                    opacity: 0,
                    scale: 0.94,
                    transition: { duration: 0.2, ease: BOOT_EASE },
                  }
            }
            className="relative z-10 flex flex-col items-center gap-4 px-6 text-center"
          >
            <BrandMark
              state={activeMarkState}
              className="h-10 w-[112px] text-[#FAFAFA]"
            />

            <div className="w-36 overflow-hidden bg-[#27272A]">
              <motion.div
                aria-hidden="true"
                initial={{ x: '-100%' }}
                animate={
                  prefersReducedMotion
                    ? { x: '0%' }
                    : {
                        x: ['-100%', '100%'],
                        transition: {
                          repeat: Infinity,
                          duration: 1.25,
                          ease: 'easeInOut',
                        },
                      }
                }
                className="h-px w-full bg-[#FAFAFA]"
              />
            </div>

            <p className="font-mono text-[11px] tracking-[0.04em] text-[#A1A1AA]">
              Warming up workbench...
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
