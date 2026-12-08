'use client';

import { memo } from 'react';
import { ArrowRight } from 'lucide-react';
import type { ProjectItem } from '../data/projects';
import CardSnowCap from './CardSnowCap';
import EditorialReveal, { EditorialParallax } from './EditorialReveal';
import ProjectPlaceholderFrame from './ProjectPlaceholderFrame';
import ThemeAwareImage from './ThemeAwareImage';

interface FeaturedProjectCardProps {
  project: ProjectItem;
  onSelect: (project: ProjectItem) => void;
}

const FeaturedProjectCard = memo(function FeaturedProjectCard({
  project,
  onSelect,
}: FeaturedProjectCardProps) {
  const secondaryScreens = project.galleryScreens?.slice(1, 3) ?? [];

  return (
    <article className="group relative w-full">
      <CardSnowCap variant="wide" />
      <button
        type="button"
        onClick={() => onSelect(project)}
        aria-label={`View ${project.title} Case Study`}
        className="block w-full cursor-pointer overflow-hidden border border-[#E4E4E7] bg-white text-left transition-colors duration-200 hover:border-[#09090B] dark:border-[#27272A] dark:bg-[#111113] dark:hover:border-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 lg:items-stretch">
          {/* Left Side: Theme-reactive Screenshot Contact Sheet with curtain reveal & subtle desktop parallax */}
          <div className="flex flex-col justify-center overflow-hidden border-b border-[#E4E4E7] bg-[#F4F4F5] dark:border-[#27272A] dark:bg-[#141416] lg:col-span-6 lg:border-r lg:border-b-0">
            <EditorialParallax offset={18} desktopOnly className="h-full w-full">
              {project.heroMedia ? (
                <div className="architectural-dot-grid flex h-full w-full flex-col justify-center p-5 sm:p-7">
                  {/* Primary Hero Plate (01) */}
                  <div className="space-y-1.5">
                    <EditorialReveal variant="curtain">
                      <div className="overflow-hidden border border-[#D4D4D8] bg-white transition-colors duration-200 group-hover:border-[#09090B]/60 dark:border-[#27272A] dark:bg-[#09090B] dark:group-hover:border-[#FAFAFA]/50">
                        <ThemeAwareImage
                          lightSrc={project.heroMedia.lightSrc}
                          darkSrc={project.heroMedia.darkSrc}
                          alt={project.heroMedia.alt}
                          width={1900}
                          height={917}
                          sizes="(max-width: 1024px) 100vw, 540px"
                          priority
                        />
                      </div>
                    </EditorialReveal>
                    {project.galleryScreens?.[0] && (
                      <div className="flex min-w-0 items-center gap-1.5 font-mono text-[10px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                        <span className="shrink-0 font-medium text-[#09090B] dark:text-[#FAFAFA]">
                          {project.galleryScreens[0].index}
                        </span>
                        <span aria-hidden="true" className="shrink-0 opacity-50">
                          ·
                        </span>
                        <span className="min-w-0 truncate">
                          {project.galleryScreens[0].title}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Secondary 2-Up Interface Strip (02 POS + 03 Analytics) */}
                  {secondaryScreens.length > 0 && (
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      {secondaryScreens.map((screen, idx) => (
                        <div key={screen.id} className="min-w-0 space-y-1.5">
                          <EditorialReveal
                            variant="curtain"
                            delay={0.08 + idx * 0.06}
                          >
                            <div className="overflow-hidden border border-[#D4D4D8] bg-white dark:border-[#27272A] dark:bg-[#09090B]">
                              <ThemeAwareImage
                                lightSrc={screen.lightSrc}
                                darkSrc={screen.darkSrc}
                                alt={screen.alt}
                                width={screen.width}
                                height={screen.height}
                                sizes="(max-width: 1024px) 50vw, 260px"
                              />
                            </div>
                          </EditorialReveal>
                          <div className="flex min-w-0 items-center gap-1.5 font-mono text-[10px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                            <span className="shrink-0 font-medium text-[#09090B] dark:text-[#FAFAFA]">
                              {screen.index}
                            </span>
                            <span aria-hidden="true" className="shrink-0 opacity-50">
                              ·
                            </span>
                            <span className="min-w-0 truncate">{screen.title}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E4E7] pt-3 font-mono text-[11px] tabular-nums text-[#71717A] dark:border-[#27272A] dark:text-[#A1A1AA]">
                    <span>Adaptive Light / Dark UI</span>
                    <span>
                      {project.galleryScreens
                        ? `0${project.galleryScreens.length} Production Views`
                        : 'Live Preview'}
                    </span>
                  </div>
                </div>
              ) : (
                <EditorialReveal variant="curtain">
                  <ProjectPlaceholderFrame
                    label={project.placeholderLabel}
                    tone={project.placeholderTone}
                    iconType={project.iconType}
                    aspectRatio={project.aspectRatio}
                    showRegistrationMarks
                  />
                </EditorialReveal>
              )}
            </EditorialParallax>
          </div>

          {/* Right Side: Unboxed Editorial Metadata with subtle counter-parallax on lg+ */}
          <div className="overflow-hidden lg:col-span-6">
            <EditorialParallax
              offset={-10}
              desktopOnly
              className="flex h-full flex-col justify-between p-7 sm:p-9 lg:p-11"
            >
              <div className="flex h-full flex-col justify-between">
                <div>
                  {/* Quiet unboxed kicker (zero pills) */}
                  <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                    <span className="font-medium text-[#09090B] dark:text-[#FAFAFA]">
                      {project.index}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Featured Client Case Study</span>
                  </div>

                  <h3 className="mt-4 font-serif text-3xl font-medium tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA] sm:text-[2.15rem]">
                    {project.title}
                  </h3>

                  <p className="mt-2 text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
                    {project.clientOrContext}
                  </p>

                  <p className="mt-5 text-sm leading-relaxed text-[#52525B] dark:text-[#D4D4D8] sm:text-[15px]">
                    {project.summary}
                  </p>

                  {/* Unboxed inline typographic tags */}
                  <p className="mt-5 font-mono text-xs text-[#71717A] dark:text-[#A1A1AA]">
                    {project.tags.join(' · ')}
                  </p>

                  {/* Quiet inline UAT proof strip when available */}
                  {project.metrics && project.metrics.length > 0 && (
                    <div className="mt-4 space-y-1 border-t border-[#E4E4E7] pt-3.5 font-mono text-[11px] tabular-nums text-[#52525B] dark:border-[#27272A] dark:text-[#A1A1AA]">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                        {project.metrics.slice(0, 3).map((metric) => (
                          <span
                            key={metric.label}
                            className="inline-flex items-baseline gap-1.5"
                          >
                            <strong className="font-medium text-[#09090B] dark:text-[#FAFAFA]">
                              {metric.value}
                            </strong>
                            <span>{metric.label}</span>
                          </span>
                        ))}
                      </div>
                      {project.metrics[2]?.detail && (
                        <p className="text-[10px] text-[#71717A] dark:text-[#A1A1AA]">
                          Note: {project.metrics[2].detail} — documented in case
                          study.
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Hairline-separated Build Transparency Ledger (no card-inside-card box) */}
                <div className="mt-8 border-t border-[#E4E4E7] pt-6 dark:border-[#27272A]">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6">
                    <div>
                      <div className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                        Role
                      </div>
                      <div className="mt-1 text-xs font-medium leading-relaxed text-[#18181B] dark:text-[#FAFAFA]">
                        {project.role}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                        Build Approach
                      </div>
                      <div className="mt-1 text-xs font-medium leading-relaxed text-[#18181B] dark:text-[#FAFAFA]">
                        {project.buildApproach}
                      </div>
                    </div>
                  </div>

                  <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E4E7] pt-5 dark:border-[#27272A]">
                    <span className="inline-flex items-center gap-2 text-sm font-medium text-[#09090B] dark:text-[#FAFAFA]">
                      <span>View Case Study</span>
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                        strokeWidth={1.5}
                      />
                    </span>

                    <span className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                      {project.stack.join(' · ')}
                    </span>
                  </div>
                </div>
              </div>
            </EditorialParallax>
          </div>
        </div>
      </button>
    </article>
  );
});

export default FeaturedProjectCard;
