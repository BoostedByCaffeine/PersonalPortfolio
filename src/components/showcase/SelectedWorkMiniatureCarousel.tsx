'use client';

import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, useEffect, useRef } from 'react';
import type { ProjectItem, ProjectScreenItem } from '../../data/projects';
import type { CmsShowcaseLayoutConfig } from '../../lib/showcaseLayout';
import {
  getShowcaseSpringTransition,
  stepCarouselIndex,
} from '../../lib/showcaseLayout';
import {
  getStudioScreenTabLabel,
  type DynamicStudioMonitorChannel,
} from '../../lib/studioMonitor';
import ProjectMediaViewport from './ProjectMediaViewport';

export interface SelectedWorkLayoutViewProps {
  readonly channels: readonly DynamicStudioMonitorChannel[];
  readonly projects: readonly ProjectItem[];
  readonly activeChannel: DynamicStudioMonitorChannel;
  readonly activeProject: ProjectItem;
  readonly activeScreen: ProjectScreenItem | null;
  readonly activeScreenIndex: number;
  readonly screenIndexBySlug: Readonly<Record<string, number>>;
  readonly layoutConfig: CmsShowcaseLayoutConfig;
  readonly prefersReducedMotion: boolean;
  readonly onSelectChannel: (slug: string) => void;
  readonly onSelectScreen: (index: number) => void;
  readonly onOpenCaseStudy: (project: ProjectItem) => void;
  readonly onBootHeroCrt: () => void;
}

