export type DiskAvailabilityState = 'active' | 'locked' | 'hidden';

export type WorkbenchDiskGroup = 'work' | 'arcade';

export type WorkbenchDiskId =
  | 'bloomhub-pos'
  | 'kuryentipid'
  | 'lilo-garden'
  | 'klasik-3d'
  | 'aseet-view'
  | 'brewing-bad'
  | 'super-tonio'
  | 'faith-87'
  | 't-rex'
  | 'snake'
  | 'swarm'
  | 'maze'
  | 'tank90';

export const WORK_DISK_IDS: readonly WorkbenchDiskId[] = [
  'bloomhub-pos',
  'kuryentipid',
  'lilo-garden',
  'klasik-3d',
  'aseet-view',
  'brewing-bad',
] as const;

export const ARCADE_DISK_IDS: readonly WorkbenchDiskId[] = [
  'super-tonio',
  'faith-87',
  't-rex',
  'snake',
  'swarm',
  'maze',
  'tank90',
] as const;

export const ALL_WORKBENCH_DISK_IDS: readonly WorkbenchDiskId[] = [
  ...WORK_DISK_IDS,
  ...ARCADE_DISK_IDS,
] as const;

const VALID_DISK_ID_SET: ReadonlySet<string> = new Set(ALL_WORKBENCH_DISK_IDS);
const WORK_DISK_ID_SET: ReadonlySet<string> = new Set(WORK_DISK_IDS);
const VALID_AVAILABILITY_STATES: ReadonlySet<string> = new Set([
  'active',
  'locked',
  'hidden',
]);

export interface DiskOverrideConfig {
  status: DiskAvailabilityState;
  statusLabel?: string;
}

export interface CmsWorkbenchConfig {
  workDisksEnabled: boolean;
  arcadeDisksEnabled: boolean;
  defaultBootDiskId: WorkbenchDiskId;
  diskOverrides: Partial<Record<WorkbenchDiskId, DiskOverrideConfig>>;
}

export const DEFAULT_WORKBENCH_CONFIG: CmsWorkbenchConfig = {
  workDisksEnabled: true,
  arcadeDisksEnabled: true,
  defaultBootDiskId: 'super-tonio',
  diskOverrides: {},
};

export function isValidWorkbenchDiskId(
  value: unknown,
): value is WorkbenchDiskId {
  return typeof value === 'string' && VALID_DISK_ID_SET.has(value);
}

export function isWorkDiskId(id: string): boolean {
  return WORK_DISK_ID_SET.has(id);
}

export function isDiskAvailabilityState(
  value: unknown,
): value is DiskAvailabilityState {
  return typeof value === 'string' && VALID_AVAILABILITY_STATES.has(value);
}

export function mergeWorkbenchConfig(
  raw: unknown,
  fallback: CmsWorkbenchConfig = DEFAULT_WORKBENCH_CONFIG,
): CmsWorkbenchConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ...fallback,
      diskOverrides: { ...fallback.diskOverrides },
    };
  }

  const rec = raw as Record<string, unknown>;
  const workDisksEnabled =
    typeof rec.workDisksEnabled === 'boolean'
      ? rec.workDisksEnabled
      : fallback.workDisksEnabled;
  const arcadeDisksEnabled =
    typeof rec.arcadeDisksEnabled === 'boolean'
      ? rec.arcadeDisksEnabled
      : fallback.arcadeDisksEnabled;
  const defaultBootDiskId = isValidWorkbenchDiskId(rec.defaultBootDiskId)
    ? rec.defaultBootDiskId
    : fallback.defaultBootDiskId;

  const diskOverrides: Partial<Record<WorkbenchDiskId, DiskOverrideConfig>> = {};
  if (
    rec.diskOverrides &&
    typeof rec.diskOverrides === 'object' &&
    !Array.isArray(rec.diskOverrides)
  ) {
    const rawOverrides = rec.diskOverrides as Record<string, unknown>;
    for (const [id, entry] of Object.entries(rawOverrides)) {
      if (!isValidWorkbenchDiskId(id) || !entry || typeof entry !== 'object') {
        continue;
      }
      const entryRec = entry as Record<string, unknown>;
      const status: DiskAvailabilityState = isDiskAvailabilityState(
        entryRec.status,
      )
        ? entryRec.status
        : 'active';
      const rawLabel =
        typeof entryRec.statusLabel === 'string'
          ? entryRec.statusLabel.trim().slice(0, 48)
          : '';
      if (status !== 'active' || rawLabel.length > 0) {
        diskOverrides[id] = rawLabel
          ? { status, statusLabel: rawLabel }
          : { status };
      }
    }
  } else {
    Object.assign(diskOverrides, fallback.diskOverrides);
  }

  return {
    workDisksEnabled,
    arcadeDisksEnabled,
    defaultBootDiskId,
    diskOverrides,
  };
}

