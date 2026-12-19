import type {
  DiskGroup,
  DiskId,
  DiskManifestItem,
  WorkbenchMode,
} from '../components/hero-workbench/data/diskManifest';

export type MobileBiosStatus = 'READY' | 'BOOTING';

export const DEFAULT_MOBILE_BIOS_TAB: DiskGroup = 'arcade';
export const MOBILE_BIOS_ROWS_PER_PAGE = 4;

export interface CanvasHitRect {
  x: number;
  y: number;
  w: number;
  h: number;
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

export interface MobileBiosPageSlice {
  tab: DiskGroup;
  pageIndex: number;
  totalPages: number;
  startIndex: number;
  disks: readonly DiskManifestItem[];
  hasPrev: boolean;
  hasNext: boolean;
  pageReadout: string;
}

export interface MobileBiosCanvasRowBox {
  disk: DiskManifestItem;
  globalIndex: number;
  indexLabel: string;
  rect: CanvasHitRect;
}

export interface MobileBiosCanvasLayout {
  showWorkTab: boolean;
  showArcadeTab: boolean;
  workTabRect: CanvasHitRect;
  arcadeTabRect: CanvasHitRect;
  rows: readonly MobileBiosCanvasRowBox[];
  prevRect: CanvasHitRect;
  nextRect: CanvasHitRect;
  slice: MobileBiosPageSlice;
}

export type MobileBiosHitTarget =
  | { kind: 'tab'; tab: DiskGroup }
  | { kind: 'disk'; diskId: DiskId; rowIndex: number }
  | { kind: 'prev' }
  | { kind: 'next' };

export const MOBILE_BIOS_WORK_TAB_RECT: CanvasHitRect = {
  x: 334,
  y: 26,
  w: 128,
  h: 42,
};

export const MOBILE_BIOS_ARCADE_TAB_RECT: CanvasHitRect = {
  x: 468,
  y: 26,
  w: 142,
  h: 42,
};

export const MOBILE_BIOS_PREV_RECT: CanvasHitRect = {
  x: 30,
  y: 404,
  w: 158,
  h: 44,
};

export const MOBILE_BIOS_NEXT_RECT: CanvasHitRect = {
  x: 452,
  y: 404,
  w: 158,
  h: 44,
};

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
 * Returns the active group's disk list for the native in-CRT Mobile BIOS menu.
 */
export function selectMobileBiosDisks(
  tab: DiskGroup,
  workDisks: readonly DiskManifestItem[],
  arcadeDisks: readonly DiskManifestItem[],
): readonly DiskManifestItem[] {
  return tab === 'work' ? workDisks : arcadeDisks;
}

/**
 * Computes a clamped page slice of 4 spacious rows for native CRT canvas rendering.
 */
export function getMobileBiosPageSlice(
  tab: DiskGroup,
  requestedPageIndex: number,
  workDisks: readonly DiskManifestItem[],
  arcadeDisks: readonly DiskManifestItem[],
  rowsPerPage = MOBILE_BIOS_ROWS_PER_PAGE,
): MobileBiosPageSlice {
  const all = selectMobileBiosDisks(tab, workDisks, arcadeDisks);
  const safeRows = Math.max(1, Math.floor(rowsPerPage));
  const totalPages = Math.max(1, Math.ceil(all.length / safeRows));
  const clampedPage = Number.isFinite(requestedPageIndex)
    ? Math.max(0, Math.min(totalPages - 1, Math.floor(requestedPageIndex)))
    : 0;
  const startIndex = clampedPage * safeRows;
  const disks = all.slice(startIndex, startIndex + safeRows);

  return {
    tab,
    pageIndex: clampedPage,
    totalPages,
    startIndex,
    disks,
    hasPrev: clampedPage > 0,
    hasNext: clampedPage < totalPages - 1,
    pageReadout: `PAGE ${clampedPage + 1}/${totalPages}`,
  };
}

/**
 * Computes the complete logical 640×480 CRT canvas hitbox layout for the mobile BIOS.
 */
export function getMobileBiosCanvasLayout(
  tab: DiskGroup,
  pageIndex: number,
  workDisks: readonly DiskManifestItem[],
  arcadeDisks: readonly DiskManifestItem[],
  options?: { showWorkTab?: boolean; showArcadeTab?: boolean },
): MobileBiosCanvasLayout {
  const showWorkTab = options?.showWorkTab ?? workDisks.length > 0;
  const showArcadeTab = options?.showArcadeTab ?? arcadeDisks.length > 0;
  const effectiveTab: DiskGroup =
    tab === 'work' && !showWorkTab && showArcadeTab
      ? 'arcade'
      : tab === 'arcade' && !showArcadeTab && showWorkTab
        ? 'work'
        : tab;
  const slice = getMobileBiosPageSlice(
    effectiveTab,
    pageIndex,
    workDisks,
    arcadeDisks,
  );
  const rowStartY = 122;
  const rowHeight = 61;
  const rowStep = 67;

  const rows: MobileBiosCanvasRowBox[] = slice.disks.map((disk, idx) => ({
    disk,
    globalIndex: slice.startIndex + idx,
    indexLabel: formatBiosTwoDigit(slice.startIndex + idx + 1),
    rect: {
      x: 30,
      y: rowStartY + idx * rowStep,
      w: 580,
      h: rowHeight,
    },
  }));

  return {
    showWorkTab,
    showArcadeTab,
    workTabRect: MOBILE_BIOS_WORK_TAB_RECT,
    arcadeTabRect: MOBILE_BIOS_ARCADE_TAB_RECT,
    rows,
    prevRect: MOBILE_BIOS_PREV_RECT,
    nextRect: MOBILE_BIOS_NEXT_RECT,
    slice,
  };
}

function pointInRect(x: number, y: number, rect: CanvasHitRect): boolean {
  return (
    x >= rect.x &&
    x <= rect.x + rect.w &&
    y >= rect.y &&
    y <= rect.y + rect.h
  );
}

/**
 * Pure deterministic hit-tester mapping CRT canvas coordinates (640×480) to tabs,
 * disk rows, or pagination controls.
 */
export function hitTestMobileBiosCanvas(
  x: number,
  y: number,
  layout: MobileBiosCanvasLayout,
): MobileBiosHitTarget | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;

  if (layout.showWorkTab && pointInRect(x, y, layout.workTabRect)) {
    return { kind: 'tab', tab: 'work' };
  }
  if (layout.showArcadeTab && pointInRect(x, y, layout.arcadeTabRect)) {
    return { kind: 'tab', tab: 'arcade' };
  }

  for (let i = 0; i < layout.rows.length; i++) {
    const row = layout.rows[i];
    if (pointInRect(x, y, row.rect)) {
      return { kind: 'disk', diskId: row.disk.id, rowIndex: i };
    }
  }

  if (layout.slice.totalPages > 1) {
    if (layout.slice.hasPrev && pointInRect(x, y, layout.prevRect)) {
      return { kind: 'prev' };
    }
    if (layout.slice.hasNext && pointInRect(x, y, layout.nextRect)) {
      return { kind: 'next' };
    }
  }

  return null;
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
