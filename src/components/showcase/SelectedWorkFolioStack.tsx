'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';
import { motion, type PanInfo } from 'motion/react';
import { useCallback } from 'react';
import type { CmsShowcaseLayoutConfig } from '../../lib/showcaseLayout';
import {
  getShowcaseSpringTransition,
  stepCarouselIndex,
} from '../../lib/showcaseLayout';
import ProjectMediaViewport from './ProjectMediaViewport';
import {
  SelectedWorkActiveMetaBar,
  type SelectedWorkLayoutViewProps,
} from './SelectedWorkMiniatureCarousel';

function getWrappedOffset(index: number, activeIndex: number, total: number): number {
  if (total <= 1) return 0;
  let offset = index - activeIndex;
  const half = total / 2;
  if (offset > half) offset -= total;
  if (offset < -half) offset += total;
  return offset;
}

/**
 * 02. Depth Folio Stack
 * Layered focal miniature page sheet on an architectural dot-grid stage with
 * peeking neighboring projects behind in spring-driven depth.
 */
export default function SelectedWorkFolioStack({
  channels,
  projects,
  activeChannel,
  activeProject,
  activeScreen,
  activeScreenIndex,
  screenIndexBySlug,
  layoutConfig,
  prefersReducedMotion,
  onSelectChannel,
  onSelectScreen,
  onOpenCaseStudy,
  onBootHeroCrt,
}: SelectedWorkLayoutViewProps) {
  const activeIndex = Math.max(
    0,
    channels.findIndex((c) => c.slug === activeChannel.slug),
  );
  const springTransition = getShowcaseSpringTransition(
    layoutConfig.motionProfile,
    prefersReducedMotion,
  );

  const handleStep = useCallback(
    (delta: number) => {
      const nextIdx = stepCarouselIndex(activeIndex, delta, channels.length, true);
      const next = channels[nextIdx];
      if (next) onSelectChannel(next.slug);
    },
    [activeIndex, channels, onSelectChannel],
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
      className="mt-8"
      data-testid="selected-work-folio-stack"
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
      {/* Top Flush Quick-Index Tabs */}
      <div
        role="tablist"
        aria-label="Selected projects"
        data-testid="selected-work-index"
        className="showcase-scroll-rail flex w-full items-stretch overflow-x-auto border-y border-zinc-900/10 dark:border-white/10"
      >
        {channels.map((channel, idx) => {
          const isActive = channel.slug === activeChannel.slug;
          return (
            <button
              key={channel.slug}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-testid={`studio-channel-btn-${channel.slug}`}
              onClick={() => onSelectChannel(channel.slug)}
              className={`relative inline-flex shrink-0 cursor-pointer items-baseline gap-2 py-3 pr-5 text-left transition-colors ${
                idx > 0
                  ? 'border-l border-zinc-900/10 pl-5 dark:border-white/10'
                  : 'pl-0'
              } ${
                isActive
                  ? 'text-[#09090B] dark:text-white'
                  : 'text-[#71717A] hover:text-[#09090B] dark:hover:text-[#E4E4E7]'
              }`}
            >
              <span className="font-mono text-[11px] tabular-nums opacity-65">
                {channel.channelNumber}
              </span>
              <span className="font-sans text-xs font-medium sm:text-sm">
                {channel.shortTitle}
              </span>
              {isActive && (
                <motion.span
                  layoutId="selected-work-folio-tab-underline"
                  transition={springTransition}
                  className="pointer-events-none absolute inset-x-0 -bottom-px h-[1.5px] bg-[#09090B] dark:bg-white"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Layered Architectural Dot-Grid Deck Stage */}
      <div className="architectural-dot-grid relative mt-7 overflow-hidden border border-zinc-900/10 px-4 py-8 dark:border-white/10 sm:px-10 sm:py-12">
        <div className="relative mx-auto flex min-h-[250px] max-w-4xl items-center justify-center sm:min-h-[380px] lg:min-h-[440px]">
          {channels.map((channel, idx) => {
            const project = projects.find((p) => p.slug === channel.slug);
            if (!project) return null;
            const offset = getWrappedOffset(idx, activeIndex, channels.length);
            const absOffset = Math.abs(offset);
            const isActive = offset === 0;
            const isVisible = absOffset <= 1 || absOffset === 2;
            if (!isVisible) return null;

            const screens = project.galleryScreens ?? [];
            const screenIdx = Math.min(
              screenIndexBySlug[channel.slug] ?? 0,
              Math.max(0, screens.length - 1),
            );
            const screen = screens[screenIdx] ?? null;

            const xPercent = offset === 0 ? '0%' : offset < 0 ? `${Math.max(-44, offset * 30)}%` : `${Math.min(44, offset * 30)}%`;
            const targetScale = isActive ? 1 : absOffset === 1 ? 0.84 : 0.72;
            const targetOpacity = isActive ? 1 : absOffset === 1 ? 0.7 : 0.28;
            const targetRotate = prefersReducedMotion ? 0 : offset * 1.4;
            const zIndex = 30 - absOffset * 10;

            return (
              <motion.div
                key={channel.slug}
                initial={false}
                animate={{
                  x: xPercent,
                  scale: targetScale,
                  opacity: targetOpacity,
                  rotate: targetRotate,
                  filter: isActive ? 'blur(0px)' : absOffset === 1 ? 'blur(0.4px)' : 'blur(1.2px)',
                }}
                transition={springTransition}
                style={{ zIndex }}
                drag={isActive && !prefersReducedMotion ? 'x' : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.18}
                onDragEnd={isActive ? handleDragEnd : undefined}
                className={`${
                  isActive ? 'relative w-[92%] sm:w-[80%]' : 'absolute w-[84%] sm:w-[74%]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (isActive) {
                      onOpenCaseStudy(project);
                    } else {
                      onSelectChannel(channel.slug);
                    }
                  }}
                  aria-label={
                    isActive
                      ? `Open ${project.title} case study`
                      : `Bring ${project.title} to front`
                  }
                  className="block w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-white"
                >
                  <ProjectMediaViewport
                    project={project}
                    screen={screen}
                    frameStyle={layoutConfig.frameStyle}
                    chromeCode={channel.osCode}
                    statusLabel={channel.statusLabel}
                    isActive={isActive}
                  />
                </button>
              </motion.div>
            );
          })}
        </div>

        {/* Floating Minimal Deck Controls */}
        {layoutConfig.showNavigationRail && channels.length > 1 && (
          <div className="mt-6 flex items-center justify-between gap-4 border-t border-zinc-900/10 pt-4 dark:border-white/10">
            <span className="font-mono text-[10.5px] tracking-[0.12em] uppercase text-[#52525B] dark:text-[#A1A1AA]">
              Deck {String(activeIndex + 1).padStart(2, '0')} /{' '}
              {String(channels.length).padStart(2, '0')} · Drag or click peeking folio
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                aria-label="Previous folio"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-zinc-900/15 bg-white text-[#09090B] transition-colors hover:border-[#09090B] dark:border-white/15 dark:bg-[#141418] dark:text-white dark:hover:border-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.6} />
              </button>
              <button
                type="button"
                onClick={() => handleStep(1)}
                aria-label="Next folio"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-zinc-900/15 bg-white text-[#09090B] transition-colors hover:border-[#09090B] dark:border-white/15 dark:bg-[#141418] dark:text-white dark:hover:border-white"
              >
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Active Screen Strip + Specs */}
      <SelectedWorkActiveMetaBar
        activeChannel={activeChannel}
        activeProject={activeProject}
        activeScreen={activeScreen}
        activeScreenIndex={activeScreenIndex}
        layoutConfig={layoutConfig}
        onSelectScreen={onSelectScreen}
        onOpenCaseStudy={onOpenCaseStudy}
        onBootHeroCrt={onBootHeroCrt}
      />
    </div>
  );
}

export type { CmsShowcaseLayoutConfig };
