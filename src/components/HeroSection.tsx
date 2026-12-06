'use client';

import { ArrowDownRight, ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';
import HeroCanvasSlot from './HeroCanvasSlot';

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export default function HeroSection() {
  const prefersReducedMotion = useSafeReducedMotion();

  const animateProps = (delay: number) => ({
    initial: { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: {
      duration: prefersReducedMotion ? 0 : 0.65,
      delay: prefersReducedMotion ? 0 : delay,
      ease: EDITORIAL_EASE,
    },
  });

  return (
    <section
      id="top"
      aria-label="Introduction"
      className="relative flex min-h-[90vh] w-full items-center overflow-hidden border-b border-[#E4E4E7] bg-[#FAFAFA] dark:border-[#27272A] dark:bg-[#09090B] transition-colors duration-200"
    >
      {/* Full-bleed isolated Three.js WebGL background canvas */}
      <HeroCanvasSlot />

      {/* Left-aligned editorial monograph overlay */}
      <div className="relative z-10 mx-auto w-full max-w-6xl px-6 py-24 sm:py-28 lg:px-8">
        <div className="max-w-xl lg:max-w-[570px]">
          <motion.div
            {...animateProps(0.05)}
            className="mb-7 flex items-center gap-3 text-xs font-medium tracking-[0.06em] text-[#71717A] dark:text-[#A1A1AA]"
          >
            <span
              aria-hidden="true"
              className="inline-block h-px w-8 bg-[#18181B] dark:bg-[#E4E4E7]"
            />
            <span>Dominique Anton E. Valois</span>
            <span aria-hidden="true" className="text-[#D4D4D8] dark:text-[#3F3F46]">
              ·
            </span>
            <span>BSIT Student &amp; Hobbyist Developer</span>
          </motion.div>

          <motion.h1
            {...animateProps(0.12)}
            className="font-serif text-balance text-4xl font-medium tracking-[-0.025em] text-[#09090B] dark:text-[#FAFAFA] sm:text-5xl lg:text-[3.65rem] lg:leading-[1.06]"
          >
            Designing{' '}
            <em className="italic font-normal">tactile</em> interfaces and
            interactive 3D web experiences.
          </motion.h1>

          <motion.p
            {...animateProps(0.2)}
            className="mt-7 max-w-lg text-base leading-relaxed text-[#52525B] dark:text-[#A1A1AA] sm:text-[17px]"
          >
            Crafting structured UI/UX systems, resilient full-stack software,
            and real-time WebGL prototypes where editorial restraint meets
            spatial engineering.
          </motion.p>

          <motion.div
            {...animateProps(0.28)}
            className="mt-10 flex flex-wrap items-center gap-4"
          >
            <a
              href="#work"
              className="group inline-flex min-h-11 items-center gap-2.5 rounded-sm bg-[#09090B] px-6 py-3 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#27272A] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
            >
              <span>View Main Project</span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                strokeWidth={1.5}
              />
            </a>

            <a
              href="#introduction"
              className="group inline-flex min-h-11 items-center gap-2 rounded-sm border border-[#E4E4E7] bg-white px-6 py-3 text-sm font-medium text-[#18181B] transition-colors duration-150 hover:border-[#18181B] dark:border-[#27272A] dark:bg-[#111113] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
            >
              <span>Introduction &amp; Bio</span>
              <ArrowDownRight
                className="h-4 w-4 text-[#71717A] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:translate-y-0.5 group-hover:text-[#18181B] dark:text-[#A1A1AA] dark:group-hover:text-[#FAFAFA]"
                strokeWidth={1.5}
              />
            </a>
          </motion.div>
        </div>
      </div>

      {/* Quiet unboxed editorial interaction note (zero pill border, zero backdrop-blur) */}
      <div className="pointer-events-none absolute right-6 bottom-6 z-10 hidden sm:block lg:right-8">
        <p className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
          Interactive WebGL · Move cursor to orbit
        </p>
      </div>
    </section>
  );
}
