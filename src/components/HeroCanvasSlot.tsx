'use client';

import dynamic from 'next/dynamic';

const HeroThreeScene = dynamic(() => import('./HeroThreeScene'), {
  ssr: false,
  loading: () => (
    <div className="relative h-full w-full overflow-hidden architectural-dot-grid">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
      >
        <div className="absolute inset-x-0 top-1/2 h-px bg-[#E4E4E7]/65 dark:bg-[#27272A]/70" />
        <div className="absolute inset-y-0 right-[26%] hidden w-px bg-[#E4E4E7]/65 dark:bg-[#27272A]/70 lg:block" />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#FAFAFA] via-[#FAFAFA]/60 to-transparent dark:from-[#09090B] dark:via-[#09090B]/60"
      />
    </div>
  ),
});

/**
 * Isolated full-bleed hero background slot.
 * Dynamically loads the interactive monochrome Three.js architectural sculpture
 * with ssr: false so Three.js does not block initial HTML/CSS paint.
 */
export default function HeroCanvasSlot({ modelUrl }: { modelUrl?: string } = {}) {
  return (
    <div className="absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
      <HeroThreeScene modelUrl={modelUrl} />
    </div>
  );
}

