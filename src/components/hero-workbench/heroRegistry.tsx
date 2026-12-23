'use client';

import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';
import type { ProjectItem } from '../../data/projects';
import type { CmsCompanionConfig } from '../../lib/companionConfig';
import type { CmsHeroExperienceConfig, HeroSceneId } from '../../lib/siteExperience';
import type { CmsWorkbenchConfig } from '../../lib/workbenchConfig';
import WorkbenchBootOverlay from './WorkbenchBootOverlay';

export interface HeroSceneProps {
  projects?: readonly ProjectItem[];
  workbenchConfig?: CmsWorkbenchConfig;
  companionConfig?: CmsCompanionConfig;
  heroConfig?: CmsHeroExperienceConfig;
}

function StageLoadingSkeleton({ label }: { label: string }) {
  return (
    <div aria-label={label} className="w-full">
      <div className="h-[41px] border-b border-[var(--av-border)] bg-[var(--av-surface)]" />
      <div className="relative h-[48svh] min-h-[340px] max-h-[440px] w-full overflow-hidden bg-[#111114] md:h-[64vh] md:min-h-[490px] md:max-h-[680px]">
        <WorkbenchBootOverlay ready={false} />
      </div>
    </div>
  );
}

const HeroWorkbench = dynamic(() => import('./HeroWorkbench'), {
  ssr: false,
  loading: () => <StageLoadingSkeleton label="Loading classic 3D workbench" />,
});

const SignalLabHero = dynamic(() => import('../hero-scenes/SignalLabHero'), {
  ssr: false,
  loading: () => <StageLoadingSkeleton label="Loading Modular Signal Lab" />,
});

const GachaponHero = dynamic(() => import('../hero-scenes/GachaponHero'), {
  ssr: false,
  loading: () => <StageLoadingSkeleton label="Loading Gachapon Turntable" />,
});

const PottingBenchHero = dynamic(
  () => import('../hero-scenes/PottingBenchHero'),
  {
    ssr: false,
    loading: () => <StageLoadingSkeleton label="Loading Sunlit Potting Bench" />,
  },
);

export const HERO_SCENE_COMPONENTS: Readonly<
  Record<HeroSceneId, ComponentType<HeroSceneProps>>
> = {
  workbench: HeroWorkbench,
  'signal-lab': SignalLabHero,
  gachapon: GachaponHero,
  'potting-bench': PottingBenchHero,
};
