'use client';

import {
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CornerUpLeft,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { ProjectItem } from '../../data/projects';
import { syncProjectDrawerUrl } from '../../lib/drawerNavigation';
import type { CmsHeroExperienceConfig } from '../../lib/siteExperience';
import {
  consumePendingWorkbenchBootDisk,
  WORKBENCH_BOOT_DISK_EVENT,
  type WorkbenchBootDiskDetail,
} from '../../lib/studioMonitor';
import {
  DEFAULT_WORKBENCH_CONFIG,
  getVisibleDisksForGroup,
  isDiskBootable,
  type CmsWorkbenchConfig,
} from '../../lib/workbenchConfig';
import {
  getDiskById,
  getDisksByGroup,
  type DiskId,
} from '../hero-workbench/data/diskManifest';
import WorkbenchBootOverlay from '../hero-workbench/WorkbenchBootOverlay';
import WorkbenchVisitorOdometer from '../hero-workbench/WorkbenchVisitorOdometer';
import { usePortfolioTelemetry } from '../PortfolioTelemetryProvider';

const AdminAuthModal = dynamic(() => import('../AdminAuthModal'), {
  ssr: false,
});

export interface HeroStageShellProps {
  sceneLabel: string;
  sceneHint: string;
  ready: boolean;
  webglFailed: boolean;
  activeDiskId: DiskId | null;
  paused: boolean;
  muted: boolean;
  hoverLabel?: string | null;
  adminModalOpen: boolean;
  hasTriggeredAdmin: boolean;
  onCloseAdminModal: () => void;
  projects: readonly ProjectItem[];
  workbenchConfig?: CmsWorkbenchConfig;
  heroConfig: CmsHeroExperienceConfig;
  onBootDisk: (diskId: DiskId) => void;
  onEjectDisk: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onInputKey: (type: 'down' | 'up', code: string) => void;
  onScrollScrubChange?: (progress: number) => void;
  stageRef: React.RefObject<HTMLDivElement | null>;
  children: ReactNode;
}

/**
 * Shared responsive stage HUD, boot veil, disk selector, Showcase "Boot in 3D"
 * listener, scroll-camera scrub publisher, mobile touch D-pad, visitor odometer,
 * and AdminAuthModal wrapper shared across SignalLab, Gachapon, and PottingBench.
 */
export default function HeroStageShell({
  sceneLabel,
  sceneHint,
  ready,
  webglFailed,
  activeDiskId,
  paused,
  muted,
  hoverLabel,
  adminModalOpen,
  hasTriggeredAdmin,
  onCloseAdminModal,
  projects,
  workbenchConfig = DEFAULT_WORKBENCH_CONFIG,
  heroConfig,
  onBootDisk,
  onEjectDisk,
  onTogglePause,
  onToggleMute,
  onInputKey,
  onScrollScrubChange,
  stageRef,
  children,
}: HeroStageShellProps) {
  const { visits, visitsConfigured, visitsLoading } = usePortfolioTelemetry();
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const update = () => setIsMobile(window.innerWidth < 768);
    update();
    window.addEventListener('resize', update, { passive: true });
    return () => window.removeEventListener('resize', update);
  }, []);

  // Listen for Showcase "Boot in 3D" requests across all swappable heroes
  useEffect(() => {
    if (!ready) return;
    const pending = consumePendingWorkbenchBootDisk();
    if (pending?.diskId) {
      onBootDisk(pending.diskId as DiskId);
    }
    const onBoot = (event: Event) => {
      const detail = (event as CustomEvent<WorkbenchBootDiskDetail>).detail;
      if (detail?.diskId) {
        stageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        onBootDisk(detail.diskId as DiskId);
      }
    };
    window.addEventListener(WORKBENCH_BOOT_DISK_EVENT, onBoot);
    return () => window.removeEventListener(WORKBENCH_BOOT_DISK_EVENT, onBoot);
  }, [onBootDisk, ready, stageRef]);

  // Forward scroll progress (0..1) when scrollCameraScrub is enabled
  useEffect(() => {
    if (!onScrollScrubChange) return;
    const onScroll = () => {
      const el = stageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const total = Math.max(rect.height + window.innerHeight * 0.5, 1);
      const raw = (window.innerHeight * 0.5 - rect.top) / total;
      onScrollScrubChange(Math.max(0, Math.min(1, raw)));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [onScrollScrubChange, stageRef]);

  const allBootableDisks = useMemo(() => {
    const work = getVisibleDisksForGroup(
      getDisksByGroup('work'),
      'work',
      workbenchConfig,
    ).filter((d) => isDiskBootable(d.id, 'work', workbenchConfig));
    const arcade = getVisibleDisksForGroup(
      getDisksByGroup('arcade'),
      'arcade',
      workbenchConfig,
    ).filter((d) => isDiskBootable(d.id, 'arcade', workbenchConfig));
    return [...work, ...arcade];
  }, [workbenchConfig]);

  const activeDisk = useMemo(() => getDiskById(activeDiskId), [activeDiskId]);
  const activeProject = useMemo(() => {
    if (!activeDisk?.drawerSlug) return null;
    return projects.find((p) => p.slug === activeDisk.drawerSlug) ?? null;
  }, [activeDisk, projects]);

  const isArcadeActive = activeDisk?.group === 'arcade';

  return (
    <div ref={stageRef} className="relative w-full select-none">
      {/* Compact studio header bar inside the stage */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--av-border)] bg-[var(--av-surface)]/92 px-3 py-2 font-mono text-[11px] sm:px-5">
        <div className="flex items-center gap-2.5 text-[var(--av-ink)]">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
          <span className="font-semibold uppercase tracking-[0.1em]">
            {sceneLabel}
          </span>
          <span className="hidden text-[var(--av-muted)] lg:inline">
            // {sceneHint}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="Select 3D screen cartridge"
            value={activeDiskId ?? ''}
            onChange={(e) => {
              const val = e.target.value as DiskId | '';
              if (!val) onEjectDisk();
              else onBootDisk(val);
            }}
            className="h-7 cursor-pointer rounded-sm border border-[var(--av-border)] bg-[var(--av-bg)] px-2 font-mono text-[10.5px] text-[var(--av-ink)]"
          >
            <option value="">BIOS // IDLE</option>
            {allBootableDisks.map((disk) => (
              <option key={disk.id} value={disk.id}>
                {disk.fileName}
              </option>
            ))}
          </select>

          {activeDiskId ? (
            <>
              <button
                type="button"
                onClick={onTogglePause}
                aria-label={paused ? 'Resume' : 'Pause'}
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border border-[var(--av-border)] text-[var(--av-ink)] hover:border-[var(--av-ink)]"
              >
                {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={onEjectDisk}
                aria-label="Eject cartridge"
                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-sm border border-[var(--av-border)] px-2 text-[10px] uppercase text-[var(--av-ink)] hover:border-[var(--av-ink)]"
              >
                <CornerUpLeft className="h-3 w-3" />
                <span className="hidden sm:inline">Eject</span>
              </button>
            </>
          ) : null}

          {activeProject ? (
            <button
              type="button"
              onClick={() => syncProjectDrawerUrl(activeProject.slug, 'push')}
              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-sm bg-[var(--av-accent)] px-2.5 text-[10px] uppercase text-[var(--av-accent-ink)]"
            >
              <span>Case Study</span>
              <ArrowUpRight className="h-3 w-3" />
            </button>
          ) : null}

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute scene audio' : 'Mute scene audio'}
            title={
              heroConfig.ambientAudioBed !== 'none'
                ? `Audio + ${heroConfig.ambientAudioBed} bed`
                : 'Scene Audio'
            }
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border border-[var(--av-border)] text-[var(--av-ink)] hover:border-[var(--av-ink)]"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Main 3D Canvas Viewport */}
      <div className="relative h-[48svh] min-h-[340px] max-h-[440px] w-full overflow-hidden bg-[#111114] md:h-[64vh] md:min-h-[490px] md:max-h-[680px]">
        {webglFailed ? (
          <div className="flex h-full w-full flex-col items-center justify-center px-6 text-center text-[#A1A1AA]">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-white">
              {sceneLabel} // WEBGL UNAVAILABLE
            </p>
            <p className="mt-2 max-w-md text-xs">
              Hardware graphics acceleration is unavailable in this browser. Switch scenes or use the showcase below.
            </p>
          </div>
        ) : (
          children
        )}

        <WorkbenchBootOverlay ready={ready || webglFailed} />

        {/* Live Visitor Odometer */}
        <div className="pointer-events-none absolute top-3 left-3 z-20 hidden sm:block">
          <WorkbenchVisitorOdometer
            visits={visits}
            configured={visitsConfigured}
            loading={visitsLoading}
          />
        </div>

        {/* Hover reticle badge */}
        {hoverLabel ? (
          <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 -translate-x-1/2 rounded-sm border border-white/20 bg-black/75 px-3 py-1 font-mono text-[10.5px] tracking-wide text-white backdrop-blur-sm">
            {hoverLabel}
          </div>
        ) : null}
      </div>

      {/* Mobile Touch D-Pad for Arcade Games */}
      {isMobile && isArcadeActive ? (
        <div className="flex items-center justify-between border-t border-[var(--av-border)] bg-[var(--av-surface)] px-4 py-3 md:hidden">
          <div className="grid grid-cols-3 gap-1.5">
            <span />
            <button
              type="button"
              aria-label="Up"
              onPointerDown={() => onInputKey('down', 'ArrowUp')}
              onPointerUp={() => onInputKey('up', 'ArrowUp')}
              onPointerCancel={() => onInputKey('up', 'ArrowUp')}
              className="flex h-10 w-10 items-center justify-center rounded border border-[var(--av-border)] bg-[var(--av-bg)] text-[var(--av-ink)]"
            >
              <ChevronUp className="h-4 w-4" />
            </button>
            <span />
            <button
              type="button"
              aria-label="Left"
              onPointerDown={() => onInputKey('down', 'ArrowLeft')}
              onPointerUp={() => onInputKey('up', 'ArrowLeft')}
              onPointerCancel={() => onInputKey('up', 'ArrowLeft')}
              className="flex h-10 w-10 items-center justify-center rounded border border-[var(--av-border)] bg-[var(--av-bg)] text-[var(--av-ink)]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Down"
              onPointerDown={() => onInputKey('down', 'ArrowDown')}
              onPointerUp={() => onInputKey('up', 'ArrowDown')}
              onPointerCancel={() => onInputKey('up', 'ArrowDown')}
              className="flex h-10 w-10 items-center justify-center rounded border border-[var(--av-border)] bg-[var(--av-bg)] text-[var(--av-ink)]"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Right"
              onPointerDown={() => onInputKey('down', 'ArrowRight')}
              onPointerUp={() => onInputKey('up', 'ArrowRight')}
              onPointerCancel={() => onInputKey('up', 'ArrowRight')}
              className="flex h-10 w-10 items-center justify-center rounded border border-[var(--av-border)] bg-[var(--av-bg)] text-[var(--av-ink)]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            onPointerDown={() => onInputKey('down', 'Space')}
            onPointerUp={() => onInputKey('up', 'Space')}
            onPointerCancel={() => onInputKey('up', 'Space')}
            className="flex h-14 w-14 items-center justify-center rounded-full border border-[var(--av-ink)] bg-[var(--av-accent)] font-mono text-[10px] font-bold text-[var(--av-accent-ink)]"
          >
            ACT
          </button>
        </div>
      ) : null}

      {hasTriggeredAdmin ? (
        <AdminAuthModal open={adminModalOpen} onClose={onCloseAdminModal} />
      ) : null}
    </div>
  );
}
