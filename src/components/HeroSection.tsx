'use client';

import { ArrowDownRight, ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import { PROFILE } from '../data/profile';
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
      aria-label="Hero and Introduction"
      className="relative flex min-h-[88vh] w-full items-center overflow-hidden border-b border-[#E4E4E7] bg-[#FAFAFA] transition-colors duration-200 dark:border-[#27272A] dark:bg-[#09090B]"
    >
      {/* Full-bleed isolated Three.js WebGL centerpiece container (ready for .glb avatar swap) */}
      <HeroCanvasSlot />

      {/* Left-aligned editorial monograph overlay with folded Intro identity */}
      <div className="relative z-10 mx-auto w-full max-w-6xl px-6 py-24 sm:py-28 lg:px-8">
        <div className="max-w-xl lg:max-w-[540px]">
          <motion.div
            {...animateProps(0.05)}
            className="mb-7 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-xs text-[#71717A] dark:text-[#A1A1AA]"
          >
            <span className="tabular-nums text-[#09090B] dark:text-[#FAFAFA]">
              01.
            </span>
            <span
              aria-hidden="true"
              className="inline-block h-px w-6 bg-[#18181B] dark:bg-[#E4E4E7]"
            />
            <span className="font-sans font-medium text-[#18181B] dark:text-[#FAFAFA]">
              {PROFILE.fullName}
            </span>
            <span
              aria-hidden="true"
              className="text-[#D4D4D8] dark:text-[#3F3F46]"
            >
              ·
            </span>
            <span>
              Age {PROFILE.age} · {PROFILE.degreeShort}, {PROFILE.universityShort}
            </span>
          </motion.div>

          <motion.h1
            {...animateProps(0.12)}
            className="font-serif text-balance text-4xl font-medium tracking-[-0.025em] text-[#09090B] dark:text-[#FAFAFA] sm:text-5xl lg:text-[3.55rem] lg:leading-[1.07]"
          >
            Building full-stack web systems,{' '}
            <em className="italic font-normal">tactile</em> UI/UX, and
            interactive 3D experiences.
          </motion.h1>

          <motion.p
            {...animateProps(0.2)}
            className="mt-6 max-w-lg text-base leading-relaxed text-[#52525B] dark:text-[#A1A1AA] sm:text-[17px]"
          >
            BSIT student and hobbyist developer who loves to design and
            create—from multi-branch commerce software and campus editorial
            layouts to procedural Three.js worlds.
          </motion.p>

          <motion.div
            {...animateProps(0.28)}
            className="mt-9 flex flex-wrap items-center gap-4"
          >
            <a
              href="#work"
              className="group inline-flex min-h-11 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-sm bg-[#09090B] px-6 py-3 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#27272A] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
            >
              <span>Inspect Work</span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                strokeWidth={1.5}
              />
            </a>

            <a
              href="#design"
              className="group inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-sm border border-[#E4E4E7] bg-white px-6 py-3 text-sm font-medium text-[#18181B] transition-colors duration-150 hover:border-[#18181B] dark:border-[#27272A] dark:bg-[#111113] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
            >
              <span>Design &amp; Editorial</span>
              <ArrowDownRight
                className="h-4 w-4 text-[#71717A] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:translate-y-0.5 group-hover:text-[#18181B] dark:text-[#A1A1AA] dark:group-hover:text-[#FAFAFA]"
                strokeWidth={1.5}
              />
            </a>
          </motion.div>

          {/* Compact folded Intro facts ledger (unboxed hairlines, zero pills) */}
          <motion.dl
            {...animateProps(0.34)}
            className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-[#E4E4E7] pt-5 dark:border-[#27272A]"
          >
            <div>
              <dt className="font-mono text-[10px] text-[#71717A] dark:text-[#A1A1AA]">
                Education
              </dt>
              <dd className="mt-1 text-xs font-medium text-[#09090B] dark:text-[#FAFAFA]">
                BSIT · {PROFILE.universityShort}
              </dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] text-[#71717A] dark:text-[#A1A1AA]">
                Focus
              </dt>
              <dd className="mt-1 text-xs font-medium text-[#09090B] dark:text-[#FAFAFA]">
                UI/UX · Full-Stack · 3D
              </dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] text-[#71717A] dark:text-[#A1A1AA]">
                GitHub
              </dt>
              <dd className="mt-1 font-mono text-xs text-[#09090B] dark:text-[#FAFAFA]">
                @{PROFILE.githubUsername}
              </dd>
            </div>
          </motion.dl>
        </div>
      </div>

      {/* Quiet unboxed editorial interaction note */}
      <div className="pointer-events-none absolute right-6 bottom-6 z-10 hidden sm:block lg:right-8">
        <p className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
          Interactive WebGL · Move cursor to orbit
        </p>
      </div>
    </section>
  );
}
