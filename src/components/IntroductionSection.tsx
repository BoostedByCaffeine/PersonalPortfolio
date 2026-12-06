'use client';

import { ArrowDownRight } from 'lucide-react';
import { PROFILE } from '../data/profile';
import EditorialReveal from './EditorialReveal';

const IDENTITY_ROWS = [
  { label: 'Name', value: PROFILE.fullName },
  { label: 'Age', value: String(PROFILE.age) },
  { label: 'Program', value: PROFILE.degree },
  { label: 'Institution', value: PROFILE.universityShort },
] as const;

export default function IntroductionSection() {
  return (
    <section
      id="introduction"
      aria-labelledby="introduction-heading"
      className="w-full bg-[#FAFAFA] transition-colors duration-200 dark:bg-[#09090B]"
    >
      <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24 lg:px-8 lg:py-28">
        {/* Section Header */}
        <div className="mb-12">
          <div className="flex flex-col gap-2 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-xs tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                01.
              </span>
              <EditorialReveal variant="line">
                <h2
                  id="introduction-heading"
                  className="font-serif text-2xl font-medium tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA] sm:text-3xl"
                >
                  Introduction
                </h2>
              </EditorialReveal>
            </div>
            <EditorialReveal delay={0.08} yOffset={10}>
              <p className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
                {PROFILE.degreeShort} · {PROFILE.universityShort}
              </p>
            </EditorialReveal>
          </div>
          <EditorialReveal variant="hairline" />
        </div>

        {/* Asymmetric 12-Col Editorial Opener */}
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
          {/* Left 4 cols: Unboxed Identity Ledger */}
          <div className="lg:col-span-4">
            <EditorialReveal delay={0.05}>
              <dl className="divide-y divide-[#E4E4E7] border-t border-b border-[#E4E4E7] dark:divide-[#27272A] dark:border-[#27272A]">
                {IDENTITY_ROWS.map((row) => (
                  <div
                    key={row.label}
                    className="grid grid-cols-12 items-baseline gap-3 py-3.5"
                  >
                    <dt className="col-span-4 font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                      {row.label}
                    </dt>
                    <dd className="col-span-8 text-sm font-medium text-[#09090B] tabular-nums dark:text-[#FAFAFA]">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </EditorialReveal>
          </div>

          {/* Right 8 cols: Editorial Statement & Personal Bio */}
          <div className="lg:col-span-8">
            <EditorialReveal delay={0.08}>
              <p className="font-serif text-balance text-2xl font-medium tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA] sm:text-3xl lg:leading-[1.24]">
                Hi, I&apos;m {PROFILE.fullName}—designing structured full-stack
                web systems and tactile 3D experiences from Sipocot, Camarines
                Sur.
              </p>

              <p className="mt-6 max-w-2xl text-base leading-relaxed text-[#52525B] dark:text-[#D4D4D8] sm:text-[17px]">
                {PROFILE.bio}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-[#E4E4E7] pt-6 dark:border-[#27272A]">
                <a
                  href="#bio"
                  className="group inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#09090B] underline-offset-4 transition-colors hover:underline dark:text-[#FAFAFA] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                >
                  <span>Bio, Skills &amp; GitHub Contributions</span>
                  <ArrowDownRight
                    className="h-3.5 w-3.5 text-[#71717A] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:translate-y-0.5 group-hover:text-[#09090B] dark:text-[#A1A1AA] dark:group-hover:text-[#FAFAFA]"
                    strokeWidth={1.5}
                  />
                </a>

                <a
                  href="#work"
                  className="group inline-flex items-center gap-1.5 font-mono text-xs text-[#71717A] underline-offset-4 transition-colors hover:text-[#09090B] hover:underline dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                >
                  <span>Jump to Main Project</span>
                  <ArrowDownRight
                    className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:translate-y-0.5"
                    strokeWidth={1.5}
                  />
                </a>
              </div>
            </EditorialReveal>
          </div>
        </div>
      </div>
    </section>
  );
}
