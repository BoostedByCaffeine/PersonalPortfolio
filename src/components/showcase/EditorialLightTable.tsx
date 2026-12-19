'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef } from 'react';
import { formatContactSheetFrameCode } from '../../lib/studioMonitor';
import {
  getShowcaseSpringTransition,
  stepCarouselIndex,
} from '../../lib/showcaseLayout';
import EditorialSpecimenViewport, {
  getEditorialMediaEntries,
} from './EditorialSpecimenViewport';
import {
  EditorialActiveSpecimenBar,
  type EditorialLayoutViewProps,
} from './EditorialMiniatureRail';

/**
 * 03. Light-Table Contact Sheet
 * Illuminated architectural dot-grid specimen viewer above paired with a
 * scrollable horizontal contact-sheet index strip (`FRAME 01A`, `FRAME 02A`...).
 */
export default function EditorialLightTable({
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
  const stripRef = useRef<HTMLDivElement | null>(null);
  const chipRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const springTransition = getShowcaseSpringTransition(
    layoutConfig.motionProfile,
    prefersReducedMotion,
  );

  useEffect(() => {
    const strip = stripRef.current;
    const chip = chipRefs.current.get(activeProject.id);
    if (!strip || !chip) return;
    const targetLeft =
      chip.offsetLeft - (strip.clientWidth - chip.clientWidth) / 2;
    strip.scrollTo({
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

  const activeEntries = getEditorialMediaEntries(activeProject);
  const activePageIdx = Math.min(
    pageIndexById[activeProject.id] ?? 0,
    Math.max(0, activeEntries.length - 1),
  );
  const activeEntry = activeEntries[activePageIdx] ?? null;
  const activeIndexLabel =
    activeProject.designIndex ?? String(activeIndex + 1).padStart(2, '0');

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
      {/* Illuminated Light-Table Stage */}
      <div className="light-table-mat border border-zinc-900/10 p-3 dark:border-white/10 sm:p-5">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${activeProject.id}-${activeEntry?.id ?? 'cover'}`}
            initial={prefersReducedMotion ? false : { opacity: 0.35, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0.25, y: -4 }}
            transition={springTransition}
          >
            <button
              type="button"
              onClick={() => onOpenStudy(activeProject)}
              aria-label={`Open ${activeProject.title} case study`}
              className="block w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-white"
            >
              <EditorialSpecimenViewport
                project={activeProject}
                entry={activeEntry}
                indexLabel={activeIndexLabel}
                frameStyle={layoutConfig.frameStyle}
                isActive
                forceAspect="stage"
                pageCount={activeEntries.length}
              />
            </button>
          </motion.div>
        </AnimatePresence>

        {/* Scrollable Contact-Sheet Strip */}
        <div className="contact-sheet-well mt-4 border border-zinc-900/10 bg-[#ECEAE4]/70 p-2.5 dark:border-white/10 dark:bg-[#09090C]/70">
          <div className="mb-2 flex items-center justify-between gap-2 px-1">
            <span className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#52525B] dark:text-[#A1A1AA]">
              Light Table · {projects.length}{' '}
              {projects.length === 1 ? 'Study' : 'Studies'}
            </span>
            {layoutConfig.showNavigationRail && projects.length > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleStep(-1)}
                  aria-label="Previous light-table frame"
                  className="inline-flex h-6 w-6 cursor-pointer items-center justify-center border border-zinc-900/15 bg-white text-[#09090B] hover:border-[#09090B] dark:border-white/15 dark:bg-[#141418] dark:text-white dark:hover:border-white"
                >
                  <ArrowLeft className="h-3 w-3" strokeWidth={1.7} />
                </button>
                <button
                  type="button"
                  onClick={() => handleStep(1)}
                  aria-label="Next light-table frame"
                  className="inline-flex h-6 w-6 cursor-pointer items-center justify-center border border-zinc-900/15 bg-white text-[#09090B] hover:border-[#09090B] dark:border-white/15 dark:bg-[#141418] dark:text-white dark:hover:border-white"
                >
                  <ArrowRight className="h-3 w-3" strokeWidth={1.7} />
                </button>
              </div>
            )}
          </div>

          <div
            ref={stripRef}
            className="showcase-scroll-rail flex gap-2.5 overflow-x-auto pb-1"
          >
            {projects.map((project, idx) => {
              const isActive = idx === activeIndex;
              const isPortrait = project.designCategory === 'editorial-print';
              const entries = getEditorialMediaEntries(project);
              const entry = entries[0] ?? null;
              const indexLabel =
                project.designIndex ?? String(idx + 1).padStart(2, '0');

              return (
                <button
                  key={project.id}
                  data-testid={
                    isPortrait
                      ? `editorial-spread-${project.slug}`
                      : `editorial-slide-${project.slug}`
                  }
                  ref={(el) => {
                    if (el) chipRefs.current.set(project.id, el);
                    else chipRefs.current.delete(project.id);
                  }}
                  type="button"
                  onClick={() => onSelectIndex(idx)}
                  className={`relative w-[164px] shrink-0 cursor-pointer p-1.5 text-left transition-opacity sm:w-[192px] ${
                    isActive ? 'opacity-100' : 'opacity-65 hover:opacity-100'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="editorial-light-table-focus"
                      transition={springTransition}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 border border-[#09090B] bg-white dark:border-white dark:bg-[#16161B]"
                    />
                  )}
                  <div className="relative z-10">
                    <EditorialSpecimenViewport
                      project={project}
                      entry={entry}
                      indexLabel={indexLabel}
                      frameStyle="frameless-hairline"
                      isActive={isActive}
                      compact
                      forceAspect="landscape"
                    />
                    <div className="mt-1.5 flex items-baseline justify-between gap-2">
                      <span className="truncate font-sans text-[11px] font-medium text-[#09090B] dark:text-white">
                        {project.title}
                      </span>
                      <span className="shrink-0 font-mono text-[9.5px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                        {formatContactSheetFrameCode(indexLabel)}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <EditorialActiveSpecimenBar
        project={activeProject}
        pageIndex={activePageIdx}
        layoutConfig={layoutConfig}
        onSelectPage={onSelectPage}
        onOpenStudy={onOpenStudy}
      />
    </div>
  );
}
