'use client';

import type { ProjectItem, ProjectScreenItem } from '../../data/projects';
import type { ShowcaseFrameStyle } from '../../lib/showcaseLayout';
import ProjectPlaceholderFrame from '../ProjectPlaceholderFrame';
import ThemeAwareImage from '../ThemeAwareImage';

export interface ProjectMediaViewportProps {
  readonly project: ProjectItem;
  readonly screen: ProjectScreenItem | null;
  readonly frameStyle: ShowcaseFrameStyle;
  readonly chromeCode?: string;
  readonly statusLabel?: string;
  readonly isActive?: boolean;
  readonly compact?: boolean;
  readonly sizes?: string;
  readonly className?: string;
  readonly showCaption?: boolean;
}

/**
 * Shared monochrome miniature-page viewport for 02. Selected Work layouts.
 * Renders optional crisp 1px window chrome and frames portrait/square mobile
 * screens cleanly over the architectural dot grid without awkward cropping.
 */
export default function ProjectMediaViewport({
  project,
  screen,
  frameStyle,
  chromeCode,
  statusLabel,
  isActive = true,
  compact = false,
  sizes,
  className = '',
  showCaption = false,
}: ProjectMediaViewportProps) {
  const isCompactScreen =
    screen?.orientation === 'portrait' || screen?.orientation === 'square';
  const showWindowChrome = frameStyle === 'window-chrome' && !compact;

  const resolvedSizes =
    sizes ??
    (isCompactScreen
      ? '(max-width: 1024px) 58vw, 320px'
      : compact
        ? '240px'
        : '(max-width: 1024px) 92vw, 760px');

  const captionText =
    screen?.subtitle || project.heroMedia?.caption || screen?.title || '';

  return (
    <div
      className={`overflow-hidden border bg-[#F4F4F5] transition-colors duration-200 dark:bg-[#111113] ${
        isActive
          ? 'border-zinc-900/25 shadow-[0_14px_38px_-22px_rgba(9,9,11,0.32)] dark:border-white/25 dark:shadow-[0_18px_46px_-22px_rgba(0,0,0,0.85)]'
          : 'border-zinc-900/12 dark:border-white/10'
      } ${className}`}
    >
      {showWindowChrome && (
        <div className="flex h-7 items-center justify-between gap-2 border-b border-zinc-900/10 bg-[#FAFAFA] px-2.5 dark:border-white/10 dark:bg-[#141418]">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              aria-hidden="true"
              className="flex shrink-0 items-center gap-1"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-zinc-900/30 dark:bg-white/30" />
              <span className="h-1.5 w-1.5 rounded-full bg-zinc-900/18 dark:bg-white/18" />
              <span className="h-1.5 w-1.5 rounded-full bg-zinc-900/12 dark:bg-white/12" />
            </span>
            <span className="ml-1.5 truncate font-mono text-[9.5px] tracking-[0.12em] uppercase text-[#52525B] dark:text-[#A1A1AA]">
              {chromeCode ?? `// ${project.slug.toUpperCase()}`}
            </span>
          </div>

          {statusLabel && (
            <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[9px] tracking-[0.12em] uppercase text-[#71717A] dark:text-[#A1A1AA]">
              <span
                aria-hidden="true"
                className={`h-1 w-1 rounded-full ${
                  isActive
                    ? 'bg-[#09090B] dark:bg-white'
                    : 'bg-zinc-900/30 dark:bg-white/30'
                }`}
              />
              {statusLabel}
            </span>
          )}
        </div>
      )}

      <div
        className={`relative aspect-[16/10] w-full overflow-hidden ${
          isCompactScreen
            ? compact
              ? 'architectural-dot-grid p-1.5'
              : 'architectural-dot-grid p-3 sm:p-4'
            : ''
        }`}
      >
        {screen ? (
          <ThemeAwareImage
            key={`${project.slug}-${screen.id}`}
            lightSrc={screen.lightSrc}
            darkSrc={screen.darkSrc}
            alt={screen.alt}
            width={screen.width ?? 1600}
            height={screen.height ?? 1000}
            activeOnly
            sizes={resolvedSizes}
            className="flex h-full w-full items-center justify-center"
            imgClassName={
              isCompactScreen
                ? 'block max-h-full w-auto max-w-full border border-zinc-900/15 bg-white object-contain shadow-xs dark:border-white/15 dark:bg-[#09090B]'
                : 'block h-full w-full object-cover object-top'
            }
          />
        ) : project.heroMedia ? (
          <ThemeAwareImage
            key={project.slug}
            lightSrc={project.heroMedia.lightSrc}
            darkSrc={project.heroMedia.darkSrc}
            alt={project.heroMedia.alt}
            width={project.heroMedia.width ?? 1600}
            height={project.heroMedia.height ?? 1000}
            activeOnly
            sizes={resolvedSizes}
            className="flex h-full w-full items-center justify-center"
            imgClassName="block h-full w-full object-cover object-top"
          />
        ) : (
          <ProjectPlaceholderFrame
            label={project.placeholderLabel}
            tone={project.placeholderTone}
            iconType={project.iconType}
            aspectRatio={project.aspectRatio}
          />
        )}
      </div>

      {showCaption && captionText && (
        <div className="border-t border-zinc-900/10 bg-[#FAFAFA]/90 px-3 py-1.5 dark:border-white/10 dark:bg-[#141418]/90">
          <p className="truncate font-mono text-[10px] text-[#52525B] dark:text-[#A1A1AA]">
            {captionText}
          </p>
        </div>
      )}
    </div>
  );
}
