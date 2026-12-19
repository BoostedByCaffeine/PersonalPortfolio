'use client';

import dynamic from 'next/dynamic';
import { Component, type ReactNode } from 'react';
import type { ProjectItem } from '../data/projects';
import type { CmsCompanionConfig } from '../lib/companionConfig';
import type { CmsWorkbenchConfig } from '../lib/workbenchConfig';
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
    // If a transient ChunkLoadError occurs during a dev-server rebuild,
    // automatically trigger one clean retry before showing the manual button.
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
          aria-label="3D Studio Workbench fallback"
          className="relative flex h-[48svh] min-h-[340px] max-h-[440px] w-full flex-col items-center justify-center border-y border-[#E4E4E7] bg-[#111114] px-6 text-center md:h-[64vh] md:min-h-[490px] md:max-h-[680px] dark:border-white/10"
        >
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#A1A1AA]">
            AV-WORKBENCH // SIGNAL INTERRUPTED
          </p>
          <p className="mt-2 max-w-md text-xs text-[#71717A]">
            The 3D studio workbench module finished updating. Reload to
            reconnect the interactive CRT desk.
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            className="mt-5 inline-flex h-9 cursor-pointer items-center border border-white/25 bg-transparent px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-[#FAFAFA] transition-colors duration-150 hover:border-white hover:bg-white hover:text-[#09090B]"
          >
            Reload Workbench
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
 * Isolated full-width interactive 3D workbench slot.
 * Dynamically loads AV-WORKBENCH with ssr: false so Three.js never blocks
 * initial server HTML paint or static GitHub Pages generation.
 */
export default function HeroCanvasSlot({
  projects,
  workbenchConfig,
  companionConfig,
}: HeroCanvasSlotProps) {
  return (
    <HeroWorkbenchBoundary>
      <HeroWorkbench
        projects={projects}
        workbenchConfig={workbenchConfig}
        companionConfig={companionConfig}
      />
    </HeroWorkbenchBoundary>
  );
}
