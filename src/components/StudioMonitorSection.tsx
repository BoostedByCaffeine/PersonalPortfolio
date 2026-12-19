'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ProjectItem } from '../data/projects';
import type { CmsShowcaseLayoutConfig } from '../lib/showcaseLayout';
import { DEFAULT_SHOWCASE_LAYOUT } from '../lib/showcaseLayout';
import type { CmsWorkbenchConfig } from '../lib/workbenchConfig';
import {
  buildStudioMonitorChannels,
  dispatchStudioMonitorActiveChannel,
  getStudioScreenTabLabel,
  requestWorkbenchDiskBoot,
  resolveChannelFromHash,
  STUDIO_MONITOR_SELECT_EVENT,
  type StudioChannelSlug,
  type StudioMonitorSelectDetail,
} from '../lib/studioMonitor';
import { dispatchWorkbenchAudioCue } from '../lib/telemetry';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';
import ProjectPlaceholderFrame from './ProjectPlaceholderFrame';
import ThemeAwareImage from './ThemeAwareImage';
import SelectedWorkFilmstrip from './showcase/SelectedWorkFilmstrip';
import SelectedWorkFolioStack from './showcase/SelectedWorkFolioStack';
import SelectedWorkMiniatureCarousel from './showcase/SelectedWorkMiniatureCarousel';

interface StudioMonitorSectionProps {
  projects: readonly ProjectItem[];
  onSelect: (project: ProjectItem) => void;
  layoutConfig?: CmsShowcaseLayoutConfig;
  workbenchConfig?: CmsWorkbenchConfig;
  /** When true (used inside /admin Showcase Studio sandbox), disables hash/scroll-spy side effects. */
  previewMode?: boolean;
}

