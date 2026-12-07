'use client';

import dynamic from 'next/dynamic';

const HeroWorkbench = dynamic(() => import('./hero-workbench/HeroWorkbench'), {
  ssr: false,
  loading: () => (
    <div
      aria-label="Loading interactive 3D studio workbench"
      className="w-full"
    >
      <div className="relative flex h-[50vh] min-h-[340px] max-h-[440px] w-full items-center justify-center overflow-hidden bg-[#111114] md:h-[64vh] md:min-h-[490px] md:max-h-[680px]">
        <div className="border border-[#27272A] bg-[#16161A] px-5 py-3 font-mono text-xs text-[#A1A1AA]">
          AV // BIOS v2.6 · Initializing workbench...
        </div>
      </div>
      <div className="h-[57px] border-t border-[#E4E4E7] bg-[#FAFAFA] dark:border-[#27272A] dark:bg-[#09090B]" />
    </div>
  ),
});

/**
 * Isolated full-width interactive 3D workbench slot.
 * Dynamically loads AV-WORKBENCH with ssr: false so Three.js never blocks
 * initial server HTML paint or static GitHub Pages generation.
 */
export default function HeroCanvasSlot() {
  return <HeroWorkbench />;
}
