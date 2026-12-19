import type { DiskId } from '../components/hero-workbench/data/diskManifest';
import type { ProjectItem } from '../data/projects';
import {
  isDiskBootable,
  type CmsWorkbenchConfig,
} from './workbenchConfig';

export type StudioChannelGroup = 'client-flagship' | 'hobbyist-lab';
export type StudioMonitorViewMode = 'overview' | 'specs';
export type StudioLiveStatus = 'PRODUCTION' | 'PLAYABLE' | 'LIVE TOOL';

export type StudioChannelSlug =
  | 'bloomhub'
  | 'kuryentipid'
  | 'klasik-3d'
  | 'lilos-garden'
  | 'aseet';

export interface StudioMonitorChannel {
  channelNumber: '01' | '02' | '03' | '04';
  slug: StudioChannelSlug;
  shortTitle: string;
  group: StudioChannelGroup;
  osCode: string;
  statusLabel: StudioLiveStatus;
  heroDiskId: DiskId;
  diskFileName: string;
  screenTabLabels: readonly string[];
}

export const MONITOR_ENTRY_PITCH_DEG = 9;
export const MONITOR_ENTRY_OFFSET_Y_PX = 24;
export const MONITOR_MAX_TILT_DEG = 3.5;
export const MONITOR_CHANNEL_TRANSITION_MS = 180;
export const MONITOR_SHADOW_SHIFT_X_PX = 10;
export const MONITOR_SHADOW_SHIFT_Y_PX = 5;

export const WORKBENCH_BOOT_DISK_EVENT = 'av:workbench-boot-disk';
export const STUDIO_MONITOR_SELECT_EVENT = 'av:studio-monitor-select';
export const STUDIO_MONITOR_ACTIVE_CHANNEL_EVENT =
  'av:studio-monitor-active-channel';

export interface WorkbenchBootDiskDetail {
  diskId: DiskId;
  projectSlug: StudioChannelSlug;
}

export interface StudioMonitorSelectDetail {
  slug: StudioChannelSlug;
}

export interface StudioMonitorActiveChannelDetail {
  slug: StudioChannelSlug;
  group: StudioChannelGroup;
}

export const STUDIO_MONITOR_CHANNELS: readonly StudioMonitorChannel[] = [
  {
    channelNumber: '01',
    slug: 'bloomhub',
    shortTitle: 'BloomHub',
    group: 'client-flagship',
    osCode: 'CH 01 // BLOOMHUB_PROD',
    statusLabel: 'PRODUCTION',
    heroDiskId: 'bloomhub-pos',
    diskFileName: 'BLOOMHUB_POS.DSK',
    screenTabLabels: ['Storefront', 'POS Terminal', 'Owner Analytics'],
  },
  {
    channelNumber: '02',
    slug: 'klasik-3d',
    shortTitle: 'Klasik 3D',
    group: 'hobbyist-lab',
    osCode: 'CH 02 // KLASIK_3D_V250',
    statusLabel: 'PLAYABLE',
    heroDiskId: 'klasik-3d',
    diskFileName: 'KLASIK_3D.DSK',
    screenTabLabels: [
      'Title & Miata',
      'Barista Counter',
      'Cats & Wardrobe',
      'Supply Phone',
      'Busy Street',
      '9 Sceneries',
      'Rio Favela',
    ],
  },
  {
    channelNumber: '03',
    slug: 'lilos-garden',
    shortTitle: "Lilo's Garden",
    group: 'hobbyist-lab',
    osCode: 'CH 03 // LILOS_GARDEN',
    statusLabel: 'PLAYABLE',
    heroDiskId: 'lilo-garden',
    diskFileName: 'LILO_GARDEN.DSK',
    screenTabLabels: [
      'Garden Sanctuary',
      'Cottage Interior',
      'Mobile Splash',
      'Sky Forecast',
      'Android Widgets',
    ],
  },
  {
    channelNumber: '04',
    slug: 'aseet',
    shortTitle: 'aSEEt',
    group: 'hobbyist-lab',
    osCode: 'CH 04 // ASEET_STUDIO',
    statusLabel: 'LIVE TOOL',
    heroDiskId: 'aseet-view',
    diskFileName: 'ASEET_VIEW.DSK',
    screenTabLabels: [
      'Workstation',
      'Zen Diagnostics',
      'JS Code Studio',
      'Export Pipeline',
      'GLB to Geo JS',
    ],
  },
] as const;

