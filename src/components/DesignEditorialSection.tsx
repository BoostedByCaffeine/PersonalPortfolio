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
import { formatContactSheetFrameCode } from '../lib/studioMonitor';
import { dispatchWorkbenchAudioCue } from '../lib/telemetry';
import EditorialReveal, {
  CalmCardSettle,
  KineticSectionNumber,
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

  const handleSelectFilter = (value: DesignFilterValue) => {
    dispatchWorkbenchAudioCue('switch-click');
    setActiveFilter(value);
  };

  return (
    <section
      id="design"
      aria-labelledby="design-editorial-heading"
      className="w-full scroll-mt-20 bg-transparent transition-colors duration-200"
    >
      <EditorialReveal variant="hairline" />

      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
        {/* Section Header: 03. Design & Editorial */}
        <div className="mb-10">
          <div className="flex flex-col gap-2 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-baseline gap-3">
              <KineticSectionNumber value="03." />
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
                Archival Light-Table · Editorial print, Figma UI/UX studies
                &amp; frontend prototype
              </p>
            </EditorialReveal>
          </div>
          <EditorialReveal variant="hairline" />
        </div>

        {/* Architectural Dot-Grid Drafting Light-Table Mat (TABLE 03 // EDITORIAL ARCHIVE) */}
        <div
          data-testid="archival-light-table"
          className="light-table-mat relative border border-[#D4D4D8] transition-colors duration-200 dark:border-[#27272A]"
        >
          {/* Light-Table Telemetry Strip echoing MAT 07 */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4D4D8]/90 bg-[#F6F5F2]/92 px-4 py-2.5 font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#52525B] dark:border-[#27272A] dark:bg-[#0F0F11]/92 dark:text-[#A1A1AA]">
            <span className="inline-flex items-center gap-2">
              <span
                aria-hidden="true"
                className="text-[#A1A1AA] dark:text-[#52525B]"
              >
                +
              </span>
              <span className="font-medium text-[#18181B] dark:text-[#E4E4E7]">
                TABLE 03 // EDITORIAL ARCHIVE
              </span>
            </span>

            <p
              data-testid="design-visible-count"
              className="tabular-nums text-[#52525B] dark:text-[#A1A1AA]"
            >
              SHOWING {String(visibleProjects.length).padStart(2, '0')} OF{' '}
              {String(counts.all).padStart(2, '0')} FRAMES
            </p>
          </div>

          {/* Recessed Monochrome Hardware Filter Switch Bank */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D4D4D8]/75 bg-[#EFECE5]/65 px-4 py-3 dark:border-[#27272A]/85 dark:bg-[#111114]/85 sm:px-6">
            <div
              role="tablist"
              aria-label="Filter design and editorial works"
              className="studio-switch-pod inline-flex max-w-full flex-wrap items-center gap-[4px] rounded-[4px] border border-[#C8C5BC] bg-[#E3E0D8] p-[3px] dark:border-[#27272A] dark:bg-[#0A0A0D]"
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
                    onClick={() => handleSelectFilter(option.value)}
                    className={`studio-switch-keycap relative inline-flex h-[30px] cursor-pointer items-center gap-2 rounded-[2.5px] border px-2.5 font-mono text-[11px] transition-[transform,background-color,border-color,color,box-shadow] duration-100 active:translate-y-[1px] sm:px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
                      isSelected
                        ? 'border-[#09090B] bg-[#09090B] font-medium text-white dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B]'
                        : 'border-[#D4D4D8] bg-[#FAF9F6] text-[#52525B] hover:border-[#09090B] hover:bg-white hover:text-[#09090B] dark:border-[#2E2E34] dark:bg-[#17171B] dark:text-[#A1A1AA] dark:hover:border-[#FAFAFA] dark:hover:bg-[#1F1F24] dark:hover:text-[#FAFAFA]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-[4px] w-[4px] rounded-full transition-all duration-200 ${
                        isSelected
                          ? 'bg-[#FBBF24] shadow-[0_0_4px_rgba(251,191,36,0.9)] dark:bg-[#09090B] dark:shadow-none'
                          : 'bg-[#A1A1AA]/55 dark:bg-[#3F3F46]'
                      }`}
                    />
                    <span>{option.label}</span>
                    <span
                      className={`tabular-nums text-[10px] ${
                        isSelected ? 'opacity-85' : 'opacity-65'
                      }`}
                    >
                      {String(count).padStart(2, '0')}
                    </span>
                  </button>
                );
              })}
            </div>

            <span className="hidden font-mono text-[10px] uppercase tracking-[0.08em] text-[#71717A] dark:text-[#71717A] lg:inline">
              5600K BACKLIGHT · HOVER TO ILLUMINATE
            </span>
          </div>

          {/* Contact-Sheet Gallery Surface with 4 Corner + Registration Crosshairs */}
          <div className="relative p-5 sm:p-7">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2 left-3 font-mono text-[10px] text-[#A1A1AA]/75 dark:text-[#3F3F46]"
            >
              +
            </span>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2 right-3 font-mono text-[10px] text-[#A1A1AA]/75 dark:text-[#3F3F46]"
            >
              +
            </span>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2 left-3 font-mono text-[10px] text-[#A1A1AA]/75 dark:text-[#3F3F46]"
            >
              +
            </span>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-3 bottom-2 font-mono text-[10px] text-[#A1A1AA]/75 dark:text-[#3F3F46]"
            >
              +
            </span>

            <div
              data-testid="design-editorial-grid"
              className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
            >
              {visibleProjects.map((project, idx) => {
                const categoryLabel = project.designCategory
                  ? getDesignCategoryLabel(project.designCategory)
                  : 'Design & Editorial';
                const frameCode = formatContactSheetFrameCode(
                  project.designIndex ?? project.index,
                );
                const artifactNote =
                  project.spreads && project.spreads.length > 0
                    ? `${project.spreads.length} pages · Spread Viewer`
                    : project.designCategory === 'frontend-prototype'
                      ? `${project.galleryScreens?.length ?? 4} screens · GitHub Repo`
                      : `${project.galleryScreens?.length ?? 2} screens · Interactive Figma`;

                const isContainFit = project.heroMedia?.fit === 'contain';

                return (
                  <CalmCardSettle
                    key={project.id}
                    delay={idx * 0.05}
                    className="h-full"
                  >
                    <article
                      data-testid={`design-card-${project.slug}`}
                      className="h-full"
                    >
                      <button
                        type="button"
                        onClick={() => onSelect(project)}
                        aria-label={`Inspect ${project.title}`}
                        className="group flex h-full w-full cursor-pointer flex-col border border-[#D4D4D8] bg-[#FAF9F6] text-left shadow-[0_2px_6px_rgba(9,9,11,0.05)] transition-[transform,border-color,box-shadow,background-color] duration-200 hover:-translate-y-1 hover:border-[#09090B] hover:bg-white hover:shadow-[0_14px_26px_-12px_rgba(9,9,11,0.18)] motion-reduce:hover:translate-y-0 dark:border-[#27272A] dark:bg-[#121216] dark:shadow-[0_4px_12px_rgba(0,0,0,0.4)] dark:hover:border-[#FAFAFA] dark:hover:bg-[#16161B] dark:hover:shadow-[0_16px_30px_-12px_rgba(0,0,0,0.75)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                      >
                        {/* Contact-Sheet Top Frame Index Strip */}
                        <div className="flex w-full items-center justify-between gap-2 border-b border-[#E4E4E7] bg-[#F2F0EA]/90 px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.06em] text-[#71717A] dark:border-[#222228] dark:bg-[#0E0E11] dark:text-[#A1A1AA]">
                          <span className="font-semibold tabular-nums text-[#09090B] dark:text-[#FAFAFA]">
                            {frameCode}
                          </span>
                          <span className="truncate">{categoryLabel}</span>
                        </div>

                        {/* Recessed Slide Well: Matte Resting State (saturate-[0.85]) -> 100% Full-Color Backlit Illumination */}
                        <div className="w-full border-b border-[#E4E4E7] p-2.5 dark:border-[#222228]">
                          {project.heroMedia ? (
                            <div
                              className={`contact-sheet-well relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden border border-[#D4D4D8]/90 bg-[#EAE8E1] dark:border-[#27272A] dark:bg-[#0A0A0D] ${
                                isContainFit
                                  ? 'architectural-dot-grid p-2.5'
                                  : 'p-1.5'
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
                                imgClassName="block max-h-full w-auto max-w-full border border-[#D4D4D8]/80 object-contain saturate-[0.85] brightness-[0.98] transition-[filter,transform] duration-300 group-hover:scale-[1.02] group-hover:saturate-100 group-hover:brightness-100 group-focus-visible:saturate-100 group-focus-visible:brightness-100 motion-reduce:group-hover:scale-100 dark:border-[#27272A]"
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

                        {/* Contact-Sheet Metadata & Inspect Strip */}
                        <div className="flex flex-1 flex-col justify-between p-5">
                          <div>
                            <div className="flex items-start justify-between gap-3">
                              <h3 className="font-serif text-lg font-medium leading-snug tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA] sm:text-xl">
                                {project.title}
                              </h3>
                              <span className="mt-0.5 inline-flex shrink-0 items-center gap-0.5 font-mono text-[10.5px] font-medium text-[#52525B] transition-colors group-hover:text-[#09090B] dark:text-[#A1A1AA] dark:group-hover:text-[#FAFAFA]">
                                <ArrowUpRight
                                  className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                                  strokeWidth={1.6}
                                />
                              </span>
                            </div>

                            <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#52525B] dark:text-[#A1A1AA] sm:text-[13px]">
                              {project.summary}
                            </p>
                          </div>

                          <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#E4E4E7] pt-3 font-mono text-[10.5px] text-[#71717A] dark:border-[#222228] dark:text-[#A1A1AA]">
                            <span className="truncate">{artifactNote}</span>
                            <span className="shrink-0 text-[#52525B] dark:text-[#D4D4D8]">
                              {project.role}
                            </span>
                          </div>
                        </div>
                      </button>
                    </article>
                  </CalmCardSettle>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});

export default DesignEditorialSection;
