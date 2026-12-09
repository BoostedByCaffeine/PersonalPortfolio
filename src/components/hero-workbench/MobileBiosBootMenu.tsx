'use client';

import { useEffect, useRef, useState } from 'react';
import { CornerUpLeft } from 'lucide-react';
import type {
  DiskGroup,
  DiskId,
  DiskManifestItem,
  WorkbenchMode,
} from './data/diskManifest';
import {
  getMobileBiosCounts,
  getMobileBiosHeaderStatus,
  getMobileBiosRowView,
  selectMobileBiosDisks,
} from '../../lib/mobileBiosMenu';

interface MobileBiosBootMenuProps {
  workDisks: readonly DiskManifestItem[];
  arcadeDisks: readonly DiskManifestItem[];
  activeDiskId: DiskId | null;
  activeDisk: DiskManifestItem | null;
  mode: WorkbenchMode;
  onSelectDisk: (diskId: DiskId) => void;
  onEjectDisk: () => void;
}

const BOOT_PULSE_MS = 420;

/**
 * Mobile-only (<768px) Compact BIOS Boot Menu positioned directly beneath the
 * CRT stage. Extends the `AV // BIOS v2.6` terminal aesthetic with segmented
 * PORTFOLIO / ARCADE tabs, tabular status readout, hairline-divided vertical
 * boot rows, >=44px tap targets, and zero horizontal overflow on 360px-430px.
 */
