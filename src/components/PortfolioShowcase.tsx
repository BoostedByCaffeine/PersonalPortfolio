'use client';

import { useState } from 'react';
import { PROJECTS, type ProjectItem } from '../data/projects';
import {
  getAdjacentProjects,
  getProjectBySlug,
  getProjectsByTier,
} from '../lib/portfolio';
import CaseStudyDrawer from './CaseStudyDrawer';
import EditorialReveal from './EditorialReveal';
import FeaturedProjectCard from './FeaturedProjectCard';
import LabProjectCard from './LabProjectCard';

export default function PortfolioShowcase() {
  const [activeSlug, setActiveSlug] = useState<string | null>(null);

  const majorProjects = getProjectsByTier(PROJECTS, 'major');
  const labProjects = getProjectsByTier(PROJECTS, 'hobbyist');

  const activeProject = getProjectBySlug(PROJECTS, activeSlug);
  const { previous, next } = activeProject
    ? getAdjacentProjects(PROJECTS, activeProject.slug)
    : { previous: null, next: null };

  const handleSelectProject = (project: ProjectItem) => {
    setActiveSlug(project.slug);
  };

  return (
    <>
      {/* 01. Selected Client Work */}
      <section
        id="work"
        aria-labelledby="selected-work-heading"
        className="w-full bg-[#FAFAFA] dark:bg-[#09090B] transition-colors duration-200"
      >
        <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24 lg:px-8 lg:py-28">
          <EditorialReveal>
            <div className="mb-12 flex flex-col gap-2 border-b border-[#E4E4E7] pb-5 dark:border-[#27272A] sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-xs tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                  01.
                </span>
                <h2
                  id="selected-work-heading"
                  className="font-serif text-2xl font-medium tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA] sm:text-3xl"
                >
                  Selected Client Work
                </h2>
              </div>
              <p className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
                Production commerce &amp; multi-branch systems
              </p>
            </div>
          </EditorialReveal>

          <div className="space-y-8">
            {majorProjects.map((project) => (
              <EditorialReveal key={project.id} delay={0.08}>
                <FeaturedProjectCard
                  project={project}
                  onSelect={handleSelectProject}
                />
              </EditorialReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 02. Creative Lab */}
      <section
        id="lab"
        aria-labelledby="creative-lab-heading"
        className="w-full border-t border-[#E4E4E7] bg-[#FAFAFA] dark:border-[#27272A] dark:bg-[#09090B] transition-colors duration-200"
      >
        <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24 lg:px-8 lg:py-28">
          <EditorialReveal>
            <div className="mb-12 flex flex-col gap-2 border-b border-[#E4E4E7] pb-5 dark:border-[#27272A] sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-xs tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                  02.
                </span>
                <h2
                  id="creative-lab-heading"
                  className="font-serif text-2xl font-medium tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA] sm:text-3xl"
                >
                  Creative Lab
                </h2>
              </div>
              <p className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
                Interactive WebGL2 studies, storytelling PWAs &amp; local tooling
              </p>
            </div>
          </EditorialReveal>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {labProjects.map((project, idx) => (
              <EditorialReveal
                key={project.id}
                delay={idx * 0.08}
                className="h-full"
              >
                <LabProjectCard
                  project={project}
                  onSelect={handleSelectProject}
                />
              </EditorialReveal>
            ))}
          </div>
        </div>
      </section>

      {/* Isolated Client-Side Slide-Over Case Study Drawer */}
      <CaseStudyDrawer
        project={activeProject}
        previousProject={previous}
        nextProject={next}
        onClose={() => setActiveSlug(null)}
        onNavigate={handleSelectProject}
      />
    </>
  );
}
