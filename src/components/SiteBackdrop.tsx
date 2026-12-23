'use client';

import { useEffect } from 'react';
import {
  CHRISTMAS_CHANGE_EVENT,
  useChristmasTheme,
} from '../lib/seasonal';
import type { SeasonalWinterOverride } from '../lib/siteControls';
import type { AmbientPackMode } from '../lib/siteExperience';
import type { CmsParticleConfig } from '../lib/themeAndParticles';
import AmbientPackBackdrop from './AmbientPackBackdrop';
import GeometricParticlesBackdrop from './GeometricParticlesBackdrop';
import { useSiteExperience } from './SiteExperienceProvider';
import SnowParticlesBackdrop from './SnowParticlesBackdrop';

interface SiteBackdropProps {
  particleConfig?: CmsParticleConfig;
  winterModeOverride?: SeasonalWinterOverride;
  ambientPack?: AmbientPackMode;
}

/**
 * Mutually exclusive site-wide backdrop switcher:
 * Ensures strictly at most one 2D canvas runs at a time across Winter Snow,
 * Geometric Particles, Monsoon Rain, Dust Motes, Blueprint Drift, or Clean.
 */
export default function SiteBackdrop({
  particleConfig,
  winterModeOverride = 'auto',
  ambientPack,
}: SiteBackdropProps) {
  const { siteControls, effectiveRecruiterClean } = useSiteExperience();
  const resolvedPack = ambientPack ?? siteControls.atmosphere.ambientPack;

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.winterOverride = winterModeOverride;
    window.dispatchEvent(new CustomEvent(CHRISTMAS_CHANGE_EVENT));
  }, [winterModeOverride]);

  const { isChristmasEnabled } = useChristmasTheme();

  if (effectiveRecruiterClean || resolvedPack === 'clean') {
    return null;
  }

  if (isChristmasEnabled || resolvedPack === 'winter-snow') {
    return <SnowParticlesBackdrop />;
  }

  if (
    resolvedPack === 'monsoon-rain' ||
    resolvedPack === 'dust-motes' ||
    resolvedPack === 'blueprint-drift'
  ) {
    return <AmbientPackBackdrop kind={resolvedPack} />;
  }

  return <GeometricParticlesBackdrop config={particleConfig} />;
}
