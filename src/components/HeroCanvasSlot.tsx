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
      <div className="h-[53px] border-t border-b border-[#E4E4E7] bg-[#F6F5F2] md:hidden dark:border-[#27272A] dark:bg-[#0F0F11]" />
      <div className="relative h-[48svh] min-h-[340px] max-h-[440px] w-full overflow-hidden bg-[#111114] md:h-[64vh] md:min-h-[490px] md:max-h-[680px]">
        <WorkbenchBootOverlay ready={false} />
      </div>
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
