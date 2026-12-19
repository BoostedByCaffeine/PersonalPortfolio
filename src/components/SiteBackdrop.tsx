'use client';

import { useEffect } from 'react';
import {
  CHRISTMAS_CHANGE_EVENT,
  useChristmasTheme,
} from '../lib/seasonal';
import type { SeasonalWinterOverride } from '../lib/siteControls';
import type { CmsParticleConfig } from '../lib/themeAndParticles';
import GeometricParticlesBackdrop from './GeometricParticlesBackdrop';
import SnowParticlesBackdrop from './SnowParticlesBackdrop';

interface SiteBackdropProps {
  particleConfig?: CmsParticleConfig;
  winterModeOverride?: SeasonalWinterOverride;
}

/**
 * Mutually exclusive site-wide backdrop switcher:
 * Renders `SnowParticlesBackdrop` during active Christmas Mode (respecting owner
 * seasonal override `'auto' | 'force-on' | 'force-off'`) and swaps cleanly back
 * to the 6-preset `GeometricParticlesBackdrop` otherwise—never stacking two 2D canvases.
 */
export default function SiteBackdrop({
  particleConfig,
  winterModeOverride = 'auto',
}: SiteBackdropProps) {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.winterOverride = winterModeOverride;
    window.dispatchEvent(new CustomEvent(CHRISTMAS_CHANGE_EVENT));
  }, [winterModeOverride]);

  const { isChristmasEnabled } = useChristmasTheme();

  if (isChristmasEnabled) {
    return <SnowParticlesBackdrop />;
  }

  return <GeometricParticlesBackdrop config={particleConfig} />;
}