export function SelectedWorkActiveMetaBar({
  activeChannel,
  activeProject,
  activeScreen,
  activeScreenIndex,
  layoutConfig,
  onSelectScreen,
  onOpenCaseStudy,
  onBootHeroCrt,
}: {
  readonly activeChannel: DynamicStudioMonitorChannel;
  readonly activeProject: ProjectItem;
  readonly activeScreen: ProjectScreenItem | null;
  readonly activeScreenIndex: number;
  readonly layoutConfig: CmsShowcaseLayoutConfig;
  readonly onSelectScreen: (index: number) => void;
  readonly onOpenCaseStudy: (project: ProjectItem) => void;
  readonly onBootHeroCrt: () => void;
}) {
  const screens = activeProject.galleryScreens ?? [];
  const categoryLabel =
    activeChannel.group === 'client-flagship'
      ? 'Client Flagship'
      : 'Hobbyist Lab';
  const activeCaption =
    activeScreen?.subtitle ||
    activeProject.heroMedia?.caption ||
    activeScreen?.title ||
    '';

  return (
    <div className="mt-7 space-y-5 border-t border-zinc-900/10 pt-6 dark:border-white/10">
      {/* Inline Active Screen Mini-Strip */}
      {layoutConfig.showScreenStrip && screens.length > 1 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#71717A] dark:text-[#A1A1AA]">
              Screens · {String(activeScreenIndex + 1).padStart(2, '0')} /{' '}
              {String(screens.length).padStart(2, '0')}
            </span>
            {activeCaption && (
              <span className="truncate font-mono text-[10.5px] text-[#52525B] dark:text-[#A1A1AA] max-w-xl">
                {activeCaption}
              </span>
            )}
          </div>
          <div
            role="group"
            aria-label={`${activeProject.title} screens`}
            className="showcase-scroll-rail flex gap-2 overflow-x-auto pb-1"
          >
            {screens.map((screen, idx) => {
              const isCurrent = idx === activeScreenIndex;
              const label = getStudioScreenTabLabel(
                activeChannel,
                idx,
                screen.title,
              );
              return (
                <button
                  key={screen.id}
                  type="button"
                  onClick={() => onSelectScreen(idx)}
                  aria-pressed={isCurrent}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-2 border px-2.5 py-1.5 font-mono text-[10.5px] transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-white ${
                    isCurrent
                      ? 'border-[#09090B] bg-[#09090B] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                      : 'border-zinc-900/12 bg-white/70 text-[#52525B] hover:border-zinc-900/35 hover:text-[#09090B] dark:border-white/10 dark:bg-[#141418]/80 dark:text-[#A1A1AA] dark:hover:border-white/35 dark:hover:text-white'
                  }`}
                >
                  <span className="tabular-nums opacity-70">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="whitespace-nowrap">{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Editorial Details & Action Row */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,58fr)_minmax(0,42fr)] lg:gap-10">
        <div>
          <p className="font-mono text-[10.5px] tracking-[0.14em] uppercase text-[#71717A] dark:text-[#A1A1AA]">
            {activeChannel.channelNumber} · {categoryLabel}
          </p>
          <h3 className="mt-1.5 font-serif text-2xl font-medium tracking-tight text-[#09090B] dark:text-white sm:text-3xl">
            {activeProject.title}
          </h3>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
            {activeProject.summary}
          </p>
        </div>

        <div className="flex flex-col justify-between gap-4">
          <dl className="divide-y divide-zinc-900/10 border-y border-zinc-900/10 dark:divide-white/10 dark:border-white/10">
            <div className="grid grid-cols-[4.75rem_minmax(0,1fr)] items-baseline gap-3 py-2.5">
              <dt className="font-mono text-[10px] tracking-[0.1em] uppercase text-[#71717A]">
                Role
              </dt>
              <dd className="text-xs leading-relaxed text-[#09090B] dark:text-[#FAFAFA]">
                {activeProject.role}
              </dd>
            </div>
            {activeProject.stack.length > 0 && (
              <div className="grid grid-cols-[4.75rem_minmax(0,1fr)] items-baseline gap-3 py-2.5">
                <dt className="font-mono text-[10px] tracking-[0.1em] uppercase text-[#71717A]">
                  Stack
                </dt>
                <dd className="font-mono text-[11px] leading-relaxed text-[#27272A] dark:text-[#D4D4D8]">
                  {activeProject.stack.join(' · ')}
                </dd>
              </div>
            )}
          </dl>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
            <button
              type="button"
              onClick={() => onOpenCaseStudy(activeProject)}
              data-testid="studio-open-case-study"
              className="inline-flex cursor-pointer items-center gap-1.5 border-b border-[#09090B] pb-0.5 font-mono text-xs font-medium text-[#09090B] transition-opacity duration-150 hover:opacity-70 dark:border-white dark:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-white"
            >
              <span>Full Case Study →</span>
            </button>

            {activeProject.liveUrl ? (
              <a
                href={activeProject.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 border-b border-transparent pb-0.5 font-mono text-xs text-[#52525B] transition-colors hover:border-[#09090B] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:border-white dark:hover:text-white"
              >
                <span>Live Site</span>
                <ArrowUpRight className="h-3 w-3" strokeWidth={1.7} />
              </a>
            ) : activeProject.repoUrl ? (
              <a
                href={activeProject.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 border-b border-transparent pb-0.5 font-mono text-xs text-[#52525B] transition-colors hover:border-[#09090B] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:border-white dark:hover:text-white"
              >
                <span>Source Repo</span>
                <ArrowUpRight className="h-3 w-3" strokeWidth={1.7} />
              </a>
            ) : null}

            {activeChannel.heroDiskId && (
              <button
                type="button"
                onClick={onBootHeroCrt}
                data-testid="studio-boot-crt-btn"
                className="inline-flex cursor-pointer items-center gap-1 border-b border-transparent pb-0.5 font-mono text-xs text-[#52525B] transition-colors hover:border-[#09090B] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:border-white dark:hover:text-white"
              >
                <span>Boot on CRT ↑</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * 01. Miniature Pages Carousel (Default)
 * Horizontally scrollable snap deck of miniature app/web sheets with peeking
 * neighbors, pointer drag support, click-to-focus, and click-active-to-open.
 */
export default function SelectedWorkMiniatureCarousel({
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
  const trackRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({ active: false, startX: 0, startScrollLeft: 0, moved: false });

  const activeIndex = Math.max(
    0,
    channels.findIndex((c) => c.slug === activeChannel.slug),
  );
  const springTransition = getShowcaseSpringTransition(
    layoutConfig.motionProfile,
    prefersReducedMotion,
  );

  // Center the active miniature page cleanly inside the horizontal rail
  useEffect(() => {
    const track = trackRef.current;
    const node = slideRefs.current.get(activeChannel.slug);
    if (!track || !node) return;
    const targetLeft =
      node.offsetLeft - (track.clientWidth - node.clientWidth) / 2;
    track.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  }, [activeChannel.slug, prefersReducedMotion]);

  const handleStep = useCallback(
    (delta: number) => {
      const nextIdx = stepCarouselIndex(activeIndex, delta, channels.length, true);
      const nextChannel = channels[nextIdx];
      if (nextChannel) onSelectChannel(nextChannel.slug);
    },
    [activeIndex, channels, onSelectChannel],
  );

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      handleStep(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      handleStep(-1);
    }
  };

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
    if (Math.abs(dx) > 6) {
      dragStateRef.current.moved = true;
    }
    trackRef.current.scrollLeft = dragStateRef.current.startScrollLeft - dx;
  };

  const handlePointerEnd = () => {
    dragStateRef.current.active = false;
  };

  const progressFraction =
    channels.length > 0 ? (activeIndex + 1) / channels.length : 1;

  return (
    <div
      className="mt-8"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-label="Selected work miniature pages carousel"
      data-testid="selected-work-miniature-carousel"
    >
      {/* Compact Flush Top Index */}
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
              className={`relative inline-flex shrink-0 cursor-pointer items-baseline gap-2 py-3 pr-5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-white ${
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
              <span className="font-sans text-xs font-medium tracking-tight sm:text-sm">
                {channel.shortTitle}
              </span>
              {isActive && (
                <motion.span
                  layoutId="selected-work-tab-underline"
                  transition={springTransition}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 -bottom-px h-[1.5px] bg-[#09090B] dark:bg-white"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Scrollable Miniature Pages Carousel Rail */}
      <div className="relative mt-7">
        <div
          ref={trackRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerLeave={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          className="showcase-scroll-rail -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-[7%] py-3 select-none sm:-mx-6 sm:gap-6 sm:px-[11%] lg:-mx-8 lg:px-[14%]"
        >
          {channels.map((channel) => {
            const project =
              projects.find((p) => p.slug === channel.slug) ?? null;
            if (!project) return null;
            const isActive = channel.slug === activeChannel.slug;
            const screens = project.galleryScreens ?? [];
            const screenIdx = Math.min(
              screenIndexBySlug[channel.slug] ?? 0,
              Math.max(0, screens.length - 1),
            );
            const screen = screens[screenIdx] ?? null;

            return (
              <motion.div
                key={channel.slug}
                ref={(el) => {
                  if (el) slideRefs.current.set(channel.slug, el);
                  else slideRefs.current.delete(channel.slug);
                }}
                animate={{
                  scale: isActive ? 1 : 0.94,
                  opacity: isActive ? 1 : 0.62,
                }}
                transition={springTransition}
                className="w-[86%] shrink-0 snap-center sm:w-[78%] lg:w-[72%]"
              >
                <button
                  type="button"
                  onClick={() => {
                    if (dragStateRef.current.moved) {
                      dragStateRef.current.moved = false;
                      return;
                    }
                    if (isActive) {
                      onOpenCaseStudy(project);
                    } else {
                      onSelectChannel(channel.slug);
                    }
                  }}
                  aria-label={
                    isActive
                      ? `Open ${project.title} case study`
                      : `Focus ${project.title} miniature preview`
                  }
                  className="group block w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-white"
                >
                  <div className="mb-2 flex items-center justify-between font-mono text-[10px] tracking-[0.12em] uppercase text-[#71717A] dark:text-[#A1A1AA]">
                    <span>
                      <span
                        className={
                          isActive
                            ? 'text-[#09090B] dark:text-white'
                            : 'text-[#71717A]'
                        }
                      >
                        {channel.channelNumber}
                      </span>{' '}
                      — {channel.shortTitle}
                    </span>
                    <span className="transition-opacity duration-150">
                      {isActive
                        ? 'Click to open study ↗'
                        : 'Click to focus →'}
                    </span>
                  </div>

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

        {/* Navigation & Progress Rail */}
        {layoutConfig.showNavigationRail && channels.length > 1 && (
          <div className="mt-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-1 max-w-sm">
              <span className="font-mono text-[10.5px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                {String(activeIndex + 1).padStart(2, '0')} /{' '}
                {String(channels.length).padStart(2, '0')}
              </span>
              <div className="relative h-px flex-1 bg-zinc-900/12 dark:bg-white/12 overflow-hidden">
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
                aria-label="Previous project"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-zinc-900/15 bg-white text-[#09090B] transition-colors hover:border-[#09090B] dark:border-white/15 dark:bg-[#141418] dark:text-white dark:hover:border-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.6} />
              </button>
              <button
                type="button"
                onClick={() => handleStep(1)}
                aria-label="Next project"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-zinc-900/15 bg-white text-[#09090B] transition-colors hover:border-[#09090B] dark:border-white/15 dark:bg-[#141418] dark:text-white dark:hover:border-white"
              >
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Synchronized Active Screen Mini-Strip + Specs */}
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