export default function StudioMonitorSection({
  projects,
  onSelect,
  layoutConfig = DEFAULT_SHOWCASE_LAYOUT,
  workbenchConfig,
  previewMode = false,
}: StudioMonitorSectionProps) {
  const prefersReducedMotion = useSafeReducedMotion();

  const channels = useMemo(
    () => buildStudioMonitorChannels(projects, workbenchConfig),
    [projects, workbenchConfig],
  );

  const [activeSlug, setActiveSlug] = useState<string>(
    () => channels[0]?.slug ?? 'bloomhub',
  );
  const [screenIndexBySlug, setScreenIndexBySlug] = useState<
    Record<string, number>
  >({});
  const [isImageFading, setIsImageFading] = useState(false);
  const fadeTimerRef = useRef<number | null>(null);

  const resolvedSlug = useMemo(() => {
    if (channels.some((c) => c.slug === activeSlug)) return activeSlug;
    return channels[0]?.slug ?? 'bloomhub';
  }, [channels, activeSlug]);

  const activeChannel = useMemo(
    () => channels.find((c) => c.slug === resolvedSlug) ?? channels[0] ?? null,
    [channels, resolvedSlug],
  );

  const activeProject = useMemo(
    () => projects.find((p) => p.slug === resolvedSlug) ?? null,
    [projects, resolvedSlug],
  );

  const screens = activeProject?.galleryScreens ?? [];
  const activeScreenIndex = Math.min(
    screenIndexBySlug[resolvedSlug] ?? 0,
    Math.max(0, screens.length - 1),
  );
  const activeScreen = screens[activeScreenIndex] ?? null;

  const triggerViewFade = useCallback(
    (applyChange: () => void) => {
      if (prefersReducedMotion) {
        applyChange();
        return;
      }

      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
      }

      setIsImageFading(true);
      fadeTimerRef.current = window.setTimeout(() => {
        applyChange();
        setIsImageFading(false);
        fadeTimerRef.current = null;
      }, 90);
    },
    [prefersReducedMotion],
  );

  useEffect(() => {
    return () => {
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
      }
    };
  }, []);

  const selectChannel = useCallback(
    (nextSlug: string, playAudio = true) => {
      if (!channels.some((c) => c.slug === nextSlug)) return;
      if (nextSlug === resolvedSlug) return;
      if (playAudio) {
        dispatchWorkbenchAudioCue('switch-click');
      }
      triggerViewFade(() => {
        setActiveSlug(nextSlug);
      });
    },
    [channels, resolvedSlug, triggerViewFade],
  );

  const selectScreen = useCallback(
    (nextIndex: number) => {
      if (nextIndex === activeScreenIndex) return;
      dispatchWorkbenchAudioCue('switch-click');
      triggerViewFade(() => {
        setScreenIndexBySlug((prev) => ({
          ...prev,
          [resolvedSlug]: nextIndex,
        }));
      });
    },
    [activeScreenIndex, resolvedSlug, triggerViewFade],
  );

  const handleBootHeroCrt = useCallback(() => {
    if (previewMode || !activeChannel?.heroDiskId) return;
    dispatchWorkbenchAudioCue('switch-click');
    requestWorkbenchDiskBoot(
      activeChannel.heroDiskId,
      activeChannel.slug as StudioChannelSlug,
    );

    const topEl = document.getElementById('top');
    if (topEl) {
      topEl.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    } else {
      window.scrollTo({
        top: 0,
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      });
    }
  }, [activeChannel, prefersReducedMotion, previewMode]);

  // Broadcast active channel group so SiteHeader scroll-spy distinguishes Work vs Projects
  useEffect(() => {
    if (previewMode || !activeChannel) return;
    dispatchStudioMonitorActiveChannel(
      activeChannel.slug as StudioChannelSlug,
      activeChannel.group,
    );
  }, [activeChannel, previewMode]);

  // Listen for SiteHeader Work / Projects clicks and URL hash navigation
  useEffect(() => {
    if (previewMode) return;
    const syncFromHash = () => {
      const fromHash = resolveChannelFromHash(window.location.hash);
      if (fromHash && channels.some((c) => c.slug === fromHash)) {
        setActiveSlug(fromHash);
      }
    };

    syncFromHash();

    const handleExternalSelect = (event: Event) => {
      const detail = (event as CustomEvent<StudioMonitorSelectDetail>).detail;
      if (detail?.slug && channels.some((c) => c.slug === detail.slug)) {
        setActiveSlug(detail.slug);
      }
    };

    window.addEventListener('hashchange', syncFromHash);
    window.addEventListener(STUDIO_MONITOR_SELECT_EVENT, handleExternalSelect);
    return () => {
      window.removeEventListener('hashchange', syncFromHash);
      window.removeEventListener(
        STUDIO_MONITOR_SELECT_EVENT,
        handleExternalSelect,
      );
    };
  }, [channels, previewMode]);

  const handleOpenCaseStudy = useCallback(
    (project: ProjectItem) => {
      dispatchWorkbenchAudioCue('switch-click');
      onSelect(project);
    },
    [onSelect],
  );

  if (!activeChannel || !activeProject) {
    return null;
  }

  const categoryLabel =
    activeChannel.group === 'client-flagship'
      ? 'Client Flagship'
      : 'Hobbyist Lab';

  const activeCaption =
    activeScreen?.subtitle ||
    activeProject.heroMedia?.caption ||
    activeScreen?.title ||
    '';

  const selectedLayout = layoutConfig.selectedWorkLayout;

  const sharedLayoutProps = {
    channels,
    projects,
    activeChannel,
    activeProject,
    activeScreen,
    activeScreenIndex,
    screenIndexBySlug,
    layoutConfig,
    prefersReducedMotion,
    onSelectChannel: selectChannel,
    onSelectScreen: selectScreen,
    onOpenCaseStudy: handleOpenCaseStudy,
    onBootHeroCrt: handleBootHeroCrt,
  };

  return (
    <section
      id={previewMode ? undefined : 'work'}
      aria-labelledby={previewMode ? undefined : 'selected-work-heading'}
      data-testid="studio-monitor-section"
      data-showcase-layout={selectedLayout}
      className={
        previewMode
          ? 'relative py-6'
          : 'relative scroll-mt-20 pt-28 pb-16 sm:pb-24'
      }
    >
      {/* Legacy #projects anchor so header & external links stay synced */}
      {!previewMode && (
        <span
          id="projects"
          className="pointer-events-none absolute -top-20 left-0"
          aria-hidden="true"
        />
      )}

      <div
        className={
          previewMode
            ? 'mx-auto w-full px-3 sm:px-5'
            : 'mx-auto max-w-6xl px-4 sm:px-6 lg:px-8'
        }
      >
        {/* Section Header */}
        <header>
          <p className="font-mono text-xs tracking-[0.14em] uppercase text-[#71717A] dark:text-[#A1A1AA]">
            02. Selected Work
          </p>
          <h2
            id={previewMode ? undefined : 'selected-work-heading'}
            className={`mt-2 font-serif font-medium tracking-tight text-[#09090B] dark:text-white ${
              previewMode ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'
            }`}
          >
            Engineering &amp; Interactive Systems
          </h2>
        </header>

        {selectedLayout === 'miniature-carousel' ? (
          <SelectedWorkMiniatureCarousel {...sharedLayoutProps} />
        ) : selectedLayout === 'folio-stack' ? (
          <SelectedWorkFolioStack {...sharedLayoutProps} />
        ) : selectedLayout === 'contact-filmstrip' ? (
          <SelectedWorkFilmstrip {...sharedLayoutProps} />
        ) : (
          <>
            {/* Original · Flush Top Project Index */}
            <div
              role="tablist"
              aria-label="Selected projects"
              data-testid="selected-work-index"
              className="mt-10 flex w-full items-stretch overflow-x-auto border-y border-zinc-900/10 dark:border-white/10"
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
                onClick={() => selectChannel(channel.slug)}
                className={`relative inline-flex shrink-0 cursor-pointer items-baseline gap-2.5 py-3.5 pr-6 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-white ${
                  idx > 0
                    ? 'border-l border-zinc-900/10 pl-6 dark:border-white/10'
                    : 'pl-0'
                } ${
                  isActive
                    ? 'text-[#09090B] dark:text-white'
                    : 'text-[#71717A] hover:text-[#09090B] dark:text-[#71717A] dark:hover:text-[#E4E4E7]'
                }`}
              >
                <span className="font-mono text-xs tabular-nums opacity-65">
                  {channel.channelNumber}
                </span>
                <span className="font-sans text-sm font-medium tracking-tight">
                  {channel.shortTitle}
                </span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 -bottom-px h-px bg-[#09090B] dark:bg-white"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Open 62 / 38 Editorial Split */}
        <div
          role="tabpanel"
          aria-label={activeProject.title}
          className="mt-10 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,62fr)_minmax(0,38fr)] lg:gap-12"
        >
          {/* Left (~62%): Large Unboxed 16:10 Screenshot + Inline Monospace View Switcher */}
          <div>
            {(() => {
              const isCompactScreen =
                activeScreen?.orientation === 'portrait' ||
                activeScreen?.orientation === 'square';
              return (
                <div
                  className={`relative aspect-[16/10] w-full overflow-hidden border border-zinc-900/10 bg-[#F4F4F5] dark:border-white/10 dark:bg-[#111113] ${
                    isCompactScreen
                      ? 'architectural-dot-grid p-3 sm:p-4'
                      : ''
                  }`}
                >
                  <div
                    className={`h-full w-full transition-opacity duration-150 ${
                      isImageFading ? 'opacity-0' : 'opacity-100'
                    }`}
                  >
                    {activeScreen ? (
                      <ThemeAwareImage
                        key={`${activeProject.slug}-${activeScreen.id}`}
                        lightSrc={activeScreen.lightSrc}
                        darkSrc={activeScreen.darkSrc}
                        alt={activeScreen.alt}
                        width={activeScreen.width ?? 1600}
                        height={activeScreen.height ?? 1000}
                        activeOnly
                        sizes={
                          isCompactScreen
                            ? '(max-width: 1024px) 60vw, 320px'
                            : '(max-width: 1024px) 100vw, 720px'
                        }
                        className="flex h-full w-full items-center justify-center"
                        imgClassName={
                          isCompactScreen
                            ? 'block max-h-full w-auto max-w-full border border-zinc-900/15 object-contain shadow-xs dark:border-white/15'
                            : 'block h-full w-full object-cover object-top'
                        }
                      />
                    ) : activeProject.heroMedia ? (
                      <ThemeAwareImage
                        key={activeProject.slug}
                        lightSrc={activeProject.heroMedia.lightSrc}
                        darkSrc={activeProject.heroMedia.darkSrc}
                        alt={activeProject.heroMedia.alt}
                        width={activeProject.heroMedia.width ?? 1600}
                        height={activeProject.heroMedia.height ?? 1000}
                        activeOnly
                        sizes="(max-width: 1024px) 100vw, 720px"
                        className="flex h-full w-full items-center justify-center"
                        imgClassName="block h-full w-full object-cover object-top"
                      />
                    ) : (
                      <ProjectPlaceholderFrame
                        label={activeProject.placeholderLabel}
                        tone={activeProject.placeholderTone}
                        iconType={activeProject.iconType}
                        aspectRatio={activeProject.aspectRatio}
                      />
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Monospace View Switcher Links & Single-Line Caption */}
            {screens.length > 0 && (
              <div className="mt-3.5">
                <nav
                  aria-label={`${activeProject.title} views`}
                  className="flex flex-wrap items-center gap-y-1.5 font-mono text-xs"
                >
                  {screens.map((screen, idx) => {
                    const isCurrent = idx === activeScreenIndex;
                    const label = getStudioScreenTabLabel(
                      activeChannel,
                      idx,
                      screen.title,
                    );
                    return (
                      <span
                        key={screen.id}
                        className="inline-flex items-center"
                      >
                        {idx > 0 && (
                          <span
                            aria-hidden="true"
                            className="mx-2 text-zinc-900/25 select-none dark:text-white/25"
                          >
                            /
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => selectScreen(idx)}
                          aria-pressed={isCurrent}
                          className={`cursor-pointer pb-0.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-white ${
                            isCurrent
                              ? 'border-b border-[#09090B] text-[#09090B] dark:border-white dark:text-white'
                              : 'border-b border-transparent text-[#71717A] hover:text-[#09090B] dark:text-[#71717A] dark:hover:text-[#E4E4E7]'
                          }`}
                        >
                          <span className="tabular-nums opacity-70">
                            {String(idx + 1).padStart(2, '0')}
                          </span>{' '}
                          <span>{label}</span>
                        </button>
                      </span>
                    );
                  })}
                </nav>

                {activeCaption && (
                  <p className="mt-2 truncate text-xs text-[#52525B] dark:text-[#A1A1AA]">
                    {activeCaption}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Right (~38%): Plain Monospace Label, Serif Title, Summary, Hairline Specs & Actions */}
          <div className="flex flex-col">
            <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#71717A] dark:text-[#A1A1AA]">
              {categoryLabel}
            </p>

            <h3 className="mt-2.5 font-serif text-3xl font-medium tracking-tight text-[#09090B] dark:text-white sm:text-[2.1rem] sm:leading-[1.16]">
              {activeProject.title}
            </h3>

            <p className="mt-4 text-sm leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
              {activeProject.summary}
            </p>

            {/* Hairline Key-Value Rows for Role and Stack */}
            <dl className="mt-7 divide-y divide-zinc-900/10 border-y border-zinc-900/10 dark:divide-white/10 dark:border-white/10">
              <div className="grid grid-cols-[5.25rem_minmax(0,1fr)] items-baseline gap-4 py-3">
                <dt className="font-mono text-[11px] tracking-[0.1em] uppercase text-[#71717A] dark:text-[#71717A]">
                  Role
                </dt>
                <dd className="text-sm text-[#09090B] dark:text-[#FAFAFA]">
                  {activeProject.role}
                </dd>
              </div>

              {activeProject.stack.length > 0 && (
                <div className="grid grid-cols-[5.25rem_minmax(0,1fr)] items-baseline gap-4 py-3">
                  <dt className="font-mono text-[11px] tracking-[0.1em] uppercase text-[#71717A] dark:text-[#71717A]">
                    Stack
                  </dt>
                  <dd className="font-mono text-xs leading-relaxed text-[#27272A] dark:text-[#D4D4D8]">
                    {activeProject.stack.join(' · ')}
                  </dd>
                </div>
              )}
            </dl>

            {/* Minimal Hairline / Text Action Row */}
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
              <button
                type="button"
                onClick={() => {
                  dispatchWorkbenchAudioCue('switch-click');
                  onSelect(activeProject);
                }}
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
                  className="inline-flex items-center gap-1 border-b border-transparent pb-0.5 font-mono text-xs text-[#52525B] transition-colors duration-150 hover:border-[#09090B] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:border-white dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-white"
                >
                  <span>Live Site ↗</span>
                </a>
              ) : activeProject.repoUrl ? (
                <a
                  href={activeProject.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 border-b border-transparent pb-0.5 font-mono text-xs text-[#52525B] transition-colors duration-150 hover:border-[#09090B] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:border-white dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-white"
                >
                  <span>Source Repo ↗</span>
                </a>
              ) : null}

              {activeChannel.heroDiskId && (
                <button
                  type="button"
                  onClick={handleBootHeroCrt}
                  data-testid="studio-boot-crt-btn"
                  className="inline-flex cursor-pointer items-center gap-1 border-b border-transparent pb-0.5 font-mono text-xs text-[#52525B] transition-colors duration-150 hover:border-[#09090B] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:border-white dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-white"
                >
                  <span>Boot on CRT ↑</span>
                </button>
              )}
            </div>
          </div>
        </div>
          </>
        )}
      </div>
    </section>
  );
}
