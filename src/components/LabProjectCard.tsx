'use client';

import { memo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { ProjectItem } from '../data/projects';
import CardSnowCap from './CardSnowCap';
import EditorialReveal from './EditorialReveal';
import ProjectPlaceholderFrame from './ProjectPlaceholderFrame';
import ThemeAwareImage from './ThemeAwareImage';

interface LabProjectCardProps {
  project: ProjectItem;
  onSelect: (project: ProjectItem) => void;
  revealDelay?: number;
  snowVariant?: 0 | 1 | 2;
}

const LabProjectCard = memo(function LabProjectCard({
  project,
  onSelect,
  revealDelay = 0,
  snowVariant = 0,
}: LabProjectCardProps) {
  return (
    <article className="group relative h-full opacity-100 transition-opacity duration-200 [@media(hover:hover)_and_(pointer:fine)]:group-hover/grid:opacity-[0.78] [@media(hover:hover)_and_(pointer:fine)]:hover:!opacity-100">
      <CardSnowCap variant={`card-${snowVariant}`} />
      <button
        type="button"
        onClick={() => onSelect(project)}
        aria-label={`View ${project.title} Case Study`}
        className="flex h-full w-full cursor-pointer flex-col border border-[#E4E4E7] bg-white text-left transition-colors duration-200 hover:border-[#09090B] dark:border-[#27272A] dark:bg-[#111113] dark:hover:border-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
      >
        {/* Top: 4:3 Real Preview Media wrapped in architectural curtain reveal */}
        <div className="w-full overflow-hidden border-b border-[#E4E4E7] dark:border-[#27272A]">
          <EditorialReveal variant="curtain" delay={revealDelay}>
            {project.heroMedia ? (
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#111113]">
                <ThemeAwareImage
                  lightSrc={project.heroMedia.lightSrc}
                  darkSrc={project.heroMedia.darkSrc}
                  alt={project.heroMedia.alt}
                  sizes="(max-width: 768px) 100vw, 380px"
                  className="h-full w-full"
                  imgClassName="block h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
            ) : (
              <ProjectPlaceholderFrame
                label={project.placeholderLabel}
                tone={project.placeholderTone}
                iconType={project.iconType}
                aspectRatio={project.aspectRatio}
                showRegistrationMarks
                compact
              />
            )}
          </EditorialReveal>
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

            {project.galleryScreens && project.galleryScreens.length > 0 && (
              <p className="mt-2 font-mono text-[11px] tabular-nums text-[#52525B] dark:text-[#D4D4D8]">
                {project.galleryScreens.length} screens
                {project.liveUrl
                  ? ` · ${project.liveStatusLabel ?? 'Playable live'}`
                  : ''}
              </p>
            )}
          </div>

          {/* Concise Role / Transparency Footer Line */}
          <div className="mt-6 border-t border-[#E4E4E7] pt-4 dark:border-[#27272A]">
            <p className="text-xs leading-relaxed text-[#71717A] dark:text-[#A1A1AA]">
              <span className="font-medium text-[#18181B] dark:text-[#FAFAFA]">
                {project.role}
              </span>
              <span
                className="mx-1.5 text-[#D4D4D8] dark:text-[#3F3F46]"
                aria-hidden="true"
              >
                ·
              </span>
              <span>{project.buildApproach}</span>
            </p>
          </div>
        </div>
      </button>
    </article>
  );
});

export default LabProjectCard;
