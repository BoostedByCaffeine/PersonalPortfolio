'use client';

import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import { PROJECTS, type ProjectItem } from '../data/projects';
import {
  PORTFOLIO_URL_CHANGE_EVENT,
  parseProjectSlugFromSearch,
  syncProjectDrawerUrl,
} from '../lib/drawerNavigation';
import {
  getAdjacentProjects,
  getProjectBySlug,
  getProjectsByTier,
} from '../lib/portfolio';
import DesignEditorialSection from './DesignEditorialSection';
import EditorialReveal, {
  CalmCardSettle,
  KineticSectionNumber,
} from './EditorialReveal';
import FeaturedProjectCard from './FeaturedProjectCard';
import LabProjectCard from './LabProjectCard';

const CaseStudyDrawer = dynamic(() => import('./CaseStudyDrawer'), {
  ssr: false,
});

const MAJOR_PROJECTS = getProjectsByTier(PROJECTS, 'major');
const LAB_PROJECTS = getProjectsByTier(PROJECTS, 'hobbyist');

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

  const majorProjects = MAJOR_PROJECTS;
  const labProjects = LAB_PROJECTS;

  return (
    <>
      {/* 02. Main Project */}
      <section
        id="work"
        aria-labelledby="main-project-heading"
        className="w-full scroll-mt-20 bg-transparent transition-colors duration-200"
      >
        <EditorialReveal variant="hairline" />
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
          <div className="mb-10 sm:mb-12">
            <div className="flex flex-col gap-2 pb-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-baseline gap-3">
                <KineticSectionNumber value="02." />
                <EditorialReveal variant="line">
                  <h2
                    id="main-project-heading"
                    className="font-serif text-2xl font-medium tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA] sm:text-3xl"
                  >
                    Main Project
                  </h2>
                </EditorialReveal>
              </div>
              <EditorialReveal delay={0.08} yOffset={10}>
                <p className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
                  Production capstone commerce &amp; multi-branch operational
                  system
                </p>
              </EditorialReveal>
            </div>
            <EditorialReveal variant="hairline" />
          </div>

          <div className="space-y-8">
            {majorProjects.map((project) => (
              <CalmCardSettle key={project.id} delay={0.05}>
                <FeaturedProjectCard
                  project={project}
                  onSelect={handleSelectProject}
                />
              </CalmCardSettle>
            ))}
          </div>
        </div>
      </section>

      {/* 03. Hobbyist Projects */}
      <section
        id="projects"
        aria-labelledby="hobbyist-projects-heading"
        className="w-full scroll-mt-20 bg-transparent transition-colors duration-200"
      >
        <EditorialReveal variant="hairline" />
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
          <div className="mb-10 sm:mb-12">
            <div className="flex flex-col gap-2 pb-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-baseline gap-3">
                <KineticSectionNumber value="03." />
                <EditorialReveal variant="line">
                  <h2
                    id="hobbyist-projects-heading"
                    className="font-serif text-2xl font-medium tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA] sm:text-3xl"
                  >
                    Hobbyist Projects
                  </h2>
                </EditorialReveal>
              </div>
              <EditorialReveal delay={0.08} yOffset={10}>
                <p className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
                  Interactive 3D games, HTML5 Canvas sandboxes &amp; WebGL2
                  tooling
                </p>
              </EditorialReveal>
            </div>
            <EditorialReveal variant="hairline" />
          </div>

          <div className="group/grid grid grid-cols-1 gap-6 md:grid-cols-3">
            {labProjects.map((project, idx) => (
              <CalmCardSettle
                key={project.id}
                delay={idx * 0.07}
                className="h-full"
              >
                <LabProjectCard
                  project={project}
                  onSelect={handleSelectProject}
                  revealDelay={idx * 0.08}
                  snowVariant={(idx % 3) as 0 | 1 | 2}
                />
              </CalmCardSettle>
            ))}
          </div>
        </div>
      </section>

      {/* 04. Design & Editorial (School Magazine, 3 Figma Templates & Frontend Prototype) */}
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
