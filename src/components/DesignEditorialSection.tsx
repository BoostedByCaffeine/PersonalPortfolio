'use client';

import { memo, useMemo, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { DesignFilterValue, ProjectItem } from '../data/projects';
import {
  countDesignProjectsByCategory,
  DESIGN_FILTER_OPTIONS,
  filterDesignProjects,
  getDesignCategoryLabel,
} from '../lib/portfolio';
import EditorialReveal, {
  KineticSectionNumber,
  VelocitySkewCard,
} from './EditorialReveal';
import ProjectPlaceholderFrame from './ProjectPlaceholderFrame';
import ThemeAwareImage from './ThemeAwareImage';

interface DesignEditorialSectionProps {
  projects: readonly ProjectItem[];
  onSelect: (project: ProjectItem) => void;
}

const DesignEditorialSection = memo(function DesignEditorialSection({
  projects,
  onSelect,
}: DesignEditorialSectionProps) {
  const [activeFilter, setActiveFilter] = useState<DesignFilterValue>('all');

  const counts = useMemo(
    () => countDesignProjectsByCategory(projects),
    [projects],
  );
  const visibleProjects = useMemo(
    () => filterDesignProjects(projects, activeFilter),
    [projects, activeFilter],
  );

  return (
    <section
      id="design"
      aria-labelledby="design-editorial-heading"
      className="w-full bg-transparent transition-colors duration-200"
    >
      <EditorialReveal variant="hairline" />

      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
        {/* Section Header */}
        <div className="mb-10">
          <div className="flex flex-col gap-2 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-baseline gap-3">
              <KineticSectionNumber value="04." />
              <EditorialReveal variant="line">
                <h2
                  id="design-editorial-heading"
                  className="font-serif text-2xl font-medium tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA] sm:text-3xl"
                >
                  Design &amp; Editorial
                </h2>
              </EditorialReveal>
            </div>
            <EditorialReveal delay={0.08} yOffset={10}>
              <p className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
                School magazine layouts, Figma UI/UX templates &amp; frontend
                prototype
              </p>
            </EditorialReveal>
          </div>
          <EditorialReveal variant="hairline" />
        </div>

        {/* Minimal Hairline Filter Tabs (zero pills) */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[#E4E4E7] dark:border-[#27272A]">
          <div
            role="tablist"
            aria-label="Filter design and editorial works"
            className="flex flex-wrap items-center gap-x-6 gap-y-2"
          >
            {DESIGN_FILTER_OPTIONS.map((option) => {
              const isSelected = activeFilter === option.value;
              const count = counts[option.value];
              return (
                <button
                  key={option.value}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-testid={`design-filter-${option.value}`}
                  onClick={() => setActiveFilter(option.value)}
                  className={`relative -mb-px inline-flex cursor-pointer items-baseline gap-2 border-b-2 pb-3 font-mono text-xs transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
                    isSelected
                      ? 'border-[#09090B] font-medium text-[#09090B] dark:border-[#FAFAFA] dark:text-[#FAFAFA]'
                      : 'border-transparent text-[#71717A] hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]'
                  }`}
                >
                  <span>{option.label}</span>
                  <span className="tabular-nums text-[10px] opacity-75">
                    {String(count).padStart(2, '0')}
                  </span>
                </button>
              );
            })}
          </div>

          <p
            data-testid="design-visible-count"
            className="pb-3 font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]"
          >
            Showing {visibleProjects.length} of {counts.all}
          </p>
        </div>

        {/* Balanced Static-First Editorial Grid (Zero Initial Iframes) */}
        <div
          data-testid="design-editorial-grid"
          className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
        >
          {visibleProjects.map((project, idx) => {
            const categoryLabel = project.designCategory
              ? getDesignCategoryLabel(project.designCategory)
              : 'Design & Editorial';
            const artifactNote =
              project.spreads && project.spreads.length > 0
                ? `${project.spreads.length} pages · Spread Viewer`
                : project.designCategory === 'frontend-prototype'
                  ? `${project.galleryScreens?.length ?? 4} screens · GitHub Repo`
                  : `${project.galleryScreens?.length ?? 2} screens · Interactive Figma`;

            const isContainFit = project.heroMedia?.fit === 'contain';

            return (
              <EditorialReveal key={project.id} delay={idx * 0.05} className="h-full">
                <VelocitySkewCard className="h-full">
                  <article
                    data-testid={`design-card-${project.slug}`}
                    className="h-full"
                  >
                  <button
                    type="button"
                    onClick={() => onSelect(project)}
                    aria-label={`Inspect ${project.title}`}
                    className="group flex h-full w-full cursor-pointer flex-col border border-[#E4E4E7] bg-white text-left transition-colors duration-200 hover:border-[#09090B] dark:border-[#27272A] dark:bg-[#111113] dark:hover:border-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                  >
                    {/* Crisp Static Preview Plate */}
                    <div className="w-full overflow-hidden border-b border-[#E4E4E7] dark:border-[#27272A]">
                      {project.heroMedia ? (
                        <div
                          className={`relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden bg-[#F4F4F5] dark:bg-[#141416] ${
                            isContainFit
                              ? 'architectural-dot-grid p-3'
                              : 'p-2.5'
                          }`}
                        >
                          <ThemeAwareImage
                            lightSrc={project.heroMedia.lightSrc}
                            darkSrc={project.heroMedia.darkSrc}
                            alt={project.heroMedia.alt}
                            width={project.heroMedia.width}
                            height={project.heroMedia.height}
                            sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 380px"
                            className="flex h-full w-full items-center justify-center"
                            imgClassName="block max-h-full w-auto max-w-full border border-[#D4D4D8]/80 object-contain transition-transform duration-300 group-hover:scale-[1.02] dark:border-[#27272A]"
                          />
                        </div>
                      ) : (
                        <ProjectPlaceholderFrame
                          label={project.placeholderLabel}
                          tone={project.placeholderTone}
                          iconType={project.iconType}
                          aspectRatio={project.aspectRatio}
                          showRegistrationMarks
                          compact
                        />
                      )}
                    </div>

                    {/* Unboxed Editorial Card Metadata */}
                    <div className="flex flex-1 flex-col justify-between p-6">
                      <div>
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                          <div className="flex items-center gap-2">
                            <span className="font-medium tabular-nums text-[#09090B] dark:text-[#FAFAFA]">
                              {project.designIndex ?? project.index}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{categoryLabel}</span>
                          </div>
                          <span className="inline-flex items-center gap-1 font-medium text-[#18181B] transition-colors group-hover:text-[#09090B] dark:text-[#E4E4E7] dark:group-hover:text-[#FAFAFA]">
                            <span>Inspect</span>
                            <ArrowUpRight
                              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                              strokeWidth={1.5}
                            />
                          </span>
                        </div>

                        <h3 className="mt-3 font-serif text-xl font-medium leading-snug tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA]">
                          {project.title}
                        </h3>

                        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                          {project.summary}
                        </p>
                      </div>

                      <div className="mt-6 flex items-center justify-between gap-2 border-t border-[#E4E4E7] pt-3.5 font-mono text-[11px] text-[#71717A] dark:border-[#27272A] dark:text-[#A1A1AA]">
                        <span className="truncate">{artifactNote}</span>
                        <span className="shrink-0 text-[#52525B] dark:text-[#D4D4D8]">
                          {project.role}
                        </span>
                      </div>
                    </div>
                  </button>
                  </article>
                </VelocitySkewCard>
              </EditorialReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
});

export default DesignEditorialSection;