export default function MobileBiosBootMenu({
  workDisks,
  arcadeDisks,
  activeDiskId,
  activeDisk,
  mode,
  onSelectDisk,
  onEjectDisk,
}: MobileBiosBootMenuProps) {
  const [selectedTab, setSelectedTab] = useState<DiskGroup>('work');
  const [bootingDiskId, setBootingDiskId] = useState<DiskId | null>(null);
  const bootTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (bootTimerRef.current !== null) {
        window.clearTimeout(bootTimerRef.current);
      }
    };
  }, []);

  const counts = getMobileBiosCounts(workDisks, arcadeDisks);
  const visibleDisks = selectMobileBiosDisks(
    selectedTab,
    workDisks,
    arcadeDisks,
  );
  const headerStatus = getMobileBiosHeaderStatus(mode, bootingDiskId);

  const handleRowClick = (disk: DiskManifestItem) => {
    const isAlreadyRunning = activeDiskId === disk.id && mode === 'PLAYING';
    if (!isAlreadyRunning) {
      setBootingDiskId(disk.id);
      if (bootTimerRef.current !== null) {
        window.clearTimeout(bootTimerRef.current);
      }
      bootTimerRef.current = window.setTimeout(() => {
        setBootingDiskId(null);
      }, BOOT_PULSE_MS);
    } else {
      setBootingDiskId(null);
    }
    onSelectDisk(disk.id);
  };

  return (
    <section
      aria-label="BIOS boot directory"
      data-testid="mobile-bios-boot-menu"
      className="w-full overflow-x-clip border-t border-b border-[#E4E4E7] bg-[#F6F5F2] text-[#18181B] transition-colors duration-200 dark:border-[#27272A] dark:bg-[#0F0F11] dark:text-[#FAFAFA] md:hidden"
    >
      {/* Terminal identity strip visually extending AV // BIOS v2.6 from the CRT above */}
      <div className="flex items-center justify-between gap-2 border-b border-[#E4E4E7] px-3.5 py-2 dark:border-[#27272A]">
        <p className="min-w-0 truncate font-mono text-[10px] tracking-[0.04em] text-[#52525B] dark:text-[#A1A1AA]">
          AV // BIOS v2.6 · BOOT MENU
        </p>
        <div className="flex shrink-0 items-center gap-2">
          {mode === 'PLAYING' && activeDisk ? (
            <button
              type="button"
              onClick={onEjectDisk}
              aria-label={`Eject ${activeDisk.shortLabel}`}
              data-testid="mobile-bios-eject"
              className="inline-flex min-h-[28px] cursor-pointer items-center gap-1 rounded-sm border border-[#18181B]/25 bg-white px-2 font-mono text-[10px] text-[#09090B] transition-colors hover:border-[#09090B] dark:border-[#3F3F46] dark:bg-[#18181B] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
            >
              <CornerUpLeft className="h-3 w-3" strokeWidth={1.6} aria-hidden="true" />
              <span>EJECT</span>
            </button>
          ) : null}

          <span
            data-testid="mobile-bios-status"
            className="inline-flex items-center gap-1.5 font-mono text-[10px] font-medium tabular-nums tracking-[0.06em] text-[#18181B] dark:text-[#E4E4E7]"
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${
                headerStatus === 'BOOTING'
                  ? 'bg-[#09090B] dark:bg-[#FAFAFA]'
                  : 'bg-[#71717A] dark:bg-[#A1A1AA]'
              }`}
            />
            <span>{headerStatus}</span>
          </span>
        </div>
      </div>

      {/* Top Control Bar: segmented PORTFOLIO [04] / ARCADE [07] filter tabs */}
      <div className="flex items-stretch justify-between border-b border-[#E4E4E7] bg-white/80 dark:border-[#27272A] dark:bg-[#141417]">
        <div
          role="tablist"
          aria-label="Disk directory category"
          className="grid w-full grid-cols-2 divide-x divide-[#E4E4E7] dark:divide-[#27272A]"
        >
          <button
            type="button"
            role="tab"
            id="mobile-bios-tab-work"
            aria-selected={selectedTab === 'work'}
            aria-controls="mobile-bios-panel"
            data-testid="mobile-bios-tab-work"
            onClick={() => setSelectedTab('work')}
            className={`flex min-h-[44px] cursor-pointer items-center justify-center px-3 font-mono text-[11px] font-medium tabular-nums tracking-[0.04em] transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
              selectedTab === 'work'
                ? 'bg-[#09090B] text-white dark:bg-[#FAFAFA] dark:text-[#09090B]'
                : 'bg-transparent text-[#52525B] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]'
            }`}
          >
            {counts.workLabel}
          </button>

          <button
            type="button"
            role="tab"
            id="mobile-bios-tab-arcade"
            aria-selected={selectedTab === 'arcade'}
            aria-controls="mobile-bios-panel"
            data-testid="mobile-bios-tab-arcade"
            onClick={() => setSelectedTab('arcade')}
            className={`flex min-h-[44px] cursor-pointer items-center justify-center px-3 font-mono text-[11px] font-medium tabular-nums tracking-[0.04em] transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
              selectedTab === 'arcade'
                ? 'bg-[#09090B] text-white dark:bg-[#FAFAFA] dark:text-[#09090B]'
                : 'bg-transparent text-[#52525B] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]'
            }`}
          >
            {counts.arcadeLabel}
          </button>
        </div>
      </div>

      {/* Vertical Boot Directory List separated by crisp 1px hairlines */}
      <ul
        id="mobile-bios-panel"
        role="tabpanel"
        aria-labelledby={
          selectedTab === 'work'
            ? 'mobile-bios-tab-work'
            : 'mobile-bios-tab-arcade'
        }
        data-testid="mobile-bios-list"
        className="divide-y divide-[#E4E4E7] dark:divide-[#27272A]"
      >
        {visibleDisks.map((disk, index) => {
          const row = getMobileBiosRowView(
            index,
            disk.id,
            activeDiskId,
            mode,
            bootingDiskId,
          );

          return (
            <li key={disk.id} className="min-w-0">
              <button
                type="button"
                onClick={() => handleRowClick(disk)}
                aria-pressed={row.isRunning}
                aria-label={
                  row.isRunning
                    ? `Eject ${disk.shortLabel} (${disk.fileName})`
                    : `Boot ${disk.shortLabel} (${disk.fileName})`
                }
                data-testid={`mobile-bios-row-${disk.id}`}
                data-bios-active={row.isRunning ? 'true' : 'false'}
                className={`group flex min-h-[54px] w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
                  row.isRunning
                    ? 'border-l-2 border-l-[#09090B] bg-white dark:border-l-[#FAFAFA] dark:bg-[#18181B]'
                    : row.isBooting
                      ? 'border-l-2 border-l-[#71717A] bg-white/80 dark:border-l-[#A1A1AA] dark:bg-[#16161A]'
                      : 'border-l-2 border-l-transparent bg-transparent hover:bg-white/75 dark:hover:bg-[#141418]'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-baseline gap-2.5">
                  <span
                    className={`shrink-0 font-mono text-[11px] tabular-nums ${
                      row.isRunning
                        ? 'font-semibold text-[#09090B] dark:text-[#FAFAFA]'
                        : 'text-[#71717A] dark:text-[#71717A]'
                    }`}
                  >
                    {row.indexLabel}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-baseline gap-2">
                      <span className="truncate font-mono text-xs font-semibold tracking-[-0.01em] text-[#09090B] dark:text-[#FAFAFA]">
                        {disk.fileName}
                      </span>
                      <span className="hidden shrink-0 truncate font-sans text-[11px] text-[#71717A] dark:text-[#A1A1AA] min-[390px]:inline">
                        {disk.shortLabel}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] leading-snug text-[#52525B] dark:text-[#A1A1AA]">
                      {disk.description}
                    </p>
                  </div>
                </div>

                {/* Right-aligned monochrome action state */}
                <span
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-sm border px-2 py-1 font-mono text-[10px] font-medium tabular-nums tracking-[0.03em] transition-colors ${
                    row.isRunning
                      ? 'border-[#09090B] bg-[#09090B] text-white dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B]'
                      : row.isBooting
                        ? 'border-[#52525B] bg-transparent text-[#09090B] dark:border-[#A1A1AA] dark:text-[#FAFAFA]'
                        : 'border-[#E4E4E7] bg-white text-[#52525B] group-hover:border-[#18181B] group-hover:text-[#09090B] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#A1A1AA] dark:group-hover:border-[#FAFAFA] dark:group-hover:text-[#FAFAFA]'
                  }`}
                >
                  {row.isRunning ? (
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-white dark:bg-[#09090B]"
                    />
                  ) : null}
                  <span>{row.actionLabel}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
