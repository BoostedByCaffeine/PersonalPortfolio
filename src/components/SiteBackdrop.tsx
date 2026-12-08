'use client';

import { useChristmasTheme } from '../lib/seasonal';
import GeometricParticlesBackdrop from './GeometricParticlesBackdrop';
import SnowParticlesBackdrop from './SnowParticlesBackdrop';

/**
 * Mutually exclusive site-wide backdrop switcher:
 * Renders `SnowParticlesBackdrop` during active Christmas Mode and swaps cleanly
 * back to `GeometricParticlesBackdrop` otherwise—never stacking two 2D canvases.
 */
export default function SiteBackdrop() {
  const { isChristmasEnabled } = useChristmasTheme();

  if (isChristmasEnabled) {
    return <SnowParticlesBackdrop />;
  }

  return <GeometricParticlesBackdrop />;
}
