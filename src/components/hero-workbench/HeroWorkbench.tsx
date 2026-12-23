'use client';

import {
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CornerUpLeft,
  LampDesk,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PORTFOLIO_URL_CHANGE_EVENT,
  parseProjectSlugFromSearch,
  syncProjectDrawerUrl,
} from '../../lib/drawerNavigation';
import { PROJECTS, type ProjectItem } from '../../data/projects';
import { useSafeReducedMotion } from '../../lib/useSafeReducedMotion';
import {
  DEFAULT_HERO_CONFIG,
  type CmsHeroExperienceConfig,
} from '../../lib/siteExperience';
import type { CmsCompanionConfig } from '../../lib/companionConfig';
import {
  DEFAULT_WORKBENCH_CONFIG,
  getVisibleDisksForGroup,
  isDiskBootable,
  type CmsWorkbenchConfig,
} from '../../lib/workbenchConfig';
import {
  CRT_CANVAS_HEIGHT,
  CRT_CANVAS_WIDTH,
  getDiskById,
  getDisksByGroup,
  isBlockedGameplayKey,
  type DiskId,
  type LightingMood,
  type WorkbenchMode,
} from './data/diskManifest';
import {
  DeskScene,
  type CrtViewportRect,
  type InspectedCollectibleSummary,
  type MobileCameraState,
} from './scene/DeskScene';
import { formatLatestDispatchLine } from '../../lib/notesValidation';
import {
  consumePendingWorkbenchBootDisk,
  WORKBENCH_BOOT_DISK_EVENT,
  type WorkbenchBootDiskDetail,
} from '../../lib/studioMonitor';
import { usePortfolioTelemetry } from '../PortfolioTelemetryProvider';
import type { HoverInfo } from './scene/RaycastController';
import WorkbenchBootOverlay from './WorkbenchBootOverlay';
import WorkbenchVisitorOdometer from './WorkbenchVisitorOdometer';

const AdminAuthModal = dynamic(() => import('../AdminAuthModal'), {
  ssr: false,
});

const MOBILE_BREAKPOINT_PX = 768;

function readDocumentDarkTheme(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.classList.contains('dark');
}

export interface HeroWorkbenchProps {
  projects?: readonly ProjectItem[];
  workbenchConfig?: CmsWorkbenchConfig;
  companionConfig?: CmsCompanionConfig;
  heroConfig?: CmsHeroExperienceConfig;
}

