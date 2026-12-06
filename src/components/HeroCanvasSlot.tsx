'use client';

import HeroThreeScene from './HeroThreeScene';

/**
 * Isolated full-bleed hero background slot.
 * Renders the interactive monochrome Three.js architectural sculpture
 * with an automatic architectural dot-grid CSS fallback if WebGL is unavailable.
 */
export default function HeroCanvasSlot() {
  return (
    <div className="absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
      <HeroThreeScene />
    </div>
  );
}
