'use client';

import { useSyncExternalStore } from 'react';
import { PROJECTS, type ProjectItem } from '../data/projects';
import {
  buildProjectRelativeUrl,
  parseProjectSlugFromSearch,
} from '../lib/drawerNavigation';
import {
  getAdjacentProjects,
  getProjectBySlug,
  getProjectsByTier,
} from '../lib/portfolio';
import CaseStudyDrawer from './CaseStudyDrawer';
import DesignEditorialSection from './DesignEditorialSection';
import EditorialReveal from './EditorialReveal';
import FeaturedProjectCard from './FeaturedProjectCard';
import LabProjectCard from './LabProjectCard';

const URL_CHANGE_EVENT = 'portfolio:urlchange';

function subscribeUrlProject(callback: () => void) {
  window.addEventListener('popstate', callback);
  window.addEventListener(URL_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('popstate', callback);
    window.removeEventListener(URL_CHANGE_EVENT, callback);
  };
}

function getUrlProjectSnapshot(): string | null {
  return parseProjectSlugFromSearch(window.location.search, PROJECTS);
}

function getServerUrlProjectSnapshot(): string | null {
  return null;
}

function syncUrlProject(nextSlug: string | null, mode: 'push' | 'replace') {
  if (typeof window === 'undefined') return;
  const nextUrl = buildProjectRelativeUrl(window.location.href, nextSlug);
  if (mode === 'push') {
    window.history.pushState({ project: nextSlug }, '', nextUrl);
  } else {
    window.history.replaceState({ project: nextSlug }, '', nextUrl);
  }
  window.dispatchEvent(new Event(URL_CHANGE_EVENT));
}

export default function PortfolioShowcase() {
  const activeSlug = useSyncExternalStore(
    subscribeUrlProject,
    getUrlProjectSnapshot,
    getServerUrlProjectSnapshot,
  );

  const majorProjects = getProjectsByTier(PROJECTS, 'major');
  const labProjects = getProjectsByTier(PROJECTS, 'hobbyist');

  const activeProject = getProjectBySlug(PROJECTS, activeSlug);
  const { previous, next } = activeProject
    ? getAdjacentProjects(PROJECTS, activeProject.slug)
    : { previous: null, next: null };

  const handleSelectProject = (project: ProjectItem) => {
    // Push when opening from closed so Back closes the drawer; replace when cycling inside
    const mode = activeSlug === null ? 'push' : 'replace';
    syncUrlProject(project.slug, mode);
  };

  const handleCloseDrawer = () => {
    syncUrlProject(null, 'replace');
  };

  return (
    <>
      {/* 02. Main Project */}
      <section
        id="work"
        aria-labelledby="main-project-heading"
        className="w-full bg-[#FAFAFA] transition-colors duration-200 dark:bg-[#09090B]"
      >
        <EditorialReveal variant="hairline" />
        <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24 lg:px-8 lg:py-28">
          <div className="mb-12">
            <div className="flex flex-col gap-2 pb-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-xs tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                  02.
                </span>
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
              <EditorialReveal key={project.id} delay={0.06}>
                <FeaturedProjectCard
                  project={project}
                  onSelect={handleSelectProject}
                />
              </EditorialReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 03. Hobbyist Projects */}
      <section
        id="projects"
        aria-labelledby="hobbyist-projects-heading"
        className="w-full bg-[#FAFAFA] transition-colors duration-200 dark:bg-[#09090B]"
      >
        <EditorialReveal variant="hairline" />
        <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24 lg:px-8 lg:py-28">
          <div className="mb-12">
            <div className="flex flex-col gap-2 pb-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-xs tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                  03.
                </span>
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
              <LabProjectCard
                key={project.id}
                project={project}
                onSelect={handleSelectProject}
                revealDelay={idx * 0.08}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 04. Design & Editorial (School Magazine, 3 Figma Templates & Frontend Prototype) */}
      <DesignEditorialSection
        projects={PROJECTS}
        onSelect={handleSelectProject}
      />

      {/* Unified Client-Side Slide-Over Case Study, Spread Viewer & Prototype Drawer */}
      <CaseStudyDrawer
        project={activeProject}
        previousProject={previous}
        nextProject={next}
        onClose={handleCloseDrawer}
        onNavigate={handleSelectProject}
      />
    </>
  );
}
