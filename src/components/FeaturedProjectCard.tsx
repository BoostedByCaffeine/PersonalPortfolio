'use client';

import { ArrowRight } from 'lucide-react';
import type { ProjectItem } from '../data/projects';
import ProjectPlaceholderFrame from './ProjectPlaceholderFrame';

interface FeaturedProjectCardProps {
  project: ProjectItem;
  onSelect: (project: ProjectItem) => void;
}

export default function FeaturedProjectCard({
  project,
  onSelect,
}: FeaturedProjectCardProps) {
  return (
    <article className="w-full">
      <button
        type="button"
        onClick={() => onSelect(project)}
        aria-label={`View ${project.title} Case Study`}
        className="group block w-full cursor-pointer border border-[#E4E4E7] bg-white text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[#09090B] dark:border-[#27272A] dark:bg-[#111113] dark:hover:border-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 lg:items-stretch">
          {/* Left Side: Full-bleed 16:9 Architectural Frame (no nested boxes) */}
          <div className="flex items-center border-b border-[#E4E4E7] bg-[#EAEAEA] dark:border-[#27272A] dark:bg-[#161618] lg:col-span-6 lg:border-r lg:border-b-0">
            <ProjectPlaceholderFrame
              label={project.placeholderLabel}
              tone={project.placeholderTone}
              iconType={project.iconType}
              aspectRatio={project.aspectRatio}
              showRegistrationMarks
            />
          </div>

          {/* Right Side: Unboxed Editorial Metadata, Summary & Hairline Transparency Ledger */}
          <div className="flex flex-col justify-between p-7 sm:p-9 lg:col-span-6 lg:p-11">
            <div>
              {/* Quiet unboxed kicker (zero pills) */}
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                <span className="text-[#09090B] dark:text-[#FAFAFA] font-medium">
                  {project.index}
                </span>
                <span aria-hidden="true">·</span>
                <span>Featured Client Case Study</span>
              </div>

              <h3 className="mt-4 font-serif text-3xl font-medium tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA] sm:text-[2.15rem]">
                {project.title}
              </h3>

              <p className="mt-2 text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
                {project.clientOrContext}
              </p>

              <p className="mt-5 text-sm leading-relaxed text-[#52525B] dark:text-[#D4D4D8] sm:text-[15px]">
                {project.summary}
              </p>

              {/* Unboxed inline typographic tags */}
              <p className="mt-5 font-mono text-xs text-[#71717A] dark:text-[#A1A1AA]">
                {project.tags.join(' · ')}
              </p>
            </div>

            {/* Hairline-separated Build Transparency Ledger (no card-inside-card box) */}
            <div className="mt-8 border-t border-[#E4E4E7] pt-6 dark:border-[#27272A]">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6">
                <div>
                  <div className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                    Role
                  </div>
                  <div className="mt-1 text-xs font-medium leading-relaxed text-[#18181B] dark:text-[#FAFAFA]">
                    {project.role}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                    Build Approach
                  </div>
                  <div className="mt-1 text-xs font-medium leading-relaxed text-[#18181B] dark:text-[#FAFAFA]">
                    {project.buildApproach}
                  </div>
                </div>
              </div>

              <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E4E7] pt-5 dark:border-[#27272A]">
                <span className="inline-flex items-center gap-2 text-sm font-medium text-[#09090B] dark:text-[#FAFAFA]">
                  <span>View Case Study</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                    strokeWidth={1.5}
                  />
                </span>

                <span className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                  {project.stack.join(' · ')}
                </span>
              </div>
            </div>
          </div>
        </div>
      </button>
    </article>
  );
}
