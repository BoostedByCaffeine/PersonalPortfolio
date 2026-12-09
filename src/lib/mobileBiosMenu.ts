import type {
  DiskGroup,
  DiskId,
  DiskManifestItem,
  WorkbenchMode,
} from '../components/hero-workbench/data/diskManifest';

export type MobileBiosStatus = 'READY' | 'BOOTING';

export const DEFAULT_MOBILE_BIOS_TAB: DiskGroup = 'arcade';

export interface CrtViewportRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface MobileBiosTabCounts {
  work: number;
  arcade: number;
  workLabel: string;
  arcadeLabel: string;
}

export interface MobileBiosRowView {
  indexLabel: string;
  isRunning: boolean;
  isBooting: boolean;
  actionLabel: '[BOOT]' | 'BOOTING...' | '> RUNNING';
}

/**
 * Formats a two-digit zero-padded BIOS directory count or row index (e.g. "04", "07").
 */
export function formatBiosTwoDigit(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  return String(safe).padStart(2, '0');
}

/**
 * Computes exact live counts and compact in-CRT tab labels from the disk manifest lists.
 */
export function getMobileBiosCounts(
  workDisks: readonly DiskManifestItem[],
  arcadeDisks: readonly DiskManifestItem[],
): MobileBiosTabCounts {
  const work = workDisks.length;
  const arcade = arcadeDisks.length;
  return {
    work,
    arcade,
    workLabel: `[WORK ${formatBiosTwoDigit(work)}]`,
    arcadeLabel: `[ARCADE ${formatBiosTwoDigit(arcade)}]`,
  };
}

/**
 * Returns the active group's disk list for the in-CRT Mobile BIOS Boot Menu.
 */
export function selectMobileBiosDisks(
  tab: DiskGroup,
  workDisks: readonly DiskManifestItem[],
  arcadeDisks: readonly DiskManifestItem[],
): readonly DiskManifestItem[] {
  return tab === 'work' ? workDisks : arcadeDisks;
}

/**
 * Computes the tabular BIOS header status readout.
 */
export function getMobileBiosHeaderStatus(
  mode: WorkbenchMode,
  bootingDiskId: DiskId | null,
): MobileBiosStatus {
  if (mode === 'INSERTING' || bootingDiskId !== null) {
    return 'BOOTING';
  }
  return 'READY';
}

/**
 * Computes deterministic visual state and action text for a single BIOS directory row.
 */
export function getMobileBiosRowView(
  rowIndex: number,
  diskId: DiskId,
  activeDiskId: DiskId | null,
  mode: WorkbenchMode,
  bootingDiskId: DiskId | null,
): MobileBiosRowView {
  const isBooting =
    bootingDiskId === diskId || (mode === 'INSERTING' && activeDiskId === diskId);
  const isRunning =
    !isBooting && mode === 'PLAYING' && activeDiskId === diskId;

  return {
    indexLabel: formatBiosTwoDigit(rowIndex + 1),
    isRunning,
    isBooting,
    actionLabel: isBooting
      ? 'BOOTING...'
      : isRunning
        ? '> RUNNING'
        : '[BOOT]',
  };
}

/**
 * Clamps a 3D-projected CRT glass rectangle safely inside the WebGL container bounds
 * with a crisp inner bezel recess so the in-CRT overlay never bleeds onto the outer casing.
 */
export function clampCrtViewportRect(
  raw: CrtViewportRect | null,
  containerWidth: number,
  containerHeight: number,
  insetPx = 2,
): CrtViewportRect | null {
  if (
    !raw ||
    !Number.isFinite(raw.left) ||
    !Number.isFinite(raw.top) ||
    !Number.isFinite(raw.width) ||
    !Number.isFinite(raw.height) ||
    !Number.isFinite(containerWidth) ||
    !Number.isFinite(containerHeight) ||
    containerWidth <= 0 ||
    containerHeight <= 0
  ) {
    return null;
  }

  const safeInset = Math.max(0, insetPx);
  const minLeft = Math.max(0, Math.round(raw.left + safeInset));
  const minTop = Math.max(0, Math.round(raw.top + safeInset));
  const maxRight = Math.min(
    Math.round(containerWidth),
    Math.round(raw.left + raw.width - safeInset),
  );
  const maxBottom = Math.min(
    Math.round(containerHeight),
    Math.round(raw.top + raw.height - safeInset),
  );

  const width = maxRight - minLeft;
  const height = maxBottom - minTop;
  if (width < 120 || height < 90) {
    return null;
  }

  return {
    left: minLeft,
    top: minTop,
    width,
    height,
  };
}
