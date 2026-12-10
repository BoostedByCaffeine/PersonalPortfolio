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

function getUrlProjectSnapshot(): string | null {
  return parseProjectSlugFromSearch(window.location.search, PROJECTS);
}

function getServerUrlProjectSnapshot(): string | null {
  return null;
}

export default function PortfolioShowcase() {
  const [hasOpenedDrawer, setHasOpenedDrawer] = useState(false);
  const activeSlug = useSyncExternalStore(
    subscribeUrlProject,
    getUrlProjectSnapshot,
    getServerUrlProjectSnapshot,
  );

  const activeProject = useMemo(
    () => getProjectBySlug(PROJECTS, activeSlug),
    [activeSlug],
  );
  const { previous, next } = useMemo(
    () =>
      activeProject
        ? getAdjacentProjects(PROJECTS, activeProject.slug)
        : { previous: null, next: null },
    [activeProject],
  );

  const handleSelectProject = useCallback((project: ProjectItem) => {
    setHasOpenedDrawer(true);
    // Push when opening from closed so Back closes the drawer; replace when cycling inside
    const currentSlug = parseProjectSlugFromSearch(
      window.location.search,
      PROJECTS,
    );
    const mode = currentSlug === null ? 'push' : 'replace';
    syncProjectDrawerUrl(project.slug, mode);
  }, []);

  const handleCloseDrawer = useCallback(() => {
    syncProjectDrawerUrl(null, 'replace');
  }, []);

  return (
    <>
      {/* 02. Selected Work — Floating 3D-Bezel Studio Monitor (BloomHub + Klasik 3D + Lilo's Garden + aSEEt) */}
      <StudioMonitorSection
        projects={PROJECTS}
        onSelect={handleSelectProject}
      />

      {/* 03. Design & Editorial — Archival Light-Table (School Magazine, 3 Figma Studies & Frontend Prototype) */}
      <DesignEditorialSection
        projects={PROJECTS}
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
