'use client';

import {
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CornerUpLeft,
  Disc,
  LampDesk,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PORTFOLIO_URL_CHANGE_EVENT,
  parseProjectSlugFromSearch,
  syncProjectDrawerUrl,
} from '../../lib/drawerNavigation';
import { PROJECTS } from '../../data/projects';
import { useSafeReducedMotion } from '../../lib/useSafeReducedMotion';
import {
  DEFAULT_AUTO_BOOT_DISK_ID,
  getDiskById,
  getDisksByGroup,
  isBlockedGameplayKey,
  type DiskId,
  type LightingMood,
  type WorkbenchMode,
} from './data/diskManifest';
import {
  DeskScene,
  type InspectedCollectibleSummary,
} from './scene/DeskScene';
import type { HoverInfo } from './scene/RaycastController';
import WorkbenchBootOverlay from './WorkbenchBootOverlay';

const MOBILE_BREAKPOINT_PX = 768;

function readDocumentDarkTheme(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.classList.contains('dark');
}

export default function HeroWorkbench() {
  const prefersReducedMotion = useSafeReducedMotion();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<DeskScene | null>(null);

  const reducedMotionRef = useRef(prefersReducedMotion);

  const [webglFailed, setWebglFailed] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [mountAttempt, setMountAttempt] = useState(0);
  const [sceneReady, setSceneReady] = useState(false);
  const [mode, setMode] = useState<WorkbenchMode>('IDLE');
  const [activeDiskId, setActiveDiskId] = useState<DiskId | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [lightingMood, setLightingMood] = useState<LightingMood>('bright');
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const [inspectedItem, setInspectedItem] =
    useState<InspectedCollectibleSummary | null>(null);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined'
      ? window.innerWidth < MOBILE_BREAKPOINT_PX
      : false,
  );

  const workDisks = useMemo(() => getDisksByGroup('work'), []);
  const arcadeDisks = useMemo(() => getDisksByGroup('arcade'), []);
  const activeDisk = useMemo(() => getDiskById(activeDiskId), [activeDiskId]);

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
    const initialMood: LightingMood = 'bright';

    let bootTimerId: number | null = null;
    let scene: DeskScene;
    try {
      scene = new DeskScene({
        container: mountEl,
        initialMood,
        prefersReducedMotion: reducedMotionRef.current,
        mobileMode: initialMobile,
        callbacks: {
          onModeChange: (nextMode, nextDiskId) => {
            setMode(nextMode);
            setActiveDiskId(nextDiskId);
          },
          onHoverChange: (nextHover) => {
            setHoverInfo(nextHover);
          },
          onWallFrameSelect: (projectSlug) => {
            syncProjectDrawerUrl(projectSlug, 'push');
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

    // Suspend 3D render loop immediately whenever a Case Study Drawer is open or the tab is hidden
    const syncSuspension = () => {
      const hasOpenCaseStudy =
        parseProjectSlugFromSearch(window.location.search, PROJECTS) !== null;
      scene.setSuspended(document.hidden || hasOpenCaseStudy);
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
    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        scene.setVisible(entry.isIntersecting);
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

  const handleSelectDisk = useCallback(
    (diskId: DiskId) => {
      const scene = sceneRef.current;
      if (!scene) return;
      if (activeDiskId === diskId && mode === 'PLAYING') {
        scene.ejectDisk();
        return;
      }
      if (mode === 'IDLE' || isMobile) {
        scene.insertDisk(diskId);
      }
    },
    [activeDiskId, isMobile, mode],
  );

  const handleTouchKey = useCallback(
    (type: 'down' | 'up', code: string) => {
      sceneRef.current?.sendKey(type, code);
    },
    [],
  );

  const handleOpenDrawer = useCallback((slug: string) => {
    syncProjectDrawerUrl(slug, 'push');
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
            {workDisks.map((disk) =>
              disk.externalUrl ? (
                <a
                  key={disk.id}
                  href={disk.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-sm border border-[#E4E4E7] px-3.5 py-2 font-mono text-xs text-[#18181B] transition-colors hover:border-[#18181B] dark:border-[#27272A] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA]"
                >
                  <span>{disk.fileName}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </a>
              ) : (
                <button
                  key={disk.id}
                  type="button"
                  onClick={() =>
                    disk.drawerSlug && handleOpenDrawer(disk.drawerSlug)
                  }
                  className="inline-flex items-center gap-1.5 rounded-sm border border-[#E4E4E7] px-3.5 py-2 font-mono text-xs text-[#18181B] transition-colors hover:border-[#18181B] dark:border-[#27272A] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA]"
                >
                  <span>{disk.fileName}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              ),
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={stageRef} className="w-full select-none">
      {/* Full-width interactive 3D workbench viewport */}
      <div className="relative h-[46svh] min-h-[310px] max-h-[420px] w-full overflow-hidden bg-[#111114] md:h-[64vh] md:min-h-[490px] md:max-h-[680px]">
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

        {/* Dedicated WebGL canvas mount — never shares children with React DOM */}
        <div
          ref={canvasMountRef}
          className="h-full w-full"
          aria-label="Interactive 3D AV-Workbench with playable 4:3 CRT monitor, eleven floppy disks in a flip-top case and portfolio tray, mechanical keyboard, mini arcade joystick, AquaFlask, clickable McDonald's Usagi replica, editorial wall frames, and architectural desk lamp"
        />

        {/* Top-left perimeter studio controls (solid monochrome surfaces, zero backdrop-blur) */}
        <div className="pointer-events-auto absolute top-4 left-4 z-10 flex items-center gap-2 sm:top-5 sm:left-6">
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
            <span className="hidden sm:inline">
              {muted ? 'Audio off' : 'Audio on'}
            </span>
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
            <span className="hidden sm:inline">
              {lightingMood === 'bright'
                ? 'Lamp bright'
                : lightingMood === 'warm'
                  ? 'Lamp warm'
                  : 'Lamp off'}
            </span>
          </button>
        </div>

        {/* Top-right CRT playback or collectible inspect controls */}
        {mode === 'PLAYING' && activeDisk ? (
          <div className="pointer-events-auto absolute top-4 right-4 z-10 flex items-center gap-2 sm:top-5 sm:right-6">
            <span className="hidden rounded-sm border border-[#27272A] bg-[#121215] px-2.5 py-2 font-mono text-[11px] text-[#A1A1AA] md:inline-block">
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
          </div>
        ) : mode === 'INSPECTING' && inspectedItem ? (
          <div className="pointer-events-auto absolute top-4 right-4 z-10 flex items-center gap-2 sm:top-5 sm:right-6">
            <span className="hidden rounded-sm border border-[#27272A] bg-[#121215] px-2.5 py-2 font-mono text-[11px] text-[#A1A1AA] md:inline-block">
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
          </div>
        ) : (
          <div
            data-testid="workbench-bottom-hud"
            className="pointer-events-none absolute inset-x-4 bottom-3 z-10 hidden items-center justify-between gap-3 sm:inset-x-6 sm:bottom-4 md:flex"
          >
            <p className="rounded-sm border border-[#2E2E34] bg-[#121215]/95 px-3 py-1.5 font-mono text-[11px] text-[#E4E4E7]">
              {mode === 'INSERTING'
                ? 'Loading disk into drive...'
                : mode === 'EJECTING'
                  ? 'Ejecting disk...'
                  : 'Click CRT or any disk to play · Click Usagi to inspect · Click lamp to dim'}
            </p>
            {mode === 'IDLE' ? (
              <button
                type="button"
                onClick={() => handleSelectDisk(DEFAULT_AUTO_BOOT_DISK_ID)}
                className="pointer-events-auto inline-flex h-9 shrink-0 items-center gap-1.5 rounded-sm border border-[#FAFAFA] bg-[#FAFAFA] px-3 font-mono text-[11px] font-medium text-[#09090B] transition-colors duration-150 hover:bg-[#E4E4E7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAFAFA]"
              >
                <Play className="h-3.5 w-3.5" strokeWidth={1.7} />
                <span>Play Super Tonio</span>
              </button>
            ) : null}
          </div>
        )}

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

        {/* Bottom-right deep-link CTA when a Portfolio disk is running */}
        {mode === 'PLAYING' && activeDisk && activeDisk.group === 'work' ? (
          <div className="pointer-events-auto absolute right-4 bottom-4 z-10 flex items-center gap-2 sm:right-6 sm:bottom-5">
            {activeDisk.externalUrl && activeDisk.drawerSlug ? (
              <button
                type="button"
                onClick={() => handleOpenDrawer(activeDisk.drawerSlug!)}
                className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-[#3F3F46] bg-[#121215] px-3 font-mono text-[11px] text-[#E4E4E7] transition-colors duration-150 hover:border-[#FAFAFA] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAFAFA]"
              >
                <span>Case study</span>
              </button>
            ) : null}

            {activeDisk.externalUrl ? (
              <a
                href={activeDisk.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-[#FAFAFA] bg-[#FAFAFA] px-3.5 font-mono text-[11px] font-medium text-[#09090B] transition-colors duration-150 hover:bg-[#E4E4E7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAFAFA]"
              >
                <span>{activeDisk.deepLinkLabel ?? 'Open Live App'}</span>
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.7} />
              </a>
            ) : activeDisk.drawerSlug ? (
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
          className="border-t border-[#27272A] bg-[#0F0F12] px-4 py-3"
        >
          <div className="mx-auto flex max-w-md items-center justify-between gap-4">
            <div className="grid grid-cols-3 gap-1.5">
              <div />
              <button
                type="button"
                aria-label="Move up"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleTouchKey('down', 'ArrowUp');
                }}
                onPointerUp={() => handleTouchKey('up', 'ArrowUp')}
                onPointerLeave={() => handleTouchKey('up', 'ArrowUp')}
                onPointerCancel={() => handleTouchKey('up', 'ArrowUp')}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-[#3F3F46] bg-[#18181B] text-[#FAFAFA] active:bg-[#FAFAFA] active:text-[#09090B]"
              >
                <ChevronUp className="h-5 w-5" strokeWidth={1.7} />
              </button>
              <div />
              <button
                type="button"
                aria-label="Move left"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleTouchKey('down', 'ArrowLeft');
                }}
                onPointerUp={() => handleTouchKey('up', 'ArrowLeft')}
                onPointerLeave={() => handleTouchKey('up', 'ArrowLeft')}
                onPointerCancel={() => handleTouchKey('up', 'ArrowLeft')}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-[#3F3F46] bg-[#18181B] text-[#FAFAFA] active:bg-[#FAFAFA] active:text-[#09090B]"
              >
                <ChevronLeft className="h-5 w-5" strokeWidth={1.7} />
              </button>
              <button
                type="button"
                aria-label="Move down"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleTouchKey('down', 'ArrowDown');
                }}
                onPointerUp={() => handleTouchKey('up', 'ArrowDown')}
                onPointerLeave={() => handleTouchKey('up', 'ArrowDown')}
                onPointerCancel={() => handleTouchKey('up', 'ArrowDown')}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-[#3F3F46] bg-[#18181B] text-[#FAFAFA] active:bg-[#FAFAFA] active:text-[#09090B]"
              >
                <ChevronDown className="h-5 w-5" strokeWidth={1.7} />
              </button>
              <button
                type="button"
                aria-label="Move right"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleTouchKey('down', 'ArrowRight');
                }}
                onPointerUp={() => handleTouchKey('up', 'ArrowRight')}
                onPointerLeave={() => handleTouchKey('up', 'ArrowRight')}
                onPointerCancel={() => handleTouchKey('up', 'ArrowRight')}
                className="flex h-11 w-11 items-center justify-center rounded-sm border border-[#3F3F46] bg-[#18181B] text-[#FAFAFA] active:bg-[#FAFAFA] active:text-[#09090B]"
              >
                <ChevronRight className="h-5 w-5" strokeWidth={1.7} />
              </button>
            </div>

            <button
              type="button"
              aria-label="Fire or start game"
              onPointerDown={(e) => {
                e.preventDefault();
                handleTouchKey('down', 'Space');
              }}
              onPointerUp={() => handleTouchKey('up', 'Space')}
              onPointerLeave={() => handleTouchKey('up', 'Space')}
              onPointerCancel={() => handleTouchKey('up', 'Space')}
              className="flex h-14 min-w-[104px] items-center justify-center rounded-sm border border-[#FAFAFA] bg-[#FAFAFA] px-5 font-mono text-xs font-semibold text-[#09090B] active:bg-[#D4D4D8]"
            >
              Fire / Start
            </button>
          </div>
        </div>
      ) : null}

      {/* Mobile-only (<768px) compact disk picker; desktop visitors interact directly with the 3D disks */}
      <div className="border-t border-[#E4E4E7] bg-[#FAFAFA] md:hidden dark:border-[#27272A] dark:bg-[#09090B]">
        <div className="mx-auto flex max-w-6xl flex-col gap-2.5 px-6 py-3 sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 sm:pb-0">
            <span className="shrink-0 font-mono text-[10px] text-[#71717A] dark:text-[#A1A1AA]">
              Work
            </span>
            {workDisks.map((disk) => {
              const isActive = activeDiskId === disk.id;
              const disabled = !isMobile && mode !== 'IDLE' && !isActive;
              return (
                <button
                  key={disk.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleSelectDisk(disk.id)}
                  className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-sm border px-2.5 font-mono text-[11px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
                    isActive
                      ? 'border-[#09090B] bg-[#09090B] text-white dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B]'
                      : 'border-[#E4E4E7] bg-white text-[#18181B] hover:border-[#18181B] disabled:opacity-45 dark:border-[#27272A] dark:bg-[#111113] dark:text-[#E4E4E7] dark:hover:border-[#FAFAFA]'
                  }`}
                >
                  <Disc className="h-3 w-3" strokeWidth={1.6} />
                  <span>{disk.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 sm:pb-0">
            <span className="shrink-0 font-mono text-[10px] text-[#71717A] dark:text-[#A1A1AA]">
              Arcade
            </span>
            {arcadeDisks.map((disk) => {
              const isActive = activeDiskId === disk.id;
              const disabled = !isMobile && mode !== 'IDLE' && !isActive;
              return (
                <button
                  key={disk.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleSelectDisk(disk.id)}
                  className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-sm border px-2.5 font-mono text-[11px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
                    isActive
                      ? 'border-[#09090B] bg-[#09090B] text-white dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B]'
                      : 'border-[#E4E4E7] bg-white text-[#18181B] hover:border-[#18181B] disabled:opacity-45 dark:border-[#27272A] dark:bg-[#111113] dark:text-[#E4E4E7] dark:hover:border-[#FAFAFA]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="inline-block h-2 w-2 rounded-none border border-[#27272A]/40"
                    style={{ backgroundColor: disk.accentColor }}
                  />
                  <span>{disk.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
