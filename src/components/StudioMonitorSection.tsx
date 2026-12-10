'use client';

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import {
  ArrowUp,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Disc3,
  ExternalLink,
  Layers,
  Maximize2,
} from 'lucide-react';
import type { ProjectItem } from '../data/projects';
import {
  buildStudioMonitorChannels,
  computeMonitorPointerTilt,
  computeMonitorScrollStaging,
  DEFAULT_STUDIO_CHANNEL_SLUG,
  dispatchStudioMonitorActiveChannel,
  getStudioScreenTabLabel,
  requestWorkbenchDiskBoot,
  resolveChannelFromHash,
  STUDIO_MONITOR_SELECT_EVENT,
  toggleStudioViewMode,
  type MonitorScrollStagingPose,
  type StudioChannelSlug,
  type StudioMonitorSelectDetail,
  type StudioMonitorViewMode,
} from '../lib/studioMonitor';
import { dispatchWorkbenchAudioCue } from '../lib/telemetry';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';
import CardSnowCap from './CardSnowCap';
import EditorialReveal, { KineticSectionNumber } from './EditorialReveal';
import ProjectPlaceholderFrame from './ProjectPlaceholderFrame';
import ThemeAwareImage from './ThemeAwareImage';

interface StudioMonitorSectionProps {
  projects: readonly ProjectItem[];
  onSelect: (project: ProjectItem) => void;
}

function subscribeMobileViewport(callback: () => void) {
  const mql = window.matchMedia('(max-width: 767px)');
  mql.addEventListener('change', callback);
  return () => mql.removeEventListener('change', callback);
}

function getMobileViewportSnapshot(): boolean {
  return window.matchMedia('(max-width: 767px)').matches;
}

function getServerMobileViewportSnapshot(): boolean {
  return false;
}

