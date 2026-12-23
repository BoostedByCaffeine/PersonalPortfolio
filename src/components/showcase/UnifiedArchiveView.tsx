'use client';

import { ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import type { ProjectItem } from '../../data/projects';
import type { ArchiveDensityMode } from '../../lib/siteExperience';
import ProjectPlaceholderFrame from '../ProjectPlaceholderFrame';
import ThemeAwareImage from '../ThemeAwareImage';

interface UnifiedArchiveViewProps {
  id: string;
  sectionNumber: string;
  heading: string;
  subtitle: string;
  density: Exclude<ArchiveDensityMode, 'editorial'>;
  projects: readonly ProjectItem[];
  onSelect: (project: ProjectItem) => void;
}

function getProjectMedia(
  project: ProjectItem,
): { lightSrc: string; darkSrc: string } | null {
  const firstScreen = project.galleryScreens?.[0];
  if (firstScreen) {
    return { lightSrc: firstScreen.lightSrc, darkSrc: firstScreen.darkSrc };
  }
  if (project.heroMedia) {
    return {
      lightSrc: project.heroMedia.lightSrc,
      darkSrc: project.heroMedia.darkSrc,
    };
  }
  const firstSpread = project.spreads?.[0]?.imageSrc;
  if (firstSpread) {
    return { lightSrc: firstSpread, darkSrc: firstSpread };
  }
  return null;
}

function getProjectTagLabel(project: ProjectItem): string {
  return project.tags[0] ?? project.tier.toUpperCase();
}

export default function UnifiedArchiveView({
  id,
  sectionNumber,
  heading,
  subtitle,
  density,
  projects,
  onSelect,
}: UnifiedArchiveViewProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  if (projects.length === 0) return null;

  return (
    <section
      id={id}
      className="w-full scroll-mt-20 py-16 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-xs tabular-nums text-[var(--av-muted)]">
              {sectionNumber}. / {density.toUpperCase().replace('-', ' ')}
            </p>
            <h2 className="mt-1 font-serif text-3xl font-medium tracking-tight text-[var(--av-ink)] sm:text-4xl">
              {heading}
            </h2>
          </div>
          <p className="max-w-md text-xs text-[var(--av-muted)]">{subtitle}</p>
        </div>

        {density === 'swiss-table' && (
          <div className="border-t border-[var(--av-border)]">
            {projects.map((project, idx) => {
              const media = getProjectMedia(project);
              const isHovered = hoveredId === project.id;
              return (
                <button
                  key={project.id}
                  type="button"
                  onMouseEnter={() => setHoveredId(project.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => onSelect(project)}
                  className="group grid w-full cursor-pointer grid-cols-12 items-center gap-3 border-b border-[var(--av-border)] px-2 py-4 text-left transition-colors hover:bg-[var(--av-surface-subtle)]/70"
                >
                  <span className="col-span-2 font-mono text-xs tabular-nums text-[var(--av-muted)] sm:col-span-1">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="col-span-7 font-serif text-lg font-medium text-[var(--av-ink)] underline-offset-4 group-hover:underline sm:col-span-4">
                    {project.title}
                  </span>
                  <span className="hidden truncate font-mono text-[11px] text-[var(--av-muted)] sm:col-span-3 sm:block">
                    {project.role || getProjectTagLabel(project)}
                  </span>
                  <span className="hidden truncate font-mono text-[11px] text-[var(--av-muted)] md:col-span-2 md:block">
                    {getProjectTagLabel(project)}
                  </span>
                  <span className="col-span-3 flex items-center justify-end gap-2 sm:col-span-2">
                    {isHovered && media ? (
                      <span className="hidden h-9 w-14 overflow-hidden border border-[var(--av-border)] bg-[var(--av-surface)] lg:block">
                        <ThemeAwareImage
                          lightSrc={media.lightSrc}
                          darkSrc={media.darkSrc}
                          alt=""
                          width={112}
                          height={72}
                          imgClassName="h-full w-full object-cover"
                        />
                      </span>
                    ) : null}
                    <ArrowUpRight className="h-4 w-4 text-[var(--av-muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--av-ink)]" />
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {density === 'contact-sheet' && (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {projects.map((project, idx) => {
              const media = getProjectMedia(project);
              return (
                <button
                  key={project.id}
                  type="button"
                  data-studio-card
                  onClick={() => onSelect(project)}
                  className="group cursor-pointer overflow-hidden border border-[var(--av-border)] bg-[var(--av-surface)] text-left transition-colors hover:border-[var(--av-ink)]"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-[var(--av-border)] bg-[var(--av-surface-subtle)]">
                    {media ? (
                      <ThemeAwareImage
                        lightSrc={media.lightSrc}
                        darkSrc={media.darkSrc}
                        alt={project.title}
                        width={480}
                        height={360}
                        imgClassName="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <ProjectPlaceholderFrame
                        label={project.placeholderLabel}
                        aspectRatio="4:3"
                        tone={project.placeholderTone}
                        iconType={project.iconType}
                        compact
                      />
                    )}
                    <span className="absolute top-2 left-2 bg-[#09090B]/80 px-1.5 py-0.5 font-mono text-[9.5px] tabular-nums text-white">
                      {String(idx + 1).padStart(2, '0')}A
                    </span>
                  </div>
                  <div className="p-3">
                    <p className="truncate font-mono text-xs font-medium text-[var(--av-ink)]">
                      {project.title}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[10px] text-[var(--av-muted)]">
                      {project.index} · {getProjectTagLabel(project)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {density === 'magazine-bento' && (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
            {projects.map((project, idx) => {
              const media = getProjectMedia(project);
              const isFeature = idx === 0;
              return (
                <button
                  key={project.id}
                  type="button"
                  data-studio-card
                  onClick={() => onSelect(project)}
                  className={`group flex cursor-pointer flex-col overflow-hidden border border-[var(--av-border)] bg-[var(--av-surface)] text-left transition-colors hover:border-[var(--av-ink)] ${
                    isFeature ? 'md:col-span-8' : 'md:col-span-4'
                  }`}
                >
                  <div
                    className={`relative w-full overflow-hidden border-b border-[var(--av-border)] bg-[var(--av-surface-subtle)] ${
                      isFeature ? 'aspect-[16/9]' : 'aspect-[4/3]'
                    }`}
                  >
                    {media ? (
                      <ThemeAwareImage
                        lightSrc={media.lightSrc}
                        darkSrc={media.darkSrc}
                        alt={project.title}
                        width={isFeature ? 960 : 560}
                        height={isFeature ? 540 : 420}
                        imgClassName="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <ProjectPlaceholderFrame
                        label={project.placeholderLabel}
                        aspectRatio={isFeature ? '16:9' : '4:3'}
                        tone={project.placeholderTone}
                        iconType={project.iconType}
                        compact={!isFeature}
                      />
                    )}
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[var(--av-muted)]">
                        {project.index} · {getProjectTagLabel(project)}
                      </p>
                      <h3
                        className={`mt-1.5 font-serif font-medium text-[var(--av-ink)] ${
                          isFeature ? 'text-2xl sm:text-3xl' : 'text-xl'
                        }`}
                      >
                        {project.title}
                      </h3>
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--av-muted)]">
                        {project.summary}
                      </p>
                    </div>
                    <span className="mt-4 inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[var(--av-ink)]">
                      <span>Inspect Case Study</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
