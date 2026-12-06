'use client';

import { ArrowUpRight } from 'lucide-react';
import type { ProjectItem } from '../data/projects';
import ProjectPlaceholderFrame from './ProjectPlaceholderFrame';

interface LabProjectCardProps {
  project: ProjectItem;
  onSelect: (project: ProjectItem) => void;
}

export default function LabProjectCard({
  project,
  onSelect,
}: LabProjectCardProps) {
  return (
    <article className="h-full">
      <button
        type="button"
        onClick={() => onSelect(project)}
        aria-label={`View ${project.title} Case Study`}
        className="group flex h-full w-full cursor-pointer flex-col border border-[#E4E4E7] bg-white text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-[#09090B] dark:border-[#27272A] dark:bg-[#111113] dark:hover:border-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
      >
        {/* Top: 4:3 Placeholder Box */}
        <div className="w-full border-b border-[#E4E4E7] dark:border-[#27272A]">
          <ProjectPlaceholderFrame
            label={project.placeholderLabel}
            tone={project.placeholderTone}
            iconType={project.iconType}
            aspectRatio={project.aspectRatio}
            showRegistrationMarks
            compact
          />
        </div>

        {/* Body: Unboxed Editorial Typography & Hairline Footer */}
        <div className="flex flex-1 flex-col justify-between p-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-medium tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                {project.index}
              </span>
              <ArrowUpRight
                className="h-4 w-4 text-[#71717A] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#09090B] dark:text-[#A1A1AA] dark:group-hover:text-[#FAFAFA]"
                strokeWidth={1.5}
              />
            </div>

            <h3 className="mt-3 font-serif text-2xl font-medium tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA]">
              {project.title}
            </h3>

            <p className="mt-1.5 text-sm text-[#52525B] dark:text-[#A1A1AA]">
              {project.clientOrContext}
            </p>

            {/* Unboxed inline metadata (zero pill enclosures) */}
            <p className="mt-4 font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
              {project.tags.join(' · ')}
            </p>
          </div>

          {/* Concise Role / Transparency Footer Line */}
          <div className="mt-6 border-t border-[#E4E4E7] pt-4 dark:border-[#27272A]">
            <p className="text-xs leading-relaxed text-[#71717A] dark:text-[#A1A1AA]">
              <span className="font-medium text-[#18181B] dark:text-[#FAFAFA]">
                {project.role}
              </span>
              <span className="mx-1.5 text-[#D4D4D8] dark:text-[#3F3F46]" aria-hidden="true">
                ·
              </span>
              <span>{project.buildApproach}</span>
            </p>
          </div>
        </div>
      </button>
    </article>
  );
}
