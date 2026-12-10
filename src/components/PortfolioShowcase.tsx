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
import type { CurrentWorkItem } from '../lib/cmsTypes';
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
}

export default function PortfolioShowcase({
  projects = PROJECTS,
  currentWork = [],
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

  return (
    <>
      {/* 02. Selected Work — Unboxed 62 / 38 Editorial Showcase */}
      <StudioMonitorSection
        projects={projects}
        onSelect={handleSelectProject}
      />

      {/* In the Workshop — Auto-hides completely when no visible builds exist */}
      <CurrentlyBuildingSection items={currentWork} />

      {/* 03. Design & Editorial — Unboxed 1 + 4 Monochrome Archival Gallery */}
      <DesignEditorialSection
        projects={projects}
        onSelect={handleSelectProject}
      />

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
