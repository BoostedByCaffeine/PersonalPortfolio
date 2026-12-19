'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, useEffect, useRef } from 'react';
import type { ProjectItem } from '../../data/projects';
import { getDesignCategoryLabel } from '../../lib/portfolio';
import type { CmsShowcaseLayoutConfig } from '../../lib/showcaseLayout';
import {
  getShowcaseSpringTransition,
  stepCarouselIndex,
} from '../../lib/showcaseLayout';
import EditorialSpecimenViewport, {
  getEditorialMediaEntries,
  getEditorialStudyMetaLine,
} from './EditorialSpecimenViewport';

export interface EditorialLayoutViewProps {
  readonly projects: readonly ProjectItem[];
  readonly activeProject: ProjectItem;
  readonly activeIndex: number;
  readonly pageIndexById: Readonly<Record<string, number>>;
  readonly layoutConfig: CmsShowcaseLayoutConfig;
  readonly prefersReducedMotion: boolean;
  readonly onSelectIndex: (index: number) => void;
  readonly onSelectPage: (projectId: string, pageIndex: number) => void;
  readonly onOpenStudy: (project: ProjectItem) => void;
}

export function EditorialActiveSpecimenBar({
  project,
  pageIndex,
  layoutConfig,
  onSelectPage,
  onOpenStudy,
}: {
  readonly project: ProjectItem;
  readonly pageIndex: number;
  readonly layoutConfig: CmsShowcaseLayoutConfig;
  readonly onSelectPage: (projectId: string, pageIndex: number) => void;
  readonly onOpenStudy: (project: ProjectItem) => void;
}) {
  const entries = getEditorialMediaEntries(project);
  const clampedPage = Math.min(pageIndex, Math.max(0, entries.length - 1));
  const categoryLabel = project.designCategory
    ? getDesignCategoryLabel(project.designCategory)
    : 'Design & Editorial';

  return (
    <div className="mt-7 space-y-4 border-t border-zinc-900/10 pt-5 dark:border-white/10">
      {layoutConfig.showScreenStrip && entries.length > 1 && (
        <div className="space-y-2">
          <span className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#71717A] dark:text-[#A1A1AA]">
            Pages / Views · {String(clampedPage + 1).padStart(2, '0')} /{' '}
            {String(entries.length).padStart(2, '0')}
          </span>
          <div className="showcase-scroll-rail flex gap-2 overflow-x-auto pb-1">
            {entries.map((entry, idx) => {
              const isCurrent = idx === clampedPage;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onSelectPage(project.id, idx)}
                  aria-pressed={isCurrent}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] transition-colors ${
                    isCurrent
                      ? 'border-[#09090B] bg-[#09090B] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                      : 'border-zinc-900/12 bg-white/70 text-[#52525B] hover:border-zinc-900/35 dark:border-white/10 dark:bg-[#141418]/80 dark:text-[#A1A1AA] dark:hover:border-white/35'
                  }`}
                >
                  <span className="tabular-nums opacity-70">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="max-w-[140px] truncate">{entry.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="font-mono text-[10.5px] tracking-[0.14em] uppercase text-[#71717A] dark:text-[#A1A1AA]">
            {project.designIndex ?? '01'} — {categoryLabel}
          </p>
          <h3 className="mt-1 font-serif text-2xl font-medium tracking-tight text-[#09090B] dark:text-white">
            {project.title}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
            {project.summary}
          </p>
          <p className="mt-2 font-mono text-[11px] text-[#71717A]">
            {getEditorialStudyMetaLine(project)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenStudy(project)}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 self-start border-b border-[#09090B] pb-0.5 font-mono text-xs font-medium text-[#09090B] transition-opacity hover:opacity-70 dark:border-white dark:text-white sm:self-end"
        >
          <span>Open Study →</span>
        </button>
      </div>
    </div>
  );
}

/**
 * 01. Miniature Spread Rail (Default)
 * Baseline-aligned scrollable horizontal snap carousel balancing tall portrait
 * editorial spreads alongside wide landscape Figma UI/UX & prototype sheets.
 */
export default function EditorialMiniatureRail({
  projects,
  activeProject,
  activeIndex,
  pageIndexById,
  layoutConfig,
  prefersReducedMotion,
  onSelectIndex,
  onSelectPage,
  onOpenStudy,
}: EditorialLayoutViewProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<Map<string, HTMLElement>>(new Map());
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({ active: false, startX: 0, startScrollLeft: 0, moved: false });

  const springTransition = getShowcaseSpringTransition(
    layoutConfig.motionProfile,
    prefersReducedMotion,
  );

  useEffect(() => {
    const track = trackRef.current;
    const node = slideRefs.current.get(activeProject.id);
    if (!track || !node) return;
    const targetLeft =
      node.offsetLeft - (track.clientWidth - node.clientWidth) / 2;
    track.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  }, [activeProject.id, prefersReducedMotion]);

  const handleStep = useCallback(
    (delta: number) => {
      onSelectIndex(stepCarouselIndex(activeIndex, delta, projects.length, true));
    },
    [activeIndex, onSelectIndex, projects.length],
  );

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    const track = trackRef.current;
    if (!track) return;
    dragStateRef.current = {
      active: true,
      startX: event.clientX,
      startScrollLeft: track.scrollLeft,
      moved: false,
    };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active || !trackRef.current) return;
    const dx = event.clientX - dragStateRef.current.startX;
    if (Math.abs(dx) > 6) dragStateRef.current.moved = true;
    trackRef.current.scrollLeft = dragStateRef.current.startScrollLeft - dx;
  };

  const handlePointerEnd = () => {
    dragStateRef.current.active = false;
  };

  const progressFraction =
    projects.length > 0 ? (activeIndex + 1) / projects.length : 1;

  return (
    <div
      className="mt-10"
      data-testid="design-archival-grid"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          handleStep(1);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          handleStep(-1);
        }
      }}
    >
      <div
        ref={trackRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerLeave={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        className="showcase-scroll-rail -mx-4 flex snap-x snap-mandatory items-end gap-5 overflow-x-auto px-4 pb-3 pt-2 select-none sm:-mx-6 sm:gap-7 sm:px-6 lg:-mx-8 lg:px-8"
      >
        {projects.map((project, idx) => {
          const isActive = idx === activeIndex;
          const isPortrait = project.designCategory === 'editorial-print';
          const entries = getEditorialMediaEntries(project);
          const pageIdx = Math.min(
            pageIndexById[project.id] ?? 0,
            Math.max(0, entries.length - 1),
          );
          const entry = entries[pageIdx] ?? null;
          const indexLabel =
            project.designIndex ?? String(idx + 1).padStart(2, '0');

          return (
            <motion.article
              key={project.id}
              data-testid={
                isPortrait
                  ? `editorial-spread-${project.slug}`
                  : `editorial-slide-${project.slug}`
              }
              ref={(el) => {
                if (el) slideRefs.current.set(project.id, el);
                else slideRefs.current.delete(project.id);
              }}
              animate={{
                scale: isActive ? 1 : 0.96,
                opacity: isActive ? 1 : 0.68,
              }}
              transition={springTransition}
              className={`shrink-0 snap-center ${
                isPortrait
                  ? 'w-[72%] max-w-[340px] sm:w-[300px] lg:w-[320px]'
                  : 'w-[86%] max-w-[540px] sm:w-[460px] lg:w-[500px]'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  if (dragStateRef.current.moved) {
                    dragStateRef.current.moved = false;
                    return;
                  }
                  if (isActive) {
                    onOpenStudy(project);
                  } else {
                    onSelectIndex(idx);
                  }
                }}
                aria-label={
                  isActive
                    ? `Open ${project.title} case study`
                    : `Focus ${project.title}`
                }
                className="group block w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-white"
              >
                <p className="mb-2 flex items-center justify-between font-mono text-[10px] tracking-[0.12em] uppercase text-[#71717A] dark:text-[#A1A1AA]">
                  <span>
                    <span
                      className={
                        isActive ? 'text-[#09090B] dark:text-white' : ''
                      }
                    >
                      {indexLabel}
                    </span>{' '}
                    — {project.title}
                  </span>
                  <span>{isActive ? 'Open ↗' : 'Focus'}</span>
                </p>

                <EditorialSpecimenViewport
                  project={project}
                  entry={entry}
                  indexLabel={indexLabel}
                  frameStyle={layoutConfig.frameStyle}
                  isActive={isActive}
                  pageCount={entries.length}
                />
              </button>
            </motion.article>
          );
        })}
      </div>

      {layoutConfig.showNavigationRail && projects.length > 1 && (
        <div className="mt-4 flex items-center justify-between gap-4">
          <div className="flex flex-1 max-w-sm items-center gap-3">
            <span className="font-mono text-[10.5px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
              {String(activeIndex + 1).padStart(2, '0')} /{' '}
              {String(projects.length).padStart(2, '0')}
            </span>
            <div className="relative h-px flex-1 overflow-hidden bg-zinc-900/12 dark:bg-white/12">
              <motion.div
                initial={false}
                animate={{ scaleX: progressFraction }}
                transition={springTransition}
                className="absolute inset-0 origin-left bg-[#09090B] dark:bg-white"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleStep(-1)}
              aria-label="Previous editorial item"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-zinc-900/15 bg-white text-[#09090B] transition-colors hover:border-[#09090B] dark:border-white/15 dark:bg-[#141418] dark:text-white dark:hover:border-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.6} />
            </button>
            <button
              type="button"
              onClick={() => handleStep(1)}
              aria-label="Next editorial item"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-zinc-900/15 bg-white text-[#09090B] transition-colors hover:border-[#09090B] dark:border-white/15 dark:bg-[#141418] dark:text-white dark:hover:border-white"
            >
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} />
            </button>
          </div>
        </div>
      )}

      <EditorialActiveSpecimenBar
        project={activeProject}
        pageIndex={pageIndexById[activeProject.id] ?? 0}
        layoutConfig={layoutConfig}
        onSelectPage={onSelectPage}
        onOpenStudy={onOpenStudy}
      />
    </div>
  );
}
