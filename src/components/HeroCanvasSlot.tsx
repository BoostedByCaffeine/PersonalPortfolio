'use client';

import dynamic from 'next/dynamic';
import WorkbenchBootOverlay from './hero-workbench/WorkbenchBootOverlay';

const HeroWorkbench = dynamic(() => import('./hero-workbench/HeroWorkbench'), {
  ssr: false,
  loading: () => (
    <div
      aria-label="Loading interactive 3D studio workbench"
      className="w-full"
    >
      <div className="relative h-[46svh] min-h-[310px] max-h-[420px] w-full overflow-hidden bg-[#111114] md:h-[64vh] md:min-h-[490px] md:max-h-[680px]">
        <WorkbenchBootOverlay ready={false} />
      </div>
      <div className="h-[57px] border-t border-[#E4E4E7] bg-[#FAFAFA] md:hidden dark:border-[#27272A] dark:bg-[#09090B]" />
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
