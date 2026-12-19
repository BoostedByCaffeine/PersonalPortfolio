'use client';

import { useCallback, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import Image from 'next/image';
import type { DesignFilterValue, ProjectItem } from '../data/projects';
import { isExternalHttpUrl } from '../lib/cmsValidation';
import {
  countDesignProjectsByCategory,
  DESIGN_FILTER_OPTIONS,
  filterDesignProjects,
  getDesignCategoryLabel,
} from '../lib/portfolio';
import type { CmsShowcaseLayoutConfig } from '../lib/showcaseLayout';
import {
  DEFAULT_SHOWCASE_LAYOUT,
  getShowcaseSpringTransition,
} from '../lib/showcaseLayout';
import { dispatchWorkbenchAudioCue } from '../lib/telemetry';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';
import ProjectPlaceholderFrame from './ProjectPlaceholderFrame';
import ThemeAwareImage from './ThemeAwareImage';
import EditorialLightTable from './showcase/EditorialLightTable';
import EditorialMiniatureRail from './showcase/EditorialMiniatureRail';
import EditorialSpecimenStack from './showcase/EditorialSpecimenStack';

interface DesignEditorialSectionProps {
  projects: readonly ProjectItem[];
  onSelect: (project: ProjectItem) => void;
  layoutConfig?: CmsShowcaseLayoutConfig;
  previewMode?: boolean;
}

function EditorialImg({
  src,
  alt,
  width,
  height,
  sizes,
  className,
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
  sizes: string;
  className: string;
}) {
  if (isExternalHttpUrl(src)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className={className}
      />
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      sizes={sizes}
      loading="lazy"
      className={className}
    />
  );
}

function getStudyMetaLine(project: ProjectItem): string {
  const countLabel = project.spreads?.length
    ? `${project.spreads.length} ${project.spreads.length === 1 ? 'page' : 'pages'}`
    : project.galleryScreens?.length
      ? `${project.galleryScreens.length} ${project.galleryScreens.length === 1 ? 'screen' : 'screens'}`
      : '1 study';

  return project.role ? `${countLabel} · ${project.role}` : countLabel;
}

function EditorialGalleryItem({
  project,
  indexLabel,
  variant,
  onSelect,
}: {
  project: ProjectItem;
  indexLabel: string;
  variant: 'portrait' | 'landscape';
  onSelect: (project: ProjectItem) => void;
}) {
  const categoryLabel = project.designCategory
    ? getDesignCategoryLabel(project.designCategory)
    : 'Design & Editorial';

  const portraitSpread = project.spreads?.[0];
  const portraitSrc =
    portraitSpread?.imageSrc ?? project.heroMedia?.lightSrc ?? null;
  const portraitAlt =
    portraitSpread?.alt ?? project.heroMedia?.alt ?? project.title;
  const portraitWidth =
    portraitSpread?.width ?? project.heroMedia?.width ?? 502;
  const portraitHeight =
    portraitSpread?.height ?? project.heroMedia?.height ?? 657;

  return (
    <article
      data-testid={
        variant === 'portrait'
          ? `editorial-spread-${project.slug}`
          : `editorial-slide-${project.slug}`
      }
      className="group relative flex flex-col"
    >
      {/* Tiny Monospace Index Header Above Image */}
      <p className="mb-2.5 font-mono text-[11px] tracking-[0.12em] uppercase text-[#71717A] dark:text-[#A1A1AA]">
        <span className="tabular-nums text-[#09090B] dark:text-white">
          {indexLabel}
        </span>{' '}
        <span aria-hidden="true">—</span> <span>{categoryLabel}</span>
      </p>

      {/* Sharp 1px-Bordered Unboxed Image */}
      {variant === 'portrait' ? (
        <div className="relative aspect-[502/657] w-full overflow-hidden border border-zinc-900/10 bg-[#F4F4F5] transition-colors duration-150 group-hover:border-zinc-900/40 dark:border-white/10 dark:bg-[#111113] dark:group-hover:border-white/40">
          {portraitSrc ? (
            <EditorialImg
              src={portraitSrc}
              alt={portraitAlt}
              width={portraitWidth}
              height={portraitHeight}
              sizes="(max-width: 1024px) 100vw, 440px"
              className="block h-full w-full object-cover"
            />
          ) : (
            <ProjectPlaceholderFrame
              label={project.placeholderLabel}
              tone={project.placeholderTone}
              iconType={project.iconType}
              aspectRatio={project.aspectRatio}
            />
          )}
        </div>
      ) : (
        <div className="relative aspect-[16/10] w-full overflow-hidden border border-zinc-900/10 bg-[#F4F4F5] transition-colors duration-150 group-hover:border-zinc-900/40 dark:border-white/10 dark:bg-[#111113] dark:group-hover:border-white/40">
          {project.heroMedia ? (
            <ThemeAwareImage
              lightSrc={project.heroMedia.lightSrc}
              darkSrc={project.heroMedia.darkSrc}
              alt={project.heroMedia.alt}
              width={project.heroMedia.width ?? 1600}
              height={project.heroMedia.height ?? 1000}
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 380px"
              className="h-full w-full"
              imgClassName="block h-full w-full object-cover object-top"
            />
          ) : (
            <ProjectPlaceholderFrame
              label={project.placeholderLabel}
              tone={project.placeholderTone}
              iconType={project.iconType}
              aspectRatio={project.aspectRatio}
            />
          )}
        </div>
      )}

      {/* Bare Editorial Typography Directly Beneath Image (No Card Box) */}
      <h3 className="mt-3.5 font-serif text-xl font-medium leading-snug tracking-tight text-[#09090B] dark:text-white">
        <button
          type="button"
          onClick={() => {
            dispatchWorkbenchAudioCue('switch-click');
            onSelect(project);
          }}
          aria-label={`Open ${project.title} case study`}
          className="cursor-pointer text-left underline-offset-4 group-hover:underline after:absolute after:inset-0 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-white"
        >
          {project.title}
        </button>
      </h3>

      <p className="mt-1 line-clamp-1 text-sm text-[#52525B] dark:text-[#A1A1AA]">
        {project.summary}
      </p>

      <p className="mt-2 font-mono text-[11px] text-[#71717A] dark:text-[#71717A]">
        {getStudyMetaLine(project)}
      </p>
    </article>
  );
}

export default function DesignEditorialSection({
  projects,
  onSelect,
  layoutConfig = DEFAULT_SHOWCASE_LAYOUT,
  previewMode = false,
}: DesignEditorialSectionProps) {
  const prefersReducedMotion = useSafeReducedMotion();
  const [activeFilter, setActiveFilter] = useState<DesignFilterValue>('all');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pageIndexById, setPageIndexById] = useState<Record<string, number>>({});

  const counts = useMemo(
    () => countDesignProjectsByCategory(projects),
    [projects],
  );
  const filteredProjects = useMemo(
    () => filterDesignProjects(projects, activeFilter),
    [projects, activeFilter],
  );

  const activeIndex = useMemo(() => {
    if (filteredProjects.length === 0) return 0;
    const found = activeId
      ? filteredProjects.findIndex((p) => p.id === activeId)
      : -1;
    return found >= 0 ? found : 0;
  }, [activeId, filteredProjects]);

  const activeProject = filteredProjects[activeIndex] ?? null;

  const handleSelectIndex = useCallback(
    (nextIndex: number) => {
      const target = filteredProjects[nextIndex];
      if (!target) return;
      dispatchWorkbenchAudioCue('switch-click');
      setActiveId(target.id);
    },
    [filteredProjects],
  );

  const handleSelectPage = useCallback((projectId: string, pageIndex: number) => {
    dispatchWorkbenchAudioCue('switch-click');
    setPageIndexById((prev) => ({ ...prev, [projectId]: pageIndex }));
  }, []);

  const handleOpenStudy = useCallback(
    (project: ProjectItem) => {
      dispatchWorkbenchAudioCue('switch-click');
      onSelect(project);
    },
    [onSelect],
  );

  const editorialLayout = layoutConfig.designEditorialLayout;
  const springTransition = getShowcaseSpringTransition(
    layoutConfig.motionProfile,
    prefersReducedMotion,
  );

  // Asymmetric 1 + 4 layout when viewing "All" with an editorial print flagship + landscape studies
  const featuredPrint = useMemo(() => {
    if (activeFilter !== 'all') return null;
    return (
      filteredProjects.find((p) => p.designCategory === 'editorial-print') ??
      null
    );
  }, [activeFilter, filteredProjects]);

  const secondaryStudies = useMemo(() => {
    if (!featuredPrint) return filteredProjects;
    return filteredProjects.filter((p) => p.id !== featuredPrint.id);
  }, [featuredPrint, filteredProjects]);

  const useAsymmetricComposition =
    activeFilter === 'all' &&
    featuredPrint !== null &&
    secondaryStudies.length > 0;

  return (
    <section
      id={previewMode ? undefined : 'design'}
      aria-labelledby={previewMode ? undefined : 'design-editorial-heading'}
      data-testid="design-editorial-section"
      data-showcase-layout={editorialLayout}
      className={
        previewMode
          ? 'py-6'
          : 'scroll-mt-20 border-t border-zinc-900/10 py-20 dark:border-white/10 sm:py-24'
      }
    >
      <div
        className={
          previewMode
            ? 'mx-auto w-full px-3 sm:px-5'
            : 'mx-auto max-w-6xl px-4 sm:px-6 lg:px-8'
        }
      >
        {/* Unboxed Editorial Header */}
        <header>
          <p className="font-mono text-xs tracking-[0.14em] uppercase text-[#71717A] dark:text-[#A1A1AA]">
            03. Design &amp; Editorial
          </p>
          <h2
            id={previewMode ? undefined : 'design-editorial-heading'}
            className={`mt-2 font-serif font-medium tracking-tight text-[#09090B] dark:text-white ${
              previewMode ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'
            }`}
          >
            Print Layouts, Systems &amp; Prototypes
          </h2>
        </header>

        {/* Flush Monospace Index Bar separated by 1px hairlines */}
        <div
          role="tablist"
          aria-label="Filter design and editorial works"
          className="showcase-scroll-rail mt-8 flex w-full items-stretch overflow-x-auto border-y border-zinc-900/10 dark:border-white/10 sm:mt-10"
        >
          {DESIGN_FILTER_OPTIONS.map((option, idx) => {
            const isSelected = activeFilter === option.value;
            const countText = String(counts[option.value]).padStart(2, '0');
            return (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={isSelected}
                data-testid={`design-filter-${option.value}`}
                onClick={() => {
                  dispatchWorkbenchAudioCue('switch-click');
                  setActiveFilter(option.value);
                  setActiveId(null);
                }}
                className={`relative inline-flex shrink-0 cursor-pointer items-baseline gap-2 py-3.5 pr-6 font-mono text-xs transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-white ${
                  idx > 0
                    ? 'border-l border-zinc-900/10 pl-6 dark:border-white/10'
                    : 'pl-0'
                } ${
                  isSelected
                    ? 'text-[#09090B] dark:text-white'
                    : 'text-[#71717A] hover:text-[#09090B] dark:text-[#71717A] dark:hover:text-[#E4E4E7]'
                }`}
              >
                <span>{option.label}</span>
                <span className="tabular-nums opacity-65">{countText}</span>
                {isSelected && (
                  <motion.span
                    layoutId={
                      previewMode
                        ? 'design-filter-underline-preview'
                        : 'design-filter-underline'
                    }
                    transition={springTransition}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 -bottom-px h-[1.5px] bg-[#09090B] dark:bg-white"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Layout Dispatch: 3 Modernized Miniature-Page Layouts + Original 1+4 Grid */}
        {filteredProjects.length === 0 ? (
          <div className="mt-10 border border-dashed border-zinc-900/15 p-10 text-center font-mono text-xs text-[#71717A] dark:border-white/15">
            No editorial studies match this filter yet.
          </div>
        ) : editorialLayout === 'miniature-rail' && activeProject ? (
          <EditorialMiniatureRail
            projects={filteredProjects}
            activeProject={activeProject}
            activeIndex={activeIndex}
            pageIndexById={pageIndexById}
            layoutConfig={layoutConfig}
            prefersReducedMotion={prefersReducedMotion}
            onSelectIndex={handleSelectIndex}
            onSelectPage={handleSelectPage}
            onOpenStudy={handleOpenStudy}
          />
        ) : editorialLayout === 'specimen-stack' && activeProject ? (
          <EditorialSpecimenStack
            projects={filteredProjects}
            activeProject={activeProject}
            activeIndex={activeIndex}
            pageIndexById={pageIndexById}
            layoutConfig={layoutConfig}
            prefersReducedMotion={prefersReducedMotion}
            onSelectIndex={handleSelectIndex}
            onSelectPage={handleSelectPage}
            onOpenStudy={handleOpenStudy}
          />
        ) : editorialLayout === 'light-table' && activeProject ? (
          <EditorialLightTable
            projects={filteredProjects}
            activeProject={activeProject}
            activeIndex={activeIndex}
            pageIndexById={pageIndexById}
            layoutConfig={layoutConfig}
            prefersReducedMotion={prefersReducedMotion}
            onSelectIndex={handleSelectIndex}
            onSelectPage={handleSelectPage}
            onOpenStudy={handleOpenStudy}
          />
        ) : useAsymmetricComposition && featuredPrint ? (
          <div
            data-testid="design-archival-grid"
            className="mt-12 grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,38fr)_minmax(0,62fr)] lg:gap-12"
          >
            {/* Left (~38%): Tall Portrait Print Flagship */}
            <EditorialGalleryItem
              project={featuredPrint}
              indexLabel={featuredPrint.designIndex ?? '01'}
              variant="portrait"
              onSelect={onSelect}
            />

            {/* Right (~62%): Crisp 2x2 Grid of Landscape Studies */}
            <div className="grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2">
              {secondaryStudies.map((project, idx) => (
                <EditorialGalleryItem
                  key={project.id}
                  project={project}
                  indexLabel={
                    project.designIndex ?? String(idx + 2).padStart(2, '0')
                  }
                  variant="landscape"
                  onSelect={onSelect}
                />
              ))}
            </div>
          </div>
        ) : (
          <div
            data-testid="design-archival-grid"
            className="mt-12 grid grid-cols-1 gap-x-10 gap-y-12 md:grid-cols-2"
          >
            {filteredProjects.map((project, idx) => {
              const isPortrait = project.designCategory === 'editorial-print';
              return (
                <div
                  key={project.id}
                  className={isPortrait ? 'max-w-md' : undefined}
                >
                  <EditorialGalleryItem
                    project={project}
                    indexLabel={
                      project.designIndex ?? String(idx + 1).padStart(2, '0')
                    }
                    variant={isPortrait ? 'portrait' : 'landscape'}
                    onSelect={onSelect}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
