'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { WORKFLOW_SKILLS } from '../data/projects';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';
import EditorialReveal from './EditorialReveal';

const WORKFLOW_STEPS = [
  { id: '01', domId: 'workflow-step-01', label: 'Positioning' },
  { id: '02', domId: 'workflow-step-02', label: 'Systems & Craft' },
  { id: '03', domId: 'workflow-step-03', label: 'Build Philosophy' },
  { id: '04', domId: 'workflow-step-04', label: 'Stack & Tooling' },
] as const;

type WorkflowStepId = (typeof WORKFLOW_STEPS)[number]['id'];

export default function WorkflowSection() {
  const prefersReducedMotion = useSafeReducedMotion();
  const [activeStep, setActiveStep] = useState<WorkflowStepId>('01');
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const rootEl = sectionRef.current;
    if (!rootEl || typeof IntersectionObserver === 'undefined') return;

    const stepElements = rootEl.querySelectorAll<HTMLElement>(
      '[data-workflow-step]',
    );
    if (stepElements.length === 0) return;

    const visibleMap = new Map<WorkflowStepId, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const stepId = (entry.target as HTMLElement).dataset
            .workflowStep as WorkflowStepId | undefined;
          if (!stepId) return;
          if (entry.isIntersecting) {
            visibleMap.set(stepId, entry.intersectionRatio);
          } else {
            visibleMap.delete(stepId);
          }
        });

        if (visibleMap.size > 0) {
          // Prefer the highest-priority visible step closest to the top of the reading band
          const ordered = WORKFLOW_STEPS.map((s) => s.id).filter((id) =>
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

  const handleJumpToStep = (stepId: WorkflowStepId, domId: string) => {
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
      id="workflow"
      aria-labelledby="workflow-heading"
      className="w-full bg-[#FAFAFA] transition-colors duration-200 dark:bg-[#09090B]"
    >
      <EditorialReveal variant="hairline" />

      <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24 lg:px-8 lg:py-28">
        <div className="mb-14">
          <div className="flex flex-col gap-2 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-xs tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                03.
              </span>
              <EditorialReveal variant="line">
                <h2
                  id="workflow-heading"
                  className="font-serif text-2xl font-medium tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA] sm:text-3xl"
                >
                  About &amp; Workflow
                </h2>
              </EditorialReveal>
            </div>
            <EditorialReveal delay={0.08} yOffset={10}>
              <p className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
                Manual systems architecture paired with transparent tooling
              </p>
            </EditorialReveal>
          </div>
          <EditorialReveal variant="hairline" />
        </div>

        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start lg:gap-14">
          {/* Left Column: Sticky Split-Rail Portrait Plate + Active Phase Indicator (01–04) */}
          <div className="lg:sticky lg:top-24 lg:col-span-5 lg:self-start">
            <figure className="group">
              <EditorialReveal variant="curtain" delay={0.04}>
                <div className="relative overflow-hidden border border-[#E4E4E7] bg-[#EAEAEA] dark:border-[#27272A] dark:bg-[#161618]">
                  <Image
                    src="/assets/aistudio/formal_pic_085b26e6.webp"
                    alt="Portrait of Anton Valois, UI/UX Designer and Creative Developer"
                    width={1000}
                    height={999}
                    sizes="(max-width: 1024px) 100vw, 440px"
                    referrerPolicy="no-referrer"
                    className="aspect-[4/5] w-full object-cover object-top grayscale-[28%] contrast-[1.03] transition-all duration-500 group-hover:grayscale-0"
                  />
                </div>
              </EditorialReveal>
              <figcaption className="mt-4 flex items-baseline justify-between gap-4 border-b border-[#E4E4E7] pb-3 dark:border-[#27272A]">
                <span className="text-sm font-medium text-[#09090B] dark:text-[#FAFAFA]">
                  Anton Valois
                </span>
                <span className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                  Designer &amp; Creative Developer
                </span>
              </figcaption>
            </figure>

            {/* Quiet Active Step Rail (01–04) synced via IntersectionObserver */}
            <nav
              aria-label="Workflow phases"
              data-testid="workflow-step-rail"
              className="mt-6 hidden lg:block"
            >
              <div className="mb-2.5 flex items-center justify-between font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                <span>Reading Index</span>
                <span data-testid="workflow-active-step">
                  {activeStep} / 04
                </span>
              </div>
              <ol className="divide-y divide-[#E4E4E7] border-t border-b border-[#E4E4E7] dark:divide-[#27272A] dark:border-[#27272A]">
                {WORKFLOW_STEPS.map((step) => {
                  const isActive = activeStep === step.id;
                  return (
                    <li key={step.id}>
                      <button
                        type="button"
                        onClick={() => handleJumpToStep(step.id, step.domId)}
                        aria-current={isActive ? 'step' : undefined}
                        className={`flex w-full cursor-pointer items-center justify-between py-2.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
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

          {/* Right Column: 4-Phase Editorial Monograph & Discipline Ledger */}
          <div className="space-y-12 lg:col-span-7">
            {/* Phase 01: Positioning */}
            <div
              id="workflow-step-01"
              data-workflow-step="01"
              className="scroll-mt-28"
            >
              <EditorialReveal delay={0.06}>
                <div className="font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                  01 · Positioning
                </div>
                <h3 className="mt-3 font-serif text-balance text-2xl font-medium tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA] sm:text-3xl lg:leading-[1.22]">
                  Interface clarity first, backed by deliberate relational
                  architecture and tactile WebGL prototyping.
                </h3>

                <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                  Every build starts with structural information hierarchy,
                  predictable data schemas, and quiet interaction rhythm. From
                  multi-branch operational commerce software to real-time
                  Three.js scenes, the objective is software that stays legible,
                  fast, and trustworthy under daily use.
                </p>
              </EditorialReveal>
            </div>

            {/* Phase 02: Systems & Interaction Craft */}
            <div
              id="workflow-step-02"
              data-workflow-step="02"
              className="scroll-mt-28 pt-10"
            >
              <EditorialReveal variant="hairline" className="mb-8" />
              <EditorialReveal delay={0.06}>
                <div className="font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                  02 · Systems &amp; Craft
                </div>
                <h4 className="mt-2.5 font-serif text-xl font-medium tracking-[-0.015em] text-[#09090B] dark:text-[#FAFAFA]">
                  Schema-First UI/UX &amp; Deterministic Engineering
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
              id="workflow-step-03"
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

            {/* Phase 04: Capabilities & Stack */}
            <div
              id="workflow-step-04"
              data-workflow-step="04"
              className="scroll-mt-28 pt-10"
            >
              <EditorialReveal variant="hairline" className="mb-8" />
              <EditorialReveal delay={0.06}>
                <div className="font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                  04 · Core Capabilities &amp; Stack
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-3">
                  {WORKFLOW_SKILLS.map((skill, idx) => (
                    <div
                      key={skill}
                      className="flex items-baseline gap-2.5 border-b border-[#E4E4E7]/80 pb-2.5 dark:border-[#27272A]/80"
                    >
                      <dt className="font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#71717A]">
                        0{idx + 1}
                      </dt>
                      <dd className="font-mono text-xs font-medium text-[#18181B] dark:text-[#FAFAFA]">
                        {skill}
                      </dd>
                    </div>
                  ))}
                </dl>
              </EditorialReveal>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
