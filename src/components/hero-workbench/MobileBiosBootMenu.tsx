'use client';

import { useState } from 'react';
import type {
  DiskGroup,
  DiskId,
  DiskManifestItem,
  WorkbenchMode,
} from './data/diskManifest';
import {
  DEFAULT_MOBILE_BIOS_TAB,
  getMobileBiosCounts,
  getMobileBiosRowView,
  selectMobileBiosDisks,
  type CrtViewportRect,
} from '../../lib/mobileBiosMenu';

interface MobileBiosBootMenuProps {
  workDisks: readonly DiskManifestItem[];
  arcadeDisks: readonly DiskManifestItem[];
  activeDiskId: DiskId | null;
  mode: WorkbenchMode;
  crtRect: CrtViewportRect | null;
  onSelectDisk: (diskId: DiskId) => void;
}

/**
 * Mobile-only (<768px) In-CRT BIOS Boot Menu anchored strictly inside the
 * projected 3D monitor glass rectangle whenever the workbench is in IDLE state.
 * Matches the dark CRT phosphor surface with subtle scanlines/vignette,
 * zero backdrop-blur over WebGL, Arcade-first segmented tabs, and >=40px tap rows.
 */
export default function MobileBiosBootMenu({
  workDisks,
  arcadeDisks,
  activeDiskId,
  mode,
  crtRect,
  onSelectDisk,
}: MobileBiosBootMenuProps) {
  const [selectedTab, setSelectedTab] = useState<DiskGroup>(
    DEFAULT_MOBILE_BIOS_TAB,
  );

  if (mode !== 'IDLE') {
    return null;
  }

  const counts = getMobileBiosCounts(workDisks, arcadeDisks);
  const visibleDisks = selectMobileBiosDisks(
    selectedTab,
    workDisks,
    arcadeDisks,
  );

  const positioningStyle = crtRect
    ? {
        left: `${crtRect.left}px`,
        top: `${crtRect.top}px`,
        width: `${crtRect.width}px`,
        height: `${crtRect.height}px`,
      }
    : undefined;

  return (
    <div
      role="region"
      aria-label="In-CRT BIOS boot directory"
      data-testid="mobile-bios-boot-menu"
      data-crt-aligned={crtRect ? 'projected' : 'fallback'}
      style={positioningStyle}
      className={`pointer-events-auto absolute z-10 flex flex-col overflow-hidden border border-[#2A2A30] bg-[#0A0B0D] text-[#F4F4F5] shadow-[inset_0_0_26px_rgba(0,0,0,0.92)] md:hidden ${
        crtRect ? '' : 'inset-x-[6%] top-[13%] bottom-[13%]'
      }`}
    >
      {/* Ultra-subtle CRT scanline sheen (pure CSS gradient, zero backdrop-filter) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 opacity-45"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(255,255,255,0.035) 0px, rgba(255,255,255,0.035) 1px, transparent 1px, transparent 3px)',
        }}
      />

      {/* Top In-CRT BIOS Bar: AV // BIOS v2.6 + compact segmented [ARCADE 07] / [WORK 04] */}
      <div className="relative z-10 flex shrink-0 items-center justify-between gap-1.5 border-b border-[#27272A] bg-[#0E1014] px-2.5 py-1.5">
        <p className="min-w-0 truncate font-mono text-[10px] font-medium tracking-[0.04em] text-[#D4D4D8]">
          AV // BIOS v2.6
        </p>

        <div
          role="tablist"
          aria-label="Disk directory category"
          className="flex shrink-0 items-center gap-1"
        >
          <button
            type="button"
            role="tab"
            id="mobile-bios-tab-arcade"
            aria-selected={selectedTab === 'arcade'}
            aria-controls="mobile-bios-panel"
            data-testid="mobile-bios-tab-arcade"
            onClick={() => setSelectedTab('arcade')}
            className={`inline-flex h-6 cursor-pointer items-center rounded-[2px] border px-1.5 font-mono text-[9.5px] font-medium tabular-nums tracking-[0.03em] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#FAFAFA] ${
              selectedTab === 'arcade'
                ? 'border-[#FAFAFA] bg-[#FAFAFA] text-[#09090B]'
                : 'border-[#2E2E35] bg-[#131419] text-[#A1A1AA] hover:border-[#71717A] hover:text-[#FAFAFA]'
            }`}
          >
            {counts.arcadeLabel}
          </button>

          <button
            type="button"
            role="tab"
            id="mobile-bios-tab-work"
            aria-selected={selectedTab === 'work'}
            aria-controls="mobile-bios-panel"
            data-testid="mobile-bios-tab-work"
            onClick={() => setSelectedTab('work')}
            className={`inline-flex h-6 cursor-pointer items-center rounded-[2px] border px-1.5 font-mono text-[9.5px] font-medium tabular-nums tracking-[0.03em] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#FAFAFA] ${
              selectedTab === 'work'
                ? 'border-[#FAFAFA] bg-[#FAFAFA] text-[#09090B]'
                : 'border-[#2E2E35] bg-[#131419] text-[#A1A1AA] hover:border-[#71717A] hover:text-[#FAFAFA]'
            }`}
          >
            {counts.workLabel}
          </button>
        </div>
      </div>

      {/* Touch-scrollable disk directory strictly inside the CRT glass */}
      <ul
        id="mobile-bios-panel"
        role="tabpanel"
        aria-labelledby={
          selectedTab === 'arcade'
            ? 'mobile-bios-tab-arcade'
            : 'mobile-bios-tab-work'
        }
        data-testid="mobile-bios-list"
        className="relative z-10 flex-1 divide-y divide-[#232329] overflow-y-auto overscroll-contain px-1"
      >
        {visibleDisks.map((disk, index) => {
          const row = getMobileBiosRowView(
            index,
            disk.id,
            activeDiskId,
            mode,
            null,
          );

          return (
            <li key={disk.id} className="min-w-0">
              <button
                type="button"
                onClick={() => onSelectDisk(disk.id)}
                aria-label={`Boot ${disk.shortLabel} (${disk.fileName})`}
                data-testid={`mobile-bios-row-${disk.id}`}
                className="group flex min-h-[42px] w-full cursor-pointer items-center justify-between gap-2 px-2 py-1.5 text-left transition-colors duration-150 hover:bg-[#16181E] active:bg-[#1E2028] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#FAFAFA]"
              >
                <div className="flex min-w-0 flex-1 items-baseline gap-2">
                  <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#71717A]">
                    {row.indexLabel}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono text-[11px] font-medium tracking-[-0.01em] text-[#F4F4F5]">
                      {disk.fileName}
                    </p>
                    <p className="truncate text-[10px] leading-tight text-[#8E8E98]">
                      {disk.shortLabel} · {disk.description}
                    </p>
                  </div>
                </div>

                <span className="inline-flex shrink-0 items-center rounded-[2px] border border-[#3F3F46] bg-[#121318] px-1.5 py-0.5 font-mono text-[9.5px] font-medium tabular-nums tracking-[0.03em] text-[#E4E4E7] transition-colors group-hover:border-[#FAFAFA] group-hover:bg-[#FAFAFA] group-hover:text-[#09090B]">
                  {row.actionLabel}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
