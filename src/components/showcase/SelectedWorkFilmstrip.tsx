'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef } from 'react';
import {
  formatContactSheetFrameCode,
} from '../../lib/studioMonitor';
import {
  getShowcaseSpringTransition,
  stepCarouselIndex,
} from '../../lib/showcaseLayout';
import ProjectMediaViewport from './ProjectMediaViewport';
import {
  SelectedWorkActiveMetaBar,
  type SelectedWorkLayoutViewProps,
} from './SelectedWorkMiniatureCarousel';

/**
 * 03. Contact-Sheet Filmstrip
 * Large focused showcase viewport above paired with a modernized scrollable
 * horizontal miniature-page contact strip below (`FRAME 01A`, `FRAME 02A`...).
 */
export default function SelectedWorkFilmstrip({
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
  const stripRef = useRef<HTMLDivElement | null>(null);
  const chipRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const activeIndex = Math.max(
    0,
    channels.findIndex((c) => c.slug === activeChannel.slug),
  );
  const springTransition = getShowcaseSpringTransition(
    layoutConfig.motionProfile,
    prefersReducedMotion,
  );

  useEffect(() => {
    const strip = stripRef.current;
    const chip = chipRefs.current.get(activeChannel.slug);
    if (!strip || !chip) return;
    const targetLeft =
      chip.offsetLeft - (strip.clientWidth - chip.clientWidth) / 2;
    strip.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  }, [activeChannel.slug, prefersReducedMotion]);

  const handleStep = useCallback(
    (delta: number) => {
      const nextIdx = stepCarouselIndex(activeIndex, delta, channels.length, true);
      const next = channels[nextIdx];
      if (next) onSelectChannel(next.slug);
    },
    [activeIndex, channels, onSelectChannel],
  );

  return (
    <div
      className="mt-8"
      data-testid="selected-work-filmstrip"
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
      {/* Focused Stage */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${activeProject.slug}-${activeScreen?.id ?? 'hero'}`}
          initial={prefersReducedMotion ? false : { opacity: 0.35, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0.25, y: -4 }}
          transition={springTransition}
        >
          <button
            type="button"
            onClick={() => onOpenCaseStudy(activeProject)}
            aria-label={`Open ${activeProject.title} case study`}
            className="block w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-white"
          >
            <ProjectMediaViewport
              project={activeProject}
              screen={activeScreen}
              frameStyle={layoutConfig.frameStyle}
              chromeCode={activeChannel.osCode}
              statusLabel={activeChannel.statusLabel}
              isActive
              showCaption
              sizes="(max-width: 1024px) 96vw, 1080px"
            />
          </button>
        </motion.div>
      </AnimatePresence>

      {/* Scrollable Contact-Sheet Miniature Filmstrip Dock */}
      <div className="mt-5 border border-zinc-900/10 bg-[#F4F3EF] p-3 dark:border-white/10 dark:bg-[#0D0D10]">
        <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
          <span className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#52525B] dark:text-[#A1A1AA]">
            Contact Strip · {channels.length} Projects
          </span>
          {layoutConfig.showNavigationRail && channels.length > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                aria-label="Previous contact frame"
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center border border-zinc-900/15 bg-white text-[#09090B] transition-colors hover:border-[#09090B] dark:border-white/15 dark:bg-[#141418] dark:text-white dark:hover:border-white"
              >
                <ArrowLeft className="h-3 w-3" strokeWidth={1.7} />
              </button>
              <button
                type="button"
                onClick={() => handleStep(1)}
                aria-label="Next contact frame"
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center border border-zinc-900/15 bg-white text-[#09090B] transition-colors hover:border-[#09090B] dark:border-white/15 dark:bg-[#141418] dark:text-white dark:hover:border-white"
              >
                <ArrowRight className="h-3 w-3" strokeWidth={1.7} />
              </button>
            </div>
          )}
        </div>

        <div
          ref={stripRef}
          role="tablist"
          aria-label="Selected projects contact strip"
          data-testid="selected-work-index"
          className="showcase-scroll-rail flex gap-3 overflow-x-auto pb-1"
        >
          {channels.map((channel) => {
            const project = projects.find((p) => p.slug === channel.slug);
            if (!project) return null;
            const isActive = channel.slug === activeChannel.slug;
            const screens = project.galleryScreens ?? [];
            const screenIdx = Math.min(
              screenIndexBySlug[channel.slug] ?? 0,
              Math.max(0, screens.length - 1),
            );
            const screen = screens[screenIdx] ?? null;

            return (
              <button
                key={channel.slug}
                ref={(el) => {
                  if (el) chipRefs.current.set(channel.slug, el);
                  else chipRefs.current.delete(channel.slug);
                }}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`studio-channel-btn-${channel.slug}`}
                onClick={() => onSelectChannel(channel.slug)}
                className={`relative w-[176px] shrink-0 cursor-pointer p-1.5 text-left transition-opacity duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-white sm:w-[210px] ${
                  isActive ? 'opacity-100' : 'opacity-65 hover:opacity-100'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="selected-work-filmstrip-focus"
                    transition={springTransition}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 border border-[#09090B] bg-white dark:border-white dark:bg-[#16161B]"
                  />
                )}
                <div className="relative z-10">
                  <ProjectMediaViewport
                    project={project}
                    screen={screen}
                    frameStyle="frameless-hairline"
                    isActive={isActive}
                    compact
                    sizes="220px"
                  />
                  <div className="mt-1.5 flex items-baseline justify-between gap-2">
                    <span className="truncate font-sans text-[11px] font-medium text-[#09090B] dark:text-white">
                      {channel.shortTitle}
                    </span>
                    <span className="shrink-0 font-mono text-[9.5px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                      {formatContactSheetFrameCode(channel.channelNumber)}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Synchronized Active Screen Strip + Specs */}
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