export default function HeroWorkbench({
  projects = PROJECTS,
  workbenchConfig = DEFAULT_WORKBENCH_CONFIG,
  companionConfig,
  heroConfig = DEFAULT_HERO_CONFIG,
}: HeroWorkbenchProps) {
  const prefersReducedMotion = useSafeReducedMotion();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const directCrtHostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<DeskScene | null>(null);

  const reducedMotionRef = useRef(prefersReducedMotion);
  const projectsRef = useRef<readonly ProjectItem[]>(projects);

  const [webglFailed, setWebglFailed] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [mountAttempt, setMountAttempt] = useState(0);
  const [sceneReady, setSceneReady] = useState(false);
  const [mode, setMode] = useState<WorkbenchMode>('IDLE');
  const [activeDiskId, setActiveDiskId] = useState<DiskId | null>(null);
  const [crtRect, setCrtRect] = useState<CrtViewportRect | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [lightingMood, setLightingMood] = useState<LightingMood>('warm');
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const [inspectedItem, setInspectedItem] =
    useState<InspectedCollectibleSummary | null>(null);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined'
      ? window.innerWidth < MOBILE_BREAKPOINT_PX
      : false,
  );
  const [mobileCameraState, setMobileCameraState] =
    useState<MobileCameraState>('mobile-overview');
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [hasTriggeredAdmin, setHasTriggeredAdmin] = useState(false);
  const adminModalOpenRef = useRef(false);

  const workDisks = useMemo(
    () =>
      getVisibleDisksForGroup(
        getDisksByGroup('work'),
        'work',
        workbenchConfig,
      ).filter((d) => isDiskBootable(d.id, 'work', workbenchConfig)),
    [workbenchConfig],
  );
  const workbenchConfigRef = useRef(workbenchConfig);
  const companionConfigRef = useRef(companionConfig);
  const heroConfigRef = useRef(heroConfig);
  useEffect(() => {
    workbenchConfigRef.current = workbenchConfig;
  }, [workbenchConfig]);
  useEffect(() => {
    companionConfigRef.current = companionConfig;
  }, [companionConfig]);
  useEffect(() => {
    heroConfigRef.current = heroConfig;
    sceneRef.current?.audio.setAmbientBed(heroConfig.ambientAudioBed);
  }, [heroConfig]);
  const activeDisk = useMemo(() => getDiskById(activeDiskId), [activeDiskId]);
  const liveProjectBySlug = useMemo(
    () => new Map(projects.map((project) => [project.slug, project])),
    [projects],
  );
  const activeDiskProject = useMemo(
    () =>
      activeDisk?.drawerSlug
        ? (liveProjectBySlug.get(activeDisk.drawerSlug) ?? null)
        : null,
    [activeDisk, liveProjectBySlug],
  );
  const activeDiskHasCaseStudy = activeDiskProject !== null;
  const activeDiskExternalUrl =
    activeDiskProject?.liveUrl ?? activeDisk?.externalUrl;

  const { visits, visitsConfigured, visitsLoading, latestNote } =
    usePortfolioTelemetry();
  const latestDispatch = useMemo(
    () => formatLatestDispatchLine(latestNote),
    [latestNote],
  );
  const telemetryRef = useRef<{
    visits: number | null;
    latestDispatch: string | null;
  }>({ visits, latestDispatch });

  useEffect(() => {
    telemetryRef.current = { visits, latestDispatch };
    sceneRef.current?.setTelemetry(visits, latestDispatch);
  }, [visits, latestDispatch]);

  useEffect(() => {
    reducedMotionRef.current = prefersReducedMotion;
    sceneRef.current?.setReducedMotion(prefersReducedMotion);
  }, [prefersReducedMotion]);

  // Mount Three.js DeskScene once per attempt (never tears down on reduced-motion hydration)
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    const stageEl = stageRef.current;
    if (!mountEl || !stageEl) return;

    const initialMobile = window.innerWidth < MOBILE_BREAKPOINT_PX;
    const initialMood: LightingMood = 'warm';

    let bootTimerId: number | null = null;
    let scene: DeskScene;
    try {
      scene = new DeskScene({
        container: mountEl,
        initialMood,
        prefersReducedMotion: reducedMotionRef.current,
        mobileMode: initialMobile,
        workbenchConfig: workbenchConfigRef.current,
        companionConfig: companionConfigRef.current,
        secretTriggerConfig: heroConfigRef.current.secretTrigger,
        callbacks: {
          onModeChange: (nextMode, nextDiskId) => {
            setMode(nextMode);
            setActiveDiskId(nextDiskId);
          },
          onHoverChange: (nextHover) => {
            setHoverInfo(nextHover);
          },
          onWallFrameSelect: (projectSlug) => {
            if (
              projectsRef.current.some(
                (project) => project.slug === projectSlug,
              )
            ) {
              syncProjectDrawerUrl(projectSlug, 'push');
            }
          },
          onLightingMoodChange: (nextMood) => {
            setLightingMood(nextMood);
          },
          onPauseChange: (nextPaused) => {
            setPaused(nextPaused);
          },
          onInspectChange: (item) => {
            setInspectedItem(item);
          },
          onContextLostChange: (lost) => {
            setContextLost(lost);
          },
          onFirstFrameReady: () => {
            const settleMs = reducedMotionRef.current ? 0 : 280;
            bootTimerId = window.setTimeout(() => {
              setSceneReady(true);
            }, settleMs);
          },
          onCrtRectChange: (nextRect) => {
            setCrtRect(nextRect);
          },
          onMobileCameraStateChange: (nextMobileState) => {
            setMobileCameraState(nextMobileState);
          },
          onAdminTrigger: () => {
            setHasTriggeredAdmin(true);
            setAdminModalOpen(true);
          },
        },
      });
    } catch (error) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn('[AV-Workbench] WebGL initialization fallback:', error);
      }
      queueMicrotask(() => {
        setSceneReady(true);
        setWebglFailed(true);
      });
      return;
    }

    sceneRef.current = scene;
    scene.setTelemetry(
      telemetryRef.current.visits,
      telemetryRef.current.latestDispatch,
    );

    // Suspend 3D render loop immediately whenever a visible Case Study Drawer or Admin Modal is open or the tab is hidden
    const syncSuspension = () => {
      const hasOpenCaseStudy =
        parseProjectSlugFromSearch(
          window.location.search,
          projectsRef.current,
        ) !== null;
      scene.setSuspended(
        document.hidden || hasOpenCaseStudy || adminModalOpenRef.current,
      );
    };
    syncSuspension();

    window.addEventListener(PORTFOLIO_URL_CHANGE_EVENT, syncSuspension);
    window.addEventListener('popstate', syncSuspension);
    document.addEventListener('visibilitychange', syncSuspension);

    // ResizeObserver for crisp WebGL canvas aspect ratio + responsive mobile CRT lock
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      scene.resize(width, height);
      const nextMobile = window.innerWidth < MOBILE_BREAKPOINT_PX;
      setIsMobile(nextMobile);
      scene.setMobileMode(nextMobile);
    });
    resizeObserver.observe(mountEl);

    // Pause render loop & 2D CRT clock automatically when scrolled off-screen
    let stageIntersecting = true;
    let pendingBootDiskId: DiskId | null = null;
    let pendingBootTimerId: number | null = null;

    const triggerExternalBootNow = (diskId: DiskId) => {
      pendingBootDiskId = null;
      if (pendingBootTimerId !== null) {
        window.clearTimeout(pendingBootTimerId);
        pendingBootTimerId = null;
      }
      scene.setVisible(true);
      scene.bootDiskFromExternal(diskId);
    };

    const scheduleExternalBoot = (diskId: DiskId) => {
      if (pendingBootTimerId !== null) {
        window.clearTimeout(pendingBootTimerId);
        pendingBootTimerId = null;
      }

      const headerHeight =
        document.querySelector('header')?.getBoundingClientRect().height ?? 64;
      const targetTop = Math.max(
        0,
        Math.round(
          stageEl.getBoundingClientRect().top + window.scrollY - headerHeight - 8,
        ),
      );
      window.scrollTo({
        top: targetTop,
        behavior: reducedMotionRef.current ? 'auto' : 'smooth',
      });

      if (reducedMotionRef.current) {
        triggerExternalBootNow(diskId);
        return;
      }

      if (stageIntersecting && window.scrollY <= targetTop + 96) {
        pendingBootTimerId = window.setTimeout(() => {
          triggerExternalBootNow(diskId);
        }, 60);
        return;
      }

      pendingBootDiskId = diskId;
      pendingBootTimerId = window.setTimeout(() => {
        if (pendingBootDiskId) {
          triggerExternalBootNow(pendingBootDiskId);
        }
      }, 360);
    };

    const handleExternalBootEvent = (event: Event) => {
      const detail = (event as CustomEvent<WorkbenchBootDiskDetail>).detail;
      if (!detail?.diskId) return;
      consumePendingWorkbenchBootDisk();
      scheduleExternalBoot(detail.diskId);
    };

    window.addEventListener(WORKBENCH_BOOT_DISK_EVENT, handleExternalBootEvent);

    const queuedBoot = consumePendingWorkbenchBootDisk();
    if (queuedBoot) {
      scheduleExternalBoot(queuedBoot.diskId);
    }

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        stageIntersecting = entry.isIntersecting;
        scene.setVisible(entry.isIntersecting);

        if (entry.isIntersecting && pendingBootDiskId) {
          const targetDisk = pendingBootDiskId;
          pendingBootDiskId = null;
          if (pendingBootTimerId !== null) {
            window.clearTimeout(pendingBootTimerId);
          }
          pendingBootTimerId = window.setTimeout(() => {
            triggerExternalBootNow(targetDisk);
          }, 120);
        }
      },
      { threshold: 0.02 },
    );
    intersectionObserver.observe(stageEl);

    // Sync lighting mood when user flips site theme toggle; clicking desk lamp cycles freely
    let lastObservedDark = readDocumentDarkTheme();
    const themeObserver = new MutationObserver(() => {
      const nextDark = readDocumentDarkTheme();
      if (nextDark !== lastObservedDark) {
        lastObservedDark = nextDark;
        const syncedMood: LightingMood = nextDark ? 'warm' : 'bright';
        scene.setLightingMood(syncedMood);
      }
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    return () => {
      if (bootTimerId !== null) {
        window.clearTimeout(bootTimerId);
      }
      if (pendingBootTimerId !== null) {
        window.clearTimeout(pendingBootTimerId);
      }
      window.removeEventListener(
        WORKBENCH_BOOT_DISK_EVENT,
        handleExternalBootEvent,
      );
      window.removeEventListener(PORTFOLIO_URL_CHANGE_EVENT, syncSuspension);
      window.removeEventListener('popstate', syncSuspension);
      document.removeEventListener('visibilitychange', syncSuspension);
      themeObserver.disconnect();
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      scene.dispose();
      sceneRef.current = null;
    };
  }, [mountAttempt]);

  // Zero-copy direct 2D CRT stage on mobile PLAYING: mounts ScreenBridge's native 640×480
  // canvas directly inside the projected 3D CRT glass pocket (0 WebGL draws/s, 0 MB/s texImage2D)
  const showDirectMobileCrt =
    isMobile && mode === 'PLAYING' && crtRect !== null && !contextLost;

  useEffect(() => {
    const scene = sceneRef.current;
    const host = directCrtHostRef.current;
    if (!showDirectMobileCrt || !scene || !host) return;

    const gameCanvas = scene.screenBridge.canvas;
    gameCanvas.style.width = '100%';
    gameCanvas.style.height = '100%';
    gameCanvas.style.display = 'block';
    gameCanvas.style.imageRendering = 'pixelated';
    host.appendChild(gameCanvas);
    scene.screenBridge.forceRender();

    return () => {
      if (gameCanvas.parentElement === host) {
        host.removeChild(gameCanvas);
      }
      gameCanvas.style.cssText = '';
    };
  }, [showDirectMobileCrt]);

  const handleDirectCrtPointer = useCallback(
    (type: 'down' | 'move' | 'up', event: React.PointerEvent<HTMLDivElement>) => {
      const scene = sceneRef.current;
      if (!scene) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const x = Math.min(
        CRT_CANVAS_WIDTH,
        Math.max(0, ((event.clientX - rect.left) / rect.width) * CRT_CANVAS_WIDTH),
      );
      const y = Math.min(
        CRT_CANVAS_HEIGHT,
        Math.max(0, ((event.clientY - rect.top) / rect.height) * CRT_CANVAS_HEIGHT),
      );
      scene.screenBridge.onPointer(type, x, y);
    },
    [],
  );

  // Keyboard routing while CRT is active in PLAYING/INSERTING, or Esc to exit collectible INSPECTING
  useEffect(() => {
    if (mode !== 'PLAYING' && mode !== 'INSERTING' && mode !== 'INSPECTING') return;

    const isEditableOrModalOpen = (target: EventTarget | null): boolean => {
      if (document.querySelector('[role="dialog"]')) return true;
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target.isContentEditable
      );
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (isEditableOrModalOpen(event.target)) return;
      const scene = sceneRef.current;
      if (!scene) return;

      if (event.code === 'Escape') {
        event.preventDefault();
        if (mode === 'INSPECTING') {
          scene.exitInspect();
        } else {
          scene.ejectDisk();
        }
        return;
      }

      if (mode === 'INSPECTING') return;

      if (event.code === 'KeyP') {
        event.preventDefault();
        scene.togglePause();
        return;
      }

      if (isBlockedGameplayKey(event.code)) {
        event.preventDefault();
      }

      scene.sendKey('down', event.code);
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (mode === 'INSPECTING' || isEditableOrModalOpen(event.target)) return;
      const scene = sceneRef.current;
      if (!scene) return;
      if (isBlockedGameplayKey(event.code)) {
        event.preventDefault();
      }
      scene.sendKey('up', event.code);
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp, { passive: false });
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [mode]);

  const handleCloseAdminModal = useCallback(() => {
    setAdminModalOpen(false);
  }, []);

  // Reconcile 3D render suspension whenever the live project catalog or hidden AdminAuthModal changes
  useEffect(() => {
    projectsRef.current = projects;
    adminModalOpenRef.current = adminModalOpen;
    const hasOpenCaseStudy =
      parseProjectSlugFromSearch(window.location.search, projects) !== null;
    sceneRef.current?.setSuspended(
      document.hidden || hasOpenCaseStudy || adminModalOpen,
    );
  }, [adminModalOpen, projects]);

  const handleToggleMute = useCallback(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const nextMuted = scene.audio.toggleMute();
    setMuted(nextMuted);
  }, []);

  const handleToggleLighting = useCallback(() => {
    sceneRef.current?.toggleLightingMood();
  }, []);

  const handleTogglePause = useCallback(() => {
    sceneRef.current?.togglePause();
  }, []);

  const handleEject = useCallback(() => {
    sceneRef.current?.ejectDisk();
  }, []);

  const handleExitInspect = useCallback(() => {
    sceneRef.current?.exitInspect();
  }, []);

  const handleReturnToDesk = useCallback(() => {
    sceneRef.current?.returnToMobileOverview();
  }, []);

  const handleTouchKey = useCallback(
    (type: 'down' | 'up', code: string) => {
      sceneRef.current?.sendKey(type, code);
    },
    [],
  );

  const handleOpenDrawer = useCallback((slug: string) => {
    if (projectsRef.current.some((project) => project.slug === slug)) {
      syncProjectDrawerUrl(slug, 'push');
    }
  }, []);

  const handleRetryWorkbench = useCallback(() => {
    setWebglFailed(false);
    setContextLost(false);
    setSceneReady(false);
    setMountAttempt((prev) => prev + 1);
  }, []);

  if (webglFailed) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-14 lg:px-8">
        <div className="border border-[#E4E4E7] bg-white p-8 dark:border-[#27272A] dark:bg-[#111113]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-xs text-[#71717A] dark:text-[#A1A1AA]">
              AV // WORKBENCH FALLBACK
            </p>
            <button
              type="button"
              onClick={handleRetryWorkbench}
              className="inline-flex items-center gap-1.5 rounded-sm border border-[#18181B] px-3 py-1.5 font-mono text-[11px] text-[#18181B] transition-colors hover:bg-[#18181B] hover:text-white dark:border-[#FAFAFA] dark:text-[#FAFAFA] dark:hover:bg-[#FAFAFA] dark:hover:text-[#09090B]"
            >
              <RotateCcw className="h-3 w-3" strokeWidth={1.6} />
              <span>Retry 3D workbench</span>
            </button>
          </div>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
            Hardware-accelerated 3D rendering was blocked or unavailable in this
            browser tab. You can retry the workbench or open any featured
            project directly below.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            {workDisks.map((disk) => {
              const linkedProject = disk.drawerSlug
                ? (liveProjectBySlug.get(disk.drawerSlug) ?? null)
                : null;
              const externalHref = linkedProject?.liveUrl ?? disk.externalUrl;

              if (externalHref) {
                return (
                  <a
                    key={disk.id}
                    href={externalHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-sm border border-[#E4E4E7] px-3.5 py-2 font-mono text-xs text-[#18181B] transition-colors hover:border-[#18181B] dark:border-[#27272A] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA]"
                  >
                    <span>{disk.fileName}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </a>
                );
              }

              if (linkedProject && disk.drawerSlug) {
                return (
                  <button
                    key={disk.id}
                    type="button"
                    onClick={() => handleOpenDrawer(disk.drawerSlug!)}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-[#E4E4E7] px-3.5 py-2 font-mono text-xs text-[#18181B] transition-colors hover:border-[#18181B] dark:border-[#27272A] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA]"
                  >
                    <span>{disk.fileName}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                );
              }

              return null;
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={stageRef} className="w-full scroll-mt-16 select-none">
      {/* Mobile-only (<768px) compact utility HUD bar above 3D viewport */}
      <div
        data-testid="mobile-workbench-utility-bar"
        className="flex items-center justify-between gap-1.5 border-t border-b border-[#E4E4E7] bg-[#F6F5F2] px-3 py-2 text-[#18181B] transition-colors duration-200 dark:border-[#27272A] dark:bg-[#0F0F11] dark:text-[#FAFAFA] md:hidden"
      >
        <div className="flex min-w-0 items-center gap-1.5">
          {mobileCameraState === 'mobile-crt-focus' || mode === 'PLAYING' ? (
            <button
              type="button"
              onClick={handleReturnToDesk}
              data-testid="mobile-back-to-desk"
              aria-label="Zoom back out to full desk overview"
              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-sm border border-[#09090B] bg-[#09090B] px-2.5 font-mono text-[10.5px] font-medium text-white transition-colors duration-150 hover:bg-[#27272A] active:translate-y-[1px] dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
            >
              <span>[← Desk]</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute CRT audio' : 'Mute CRT audio'}
            title={muted ? 'Unmute CRT audio' : 'Mute CRT audio'}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-sm border border-[#D4D4D8] bg-white px-2 font-mono text-[10.5px] text-[#18181B] transition-colors duration-150 hover:border-[#09090B] dark:border-[#2E2E34] dark:bg-[#141417] dark:text-[#E4E4E7] dark:hover:border-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
          >
            {muted ? (
              <VolumeX className="h-3.5 w-3.5" strokeWidth={1.6} />
            ) : (
              <Volume2 className="h-3.5 w-3.5" strokeWidth={1.6} />
            )}
            <span
              className={
                mobileCameraState === 'mobile-crt-focus' || mode === 'PLAYING'
                  ? 'sr-only'
                  : 'inline'
              }
            >
              {muted ? 'Audio off' : 'Audio on'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleToggleLighting}
            aria-label="Cycle architect desk lamp dimmer"
            title="Cycle architect lamp dimmer: Bright, Warm Desk Pool, or Off"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-sm border border-[#D4D4D8] bg-white px-2 font-mono text-[10.5px] text-[#18181B] transition-colors duration-150 hover:border-[#09090B] dark:border-[#2E2E34] dark:bg-[#141417] dark:text-[#E4E4E7] dark:hover:border-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
          >
            {lightingMood === 'bright' ? (
              <Sun className="h-3.5 w-3.5" strokeWidth={1.6} />
            ) : lightingMood === 'warm' ? (
              <LampDesk className="h-3.5 w-3.5" strokeWidth={1.6} />
            ) : (
              <Moon className="h-3.5 w-3.5" strokeWidth={1.6} />
            )}
            <span
              className={
                mobileCameraState === 'mobile-crt-focus' || mode === 'PLAYING'
                  ? 'sr-only'
                  : 'inline'
              }
            >
              {lightingMood === 'bright'
                ? 'Lamp'
                : lightingMood === 'warm'
                  ? 'Warm'
                  : 'Off'}
            </span>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {mode === 'PLAYING' && activeDisk ? (
            <>
              <button
                type="button"
                onClick={handleTogglePause}
                aria-label={paused ? 'Resume disk' : 'Pause disk'}
                className="inline-flex h-9 items-center gap-1 rounded-sm border border-[#D4D4D8] bg-white px-2.5 font-mono text-[10.5px] text-[#18181B] transition-colors duration-150 hover:border-[#09090B] dark:border-[#2E2E34] dark:bg-[#141417] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
              >
                {paused ? (
                  <Play className="h-3.5 w-3.5" strokeWidth={1.6} />
                ) : (
                  <Pause className="h-3.5 w-3.5" strokeWidth={1.6} />
                )}
                <span className="sr-only">{paused ? 'Resume' : 'Pause'}</span>
              </button>

              <button
                type="button"
                onClick={handleEject}
                data-testid="mobile-bios-eject"
                aria-label={`Eject ${activeDisk.shortLabel} and return to BIOS`}
                className="inline-flex h-9 items-center gap-1 rounded-sm border border-[#D4D4D8] bg-white px-2.5 font-mono text-[10.5px] font-medium text-[#18181B] transition-colors duration-150 hover:border-[#09090B] dark:border-[#2E2E34] dark:bg-[#141417] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
              >
                <CornerUpLeft className="h-3.5 w-3.5" strokeWidth={1.7} />
                <span>BIOS</span>
              </button>
            </>
          ) : (
            <WorkbenchVisitorOdometer
              visits={visits}
              configured={visitsConfigured}
              loading={visitsLoading}
              surface="bar"
              compact
            />
          )}
        </div>
      </div>

      {/* Full-width interactive 3D workbench viewport */}
      <div className="relative h-[48svh] min-h-[340px] max-h-[440px] w-full overflow-hidden bg-[#111114] md:h-[64vh] md:min-h-[490px] md:max-h-[680px]">
        {/* Looped AV BrandMark boot reveal parting on first rendered 3D frame */}
        <WorkbenchBootOverlay ready={sceneReady} />

        {/* Subtle non-blocking notice during transient GPU context recovery */}
        {contextLost ? (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-[#111114]/88 px-6 text-center"
          >
            <div className="border border-[#2E2E34] bg-[#121215] px-5 py-4">
              <p className="font-mono text-xs text-[#FAFAFA]">
                Restoring 3D graphics context...
              </p>
              <button
                type="button"
                onClick={handleRetryWorkbench}
                className="mt-3 inline-flex items-center gap-1.5 rounded-sm border border-[#FAFAFA] px-3 py-1.5 font-mono text-[11px] text-[#FAFAFA] transition-colors hover:bg-[#FAFAFA] hover:text-[#09090B]"
              >
                <RotateCcw className="h-3 w-3" strokeWidth={1.6} />
                <span>Reload workbench</span>
              </button>
            </div>
          </div>
        ) : null}

        {/* Dedicated WebGL canvas mount — touch-pan-y on mobile so vertical scroll never traps */}
        <div
          ref={canvasMountRef}
          className="h-full w-full touch-pan-y md:touch-none"
          aria-label="Interactive 3D AV-Workbench with playable 4:3 CRT monitor, eleven floppy disks in a flip-top case and portfolio tray, mechanical keyboard, mini arcade joystick, AquaFlask, clickable McDonald's Usagi replica, editorial wall frames, and architectural desk lamp"
        />

        {/* Mobile-only subtle bottom HUD prompt while inspecting the full desk overview */}
        {isMobile &&
        mobileCameraState === 'mobile-overview' &&
        mode === 'IDLE' &&
        !contextLost ? (
          <div
            data-testid="mobile-overview-hud-prompt"
            className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex justify-center md:hidden"
          >
            <p className="rounded-sm border border-[#2E2E34] bg-[#121215]/92 px-3 py-1.5 font-mono text-[10.5px] tracking-[0.01em] text-[#E4E4E7]">
              Swipe sideways to inspect · Tap CRT to boot
            </p>
          </div>
        ) : null}

        {/* Mobile PLAYING zero-copy direct 2D CRT screen aligned pixel-for-pixel inside the static 3D bezel */}
        {showDirectMobileCrt && crtRect ? (
          <div
            data-testid="mobile-direct-crt-stage"
            onPointerDown={(e) => handleDirectCrtPointer('down', e)}
            onPointerMove={(e) => {
              if (e.buttons !== 0) handleDirectCrtPointer('move', e);
            }}
            onPointerUp={(e) => handleDirectCrtPointer('up', e)}
            style={{
              left: `${crtRect.left}px`,
              top: `${crtRect.top}px`,
              width: `${crtRect.width}px`,
              height: `${crtRect.height}px`,
            }}
            className="absolute z-[5] touch-none overflow-hidden bg-[#060708]"
          >
            {/* Dedicated mount for ScreenBridge's native 640×480 canvas */}
            <div ref={directCrtHostRef} className="h-full w-full" />
            {/* Lightweight GPU-composited CRT scanlines, edge vignette & top-left glass glare */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(to bottom, rgba(0,0,0,0) 0px, rgba(0,0,0,0) 1.5px, rgba(0,0,0,0.12) 1.5px, rgba(0,0,0,0.12) 3px), radial-gradient(ellipse at center, rgba(0,0,0,0) 64%, rgba(0,0,0,0.28) 100%), linear-gradient(135deg, rgba(255,255,255,0.032) 0%, rgba(255,255,255,0) 40%)',
              }}
            />
          </div>
        ) : null}

        {/* Desktop-only top-left perimeter studio controls (solid monochrome surfaces, zero backdrop-blur) */}
        <div className="pointer-events-auto absolute top-4 left-4 z-10 hidden items-center gap-2 sm:top-5 sm:left-6 md:flex">
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute CRT audio' : 'Mute CRT audio'}
            title={muted ? 'Unmute CRT audio' : 'Mute CRT audio'}
            className="inline-flex h-9 items-center gap-2 rounded-sm border border-[#2E2E34] bg-[#121215] px-3 font-mono text-[11px] text-[#E4E4E7] transition-colors duration-150 hover:border-[#FAFAFA] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAFAFA]"
          >
            {muted ? (
              <VolumeX className="h-3.5 w-3.5" strokeWidth={1.6} />
            ) : (
              <Volume2 className="h-3.5 w-3.5" strokeWidth={1.6} />
            )}
            <span>{muted ? 'Audio off' : 'Audio on'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleLighting}
            aria-label="Cycle architect desk lamp dimmer"
            title="Cycle architect lamp dimmer: Bright, Warm Desk Pool, or Off"
            className="inline-flex h-9 items-center gap-2 rounded-sm border border-[#2E2E34] bg-[#121215] px-3 font-mono text-[11px] text-[#E4E4E7] transition-colors duration-150 hover:border-[#FAFAFA] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAFAFA]"
          >
            {lightingMood === 'bright' ? (
              <Sun className="h-3.5 w-3.5" strokeWidth={1.6} />
            ) : lightingMood === 'warm' ? (
              <LampDesk className="h-3.5 w-3.5" strokeWidth={1.6} />
            ) : (
              <Moon className="h-3.5 w-3.5" strokeWidth={1.6} />
            )}
            <span>
              {lightingMood === 'bright'
                ? 'Lamp bright'
                : lightingMood === 'warm'
                  ? 'Lamp warm'
                  : 'Lamp off'}
            </span>
          </button>
        </div>

        {/* Desktop-only top-right HUD cluster: Split-Flap Visitor Odometer + playback/inspect controls */}
        <div className="pointer-events-auto absolute top-4 right-4 z-10 hidden items-center gap-2 sm:top-5 sm:right-6 md:flex">
          {mode === 'PLAYING' && activeDisk ? (
            <>
              <span className="rounded-sm border border-[#27272A] bg-[#121215] px-2.5 py-2 font-mono text-[11px] text-[#A1A1AA]">
                {activeDisk.fileName}
              </span>

              <button
                type="button"
                onClick={handleTogglePause}
                className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-[#2E2E34] bg-[#121215] px-3 font-mono text-[11px] text-[#FAFAFA] transition-colors duration-150 hover:border-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAFAFA]"
              >
                {paused ? (
                  <Play className="h-3.5 w-3.5" strokeWidth={1.6} />
                ) : (
                  <Pause className="h-3.5 w-3.5" strokeWidth={1.6} />
                )}
                <span>{paused ? 'Resume (P)' : 'Pause (P)'}</span>
              </button>

              <button
                type="button"
                onClick={handleEject}
                className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-[#FAFAFA] bg-[#FAFAFA] px-3 font-mono text-[11px] font-medium text-[#09090B] transition-colors duration-150 hover:bg-[#E4E4E7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAFAFA]"
              >
                <CornerUpLeft className="h-3.5 w-3.5" strokeWidth={1.7} />
                <span>Eject (Esc)</span>
              </button>
            </>
          ) : mode === 'INSPECTING' && inspectedItem ? (
            <>
              <span className="rounded-sm border border-[#27272A] bg-[#121215] px-2.5 py-2 font-mono text-[11px] text-[#A1A1AA]">
                Drag to orbit · Scroll to zoom
              </span>
              <button
                type="button"
                onClick={handleExitInspect}
                className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-[#FAFAFA] bg-[#FAFAFA] px-3 font-mono text-[11px] font-medium text-[#09090B] transition-colors duration-150 hover:bg-[#E4E4E7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAFAFA]"
              >
                <CornerUpLeft className="h-3.5 w-3.5" strokeWidth={1.7} />
                <span>Back to desk (Esc)</span>
              </button>
            </>
          ) : null}

          <div className={mode === 'PLAYING' ? 'hidden lg:flex' : 'flex'}>
            <WorkbenchVisitorOdometer
              visits={visits}
              configured={visitsConfigured}
              loading={visitsLoading}
              surface="canvas"
            />
          </div>
        </div>

        {/* Desktop-only bottom HUD status bar in IDLE/INSERTING/EJECTING */}
        {mode !== 'PLAYING' && mode !== 'INSPECTING' ? (
          <div
            data-testid="workbench-bottom-hud"
            className="pointer-events-none absolute inset-x-4 bottom-3 z-10 hidden items-center justify-between gap-3 sm:inset-x-6 sm:bottom-4 md:flex"
          >
            <p className="rounded-sm border border-[#2E2E34] bg-[#121215]/95 px-3 py-1.5 font-mono text-[11px] text-[#E4E4E7]">
              {mode === 'INSERTING'
                ? 'Loading disk into drive...'
                : mode === 'EJECTING'
                  ? 'Ejecting disk...'
                  : 'Drag to orbit · Click any floppy disk, wall frame, or lamp'}
            </p>
          </div>
        ) : null}

        {/* Projected 3D hover tooltip (IDLE desktop only) */}
        {hoverInfo && mode === 'IDLE' && !isMobile ? (
          <div
            aria-live="polite"
            className="pointer-events-none absolute top-0 left-0 z-20 max-w-[240px] rounded-sm border border-[#3F3F46] bg-[#111114] px-3 py-2 text-left"
            style={{
              transform: `translate(${Math.round(hoverInfo.screenX + 14)}px, ${Math.max(16, Math.round(hoverInfo.screenY - 56))}px)`,
            }}
          >
            <p className="font-mono text-[11px] font-medium text-[#FAFAFA]">
              {hoverInfo.title}
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-[#A1A1AA]">
              {hoverInfo.description}
            </p>
          </div>
        ) : null}

        {/* Desktop bottom-right deep-link CTA when a Portfolio disk is running */}
        {mode === 'PLAYING' && activeDisk && activeDisk.group === 'work' ? (
          <div className="pointer-events-auto absolute right-4 bottom-4 z-10 hidden items-center gap-2 sm:right-6 sm:bottom-5 md:flex">
            {activeDiskExternalUrl &&
            activeDiskHasCaseStudy &&
            activeDisk.drawerSlug ? (
              <button
                type="button"
                onClick={() => handleOpenDrawer(activeDisk.drawerSlug!)}
                className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-[#3F3F46] bg-[#121215] px-3 font-mono text-[11px] text-[#E4E4E7] transition-colors duration-150 hover:border-[#FAFAFA] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAFAFA]"
              >
                <span>Case study</span>
              </button>
            ) : null}

            {activeDiskExternalUrl ? (
              <a
                href={activeDiskExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-[#FAFAFA] bg-[#FAFAFA] px-3.5 font-mono text-[11px] font-medium text-[#09090B] transition-colors duration-150 hover:bg-[#E4E4E7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAFAFA]"
              >
                <span>{activeDisk.deepLinkLabel ?? 'Open Live App'}</span>
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.7} />
              </a>
            ) : activeDiskHasCaseStudy && activeDisk.drawerSlug ? (
              <button
                type="button"
                onClick={() => handleOpenDrawer(activeDisk.drawerSlug!)}
                className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-[#FAFAFA] bg-[#FAFAFA] px-3.5 font-mono text-[11px] font-medium text-[#09090B] transition-colors duration-150 hover:bg-[#E4E4E7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAFAFA]"
              >
                <span>{activeDisk.deepLinkLabel ?? 'Open Case Study'}</span>
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.7} />
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Bottom-left concise control hint when playing an Arcade disk on desktop */}
        {mode === 'PLAYING' &&
        activeDisk &&
        activeDisk.group === 'arcade' &&
        !isMobile ? (
          <div className="pointer-events-none absolute bottom-5 left-6 z-10">
            <p className="rounded-sm border border-[#27272A] bg-[#121215] px-3 py-1.5 font-mono text-[11px] text-[#A1A1AA]">
              Move: Arrows / WASD · Action: Space · Pause: P · Eject: Esc
            </p>
          </div>
        ) : null}

        {/* Bottom-left quiet museum plaque while inspecting a 3D collectible */}
        {mode === 'INSPECTING' && inspectedItem ? (
          <div className="pointer-events-none absolute bottom-5 left-6 z-10 max-w-sm rounded-sm border border-[#2E2E34] bg-[#121215] px-3.5 py-2.5 text-left">
            <p className="font-mono text-[10px] text-[#A1A1AA]">
              {inspectedItem.subtitle}
            </p>
            <p className="mt-0.5 text-xs font-medium text-[#FAFAFA]">
              {inspectedItem.title}
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-[#A1A1AA]">
              {inspectedItem.description}
            </p>
          </div>
        ) : null}
      </div>

      {/* Mobile (<768px) monochrome D-Pad + Fire control strip when an Arcade disk is active */}
      {isMobile && mode === 'PLAYING' && activeDisk?.group === 'arcade' ? (
        <div
          aria-label="Arcade touch controls"
          className="touch-none select-none border-t border-[#27272A] bg-[#0F0F12] px-4 py-3"
        >
          <div className="mx-auto flex max-w-md items-center justify-between gap-4">
            <div className="grid grid-cols-3 gap-1.5">
              <div />
              <button
                type="button"
                aria-label="Move up"
                onPointerDown={(e) => {
                  e.preventDefault();
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore capture errors on synthetic events
                  }
                  handleTouchKey('down', 'ArrowUp');
                }}
                onPointerUp={() => handleTouchKey('up', 'ArrowUp')}
                onPointerCancel={() => handleTouchKey('up', 'ArrowUp')}
                onLostPointerCapture={() => handleTouchKey('up', 'ArrowUp')}
                className="flex h-11 w-11 touch-none select-none items-center justify-center rounded-sm border border-[#3F3F46] bg-[#18181B] text-[#FAFAFA] [-webkit-tap-highlight-color:transparent] active:bg-[#FAFAFA] active:text-[#09090B]"
              >
                <ChevronUp className="h-5 w-5" strokeWidth={1.7} />
              </button>
              <div />
              <button
                type="button"
                aria-label="Move left"
                onPointerDown={(e) => {
                  e.preventDefault();
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore capture errors on synthetic events
                  }
                  handleTouchKey('down', 'ArrowLeft');
                }}
                onPointerUp={() => handleTouchKey('up', 'ArrowLeft')}
                onPointerCancel={() => handleTouchKey('up', 'ArrowLeft')}
                onLostPointerCapture={() => handleTouchKey('up', 'ArrowLeft')}
                className="flex h-11 w-11 touch-none select-none items-center justify-center rounded-sm border border-[#3F3F46] bg-[#18181B] text-[#FAFAFA] [-webkit-tap-highlight-color:transparent] active:bg-[#FAFAFA] active:text-[#09090B]"
              >
                <ChevronLeft className="h-5 w-5" strokeWidth={1.7} />
              </button>
              <button
                type="button"
                aria-label="Move down"
                onPointerDown={(e) => {
                  e.preventDefault();
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore capture errors on synthetic events
                  }
                  handleTouchKey('down', 'ArrowDown');
                }}
                onPointerUp={() => handleTouchKey('up', 'ArrowDown')}
                onPointerCancel={() => handleTouchKey('up', 'ArrowDown')}
                onLostPointerCapture={() => handleTouchKey('up', 'ArrowDown')}
                className="flex h-11 w-11 touch-none select-none items-center justify-center rounded-sm border border-[#3F3F46] bg-[#18181B] text-[#FAFAFA] [-webkit-tap-highlight-color:transparent] active:bg-[#FAFAFA] active:text-[#09090B]"
              >
                <ChevronDown className="h-5 w-5" strokeWidth={1.7} />
              </button>
              <button
                type="button"
                aria-label="Move right"
                onPointerDown={(e) => {
                  e.preventDefault();
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore capture errors on synthetic events
                  }
                  handleTouchKey('down', 'ArrowRight');
                }}
                onPointerUp={() => handleTouchKey('up', 'ArrowRight')}
                onPointerCancel={() => handleTouchKey('up', 'ArrowRight')}
                onLostPointerCapture={() => handleTouchKey('up', 'ArrowRight')}
                className="flex h-11 w-11 touch-none select-none items-center justify-center rounded-sm border border-[#3F3F46] bg-[#18181B] text-[#FAFAFA] [-webkit-tap-highlight-color:transparent] active:bg-[#FAFAFA] active:text-[#09090B]"
              >
                <ChevronRight className="h-5 w-5" strokeWidth={1.7} />
              </button>
            </div>

            <button
              type="button"
              aria-label="Fire or start game"
              onPointerDown={(e) => {
                e.preventDefault();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore capture errors on synthetic events
                }
                handleTouchKey('down', 'Space');
              }}
              onPointerUp={() => handleTouchKey('up', 'Space')}
              onPointerCancel={() => handleTouchKey('up', 'Space')}
              onLostPointerCapture={() => handleTouchKey('up', 'Space')}
              className="flex h-14 min-w-[104px] touch-none select-none items-center justify-center rounded-sm border border-[#FAFAFA] bg-[#FAFAFA] px-5 font-mono text-xs font-semibold text-[#09090B] [-webkit-tap-highlight-color:transparent] active:bg-[#D4D4D8]"
            >
              Fire / Start
            </button>
          </div>
        </div>
      ) : null}

      {/* Mobile (<768px) portfolio deep-link action strip when a Work disk is running */}
      {isMobile && mode === 'PLAYING' && activeDisk?.group === 'work' ? (
        <div className="flex items-center justify-between gap-2 border-t border-b border-[#E4E4E7] bg-[#F6F5F2] px-3 py-2.5 dark:border-[#27272A] dark:bg-[#0F0F11] md:hidden">
          <span className="min-w-0 truncate font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
            {activeDisk.fileName}
          </span>
          <div className="flex shrink-0 items-center gap-2">
            {activeDiskExternalUrl &&
            activeDiskHasCaseStudy &&
            activeDisk.drawerSlug ? (
              <button
                type="button"
                onClick={() => handleOpenDrawer(activeDisk.drawerSlug!)}
                className="inline-flex h-9 items-center gap-1 rounded-sm border border-[#D4D4D8] bg-white px-2.5 font-mono text-[10.5px] text-[#18181B] dark:border-[#2E2E34] dark:bg-[#141417] dark:text-[#FAFAFA]"
              >
                <span>Case study</span>
              </button>
            ) : null}
            {activeDiskExternalUrl ? (
              <a
                href={activeDiskExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1 rounded-sm border border-[#09090B] bg-[#09090B] px-3 font-mono text-[10.5px] font-medium text-white dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B]"
              >
                <span>{activeDisk.deepLinkLabel ?? 'Open Live App'}</span>
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.7} />
              </a>
            ) : activeDiskHasCaseStudy && activeDisk.drawerSlug ? (
              <button
                type="button"
                onClick={() => handleOpenDrawer(activeDisk.drawerSlug!)}
                className="inline-flex h-9 items-center gap-1 rounded-sm border border-[#09090B] bg-[#09090B] px-3 font-mono text-[10.5px] font-medium text-white dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B]"
              >
                <span>{activeDisk.deepLinkLabel ?? 'Open Case Study'}</span>
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.7} />
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
      {hasTriggeredAdmin ? (
        <AdminAuthModal
          open={adminModalOpen}
          onClose={handleCloseAdminModal}
        />
      ) : null}
    </div>
  );
}
