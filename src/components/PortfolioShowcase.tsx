'use client';

import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import { PROJECTS, type ProjectItem } from '../data/projects';
import {
  PORTFOLIO_URL_CHANGE_EVENT,
  parseProjectSlugFromSearch,
  syncProjectDrawerUrl,
} from '../lib/drawerNavigation';
import { getAdjacentProjects, getProjectBySlug } from '../lib/portfolio';
import type {
  CmsShowcaseLayoutConfig,
  CmsSiteControlsConfig,
  CmsWorkbenchConfig,
  CurrentWorkItem,
} from '../lib/cmsTypes';
import { DEFAULT_SHOWCASE_LAYOUT } from '../lib/showcaseLayout';
import CurrentlyBuildingSection from './CurrentlyBuildingSection';
import DesignEditorialSection from './DesignEditorialSection';
import StudioMonitorSection from './StudioMonitorSection';

const CaseStudyDrawer = dynamic(() => import('./CaseStudyDrawer'), {
  ssr: false,
});

function subscribeUrlProject(callback: () => void) {
  window.addEventListener('popstate', callback);
  window.addEventListener(PORTFOLIO_URL_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('popstate', callback);
    window.removeEventListener(PORTFOLIO_URL_CHANGE_EVENT, callback);
  };
}

function getRawUrlProjectSearchSnapshot(): string {
  return window.location.search;
}

function getServerUrlProjectSearchSnapshot(): string {
  return '';
}

interface PortfolioShowcaseProps {
  projects?: readonly ProjectItem[];
  currentWork?: readonly CurrentWorkItem[];
  showcaseLayout?: CmsShowcaseLayoutConfig;
  workbenchConfig?: CmsWorkbenchConfig;
  siteControls?: CmsSiteControlsConfig;
}

export default function PortfolioShowcase({
  projects = PROJECTS,
  currentWork = [],
  showcaseLayout = DEFAULT_SHOWCASE_LAYOUT,
  workbenchConfig,
  siteControls,
}: PortfolioShowcaseProps) {
  const [hasOpenedDrawer, setHasOpenedDrawer] = useState(false);
  const rawSearch = useSyncExternalStore(
    subscribeUrlProject,
    getRawUrlProjectSearchSnapshot,
    getServerUrlProjectSearchSnapshot,
  );

  const activeSlug = useMemo(
    () => parseProjectSlugFromSearch(rawSearch, projects),
    [rawSearch, projects],
  );

  const activeProject = useMemo(
    () => getProjectBySlug(projects, activeSlug),
    [projects, activeSlug],
  );
  const { previous, next } = useMemo(
    () =>
      activeProject
        ? getAdjacentProjects(projects, activeProject.slug)
        : { previous: null, next: null },
    [projects, activeProject],
  );

  const handleSelectProject = useCallback(
    (project: ProjectItem) => {
      setHasOpenedDrawer(true);
      // Push when opening from closed so Back closes the drawer; replace when cycling inside
      const currentSlug = parseProjectSlugFromSearch(
        window.location.search,
        projects,
      );
      const mode = currentSlug === null ? 'push' : 'replace';
      syncProjectDrawerUrl(project.slug, mode);
    },
    [projects],
  );

  const handleCloseDrawer = useCallback(() => {
    syncProjectDrawerUrl(null, 'replace');
  }, []);

  const showSelectedWork = siteControls?.sections.showSelectedWork ?? true;
  const showCurrentlyBuilding =
    siteControls?.sections.showCurrentlyBuilding ?? true;
  const showDesignEditorial =
    siteControls?.sections.showDesignEditorial ?? true;

  return (
    <>
      {/* 02. Selected Work — Owner-Configurable Showcase Engine */}
      {showSelectedWork && (
        <StudioMonitorSection
          projects={projects}
          layoutConfig={showcaseLayout}
          workbenchConfig={workbenchConfig}
          onSelect={handleSelectProject}
        />
      )}

      {/* In the Workshop — Auto-hides completely when no visible builds exist or disabled */}
      {showCurrentlyBuilding && <CurrentlyBuildingSection items={currentWork} />}

      {/* 03. Design & Editorial — Owner-Configurable Showcase Engine */}
      {showDesignEditorial && (
        <DesignEditorialSection
          projects={projects}
          layoutConfig={showcaseLayout}
          onSelect={handleSelectProject}
        />
      )}

      {/* Unified Client-Side Slide-Over Case Study, Spread Viewer & Prototype Drawer (Lazy-Loaded on Demand) */}
      {(hasOpenedDrawer || activeProject !== null) && (
        <CaseStudyDrawer
          project={activeProject}
          previousProject={previous}
          nextProject={next}
          onClose={handleCloseDrawer}
          onNavigate={handleSelectProject}
        />
      )}
    </>
  );
}