export const DEFAULT_STUDIO_CHANNEL_SLUG: StudioChannelSlug = 'bloomhub';

let pendingWorkbenchBootRequest: WorkbenchBootDiskDetail | null = null;

/**
 * Queues a disk boot request and dispatches WORKBENCH_BOOT_DISK_EVENT so
 * HeroWorkbench can boot the matching mini-disk even if its dynamic chunk
 * mounts slightly after the user triggers the cross-link.
 */
export function requestWorkbenchDiskBoot(
  diskId: DiskId,
  projectSlug: StudioChannelSlug,
): WorkbenchBootDiskDetail {
  const detail: WorkbenchBootDiskDetail = { diskId, projectSlug };
  pendingWorkbenchBootRequest = detail;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<WorkbenchBootDiskDetail>(WORKBENCH_BOOT_DISK_EVENT, {
        detail,
      }),
    );
  }
  return detail;
}

/**
 * Reads and clears any queued Hero CRT boot request.
 */
export function consumePendingWorkbenchBootDisk(): WorkbenchBootDiskDetail | null {
  const next = pendingWorkbenchBootRequest;
  pendingWorkbenchBootRequest = null;
  return next;
}

export function dispatchStudioMonitorSelect(slug: StudioChannelSlug): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<StudioMonitorSelectDetail>(STUDIO_MONITOR_SELECT_EVENT, {
      detail: { slug },
    }),
  );
}

export function dispatchStudioMonitorActiveChannel(
  slug: StudioChannelSlug,
  group: StudioChannelGroup,
): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<StudioMonitorActiveChannelDetail>(
      STUDIO_MONITOR_ACTIVE_CHANNEL_EVENT,
      { detail: { slug, group } },
    ),
  );
}

export function getStudioChannelBySlug(
  slug: string | null | undefined,
): StudioMonitorChannel {
  if (!slug) return STUDIO_MONITOR_CHANNELS[0];
  return (
    STUDIO_MONITOR_CHANNELS.find((channel) => channel.slug === slug) ??
    STUDIO_MONITOR_CHANNELS[0]
  );
}

export function getStudioChannelsByGroup(
  group: StudioChannelGroup,
): readonly StudioMonitorChannel[] {
  return STUDIO_MONITOR_CHANNELS.filter((channel) => channel.group === group);
}

export function cycleStudioChannel(
  currentSlug: StudioChannelSlug,
  direction: -1 | 1,
): StudioMonitorChannel {
  const total = STUDIO_MONITOR_CHANNELS.length;
  const idx = STUDIO_MONITOR_CHANNELS.findIndex((c) => c.slug === currentSlug);
  const safeIdx = idx >= 0 ? idx : 0;
  const nextIdx = (safeIdx + direction + total) % total;
  return STUDIO_MONITOR_CHANNELS[nextIdx];
}

export function toggleStudioViewMode(
  current: StudioMonitorViewMode,
): StudioMonitorViewMode {
  return current === 'overview' ? 'specs' : 'overview';
}

