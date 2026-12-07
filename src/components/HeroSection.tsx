'use client';

import { ArrowDownRight, ArrowRight } from 'lucide-react';
import { PROFILE } from '../data/profile';
import HeroCanvasSlot from './HeroCanvasSlot';

export default function HeroSection() {
  return (
    <section
      id="top"
      aria-label="Hero and Interactive Studio Workbench"
      className="w-full border-b border-[#E4E4E7] bg-[#FAFAFA] transition-colors duration-200 dark:border-[#27272A] dark:bg-[#09090B]"
    >
      {/* Compact editorial identity bar above the unobstructed 3D workbench */}
      <div className="border-b border-[#E4E4E7] dark:border-[#27272A]">
        <div className="mx-auto max-w-6xl px-6 py-5 sm:py-6 lg:px-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
            <div className="max-w-2xl">
              <div className="mb-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-xs text-[#71717A] dark:text-[#A1A1AA]">
                <span className="tabular-nums text-[#09090B] dark:text-[#FAFAFA]">
                  01.
                </span>
                <span
                  aria-hidden="true"
                  className="inline-block h-px w-5 bg-[#18181B] dark:bg-[#E4E4E7]"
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
                  Age {PROFILE.age} · {PROFILE.degreeShort},{' '}
                  {PROFILE.universityShort}
                </span>
              </div>

              <h1 className="font-serif text-balance text-3xl font-medium tracking-[-0.025em] text-[#09090B] dark:text-[#FAFAFA] sm:text-4xl lg:text-[2.65rem] lg:leading-[1.08]">
                Building full-stack web systems,{' '}
                <em className="italic font-normal">tactile</em> UI/UX, and
                interactive 3D experiences.
              </h1>
            </div>

            <div className="flex flex-col gap-4 lg:items-end">
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="#work"
                  className="group inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-sm bg-[#09090B] px-5 py-2.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#27272A] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                >
                  <span>Inspect Work</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                    strokeWidth={1.5}
                  />
                </a>

                <a
                  href="#design"
                  className="group inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-sm border border-[#E4E4E7] bg-white px-5 py-2.5 text-sm font-medium text-[#18181B] transition-colors duration-150 hover:border-[#18181B] dark:border-[#27272A] dark:bg-[#111113] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                >
                  <span>Design &amp; Editorial</span>
                  <ArrowDownRight
                    className="h-4 w-4 text-[#71717A] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:translate-y-0.5 group-hover:text-[#18181B] dark:text-[#A1A1AA] dark:group-hover:text-[#FAFAFA]"
                    strokeWidth={1.5}
                  />
                </a>
              </div>

              <dl className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                <div className="flex items-center gap-1.5">
                  <dt className="text-[#A1A1AA] dark:text-[#71717A]">
                    Education
                  </dt>
                  <dd className="text-[#18181B] dark:text-[#E4E4E7]">
                    BSIT · {PROFILE.universityShort}
                  </dd>
                </div>
                <div className="flex items-center gap-1.5">
                  <dt className="text-[#A1A1AA] dark:text-[#71717A]">Focus</dt>
                  <dd className="text-[#18181B] dark:text-[#E4E4E7]">
                    UI/UX · Full-Stack · 3D
                  </dd>
                </div>
                <div className="flex items-center gap-1.5">
                  <dt className="text-[#A1A1AA] dark:text-[#71717A]">GitHub</dt>
                  <dd className="text-[#18181B] dark:text-[#E4E4E7]">
                    @{PROFILE.githubUsername}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </div>

      {/* Full-width unobstructed interactive 3D studio workbench */}
      <HeroCanvasSlot />
    </section>
  );
}
