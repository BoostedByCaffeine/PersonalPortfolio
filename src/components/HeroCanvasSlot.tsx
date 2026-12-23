'use client';

import { Component, type ReactNode } from 'react';
import type { ProjectItem } from '../data/projects';
import type { CmsCompanionConfig } from '../lib/companionConfig';
import type { CmsWorkbenchConfig } from '../lib/workbenchConfig';
import { HERO_SCENE_COMPONENTS } from './hero-workbench/heroRegistry';
import { useSiteExperience } from './SiteExperienceProvider';

interface BoundaryState {
  hasError: boolean;
  retryCount: number;
}

class HeroWorkbenchBoundary extends Component<
  { children: ReactNode },
  BoundaryState
> {
  state: BoundaryState = { hasError: false, retryCount: 0 };

  static getDerivedStateFromError(): Partial<BoundaryState> {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    const isChunkError =
      error?.name === 'ChunkLoadError' ||
      /Loading chunk .* failed/i.test(error?.message ?? '');

    if (isChunkError && this.state.retryCount === 0) {
      window.setTimeout(() => {
        this.setState((prev) => ({
          hasError: false,
          retryCount: prev.retryCount + 1,
        }));
      }, 450);
    }
  }

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="region"
          aria-label="3D Studio Stage fallback"
          className="relative flex h-[48svh] min-h-[340px] max-h-[440px] w-full flex-col items-center justify-center border-y border-[#E4E4E7] bg-[#111114] px-6 text-center md:h-[64vh] md:min-h-[490px] md:max-h-[680px] dark:border-white/10"
        >
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#A1A1AA]">
            AV-STUDIO // SIGNAL INTERRUPTED
          </p>
          <p className="mt-2 max-w-md text-xs text-[#71717A]">
            The interactive 3D hero module finished updating. Reload to reconnect the stage.
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            className="mt-5 inline-flex h-9 cursor-pointer items-center border border-white/25 bg-transparent px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-[#FAFAFA] transition-colors duration-150 hover:border-white hover:bg-white hover:text-[#09090B]"
          >
            Reload Stage
          </button>
        </div>
      );
    }

    return <div key={this.state.retryCount}>{this.props.children}</div>;
  }
}

interface HeroCanvasSlotProps {
  projects?: readonly ProjectItem[];
  workbenchConfig?: CmsWorkbenchConfig;
  companionConfig?: CmsCompanionConfig;
}

/**
 * Lazy-loaded swappable 3D hero router.
 * Only downloads the Three.js bundle for the active `siteControls.hero.activeScene`.
 */
export default function HeroCanvasSlot({
  projects,
  workbenchConfig,
  companionConfig,
}: HeroCanvasSlotProps) {
  const { siteControls } = useSiteExperience();
  const activeScene = siteControls.hero.activeScene;
  const ActiveHero =
    HERO_SCENE_COMPONENTS[activeScene] ?? HERO_SCENE_COMPONENTS.workbench;

  return (
    <HeroWorkbenchBoundary key={activeScene}>
      <ActiveHero
        projects={projects}
        workbenchConfig={workbenchConfig}
        companionConfig={companionConfig}
        heroConfig={siteControls.hero}
      />
    </HeroWorkbenchBoundary>
  );
}