export function resolveChannelFromHash(
  hash: string | null | undefined,
): StudioChannelSlug | null {
  if (!hash) return null;
  const normalized = hash.trim().toLowerCase().replace(/^#/, '');
  if (normalized === 'work') return 'bloomhub';
  if (normalized === 'projects' || normalized === 'kuryentipid') {
    return 'kuryentipid';
  }
  const direct = STUDIO_MONITOR_CHANNELS.find((c) => c.slug === normalized);
  return direct ? direct.slug : null;
}

export function resolveChannelProject(
  projects: readonly ProjectItem[],
  slug: StudioChannelSlug,
): ProjectItem | null {
  return projects.find((project) => project.slug === slug) ?? null;
}

export function getStudioScreenTabLabel(
  channel: Pick<StudioMonitorChannel, 'screenTabLabels'>,
  screenIndex: number,
  fallbackTitle: string,
): string {
  const custom = channel.screenTabLabels[screenIndex];
  return custom ?? fallbackTitle;
}

export interface DynamicStudioMonitorChannel {
  channelNumber: string;
  slug: string;
  shortTitle: string;
  group: StudioChannelGroup;
  osCode: string;
  statusLabel: string;
  heroDiskId: DiskId | null;
  diskFileName: string | null;
  screenTabLabels: readonly string[];
}

const DISK_FILE_BY_ID: Partial<Record<DiskId, string>> = {
  'bloomhub-pos': 'BLOOMHUB_POS.DSK',
  kuryentipid: 'KURYENTIPID.DSK',
  'klasik-3d': 'KLASIK_3D.DSK',
  'lilo-garden': 'LILO_GARDEN.DSK',
  'aseet-view': 'ASEET_VIEW.DSK',
  'brewing-bad': 'BREWING_BAD.DSK',
};

const VALID_WORK_DISK_IDS: ReadonlySet<string> = new Set([
  'bloomhub-pos',
  'kuryentipid',
  'klasik-3d',
  'lilo-garden',
  'aseet-view',
  'brewing-bad',
]);

const DYNAMIC_SCREEN_TAB_LABELS_BY_SLUG: Record<string, readonly string[]> = {
  kuryentipid: [
    'Showcase',
    'Home',
    'Scanner',
    'Detection',
    'Estimator',
    'Add Load',
    'PH Rates',
    'True Rate',
    'Bill Split',
    'Assignments',
    'Meter Check',
  ],
};

/**
 * Dynamically maps visible Client (`major`) and Hobbyist (`hobbyist`) CMS projects
 * into ordered Studio Monitor channels, preserving bespoke channel metadata and
 * Hero CRT floppy links for known slugs while supporting newly added CMS projects.
 */
export function buildStudioMonitorChannels(
  projects: readonly ProjectItem[],
  workbenchConfig?: CmsWorkbenchConfig,
): DynamicStudioMonitorChannel[] {
  const monitorProjects = projects.filter(
    (p) => p.tier === 'major' || p.tier === 'hobbyist',
  );
  const ordered = [
    ...monitorProjects.filter((p) => p.tier === 'major'),
    ...monitorProjects.filter((p) => p.tier === 'hobbyist'),
  ];

  return ordered.map((project, idx) => {
    const channelNumber = String(idx + 1).padStart(2, '0');
    const known = STUDIO_MONITOR_CHANNELS.find((c) => c.slug === project.slug);
    const group: StudioChannelGroup =
      project.tier === 'major' ? 'client-flagship' : 'hobbyist-lab';

    let heroDiskId: DiskId | null = known ? known.heroDiskId : null;
    if (project.crtDiskId !== undefined) {
      heroDiskId =
        project.crtDiskId && VALID_WORK_DISK_IDS.has(project.crtDiskId)
          ? (project.crtDiskId as DiskId)
          : null;
    }

    // Automatically hide CRT cross-link button when Work Disks are disabled or disk is locked/hidden
    if (
      heroDiskId &&
      workbenchConfig &&
      !isDiskBootable(heroDiskId, 'work', workbenchConfig)
    ) {
      heroDiskId = null;
    }

    const diskFileName = heroDiskId
      ? (DISK_FILE_BY_ID[heroDiskId] ?? known?.diskFileName ?? null)
      : null;

    const cleanCodeSlug = project.slug
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .slice(0, 18);

    return {
      channelNumber,
      slug: project.slug,
      shortTitle: known ? (project.title.length <= 22 ? project.title : known.shortTitle) : project.title,
      group,
      osCode: known
        ? known.osCode.replace(/^CH \d+/, `CH ${channelNumber}`)
        : `CH ${channelNumber} // ${cleanCodeSlug || 'PROJECT'}`,
      statusLabel:
        project.liveStatusLabel?.toUpperCase() ??
        known?.statusLabel ??
        (group === 'client-flagship' ? 'PRODUCTION' : 'LAB BUILD'),
      heroDiskId,
      diskFileName,
      screenTabLabels:
        known?.screenTabLabels ??
        DYNAMIC_SCREEN_TAB_LABELS_BY_SLUG[project.slug] ??
        [],
    };
  });
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export interface MonitorScrollStagingPose {
  progress: number;
  rotateXDeg: number;
  translateYPx: number;
  shadowBlurPx: number;
  shadowAlpha: number;
  isSettled: boolean;
}

/**
 * Computes subtle scroll-driven 3D staging as the Studio Monitor enters from
 * the bottom of the viewport and smoothly settles upright into reading view.
 * Always flat (0deg / 0px) when prefersReducedMotion or mobile (<768px).
 */
export function computeMonitorScrollStaging(
  rectTop: number,
  rectHeight: number,
  viewportHeight: number,
  prefersReducedMotion: boolean,
  isMobile: boolean,
): MonitorScrollStagingPose {
  if (
    prefersReducedMotion ||
    isMobile ||
    !Number.isFinite(rectTop) ||
    !Number.isFinite(rectHeight) ||
    !Number.isFinite(viewportHeight) ||
    viewportHeight <= 0
  ) {
    return {
      progress: 1,
      rotateXDeg: 0,
      translateYPx: 0,
      shadowBlurPx: 36,
      shadowAlpha: 0.22,
      isSettled: true,
    };
  }

  const startTop = viewportHeight * 0.96;
  const endTop = Math.max(88, viewportHeight * 0.24);
  const span = Math.max(120, startTop - endTop);
  const raw = clamp((startTop - rectTop) / span, 0, 1);
  // Smooth cubic ease-out: decisive pitch settle without lingering tilt while reading
  const eased = 1 - Math.pow(1 - raw, 3);
  const isSettled = eased >= 0.985;
  const remaining = isSettled ? 0 : 1 - eased;

  return {
    progress: isSettled ? 1 : eased,
    rotateXDeg: Number((MONITOR_ENTRY_PITCH_DEG * remaining).toFixed(3)),
    translateYPx: Number((MONITOR_ENTRY_OFFSET_Y_PX * remaining).toFixed(2)),
    shadowBlurPx: Number((36 + 18 * remaining).toFixed(1)),
    shadowAlpha: Number((0.22 - 0.08 * remaining).toFixed(3)),
    isSettled,
  };
}

export interface MonitorPointerTiltPose {
  rotateXDeg: number;
  rotateYDeg: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
}

/**
 * Clamps desktop pointer-driven micro-tilt strictly within ±3.5deg once settled,
 * paired with a subtle ambient floor-shadow counterweight shift.
 */
export function computeMonitorPointerTilt(
  normX: number,
  normY: number,
  settleProgress: number,
  prefersReducedMotion: boolean,
  isMobile: boolean,
): MonitorPointerTiltPose {
  if (
    prefersReducedMotion ||
    isMobile ||
    !Number.isFinite(normX) ||
    !Number.isFinite(normY) ||
    !Number.isFinite(settleProgress) ||
    settleProgress < 0.8
  ) {
    return {
      rotateXDeg: 0,
      rotateYDeg: 0,
      shadowOffsetX: 0,
      shadowOffsetY: 0,
    };
  }

  const cx = clamp(normX, -1, 1);
  const cy = clamp(normY, -1, 1);
  const ramp = clamp((settleProgress - 0.8) / 0.2, 0, 1);

  return {
    rotateXDeg: Number((-cy * MONITOR_MAX_TILT_DEG * ramp).toFixed(3)),
    rotateYDeg: Number((cx * MONITOR_MAX_TILT_DEG * ramp).toFixed(3)),
    shadowOffsetX: Number((-cx * MONITOR_SHADOW_SHIFT_X_PX * ramp).toFixed(2)),
    shadowOffsetY: Number((-cy * MONITOR_SHADOW_SHIFT_Y_PX * ramp).toFixed(2)),
  };
}

/**
 * Formats archival contact-sheet slide indices for Design & Editorial (TABLE 03):
 * e.g. "01" -> "FRAME 01A", "05" -> "FRAME 05A".
 */
export function formatContactSheetFrameCode(
  indexLabel: string | number,
): string {
  const numeric =
    typeof indexLabel === 'number'
      ? indexLabel
      : Number.parseInt(String(indexLabel).replace(/\D+/g, ''), 10);
  const safeNum = Number.isFinite(numeric) && numeric > 0 ? numeric : 1;
  return `FRAME ${String(safeNum).padStart(2, '0')}A`;
}