const StudioMonitorSection = memo(function StudioMonitorSection({
  projects,
  onSelect,
}: StudioMonitorSectionProps) {
  const prefersReducedMotion = useSafeReducedMotion();
  const isMobile = useSyncExternalStore(
    subscribeMobileViewport,
    getMobileViewportSnapshot,
    getServerMobileViewportSnapshot,
  );

  const channels = useMemo(
    () => buildStudioMonitorChannels(projects),
    [projects],
  );
  const flagshipChannels = useMemo(
    () => channels.filter((c) => c.group === 'client-flagship'),
    [channels],
  );
  const labChannels = useMemo(
    () => channels.filter((c) => c.group === 'hobbyist-lab'),
    [channels],
  );

  const [activeSlug, setActiveSlug] = useState<string>(
    DEFAULT_STUDIO_CHANNEL_SLUG,
  );
  const [activeScreenIndex, setActiveScreenIndex] = useState(0);
  const [viewMode, setViewMode] = useState<StudioMonitorViewMode>('overview');
  const [bootRequestedSlug, setBootRequestedSlug] = useState<string | null>(
    null,
  );

  const stageRef = useRef<HTMLDivElement | null>(null);
  const chassisRef = useRef<HTMLDivElement | null>(null);
  const shadowRef = useRef<HTMLDivElement | null>(null);
  const bootFeedbackTimerRef = useRef<number | null>(null);

  // Refs for zero-re-render 60fps scroll staging + damped pointer micro-tilt
  const scrollPoseRef = useRef<MonitorScrollStagingPose>({
    progress: 1,
    rotateXDeg: 0,
    translateYPx: 0,
    shadowBlurPx: 36,
    shadowAlpha: 0.22,
    isSettled: true,
  });
  const pointerTargetRef = useRef<{
    normX: number;
    normY: number;
    active: boolean;
  }>({ normX: 0, normY: 0, active: false });
  const pointerCurrentRef = useRef<{
    rx: number;
    ry: number;
    sx: number;
    sy: number;
  }>({ rx: 0, ry: 0, sx: 0, sy: 0 });
  const rafIdRef = useRef<number | null>(null);
  const scheduleComposeRef = useRef<(() => void) | null>(null);

  const activeChannel = useMemo(
    () => channels.find((c) => c.slug === activeSlug) ?? channels[0] ?? null,
    [channels, activeSlug],
  );
  const activeProject = useMemo(() => {
    if (!activeChannel) return null;
    return (
      projects.find((p) => p.slug === activeChannel.slug) ??
      projects.find((p) => p.tier === 'major' || p.tier === 'hobbyist') ??
      null
    );
  }, [projects, activeChannel]);

  const screens = activeProject?.galleryScreens ?? [];
  const safeScreenIndex =
    screens.length > 0 ? Math.min(activeScreenIndex, screens.length - 1) : 0;
  const activeScreen = screens[safeScreenIndex] ?? null;

  // Broadcast active channel group so SiteHeader scroll-spy distinguishes Work vs Projects
  useEffect(() => {
    if (!activeChannel) return;
    dispatchStudioMonitorActiveChannel(
      activeChannel.slug as StudioChannelSlug,
      activeChannel.group,
    );
  }, [activeChannel]);

  // Listen to navbar channel select events and URL hash (#work / #projects)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const initialHashSlug = resolveChannelFromHash(window.location.hash);
    if (initialHashSlug && initialHashSlug !== DEFAULT_STUDIO_CHANNEL_SLUG) {
      queueMicrotask(() => {
        setActiveSlug(initialHashSlug);
        setActiveScreenIndex(0);
      });
    }

    const handleSelectEvent = (event: Event) => {
      const detail = (event as CustomEvent<StudioMonitorSelectDetail>).detail;
      if (!detail?.slug) return;
      setActiveSlug(detail.slug);
      setActiveScreenIndex(0);
    };

    const handleHashChange = () => {
      const nextSlug = resolveChannelFromHash(window.location.hash);
      if (nextSlug) {
        setActiveSlug(nextSlug);
        setActiveScreenIndex(0);
      }
    };

    window.addEventListener(STUDIO_MONITOR_SELECT_EVENT, handleSelectEvent);
    window.addEventListener('hashchange', handleHashChange);
    return () => {
      window.removeEventListener(
        STUDIO_MONITOR_SELECT_EVENT,
        handleSelectEvent,
      );
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (bootFeedbackTimerRef.current !== null) {
        window.clearTimeout(bootFeedbackTimerRef.current);
      }
    };
  }, []);

  // Passive IntersectionObserver + scroll-driven 3D pitch settling & damped desktop micro-tilt
  useEffect(() => {
    const stageEl = stageRef.current;
    const chassisEl = chassisRef.current;
    const shadowEl = shadowRef.current;
    if (!stageEl || !chassisEl) return;

    if (prefersReducedMotion || isMobile) {
      chassisEl.style.transform = '';
      if (shadowEl) {
        shadowEl.style.transform = '';
        shadowEl.style.opacity = '';
        shadowEl.style.filter = '';
      }
      pointerTargetRef.current = { normX: 0, normY: 0, active: false };
      pointerCurrentRef.current = { rx: 0, ry: 0, sx: 0, sy: 0 };
      scheduleComposeRef.current = null;
      return;
    }

    let isIntersecting = false;

    const updateScrollPose = () => {
      const rect = stageEl.getBoundingClientRect();
      scrollPoseRef.current = computeMonitorScrollStaging(
        rect.top,
        rect.height,
        window.innerHeight,
        prefersReducedMotion,
        isMobile,
      );
    };

    const composeFrame = () => {
      rafIdRef.current = null;
      const scrollPose = scrollPoseRef.current;
      const pTarget = pointerTargetRef.current;
      const desiredTilt = pTarget.active
        ? computeMonitorPointerTilt(
            pTarget.normX,
            pTarget.normY,
            scrollPose.progress,
            prefersReducedMotion,
            isMobile,
          )
        : { rotateXDeg: 0, rotateYDeg: 0, shadowOffsetX: 0, shadowOffsetY: 0 };

      const cur = pointerCurrentRef.current;
      const damping = 0.16;
      cur.rx += (desiredTilt.rotateXDeg - cur.rx) * damping;
      cur.ry += (desiredTilt.rotateYDeg - cur.ry) * damping;
      cur.sx += (desiredTilt.shadowOffsetX - cur.sx) * damping;
      cur.sy += (desiredTilt.shadowOffsetY - cur.sy) * damping;

      const settledTilt =
        Math.abs(desiredTilt.rotateXDeg - cur.rx) < 0.01 &&
        Math.abs(desiredTilt.rotateYDeg - cur.ry) < 0.01 &&
        Math.abs(desiredTilt.shadowOffsetX - cur.sx) < 0.05 &&
        Math.abs(desiredTilt.shadowOffsetY - cur.sy) < 0.05;

      if (settledTilt) {
        cur.rx = desiredTilt.rotateXDeg;
        cur.ry = desiredTilt.rotateYDeg;
        cur.sx = desiredTilt.shadowOffsetX;
        cur.sy = desiredTilt.shadowOffsetY;
      }

      const totalRx = scrollPose.rotateXDeg + cur.rx;
      const totalRy = cur.ry;
      const totalTy = scrollPose.translateYPx;

      if (
        scrollPose.isSettled &&
        !pTarget.active &&
        Math.abs(totalRx) < 0.01 &&
        Math.abs(totalRy) < 0.01
      ) {
        // Native subpixel text/image rendering when upright and idle
        chassisEl.style.transform = '';
      } else {
        chassisEl.style.transform = `translate3d(0px, ${totalTy.toFixed(2)}px, 0px) rotateX(${totalRx.toFixed(3)}deg) rotateY(${totalRy.toFixed(3)}deg)`;
      }

      if (shadowEl) {
        const scaleX = 0.94 + scrollPose.progress * 0.06;
        shadowEl.style.transform = `translate3d(${cur.sx.toFixed(2)}px, ${cur.sy.toFixed(2)}px, 0px) scaleX(${scaleX.toFixed(3)})`;
        shadowEl.style.opacity = String(
          Math.min(1, scrollPose.shadowAlpha * 4.2).toFixed(3),
        );
        shadowEl.style.filter = `blur(${Math.round(scrollPose.shadowBlurPx * 0.42)}px)`;
      }

      if (!settledTilt) {
        rafIdRef.current = window.requestAnimationFrame(composeFrame);
      }
    };

    const scheduleCompose = () => {
      if (rafIdRef.current === null) {
        rafIdRef.current = window.requestAnimationFrame(composeFrame);
      }
    };
    scheduleComposeRef.current = scheduleCompose;

    const handleScrollOrResize = () => {
      updateScrollPose();
      scheduleCompose();
    };

    // Compute initial pose immediately on mount
    updateScrollPose();
    scheduleCompose();

    let scrollListenersAttached = false;
    const attachScrollListeners = () => {
      if (scrollListenersAttached) return;
      scrollListenersAttached = true;
      window.addEventListener('scroll', handleScrollOrResize, {
        passive: true,
      });
      window.addEventListener('resize', handleScrollOrResize, {
        passive: true,
      });
    };
    const detachScrollListeners = () => {
      if (!scrollListenersAttached) return;
      scrollListenersAttached = false;
      window.removeEventListener('scroll', handleScrollOrResize);
      window.removeEventListener('resize', handleScrollOrResize);
    };

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (!entry) return;
              isIntersecting = entry.isIntersecting;
              if (isIntersecting) {
                attachScrollListeners();
                handleScrollOrResize();
              } else {
                detachScrollListeners();
              }
            },
            { rootMargin: '140px 0px 140px 0px', threshold: 0 },
          )
        : null;

    if (observer) {
      observer.observe(stageEl);
    } else {
      attachScrollListeners();
    }

    return () => {
      scheduleComposeRef.current = null;
      detachScrollListeners();
      observer?.disconnect();
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      chassisEl.style.transform = '';
      if (shadowEl) {
        shadowEl.style.transform = '';
        shadowEl.style.opacity = '';
        shadowEl.style.filter = '';
      }
    };
  }, [prefersReducedMotion, isMobile]);

  const handleChassisPointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (prefersReducedMotion || isMobile || event.pointerType !== 'mouse') {
        return;
      }
      const el = chassisRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const normX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const normY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      pointerTargetRef.current = { normX, normY, active: true };
      scheduleComposeRef.current?.();
    },
    [prefersReducedMotion, isMobile],
  );

  const handleChassisPointerLeave = useCallback(() => {
    pointerTargetRef.current = { normX: 0, normY: 0, active: false };
    scheduleComposeRef.current?.();
  }, []);

  const handleSwitchChannel = useCallback((slug: string) => {
    dispatchWorkbenchAudioCue('switch-click');
    setActiveSlug(slug);
    setActiveScreenIndex(0);
  }, []);

  const handleStepChannel = useCallback(
    (direction: -1 | 1) => {
      if (channels.length === 0) return;
      dispatchWorkbenchAudioCue('switch-click');
      setActiveSlug((prev) => {
        const idx = channels.findIndex((c) => c.slug === prev);
        const safeIdx = idx >= 0 ? idx : 0;
        const nextIdx = (safeIdx + direction + channels.length) % channels.length;
        return channels[nextIdx].slug;
      });
      setActiveScreenIndex(0);
    },
    [channels],
  );

  const handleToggleView = useCallback(() => {
    dispatchWorkbenchAudioCue('switch-click');
    setViewMode((prev) => toggleStudioViewMode(prev));
  }, []);

  const handleSelectView = useCallback((nextView: StudioMonitorViewMode) => {
    dispatchWorkbenchAudioCue('switch-click');
    setViewMode(nextView);
  }, []);

  const handleBootOnHeroCrt = useCallback(() => {
    if (!activeChannel?.heroDiskId) return;
    dispatchWorkbenchAudioCue('switch-click');
    setBootRequestedSlug(activeChannel.slug);
    if (bootFeedbackTimerRef.current !== null) {
      window.clearTimeout(bootFeedbackTimerRef.current);
    }
    bootFeedbackTimerRef.current = window.setTimeout(() => {
      setBootRequestedSlug(null);
      bootFeedbackTimerRef.current = null;
    }, 1200);
    requestWorkbenchDiskBoot(
      activeChannel.heroDiskId,
      activeChannel.slug as StudioChannelSlug,
    );
  }, [activeChannel]);

  const handleChannelKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        event.preventDefault();
        handleStepChannel(1);
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault();
        handleStepChannel(-1);
      }
    },
    [handleStepChannel],
  );

  if (!activeProject || !activeChannel) return null;

  const isAdaptiveThemeMedia = Boolean(
    activeScreen && activeScreen.lightSrc !== activeScreen.darkSrc,
  );
  const isPortraitOrSquare =
    activeScreen?.orientation === 'portrait' ||
    activeScreen?.orientation === 'square';
  const liveCtaLabel = activeProject.liveLabel ?? 'Live Site';
  const isBootingThisChannel = bootRequestedSlug === activeChannel.slug;
  const functionalTestNote =
    activeProject.slug === 'bloomhub' ? activeProject.metrics?.[2]?.detail : null;

  return (
    <section
      id="work"
      aria-labelledby="selected-work-heading"
      data-testid="studio-monitor-section"
      className="relative w-full scroll-mt-20 bg-transparent transition-colors duration-200"
    >
      {/* Legacy #projects anchor alias targeting the unified Studio Monitor */}
      <span
        id="projects"
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 h-px w-px scroll-mt-20"
      />

      <EditorialReveal variant="hairline" />

      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
        {/* Section Header: 02. Selected Work */}
        <div className="mb-10 sm:mb-12">
          <div className="flex flex-col gap-2 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-baseline gap-3">
              <KineticSectionNumber value="02." />
              <EditorialReveal variant="line">
                <h2
                  id="selected-work-heading"
                  className="font-serif text-2xl font-medium tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA] sm:text-3xl"
                >
                  Selected Work
                </h2>
              </EditorialReveal>
            </div>
            <EditorialReveal delay={0.08} yOffset={10}>
              <p className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
                Studio Monitor · Flagship client commerce &amp; interactive 3D /
                Canvas builds
              </p>
            </EditorialReveal>
          </div>
          <EditorialReveal variant="hairline" />
        </div>

        {/* Floating CSS 3D-Bezel Reference Monitor Stage (Zero extra WebGL canvas) */}
        <div
          ref={stageRef}
          className="studio-monitor-stage relative mx-auto w-full"
        >
          <div
            ref={chassisRef}
            data-testid="studio-monitor-chassis"
            onPointerMove={handleChassisPointerMove}
            onPointerLeave={handleChassisPointerLeave}
            className="studio-monitor-chassis group/monitor relative rounded-[6px] border p-2.5 sm:p-3.5 md:p-4"
          >
            {/* Seasonal Winter Mode snow cap perched cleanly along the upper chassis */}
            <CardSnowCap variant="wide" />

            {/* Top Industrial Bezel Silk-Screen Markings */}
            <div className="mb-2.5 flex items-center justify-between gap-3 px-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[#52525B] dark:text-[#A1A1AA]">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className="inline-flex h-3 w-3 shrink-0 items-center justify-center rounded-full border border-[#A1A1AA]/70 text-[8px] leading-none text-[#71717A] dark:border-[#3F3F46] dark:text-[#71717A]"
                >
                  +
                </span>
                <span className="truncate font-semibold text-[#18181B] dark:text-[#E4E4E7]">
                  AV // DISPLAY 02
                </span>
                <span
                  aria-hidden="true"
                  className="hidden text-[#A1A1AA] sm:inline dark:text-[#52525B]"
                >
                  ·
                </span>
                <span className="hidden truncate text-[#71717A] sm:inline dark:text-[#71717A]">
                  STUDIO REFERENCE · 60HZ NATIVE
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-2.5 tabular-nums">
                {activeChannel.diskFileName ? (
                  <span className="hidden text-[#71717A] md:inline dark:text-[#71717A]">
                    {activeChannel.diskFileName}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-1.5 text-[#18181B] dark:text-[#D4D4D8]">
                  <span
                    aria-hidden="true"
                    className="studio-monitor-led h-[6px] w-[6px] rounded-full bg-[#10B981] shadow-[0_0_6px_rgba(16,185,129,0.75)] dark:bg-[#34D399] dark:shadow-[0_0_7px_rgba(52,211,153,0.85)]"
                  />
                  <span>PWR</span>
                </span>
              </div>
            </div>

            {/* Recessed Inner Glass Lip + 100% Native Sharp React Screen (AV // PROJECT OS) */}
            <div className="studio-monitor-glass-lip relative overflow-hidden rounded-[3px] border border-[#27272A]/25 bg-[#F6F5F2] text-[#18181B] dark:border-[#27272A] dark:bg-[#0F0F11] dark:text-[#E4E4E7]">
              {/* Ultra-subtle glass anti-glare reflection sheen (pointer-events-none, preserves full contrast) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-20 bg-[linear-gradient(128deg,rgba(255,255,255,0.22)_0%,rgba(255,255,255,0.03)_24%,transparent_48%)] dark:bg-[linear-gradient(128deg,rgba(255,255,255,0.048)_0%,rgba(255,255,255,0.01)_24%,transparent_46%)]"
              />

              {/* Top OS Bar inside the monitor */}
              <div
                data-testid="studio-monitor-os-bar"
                className="relative z-10 flex flex-wrap items-center justify-between gap-2.5 border-b border-[#E4E4E7] bg-[#EFECE5]/85 px-3.5 py-2.5 dark:border-[#222228] dark:bg-[#141418] sm:px-4"
              >
                <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] tabular-nums">
                  <span
                    data-testid="monitor-channel-readout"
                    className="font-semibold tracking-[0.04em] text-[#09090B] dark:text-[#FAFAFA]"
                  >
                    {activeChannel.osCode}
                  </span>
                  <span
                    aria-hidden="true"
                    className="text-[#A1A1AA] dark:text-[#52525B]"
                  >
                    |
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#D4D4D8] bg-white/85 px-2 py-0.5 text-[10px] font-medium tracking-[0.06em] text-[#18181B] dark:border-[#2E2E36] dark:bg-[#1A1A20] dark:text-[#E4E4E7]">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-[#10B981] dark:bg-[#34D399]"
                    />
                    <span>{activeChannel.statusLabel}</span>
                  </span>
                </div>

                {/* Top OS Quick Actions: Boot on Hero CRT (if linked), Live Site, Full Case Study */}
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  {activeChannel.heroDiskId ? (
                    <button
                      type="button"
                      onClick={handleBootOnHeroCrt}
                      data-testid="monitor-boot-crt-btn"
                      title={`Scroll up to Hero 3D Workbench and boot ${activeChannel.diskFileName ?? activeChannel.heroDiskId}`}
                      className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-[2px] border border-[#D4D4D8] bg-white px-2.5 py-1 font-mono text-[10.5px] font-medium text-[#18181B] transition-colors duration-150 hover:border-[#09090B] hover:bg-[#09090B] hover:text-white active:translate-y-[1px] dark:border-[#2E2E36] dark:bg-[#18181E] dark:text-[#E4E4E7] dark:hover:border-[#FAFAFA] dark:hover:bg-[#FAFAFA] dark:hover:text-[#09090B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                    >
                      <Disc3 className="h-3 w-3 shrink-0" strokeWidth={1.65} />
                      <span className="hidden sm:inline">
                        {isBootingThisChannel
                          ? 'Booting on CRT...'
                          : 'Boot Mini-Disk on CRT'}
                      </span>
                      <span className="sm:hidden">
                        {isBootingThisChannel ? 'Booting...' : 'Boot on CRT'}
                      </span>
                      <ArrowUp className="h-3 w-3 shrink-0" strokeWidth={1.7} />
                    </button>
                  ) : null}

                  {activeProject.liveUrl ? (
                    <a
                      href={activeProject.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid="monitor-live-site-link"
                      className="inline-flex min-h-8 items-center gap-1 rounded-[2px] border border-[#D4D4D8] bg-white/80 px-2.5 py-1 font-mono text-[10.5px] font-medium text-[#18181B] transition-colors duration-150 hover:border-[#09090B] hover:bg-white dark:border-[#2E2E36] dark:bg-[#18181E] dark:text-[#E4E4E7] dark:hover:border-[#FAFAFA] dark:hover:bg-[#1F1F26] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                    >
                      <span>{liveCtaLabel}</span>
                      <ArrowUpRight
                        className="h-3 w-3 shrink-0"
                        strokeWidth={1.65}
                      />
                    </a>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => onSelect(activeProject)}
                    data-testid="monitor-os-case-study-btn"
                    className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-[2px] bg-[#09090B] px-2.5 py-1 font-mono text-[10.5px] font-medium text-white transition-colors duration-150 hover:bg-[#27272A] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                  >
                    <span>Full Case Study</span>
                  </button>
                </div>
              </div>

              {/* Mobile / Tablet Compact Horizontal Channel Tabs (Handheld Studio Deck < lg) */}
              <div
                role="tablist"
                aria-label="Studio Monitor project channels"
                onKeyDown={handleChannelKeyDown}
                className="relative z-10 flex items-center gap-1.5 overflow-x-auto border-b border-[#E4E4E7] bg-[#F2F0EA]/90 px-3 py-2 dark:border-[#222228] dark:bg-[#111115] lg:hidden"
              >
                {channels.map((channel) => {
                  const isActive = channel.slug === activeChannel.slug;
                  return (
                    <button
                      key={channel.slug}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      data-testid={`monitor-mobile-tab-${channel.slug}`}
                      onClick={() => handleSwitchChannel(channel.slug)}
                      className={`inline-flex min-h-10 shrink-0 touch-manipulation cursor-pointer items-center gap-1.5 rounded-[2px] border px-3 py-1.5 font-mono text-[11px] tabular-nums transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
                        isActive
                          ? 'border-[#09090B] bg-[#09090B] font-medium text-white dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B]'
                          : 'border-[#D4D4D8] bg-white/85 text-[#52525B] hover:border-[#09090B] hover:text-[#09090B] dark:border-[#27272A] dark:bg-[#16161B] dark:text-[#A1A1AA] dark:hover:border-[#FAFAFA] dark:hover:text-[#FAFAFA]'
                      }`}
                    >
                      <span className="opacity-75">
                        {channel.channelNumber}
                      </span>
                      <span aria-hidden="true" className="opacity-45">
                        ·
                      </span>
                      <span>{channel.shortTitle}</span>
                    </button>
                  );
                })}
              </div>

              {/* Main Desktop Split: Left Directory Rail + Active Project Workspace */}
              <div className="relative z-10 grid grid-cols-1 lg:grid-cols-[216px_minmax(0,1fr)]">
                {/* Left Directory Rail (Desktop lg+) */}
                <aside
                  aria-label="Project channel directory"
                  className="hidden border-r border-[#E4E4E7] bg-[#F2F0EA]/75 dark:border-[#222228] dark:bg-[#111115] lg:flex lg:flex-col lg:justify-between"
                >
                  <div
                    role="tablist"
                    aria-orientation="vertical"
                    aria-label="Studio Monitor channels"
                    onKeyDown={handleChannelKeyDown}
                    className="p-3.5"
                  >
                    {/* Group 1: CLIENT FLAGSHIP */}
                    <div>
                      <p className="px-2 pb-2 font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#71717A] dark:text-[#71717A]">
                        Client Flagship
                      </p>
                      <div className="space-y-1">
                        {flagshipChannels.map((channel) => {
                          const isActive = channel.slug === activeChannel.slug;
                          return (
                            <button
                              key={channel.slug}
                              type="button"
                              role="tab"
                              aria-selected={isActive}
                              data-testid={`monitor-channel-${channel.slug}`}
                              onClick={() => handleSwitchChannel(channel.slug)}
                              className={`group/ch relative flex w-full cursor-pointer items-center justify-between gap-2 rounded-[2px] border px-2.5 py-2.5 text-left font-mono text-xs transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
                                isActive
                                  ? 'border-[#09090B] bg-[#09090B] text-white dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B]'
                                  : 'border-transparent bg-transparent text-[#3F3F46] hover:border-[#D4D4D8] hover:bg-white/75 hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:border-[#27272A] dark:hover:bg-[#17171C] dark:hover:text-[#FAFAFA]'
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <span
                                  className={`shrink-0 tabular-nums text-[10.5px] ${
                                    isActive
                                      ? 'opacity-80'
                                      : 'text-[#71717A] dark:text-[#71717A]'
                                  }`}
                                >
                                  {channel.channelNumber}
                                </span>
                                <span className="truncate font-medium">
                                  {channel.shortTitle}
                                </span>
                              </span>
                              <span
                                aria-hidden="true"
                                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                  isActive
                                    ? 'bg-[#34D399] dark:bg-[#059669]'
                                    : 'bg-[#D4D4D8] group-hover/ch:bg-[#71717A] dark:bg-[#2E2E36] dark:group-hover/ch:bg-[#71717A]'
                                }`}
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="my-3.5 h-px bg-[#E4E4E7] dark:bg-[#222228]" />

                    {/* Group 2: HOBBYIST LAB */}
                    <div>
                      <p className="px-2 pb-2 font-mono text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#71717A] dark:text-[#71717A]">
                        Hobbyist Lab
                      </p>
                      <div className="space-y-1">
                        {labChannels.map((channel) => {
                          const isActive = channel.slug === activeChannel.slug;
                          return (
                            <button
                              key={channel.slug}
                              type="button"
                              role="tab"
                              aria-selected={isActive}
                              data-testid={`monitor-channel-${channel.slug}`}
                              onClick={() => handleSwitchChannel(channel.slug)}
                              className={`group/ch relative flex w-full cursor-pointer items-center justify-between gap-2 rounded-[2px] border px-2.5 py-2.5 text-left font-mono text-xs transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
                                isActive
                                  ? 'border-[#09090B] bg-[#09090B] text-white dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B]'
                                  : 'border-transparent bg-transparent text-[#3F3F46] hover:border-[#D4D4D8] hover:bg-white/75 hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:border-[#27272A] dark:hover:bg-[#17171C] dark:hover:text-[#FAFAFA]'
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <span
                                  className={`shrink-0 tabular-nums text-[10.5px] ${
                                    isActive
                                      ? 'opacity-80'
                                      : 'text-[#71717A] dark:text-[#71717A]'
                                  }`}
                                >
                                  {channel.channelNumber}
                                </span>
                                <span className="truncate font-medium">
                                  {channel.shortTitle}
                                </span>
                              </span>
                              <span
                                aria-hidden="true"
                                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                  isActive
                                    ? 'bg-[#34D399] dark:bg-[#059669]'
                                    : 'bg-[#D4D4D8] group-hover/ch:bg-[#71717A] dark:bg-[#2E2E36] dark:group-hover/ch:bg-[#71717A]'
                                }`}
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Rail Footer Metadata */}
                  <div className="border-t border-[#E4E4E7] px-4 py-3 font-mono text-[10px] leading-relaxed text-[#71717A] dark:border-[#222228] dark:text-[#71717A]">
                    <p className="text-[#18181B] dark:text-[#D4D4D8]">
                      AV // PROJECT OS
                    </p>
                    <p className="mt-0.5 tabular-nums">
                      {String(channels.length).padStart(2, '0')} CHANNELS · ←/→ SWITCH
                    </p>
                  </div>
                </aside>

                {/* Active Channel Viewport + Inspector Pane (180ms crisp scan/fade on switch) */}
                <div
                  key={activeChannel.slug}
                  role="tabpanel"
                  aria-label={`${activeProject.title} monitor panel`}
                  className="studio-os-channel-transition relative"
                >
                  {/* Crisp 1px top channel-switch scanline sweep */}
                  <span
                    aria-hidden="true"
                    className="studio-os-scanline-bar pointer-events-none absolute inset-x-0 top-0 z-20 h-[1.5px] bg-[#09090B]/75 dark:bg-[#FAFAFA]/75"
                  />

                  <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.22fr)_minmax(0,1fr)]">
                    {/* Center Stage: Recessed High-Res Screenshot Preview + Live Screen Switcher */}
                    <div className="flex flex-col justify-between border-b border-[#E4E4E7] p-4 dark:border-[#222228] sm:p-5 lg:border-r lg:border-b-0">
                      <div>
                        {/* Recessed Viewport Frame */}
                        <div className="overflow-hidden border border-[#D4D4D8] bg-[#ECEAE4] dark:border-[#27272A] dark:bg-[#09090B]">
                          {activeScreen ? (
                            <button
                              type="button"
                              onClick={() => onSelect(activeProject)}
                              aria-label={`Inspect ${activeProject.title} — ${activeScreen.title} in Case Study Drawer`}
                              className="architectural-dot-grid group/preview relative flex aspect-[16/9] w-full cursor-pointer items-center justify-center overflow-hidden p-1.5 text-left sm:p-2 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                            >
                              <ThemeAwareImage
                                key={activeScreen.id}
                                lightSrc={activeScreen.lightSrc}
                                darkSrc={activeScreen.darkSrc}
                                alt={activeScreen.alt}
                                width={activeScreen.width ?? 1900}
                                height={activeScreen.height ?? 917}
                                priority={
                                  activeChannel.slug === 'bloomhub' &&
                                  safeScreenIndex === 0
                                }
                                sizes="(max-width: 1024px) 100vw, 520px"
                                className="flex h-full w-full items-center justify-center"
                                imgClassName={
                                  isPortraitOrSquare
                                    ? 'block max-h-full w-auto max-w-full border border-[#D4D4D8]/80 object-contain transition-transform duration-300 group-hover/preview:scale-[1.015] dark:border-[#27272A]'
                                    : 'block h-full w-full object-contain transition-transform duration-300 group-hover/preview:scale-[1.015]'
                                }
                              />

                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-[2px] border border-[#09090B]/20 bg-white/95 px-2 py-1 font-mono text-[10px] font-medium text-[#09090B] opacity-0 transition-opacity duration-150 group-hover/preview:opacity-100 group-focus-visible/preview:opacity-100 dark:border-[#FAFAFA]/20 dark:bg-[#09090B]/92 dark:text-[#FAFAFA]"
                              >
                                <Maximize2
                                  className="h-3 w-3"
                                  strokeWidth={1.6}
                                />
                                <span>Inspect</span>
                              </span>
                            </button>
                          ) : (
                            <ProjectPlaceholderFrame
                              label={activeProject.placeholderLabel}
                              tone={activeProject.placeholderTone}
                              iconType={activeProject.iconType}
                              aspectRatio={activeProject.aspectRatio}
                              showRegistrationMarks
                            />
                          )}
                        </div>

                        {/* Interactive Screen Switcher Tabs (BloomHub 01–03 & Multi-Screen Hobbyist Builds) */}
                        {screens.length > 1 ? (
                          <div
                            role="group"
                            aria-label={`${activeProject.title} screen views`}
                            className="mt-3 flex flex-wrap items-center gap-1.5"
                          >
                            {screens.map((screen, idx) => {
                              const isCurrent = idx === safeScreenIndex;
                              const shortLabel = getStudioScreenTabLabel(
                                activeChannel,
                                idx,
                                screen.title,
                              );
                              return (
                                <button
                                  key={screen.id}
                                  type="button"
                                  aria-pressed={isCurrent}
                                  data-testid={`monitor-screen-tab-${screen.id}`}
                                  onClick={() => {
                                    dispatchWorkbenchAudioCue('switch-click');
                                    setActiveScreenIndex(idx);
                                  }}
                                  className={`inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-[2px] border px-2.5 py-1 font-mono text-[10.5px] tabular-nums transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
                                    isCurrent
                                      ? 'border-[#09090B] bg-[#09090B] font-medium text-white dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B]'
                                      : 'border-[#D4D4D8] bg-white/80 text-[#52525B] hover:border-[#09090B] hover:text-[#09090B] dark:border-[#27272A] dark:bg-[#151519] dark:text-[#A1A1AA] dark:hover:border-[#FAFAFA] dark:hover:text-[#FAFAFA]'
                                  }`}
                                >
                                  <span className="opacity-75">
                                    {screen.index}
                                  </span>
                                  <span>{shortLabel}</span>
                                </button>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>

                      {/* Active Screen Caption & Adaptive Theme Telemetry Footer */}
                      {activeScreen ? (
                        <div className="mt-3.5 border-t border-[#E4E4E7] pt-3 dark:border-[#222228]">
                          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10.5px] tabular-nums">
                            <span className="font-medium text-[#09090B] dark:text-[#FAFAFA]">
                              {activeScreen.index} · {activeScreen.title}
                            </span>
                            <span className="text-[#71717A] dark:text-[#A1A1AA]">
                              {isAdaptiveThemeMedia
                                ? 'Adaptive Light / Dark UI'
                                : `${String(safeScreenIndex + 1).padStart(2, '0')} / ${String(screens.length).padStart(2, '0')} Views`}
                            </span>
                          </div>
                          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                            {activeScreen.subtitle}
                          </p>
                        </div>
                      ) : null}
                    </div>

                    {/* Right Inspector Pane: OVERVIEW <-> BUILD SPECS */}
                    <div className="flex flex-col justify-between p-4 sm:p-5">
                      <div>
                        {/* Pane Mode Header (synced with bottom physical [VIEW] switch) */}
                        <div className="flex items-center justify-between gap-2 border-b border-[#E4E4E7] pb-2.5 dark:border-[#222228]">
                          <div
                            role="tablist"
                            aria-label="Project details view"
                            className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.08em]"
                          >
                            <button
                              type="button"
                              role="tab"
                              aria-selected={viewMode === 'overview'}
                              data-testid="monitor-pane-overview"
                              onClick={() => handleSelectView('overview')}
                              className={`cursor-pointer rounded-[2px] px-2 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
                                viewMode === 'overview'
                                  ? 'bg-[#09090B] font-medium text-white dark:bg-[#FAFAFA] dark:text-[#09090B]'
                                  : 'text-[#71717A] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]'
                              }`}
                            >
                              Overview
                            </button>
                            <button
                              type="button"
                              role="tab"
                              aria-selected={viewMode === 'specs'}
                              data-testid="monitor-pane-specs"
                              onClick={() => handleSelectView('specs')}
                              className={`cursor-pointer rounded-[2px] px-2 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
                                viewMode === 'specs'
                                  ? 'bg-[#09090B] font-medium text-white dark:bg-[#FAFAFA] dark:text-[#09090B]'
                                  : 'text-[#71717A] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]'
                              }`}
                            >
                              Build Specs
                            </button>
                          </div>

                          <span className="font-mono text-[10px] tabular-nums text-[#71717A] dark:text-[#71717A]">
                            CH {activeChannel.channelNumber} /{' '}
                            {String(channels.length).padStart(2, '0')}
                          </span>
                        </div>

                        {viewMode === 'overview' ? (
                          <div
                            data-testid="monitor-overview-content"
                            className="mt-4"
                          >
                            <p className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#71717A] dark:text-[#A1A1AA]">
                              {activeChannel.group === 'client-flagship'
                                ? 'Featured Client Case Study'
                                : 'Hobbyist Lab Build'}
                            </p>

                            <h3 className="mt-1.5 font-serif text-2xl font-medium leading-tight tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA]">
                              {activeProject.title}
                            </h3>

                            <p className="mt-1 text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
                              {activeProject.clientOrContext}
                            </p>

                            <p className="mt-3 text-[13px] leading-relaxed text-[#52525B] dark:text-[#D4D4D8]">
                              {activeProject.summary}
                            </p>

                            {/* 2x2 Tabular Metrics Grid */}
                            {activeProject.metrics &&
                            activeProject.metrics.length > 0 ? (
                              <div className="mt-4 border-t border-[#E4E4E7] pt-3.5 dark:border-[#222228]">
                                <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5 font-mono tabular-nums">
                                  {activeProject.metrics
                                    .slice(0, 4)
                                    .map((metric) => (
                                      <div
                                        key={metric.label}
                                        className="rounded-[2px] border border-[#E4E4E7]/90 bg-white/65 px-2.5 py-2 dark:border-[#222228] dark:bg-[#141418]"
                                      >
                                        <dt className="truncate text-[9.5px] uppercase tracking-[0.05em] text-[#71717A] dark:text-[#A1A1AA]">
                                          {metric.label}
                                        </dt>
                                        <dd className="mt-0.5 text-xs font-semibold text-[#09090B] dark:text-[#FAFAFA]">
                                          {metric.value}
                                        </dd>
                                      </div>
                                    ))}
                                </dl>
                                {functionalTestNote ? (
                                  <p className="mt-2 font-mono text-[10px] leading-relaxed text-[#71717A] dark:text-[#A1A1AA]">
                                    Note: {functionalTestNote} — documented in
                                    case study.
                                  </p>
                                ) : null}
                              </div>
                            ) : null}
                          </div>
                        ) : (
                          <div
                            data-testid="monitor-specs-content"
                            className="mt-4 space-y-4"
                          >
                            {/* Tech Stack & Tags */}
                            <div>
                              <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.07em] text-[#71717A] dark:text-[#A1A1AA]">
                                <span>Tech Stack</span>
                                <span className="tabular-nums">
                                  {String(activeProject.stack.length).padStart(
                                    2,
                                    '0',
                                  )}{' '}
                                  Core
                                </span>
                              </div>
                              <ul className="mt-2 flex flex-wrap gap-1.5">
                                {activeProject.stack.map((tech) => (
                                  <li
                                    key={tech}
                                    className="rounded-[2px] border border-[#D4D4D8] bg-white/80 px-2 py-0.5 font-mono text-[10.5px] text-[#18181B] dark:border-[#27272A] dark:bg-[#16161B] dark:text-[#E4E4E7]"
                                  >
                                    {tech}
                                  </li>
                                ))}
                              </ul>
                              <p className="mt-2 font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
                                {activeProject.tags.join(' · ')}
                              </p>
                            </div>

                            {/* Compact 4-Layer Architecture Breakdown */}
                            {activeProject.architectureLayers &&
                            activeProject.architectureLayers.length > 0 ? (
                              <div className="border-t border-[#E4E4E7] pt-3.5 dark:border-[#222228]">
                                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.07em] text-[#71717A] dark:text-[#A1A1AA]">
                                  <Layers
                                    className="h-3 w-3"
                                    strokeWidth={1.6}
                                  />
                                  <span>
                                    {activeProject.architectureHeading ??
                                      '4-Layer Architecture'}
                                  </span>
                                </div>
                                <ol className="mt-2.5 space-y-2">
                                  {activeProject.architectureLayers.map(
                                    (layer) => (
                                      <li
                                        key={layer.index}
                                        className="rounded-[2px] border border-[#E4E4E7]/90 bg-white/60 px-2.5 py-2 dark:border-[#222228] dark:bg-[#141418]"
                                      >
                                        <div className="flex items-baseline gap-2 font-mono text-[10.5px]">
                                          <span className="font-semibold text-[#09090B] dark:text-[#FAFAFA]">
                                            {layer.index}
                                          </span>
                                          <span className="font-medium text-[#18181B] dark:text-[#E4E4E7]">
                                            {layer.name}
                                          </span>
                                        </div>
                                        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                                          {layer.summary}
                                        </p>
                                      </li>
                                    ),
                                  )}
                                </ol>
                              </div>
                            ) : null}

                            {activeProject.repoUrl ? (
                              <div className="border-t border-[#E4E4E7] pt-3 dark:border-[#222228]">
                                <a
                                  href={activeProject.repoUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-[#09090B] underline decoration-[#A1A1AA] underline-offset-4 transition-colors hover:decoration-[#09090B] dark:text-[#FAFAFA] dark:decoration-[#52525B] dark:hover:decoration-[#FAFAFA]"
                                >
                                  <span>Inspect Source Repository</span>
                                  <ExternalLink
                                    className="h-3 w-3"
                                    strokeWidth={1.6}
                                  />
                                </a>
                              </div>
                            ) : null}
                          </div>
                        )}
                      </div>

                      {/* Transparent Agentic Role & Build Approach Footer Ledger */}
                      <div className="mt-4 border-t border-[#E4E4E7] pt-3.5 dark:border-[#222228]">
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          <div>
                            <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#71717A] dark:text-[#A1A1AA]">
                              Role
                            </div>
                            <div className="mt-0.5 text-[11.5px] font-medium leading-snug text-[#18181B] dark:text-[#FAFAFA]">
                              {activeProject.role}
                            </div>
                          </div>
                          <div>
                            <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#71717A] dark:text-[#A1A1AA]">
                              Build Approach
                            </div>
                            <div className="mt-0.5 text-[11.5px] font-medium leading-snug text-[#18181B] dark:text-[#FAFAFA]">
                              {activeProject.buildApproach}
                            </div>
                          </div>
                        </div>

                        {viewMode === 'overview' ? (
                          <p className="mt-3 truncate border-t border-[#E4E4E7]/80 pt-2.5 font-mono text-[10.5px] text-[#71717A] dark:border-[#222228] dark:text-[#A1A1AA]">
                            {activeProject.stack.join(' · ')}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Physical Hardware Bezel Chin & Clickable Tactile Micro-Buttons */}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 px-1 pt-0.5">
              {/* Left Engraved Hardware Badge & Machined Cooling Grooves */}
              <div className="flex items-center gap-3">
                <div
                  aria-hidden="true"
                  className="hidden items-center gap-1 sm:flex"
                >
                  {[0, 1, 2, 3].map((slot) => (
                    <span
                      key={slot}
                      className="h-2.5 w-[2px] rounded-full bg-[#A8A59B] shadow-[inset_0_1px_0_rgba(9,9,11,0.28)] dark:bg-[#09090B] dark:shadow-[0_1px_0_rgba(255,255,255,0.08)]"
                    />
                  ))}
                </div>
                <span className="font-mono text-[9.5px] uppercase tracking-[0.09em] text-[#71717A] dark:text-[#71717A]">
                  MODEL AV-M02{' '}
                  <span className="hidden md:inline">
                    · MONOCHROME WORKBENCH SERIES
                  </span>
                </span>
              </div>

              {/* Recessed Tactile Hardware Switch Pod matching SiteHeader Studio Switch Pod */}
              <div
                role="group"
                aria-label="Physical monitor bezel controls"
                data-testid="studio-monitor-bezel-controls"
                className="studio-switch-pod inline-flex flex-wrap items-center gap-[4px] rounded-[4px] border border-[#C6C3B9] bg-[#DFDDD5] p-[3px] dark:border-[#27272A] dark:bg-[#0B0B0D]"
              >
                <button
                  type="button"
                  onClick={() => handleStepChannel(-1)}
                  data-testid="monitor-bezel-prev"
                  aria-label="Previous project channel"
                  className="studio-switch-keycap inline-flex h-[30px] cursor-pointer items-center gap-1 rounded-[2.5px] border border-[#D4D4D8] bg-[#FAF9F6] px-2.5 font-mono text-[10.5px] font-medium text-[#18181B] transition-[transform,background-color,border-color,color] duration-100 hover:border-[#09090B] hover:bg-white active:translate-y-[1px] dark:border-[#2E2E34] dark:bg-[#17171B] dark:text-[#E4E4E7] dark:hover:border-[#FAFAFA] dark:hover:bg-[#1F1F24] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                >
                  <ChevronLeft className="h-3 w-3" strokeWidth={1.8} />
                  <span>PREV</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleStepChannel(1)}
                  data-testid="monitor-bezel-next"
                  aria-label="Next project channel"
                  className="studio-switch-keycap inline-flex h-[30px] cursor-pointer items-center gap-1 rounded-[2.5px] border border-[#D4D4D8] bg-[#FAF9F6] px-2.5 font-mono text-[10.5px] font-medium text-[#18181B] transition-[transform,background-color,border-color,color] duration-100 hover:border-[#09090B] hover:bg-white active:translate-y-[1px] dark:border-[#2E2E34] dark:bg-[#17171B] dark:text-[#E4E4E7] dark:hover:border-[#FAFAFA] dark:hover:bg-[#1F1F24] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                >
                  <span>NEXT</span>
                  <ChevronRight className="h-3 w-3" strokeWidth={1.8} />
                </button>

                <span
                  aria-hidden="true"
                  className="my-1 w-px self-stretch bg-[#C6C3B9] dark:bg-[#27272A]"
                />

                <button
                  type="button"
                  onClick={handleToggleView}
                  aria-pressed={viewMode === 'specs'}
                  data-testid="monitor-bezel-view"
                  aria-label={`Toggle right pane view (currently ${viewMode === 'overview' ? 'Overview' : 'Build Specs'})`}
                  className="studio-switch-keycap relative inline-flex h-[30px] cursor-pointer items-center gap-1.5 rounded-[2.5px] border border-[#D4D4D8] bg-[#FAF9F6] px-2.5 font-mono text-[10.5px] font-medium text-[#18181B] transition-[transform,background-color,border-color,color] duration-100 hover:border-[#09090B] hover:bg-white active:translate-y-[1px] dark:border-[#2E2E34] dark:bg-[#17171B] dark:text-[#E4E4E7] dark:hover:border-[#FAFAFA] dark:hover:bg-[#1F1F24] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                >
                  <span
                    aria-hidden="true"
                    className={`h-[4px] w-[4px] rounded-full transition-all duration-200 ${
                      viewMode === 'specs'
                        ? 'bg-[#F59E0B] shadow-[0_0_5px_rgba(245,158,11,0.85)]'
                        : 'bg-[#A1A1AA]/70 dark:bg-[#52525B]'
                    }`}
                  />
                  <span>
                    VIEW:{' '}
                    <span className="hidden sm:inline">
                      {viewMode === 'overview' ? 'OVERVIEW' : 'SPECS'}
                    </span>
                    <span className="sm:hidden">
                      {viewMode === 'overview' ? 'OVR' : 'SPC'}
                    </span>
                  </span>
                </button>

                <span
                  aria-hidden="true"
                  className="my-1 w-px self-stretch bg-[#C6C3B9] dark:bg-[#27272A]"
                />

                <button
                  type="button"
                  onClick={() => onSelect(activeProject)}
                  data-testid="monitor-bezel-inspect"
                  aria-label={`Inspect ${activeProject.title} full case study`}
                  className="studio-switch-keycap inline-flex h-[30px] cursor-pointer items-center gap-1 rounded-[2.5px] border border-[#09090B] bg-[#09090B] px-3 font-mono text-[10.5px] font-medium text-white transition-[transform,background-color,border-color,color] duration-100 hover:bg-[#27272A] active:translate-y-[1px] dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                >
                  <span>INSPECT</span>
                  <ArrowUpRight className="h-3 w-3" strokeWidth={1.8} />
                </button>
              </div>
            </div>
          </div>

          {/* Delicate Ambient Floor Shadow underneath the floating desktop monitor */}
          <div
            ref={shadowRef}
            aria-hidden="true"
            className="pointer-events-none mx-8 mt-4 hidden h-6 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(9,9,11,0.28)_0%,rgba(9,9,11,0.08)_55%,transparent_78%)] blur-[14px] dark:bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.85)_0%,rgba(0,0,0,0.32)_55%,transparent_78%)] md:block"
          />

          {/* Polite screen-reader live announcement for channel & view changes */}
          <p className="sr-only" aria-live="polite">
            Showing channel {activeChannel.channelNumber}: {activeProject.title}
            , {viewMode === 'overview' ? 'Overview' : 'Build Specs'} view.
          </p>
        </div>
      </div>
    </section>
  );
});

export default StudioMonitorSection;
