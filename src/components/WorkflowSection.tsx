'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { PROFILE, SKILL_ITEMS } from '../data/profile';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';
import { SKILL_QUIPS } from '../lib/witty';
import EditorialReveal, { KineticSectionNumber } from './EditorialReveal';
import GitHubActivitySection from './GitHubActivitySection';
import TechSkillIcon from './TechSkillIcon';

const BIO_STEPS = [
  { id: '01', domId: 'bio-step-01', label: 'Bio & Positioning' },
  { id: '02', domId: 'bio-step-02', label: 'Systems & Craft' },
  { id: '03', domId: 'bio-step-03', label: 'Build Philosophy' },
  { id: '04', domId: 'bio-step-04', label: 'Stack & Tech' },
  { id: '05', domId: 'bio-step-05', label: 'GitHub Activity' },
] as const;

type BioStepId = (typeof BIO_STEPS)[number]['id'];

export default function WorkflowSection() {
  const prefersReducedMotion = useSafeReducedMotion();
  const [activeStep, setActiveStep] = useState<BioStepId>('01');
  const [activeSkillId, setActiveSkillId] = useState<string | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const rootEl = sectionRef.current;
    if (!rootEl || typeof IntersectionObserver === 'undefined') return;

    const stepElements = rootEl.querySelectorAll<HTMLElement>(
      '[data-workflow-step]',
    );
    if (stepElements.length === 0) return;

    const visibleMap = new Map<BioStepId, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const stepId = (entry.target as HTMLElement).dataset
            .workflowStep as BioStepId | undefined;
          if (!stepId) return;
          if (entry.isIntersecting) {
            visibleMap.set(stepId, entry.intersectionRatio);
          } else {
            visibleMap.delete(stepId);
          }
        });

        if (visibleMap.size > 0) {
          const ordered = BIO_STEPS.map((s) => s.id).filter((id) =>
            visibleMap.has(id),
          );
          if (ordered.length > 0) {
            setActiveStep(ordered[0]);
          }
        }
      },
      {
        rootMargin: '-18% 0px -48% 0px',
        threshold: [0, 0.2, 0.5, 0.8],
      },
    );

    stepElements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const handleJumpToStep = (stepId: BioStepId, domId: string) => {
    setActiveStep(stepId);
    const target = document.getElementById(domId);
    if (!target) return;
    target.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'center',
    });
  };

  return (
    <section
      ref={sectionRef}
      id="bio"
      aria-labelledby="bio-github-heading"
      className="w-full bg-transparent transition-colors duration-200"
    >
      <EditorialReveal variant="hairline" />

      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
        {/* Unified Section Header */}
        <div className="mb-12 sm:mb-14">
          <div className="flex flex-col gap-2 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-baseline gap-3">
              <KineticSectionNumber value="05." />
              <EditorialReveal variant="line">
                <h2
                  id="bio-github-heading"
                  className="font-serif text-2xl font-medium tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA] sm:text-3xl"
                >
                  Bio, Stack &amp; GitHub
                </h2>
              </EditorialReveal>
            </div>
            <EditorialReveal delay={0.08} yOffset={10}>
              <p className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
                Background, how I build, tech stack &amp; 52-week commit log
              </p>
            </EditorialReveal>
          </div>
          <EditorialReveal variant="hairline" />
        </div>

        {/* Upper Split-Rail: Sticky Portrait + Reading Index | Bio, Workflow & 11-Skill Tech Ledger */}
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start lg:gap-14">
          {/* Left Column: Compact Sticky 1:1 Full-Color 3D Avatar + Reading Index (fits calc(100vh - 6rem)) */}
          <div
            data-testid="bio-sticky-rail"
            className="lg:sticky lg:top-20 lg:col-span-5 lg:self-start"
          >
            <div className="max-w-[332px]">
              <figure className="group">
                <EditorialReveal variant="curtain" delay={0.04}>
                  <div className="relative overflow-hidden border border-[#E4E4E7] bg-[#F4F4F5] dark:border-[#27272A] dark:bg-[#161618]">
                    <Image
                      src={PROFILE.portraitSrc}
                      alt={PROFILE.portraitAlt}
                      width={1024}
                      height={1024}
                      sizes="(max-width: 1024px) 100vw, 332px"
                      referrerPolicy="no-referrer"
                      className="aspect-square w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.02]"
                    />
                  </div>
                </EditorialReveal>
                <figcaption className="mt-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E4E4E7] pb-2.5 dark:border-[#27272A]">
                  <span className="text-sm font-medium text-[#09090B] dark:text-[#FAFAFA]">
                    {PROFILE.fullName}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                    Age {PROFILE.age} · {PROFILE.universityShort}
                  </span>
                </figcaption>
              </figure>

              {/* Compact Active Step Rail (01–05) sized to stay inside calc(100vh - 6rem) */}
              <nav
                aria-label="Bio and GitHub sections"
                data-testid="workflow-step-rail"
                className="mt-4 hidden lg:block"
              >
                <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                  <span>Reading Index</span>
                  <span data-testid="workflow-active-step">
                    {activeStep} / 05
                  </span>
                </div>
                <ol className="divide-y divide-[#E4E4E7] border-t border-b border-[#E4E4E7] dark:divide-[#27272A] dark:border-[#27272A]">
                  {BIO_STEPS.map((step) => {
                    const isActive = activeStep === step.id;
                    return (
                      <li key={step.id}>
                        <button
                          type="button"
                          onClick={() => handleJumpToStep(step.id, step.domId)}
                          aria-current={isActive ? 'step' : undefined}
                          className={`flex w-full cursor-pointer items-center justify-between py-1.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
                            isActive
                              ? 'text-[#09090B] dark:text-[#FAFAFA]'
                              : 'text-[#71717A] hover:text-[#18181B] dark:text-[#71717A] dark:hover:text-[#D4D4D8]'
                          }`}
                        >
                          <span className="flex items-center gap-3">
                            <span className="font-mono text-[11px] font-medium tabular-nums">
                              {step.id}
                            </span>
                            <span
                              className={`text-xs ${
                                isActive ? 'font-medium' : 'font-normal'
                              }`}
                            >
                              {step.label}
                            </span>
                          </span>
                          <span
                            aria-hidden="true"
                            className={`h-px transition-all duration-200 ${
                              isActive
                                ? 'w-6 bg-[#09090B] dark:bg-[#FAFAFA]'
                                : 'w-2 bg-[#D4D4D8] dark:bg-[#3F3F46]'
                            }`}
                          />
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </nav>
            </div>
          </div>

          {/* Right Column: Bio, Systems Craft, Philosophy & 11-Skill Tech Ledger */}
          <div className="space-y-12 lg:col-span-7">
            {/* Phase 01: Bio & Positioning */}
            <div
              id="bio-step-01"
              data-workflow-step="01"
              className="scroll-mt-28"
            >
              <EditorialReveal delay={0.06}>
                <div className="font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                  01 · Bio &amp; Positioning
                </div>
                <h3 className="mt-3 font-serif text-balance text-2xl font-medium tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA] sm:text-3xl lg:leading-[1.22]">
                  Interface clarity first, backed by deliberate relational
                  architecture and tactile WebGL prototyping.
                </h3>

                <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#52525B] dark:text-[#D4D4D8]">
                  {PROFILE.bio}
                </p>

                <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#52525B] dark:text-[#A1A1AA] sm:text-[15px]">
                  Every build starts with structural information hierarchy,
                  predictable data schemas, and quiet interaction rhythm—so
                  whether it is multi-branch operational commerce software or a
                  real-time Three.js scene, it stays legible, fast, and
                  trustworthy under daily use.
                </p>
              </EditorialReveal>
            </div>

            {/* Phase 02: Systems & Interaction Craft */}
            <div
              id="bio-step-02"
              data-workflow-step="02"
              className="scroll-mt-28 pt-10"
            >
              <EditorialReveal variant="hairline" className="mb-8" />
              <EditorialReveal delay={0.06}>
                <div className="font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                  02 · Systems &amp; Craft
                </div>
                <h4 className="mt-2.5 font-serif text-xl font-medium tracking-[-0.015em] text-[#09090B] dark:text-[#FAFAFA]">
                  How I Build
                </h4>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#52525B] dark:text-[#D4D4D8] sm:text-[15px]">
                  Complex workflows break when visual polish papers over weak
                  state models. Core domain rules—from transactional FEFO/FIFO
                  stock engines to WebGL camera rigs and touch coordinate
                  mapping—are isolated into pure, unit-tested TypeScript or PHP
                  modules before UI choreography is layered on top.
                </p>
              </EditorialReveal>
            </div>

            {/* Phase 03: Transparent Build Philosophy */}
            <div
              id="bio-step-03"
              data-workflow-step="03"
              className="scroll-mt-28 pt-10"
            >
              <EditorialReveal variant="hairline" className="mb-8" />
              <EditorialReveal delay={0.06}>
                <div className="font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                  03 · Build Philosophy
                </div>
                <h4 className="mt-2.5 font-serif text-xl font-medium tracking-[-0.015em] text-[#09090B] dark:text-[#FAFAFA]">
                  Transparent Build Philosophy
                </h4>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#52525B] dark:text-[#D4D4D8] sm:text-[15px]">
                  All UI/UX direction, relational schema design, visual
                  hierarchy, and quality assurance are led manually with direct
                  product accountability. Agentic AI workflows are used openly
                  to accelerate implementation, rapid prototyping, and
                  regression checks without trading away code readability or
                  interaction craft.
                </p>
              </EditorialReveal>
            </div>

            {/* Phase 04: 11-Skill Technical Stack with Uniform Monochrome Icons */}
            <div
              id="bio-step-04"
              data-workflow-step="04"
              className="scroll-mt-28 pt-10"
            >
              <EditorialReveal variant="hairline" className="mb-8" />
              <EditorialReveal delay={0.06}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                    04 · Core Skills &amp; Stack
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#71717A]">
                    {SKILL_ITEMS.length} technologies
                  </span>
                </div>

                {/* Live cheeky footnote line responding to hover, focus, or tap */}
                <p
                  data-testid="skill-quip-bar"
                  aria-live="polite"
                  className="mt-2.5 min-h-[1.25rem] font-mono text-[11px] text-[#52525B] transition-colors duration-150 dark:text-[#A1A1AA]"
                >
                  {activeSkillId && SKILL_QUIPS[activeSkillId] ? (
                    <>
                      <span className="text-[#09090B] dark:text-[#FAFAFA]">
                        Note:
                      </span>{' '}
                      {SKILL_QUIPS[activeSkillId]}
                    </>
                  ) : (
                    <span className="text-[#A1A1AA] dark:text-[#71717A]">
                      Hover or tap any tool for an honest field note.
                    </span>
                  )}
                </p>

                <ul
                  data-testid="skills-icon-grid"
                  className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-3 sm:gap-x-6 sm:gap-y-3"
                >
                  {SKILL_ITEMS.map((skill, idx) => {
                    const quip = SKILL_QUIPS[skill.id];
                    const isSelected = activeSkillId === skill.id;
                    return (
                      <li key={skill.id} className="relative">
                        <button
                          type="button"
                          title={quip}
                          onMouseEnter={() => setActiveSkillId(skill.id)}
                          onMouseLeave={() =>
                            setActiveSkillId((prev) =>
                              prev === skill.id ? null : prev,
                            )
                          }
                          onFocus={() => setActiveSkillId(skill.id)}
                          onBlur={() =>
                            setActiveSkillId((prev) =>
                              prev === skill.id ? null : prev,
                            )
                          }
                          onClick={() =>
                            setActiveSkillId((prev) =>
                              prev === skill.id ? null : skill.id,
                            )
                          }
                          aria-pressed={isSelected}
                          className={`group/skill flex w-full cursor-pointer items-center justify-between gap-2.5 border-b pb-2.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
                            isSelected
                              ? 'border-[#09090B] dark:border-[#FAFAFA]'
                              : 'border-[#E4E4E7]/85 hover:border-[#09090B] dark:border-[#27272A]/85 dark:hover:border-[#FAFAFA]'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <TechSkillIcon
                              iconKey={skill.iconKey}
                              className={`h-4 w-4 shrink-0 transition-colors duration-150 ${
                                isSelected
                                  ? 'text-[#09090B] dark:text-[#FAFAFA]'
                                  : 'text-[#52525B] group-hover/skill:text-[#09090B] dark:text-[#A1A1AA] dark:group-hover/skill:text-[#FAFAFA]'
                              }`}
                            />
                            <span className="truncate font-mono text-xs font-medium text-[#18181B] dark:text-[#FAFAFA]">
                              {skill.label}
                            </span>
                          </span>
                          <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#A1A1AA] dark:text-[#52525B]">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </EditorialReveal>
            </div>
          </div>
        </div>

        {/* Lower Full-Width Embedded Band: Live GitHub Profile & 52-Week Contribution Activity */}
        <div
          id="bio-step-05"
          data-workflow-step="05"
          className="mt-16 scroll-mt-28 pt-12 sm:mt-20"
        >
          <EditorialReveal variant="hairline" className="mb-10" />
          <div className="mb-6 flex flex-col gap-1.5 sm:flex-row sm:items-baseline sm:justify-between">
            <div className="font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
              05 · GitHub Profile &amp; Contributions
            </div>
            <p className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
              @{PROFILE.githubUsername} · Live profile &amp; 52-week monochrome
              matrix
            </p>
          </div>

          <GitHubActivitySection embedded />
        </div>
      </div>
    </section>
  );
}
