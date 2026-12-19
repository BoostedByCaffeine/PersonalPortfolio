'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';
import { motion, type PanInfo } from 'motion/react';
import { useCallback } from 'react';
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

function getWrappedOffset(index: number, activeIndex: number, total: number): number {
  if (total <= 1) return 0;
  let offset = index - activeIndex;
  const half = total / 2;
  if (offset > half) offset -= total;
  if (offset < -half) offset += total;
  return offset;
}

/**
 * 02. Specimen Folio Stack
 * Layered tactile specimen deck centering the active print spread or prototype
 * sheet with peeking adjacent folios on an architectural dot-grid stage.
 */
export default function EditorialSpecimenStack({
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
  const springTransition = getShowcaseSpringTransition(
    layoutConfig.motionProfile,
    prefersReducedMotion,
  );

  const handleStep = useCallback(
    (delta: number) => {
      onSelectIndex(stepCarouselIndex(activeIndex, delta, projects.length, true));
    },
    [activeIndex, onSelectIndex, projects.length],
  );

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => {
    if (info.offset.x < -55 || info.velocity.x < -380) {
      handleStep(1);
    } else if (info.offset.x > 55 || info.velocity.x > 380) {
      handleStep(-1);
    }
  };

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
      <div className="architectural-dot-grid relative overflow-hidden border border-zinc-900/10 px-4 py-8 dark:border-white/10 sm:px-10 sm:py-12">
        <div className="relative mx-auto flex min-h-[260px] max-w-4xl items-center justify-center sm:min-h-[380px]">
          {projects.map((project, idx) => {
            const offset = getWrappedOffset(idx, activeIndex, projects.length);
            const absOffset = Math.abs(offset);
            if (absOffset > 2) return null;

            const isActive = offset === 0;
            const entries = getEditorialMediaEntries(project);
            const pageIdx = Math.min(
              pageIndexById[project.id] ?? 0,
              Math.max(0, entries.length - 1),
            );
            const entry = entries[pageIdx] ?? null;
            const isPortrait = project.designCategory === 'editorial-print';
            const indexLabel =
              project.designIndex ?? String(idx + 1).padStart(2, '0');

            return (
              <motion.div
                key={project.id}
                data-testid={
                  isPortrait
                    ? `editorial-spread-${project.slug}`
                    : `editorial-slide-${project.slug}`
                }
                initial={false}
                animate={{
                  x: offset === 0 ? '0%' : `${Math.max(-44, Math.min(44, offset * 30))}%`,
                  scale: isActive ? 1 : absOffset === 1 ? 0.84 : 0.72,
                  opacity: isActive ? 1 : absOffset === 1 ? 0.68 : 0.25,
                  rotate: prefersReducedMotion ? 0 : offset * 1.5,
                }}
                transition={springTransition}
                style={{ zIndex: 30 - absOffset * 10 }}
                drag={isActive && !prefersReducedMotion ? 'x' : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.18}
                onDragEnd={isActive ? handleDragEnd : undefined}
                className={
                  isActive
                    ? 'relative w-[92%] sm:w-[78%]'
                    : 'absolute w-[84%] sm:w-[72%]'
                }
              >
                <button
                  type="button"
                  onClick={() => {
                    if (isActive) onOpenStudy(project);
                    else onSelectIndex(idx);
                  }}
                  aria-label={
                    isActive
                      ? `Open ${project.title} case study`
                      : `Focus ${project.title}`
                  }
                  className="block w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-white"
                >
                  <EditorialSpecimenViewport
                    project={project}
                    entry={entry}
                    indexLabel={indexLabel}
                    frameStyle={layoutConfig.frameStyle}
                    isActive={isActive}
                    forceAspect="stage"
                    pageCount={entries.length}
                  />
                </button>
              </motion.div>
            );
          })}
        </div>

        {layoutConfig.showNavigationRail && projects.length > 1 && (
          <div className="mt-6 flex items-center justify-between gap-4 border-t border-zinc-900/10 pt-4 dark:border-white/10">
            <span className="font-mono text-[10.5px] tracking-[0.12em] uppercase text-[#52525B] dark:text-[#A1A1AA]">
              Specimen {String(activeIndex + 1).padStart(2, '0')} /{' '}
              {String(projects.length).padStart(2, '0')} · Drag or click peeking folio
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                aria-label="Previous specimen"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-zinc-900/15 bg-white text-[#09090B] transition-colors hover:border-[#09090B] dark:border-white/15 dark:bg-[#141418] dark:text-white dark:hover:border-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.6} />
              </button>
              <button
                type="button"
                onClick={() => handleStep(1)}
                aria-label="Next specimen"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-zinc-900/15 bg-white text-[#09090B] transition-colors hover:border-[#09090B] dark:border-white/15 dark:bg-[#141418] dark:text-white dark:hover:border-white"
              >
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} />
              </button>
            </div>
          </div>
        )}
      </div>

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
