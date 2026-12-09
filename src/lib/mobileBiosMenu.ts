import type {
  DiskGroup,
  DiskId,
  DiskManifestItem,
  WorkbenchMode,
} from '../components/hero-workbench/data/diskManifest';

export type MobileBiosStatus = 'READY' | 'BOOTING';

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
 * Computes exact live counts and segmented tab labels from the disk manifest lists.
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
    workLabel: `PORTFOLIO [${formatBiosTwoDigit(work)}]`,
    arcadeLabel: `ARCADE [${formatBiosTwoDigit(arcade)}]`,
  };
}

/**
 * Returns the active group's disk list for the Compact BIOS Boot Menu.
 */
export function selectMobileBiosDisks(
  tab: DiskGroup,
  workDisks: readonly DiskManifestItem[],
  arcadeDisks: readonly DiskManifestItem[],
): readonly DiskManifestItem[] {
  return tab === 'work' ? workDisks : arcadeDisks;
}

/**
 * Computes the right-aligned tabular BIOS header status readout.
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