export interface EffectiveDiskResolution {
  status: DiskAvailabilityState;
  statusLabel: string;
}

/**
 * Resolves the effective runtime availability of a single disk, factoring in
 * master group toggles (workDisksEnabled / arcadeDisksEnabled) and per-disk overrides.
 */
export function resolveEffectiveDiskStatus(
  diskId: string,
  group: WorkbenchDiskGroup,
  config: CmsWorkbenchConfig = DEFAULT_WORKBENCH_CONFIG,
): EffectiveDiskResolution {
  if (group === 'work' && !config.workDisksEnabled) {
    return { status: 'hidden', statusLabel: 'ARCADE-ONLY MODE' };
  }
  if (group === 'arcade' && !config.arcadeDisksEnabled) {
    return { status: 'hidden', statusLabel: 'DISABLED' };
  }

  const override = isValidWorkbenchDiskId(diskId)
    ? config.diskOverrides[diskId]
    : undefined;
  const status: DiskAvailabilityState = override?.status ?? 'active';
  const statusLabel =
    override?.statusLabel?.trim() ||
    (status === 'locked' ? 'MAINTENANCE / WIP' : '');

  return { status, statusLabel };
}

/**
 * Filters a list of disk manifest items down to those visible on the desk and BIOS
 * (both 'active' and 'locked' remain visible; 'hidden' and disabled groups are excluded).
 */
export function getVisibleDisksForGroup<
  T extends { id: string; group: WorkbenchDiskGroup },
>(
  disks: readonly T[],
  group: WorkbenchDiskGroup,
  config: CmsWorkbenchConfig = DEFAULT_WORKBENCH_CONFIG,
): T[] {
  return disks.filter((disk) => {
    if (disk.group !== group) return false;
    return resolveEffectiveDiskStatus(disk.id, disk.group, config).status !== 'hidden';
  });
}

/**
 * Returns true strictly when a disk is visible AND bootable ('active').
 */
export function isDiskBootable(
  diskId: string,
  group: WorkbenchDiskGroup,
  config: CmsWorkbenchConfig = DEFAULT_WORKBENCH_CONFIG,
): boolean {
  return resolveEffectiveDiskStatus(diskId, group, config).status === 'active';
}

/**
 * Resolves the default featured disk to boot when clicking the idle CRT screen.
 * Falls back cleanly to the first active arcade disk, then first active work disk,
 * or null if all disks are hidden/locked.
 */
export function resolveDefaultBootDisk(
  config: CmsWorkbenchConfig = DEFAULT_WORKBENCH_CONFIG,
): WorkbenchDiskId | null {
  const preferred = config.defaultBootDiskId;
  const preferredGroup: WorkbenchDiskGroup = isWorkDiskId(preferred)
    ? 'work'
    : 'arcade';

  if (isDiskBootable(preferred, preferredGroup, config)) {
    return preferred;
  }

  for (const id of ARCADE_DISK_IDS) {
    if (isDiskBootable(id, 'arcade', config)) return id;
  }
  for (const id of WORK_DISK_IDS) {
    if (isDiskBootable(id, 'work', config)) return id;
  }
  return null;
}
