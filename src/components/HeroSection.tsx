'use client';

import { ArrowDownRight, ArrowRight } from 'lucide-react';
import { PROJECTS, type ProjectItem } from '../data/projects';
import type { CmsProfileData } from '../lib/cmsTypes';
import { getDefaultCmsProfile } from '../lib/cmsValidation';
import { MagneticHover } from './EditorialReveal';
import HeroCanvasSlot from './HeroCanvasSlot';
import { useSiteExperience } from './SiteExperienceProvider';

const DEFAULT_PROFILE = getDefaultCmsProfile();

interface HeroSectionProps {
  profile?: CmsProfileData;
  projects?: readonly ProjectItem[];
}

export default function HeroSection({
  profile = DEFAULT_PROFILE,
  projects = PROJECTS,
}: HeroSectionProps) {
  const { siteControls, effectiveRecruiterClean, mobileLite } =
    useSiteExperience();
  const composition = siteControls.hero.stageComposition;
  const heroScanlines =
    !effectiveRecruiterClean &&
    !mobileLite &&
    siteControls.atmosphere.scanlineScope === 'hero-only';

  const identityBlock = (
    <div className="flex flex-col gap-5 sm:gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
      <div className="max-w-2xl">
        <div className="mb-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-xs text-[var(--av-muted)]">
          <span className="tabular-nums text-[var(--av-ink)]">01.</span>
          <span
            aria-hidden="true"
            className="inline-block h-px w-5 bg-[var(--av-ink)]"
          />
          <span className="font-sans font-medium text-[var(--av-ink)]">
            {profile.fullName}
          </span>
          <span aria-hidden="true" className="opacity-40">
            ·
          </span>
          <span>
            Age {profile.age} · {profile.degreeShort}, {profile.universityShort}
          </span>
          {profile.siteControls?.availability.visible ? (
            <span
              data-testid="availability-badge"
              className="ml-1 inline-flex items-center gap-1.5 rounded-full border border-[var(--av-border)] bg-[var(--av-surface)] px-2.5 py-0.5 font-mono text-[10.5px] font-medium text-[var(--av-ink)]"
            >
              <span
                aria-hidden="true"
                className={`inline-block h-1.5 w-1.5 rounded-full ${
                  profile.siteControls.availability.status === 'available'
                    ? 'bg-emerald-500 animate-pulse motion-reduce:animate-none'
                    : profile.siteControls.availability.status === 'selective'
                      ? 'bg-amber-500'
                      : 'bg-zinc-400'
                }`}
              />
              <span>{profile.siteControls.availability.label}</span>
            </span>
          ) : null}
        </div>

        <h1 className="font-serif text-balance text-[1.75rem] leading-[1.14] font-medium tracking-[-0.025em] text-[var(--av-ink)] sm:text-4xl lg:text-[2.65rem] lg:leading-[1.08]">
          {profile.heroHeadlinePrefix}{' '}
          {profile.heroHeadlineEmphasis ? (
            <em className="italic font-normal">
              {profile.heroHeadlineEmphasis}
            </em>
          ) : null}{' '}
          {profile.heroHeadlineSuffix}
        </h1>
      </div>

      <div className="flex flex-col gap-4 lg:items-end">
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <MagneticHover>
            <a
              href="#work"
              className="group inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-sm bg-[var(--av-accent)] px-4 py-2.5 text-sm font-medium text-[var(--av-accent-ink)] transition-opacity duration-150 hover:opacity-90 sm:px-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--av-ink)]"
            >
              <span>Inspect Work</span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                strokeWidth={1.5}
              />
            </a>
          </MagneticHover>

          <MagneticHover>
            <a
              href="#design"
              className="group inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-sm border border-[var(--av-border)] bg-[var(--av-surface)] px-4 py-2.5 text-sm font-medium text-[var(--av-ink)] transition-colors duration-150 hover:border-[var(--av-ink)] sm:px-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--av-ink)]"
            >
              <span>Design &amp; Editorial</span>
              <ArrowDownRight
                className="h-4 w-4 text-[var(--av-muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:translate-y-0.5 group-hover:text-[var(--av-ink)]"
                strokeWidth={1.5}
              />
            </a>
          </MagneticHover>
        </div>

        <dl className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono text-[11px] text-[var(--av-muted)]">
          <div className="flex items-center gap-1.5">
            <dt className="opacity-70">Education</dt>
            <dd className="text-[var(--av-ink)]">
              BSIT · {profile.universityShort}
            </dd>
          </div>
          <div className="flex items-center gap-1.5">
            <dt className="opacity-70">Focus</dt>
            <dd className="text-[var(--av-ink)]">{profile.heroFocusSummary}</dd>
          </div>
          <div className="flex items-center gap-1.5">
            <dt className="opacity-70">GitHub</dt>
            <dd className="text-[var(--av-ink)]">@{profile.githubUsername}</dd>
          </div>
        </dl>
      </div>
    </div>
  );

  const stageSlot = (
    <div className="relative">
      <HeroCanvasSlot
        projects={projects}
        workbenchConfig={profile.workbench}
        companionConfig={profile.companion}
      />
      {heroScanlines ? (
        <div
          aria-hidden="true"
          className="av-scanline-overlay pointer-events-none absolute inset-0 z-20"
        />
      ) : null}
    </div>
  );

  if (composition === 'editorial-split') {
    return (
      <section
        id="top"
        aria-label="Hero and Interactive Studio Stage"
        className="relative z-10 w-full border-b border-[var(--av-border)] bg-[var(--av-bg)] transition-colors duration-200"
      >
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:gap-8 lg:px-8">
          <div className="[&>div]:flex-col [&>div]:items-start [&>div>div:last-child]:items-start">
            {identityBlock}
          </div>
          <div className="overflow-hidden border border-[var(--av-border)]">
            {stageSlot}
          </div>
        </div>
      </section>
    );
  }

  if (composition === 'blueprint-frame') {
    return (
      <section
        id="top"
        aria-label="Hero and Interactive Studio Stage"
        className="relative z-10 w-full border-b border-[var(--av-border)] bg-[var(--av-bg)] transition-colors duration-200"
      >
        <div className="border-b border-[var(--av-border)]">
          <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
            {identityBlock}
          </div>
        </div>
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="relative border border-dashed border-[var(--av-border)] p-2">
            <span aria-hidden="true" className="absolute -top-2 -left-2 font-mono text-[10px] text-[var(--av-muted)]">+</span>
            <span aria-hidden="true" className="absolute -top-2 -right-2 font-mono text-[10px] text-[var(--av-muted)]">+</span>
            <span aria-hidden="true" className="absolute -bottom-2 -left-2 font-mono text-[10px] text-[var(--av-muted)]">+</span>
            <span aria-hidden="true" className="absolute -bottom-2 -right-2 font-mono text-[10px] text-[var(--av-muted)]">+</span>
            <div className="overflow-hidden border border-[var(--av-border)]">
              {stageSlot}
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (composition === 'compact-banner') {
    return (
      <section
        id="top"
        aria-label="Hero and Interactive Studio Stage"
        className="relative z-10 w-full border-b border-[var(--av-border)] bg-[var(--av-bg)] transition-colors duration-200"
      >
        <div className="border-b border-[var(--av-border)]">
          <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6 lg:px-8">
            {identityBlock}
          </div>
        </div>
        <div className="max-h-[420px] overflow-hidden">{stageSlot}</div>
      </section>
    );
  }

  return (
    <section
      id="top"
      aria-label="Hero and Interactive Studio Workbench"
      className="relative z-10 w-full border-b border-[var(--av-border)] bg-[var(--av-bg)] transition-colors duration-200"
    >
      <div className="border-b border-[var(--av-border)]">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
          {identityBlock}
        </div>
      </div>
      {stageSlot}
    </section>
  );
}
