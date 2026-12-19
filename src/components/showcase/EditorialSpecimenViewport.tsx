'use client';

import Image from 'next/image';
import type { ProjectItem } from '../../data/projects';
import { isExternalHttpUrl } from '../../lib/cmsValidation';
import { getDesignCategoryLabel } from '../../lib/portfolio';
import type { ShowcaseFrameStyle } from '../../lib/showcaseLayout';
import ProjectPlaceholderFrame from '../ProjectPlaceholderFrame';
import ThemeAwareImage from '../ThemeAwareImage';

export interface EditorialMediaEntry {
  readonly id: string;
  readonly label: string;
  readonly src: string;
  readonly darkSrc?: string;
  readonly alt: string;
  readonly width: number;
  readonly height: number;
  readonly isPortrait: boolean;
}

/**
 * Extracts navigable miniature pages/screens for an editorial project so
 * visitors can flip through print spreads or prototype screens in-place.
 */
export function getEditorialMediaEntries(
  project: ProjectItem,
): EditorialMediaEntry[] {
  const isPrint = project.designCategory === 'editorial-print';

  if (project.spreads && project.spreads.length > 0) {
    return project.spreads
      .filter((s) => Boolean(s.imageSrc))
      .map((s, idx) => ({
        id: s.id,
        label: s.label || s.title || `Page ${idx + 1}`,
        src: s.imageSrc as string,
        alt: s.alt || `${project.title} page ${idx + 1}`,
        width: s.width ?? (isPrint ? 502 : 1600),
        height: s.height ?? (isPrint ? 657 : 1000),
        isPortrait:
          s.orientation === 'portrait' ||
          s.aspectRatio === '3:4' ||
          isPrint,
      }));
  }

  if (project.galleryScreens && project.galleryScreens.length > 0) {
    return project.galleryScreens.map((sc, idx) => ({
      id: sc.id,
      label: sc.title || `Screen ${idx + 1}`,
      src: sc.lightSrc,
      darkSrc: sc.darkSrc,
      alt: sc.alt || `${project.title} screen ${idx + 1}`,
      width: sc.width ?? 1600,
      height: sc.height ?? 1000,
      isPortrait: sc.orientation === 'portrait',
    }));
  }

  if (project.heroMedia) {
    return [
      {
        id: `${project.id}-hero`,
        label: 'Cover',
        src: project.heroMedia.lightSrc,
        darkSrc: project.heroMedia.darkSrc,
        alt: project.heroMedia.alt || project.title,
        width: project.heroMedia.width ?? (isPrint ? 502 : 1600),
        height: project.heroMedia.height ?? (isPrint ? 657 : 1000),
        isPortrait: isPrint,
      },
    ];
  }

  return [];
}

export function getEditorialStudyMetaLine(project: ProjectItem): string {
  const countLabel = project.spreads?.length
    ? `${project.spreads.length} ${project.spreads.length === 1 ? 'page' : 'pages'}`
    : project.galleryScreens?.length
      ? `${project.galleryScreens.length} ${project.galleryScreens.length === 1 ? 'screen' : 'screens'}`
      : '1 study';

  return project.role ? `${countLabel} · ${project.role}` : countLabel;
}

function SafeSpecimenImg({
  src,
  alt,
  width,
  height,
  sizes,
  className,
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
  sizes: string;
  className: string;
}) {
  if (isExternalHttpUrl(src)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className={className}
      />
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      sizes={sizes}
      loading="lazy"
      className={className}
    />
  );
}

export interface EditorialSpecimenViewportProps {
  readonly project: ProjectItem;
  readonly entry: EditorialMediaEntry | null;
  readonly indexLabel: string;
  readonly frameStyle: ShowcaseFrameStyle;
  readonly isActive?: boolean;
  readonly compact?: boolean;
  readonly forceAspect?: 'auto' | 'landscape' | 'stage';
  readonly pageCount?: number;
}

/**
 * Shared monochrome miniature sheet frame for 03. Design & Editorial layouts.
 * Handles portrait print spreads cleanly alongside landscape UI/prototype sheets
 * with optional subtle monochrome window chrome and multi-page stack depth hint.
 */
export default function EditorialSpecimenViewport({
  project,
  entry,
  indexLabel,
  frameStyle,
  isActive = true,
  compact = false,
  forceAspect = 'auto',
  pageCount = 0,
}: EditorialSpecimenViewportProps) {
  const isPortrait =
    project.designCategory === 'editorial-print' || Boolean(entry?.isPortrait);
  const showChrome = frameStyle === 'window-chrome' && !compact;
  const categoryLabel = project.designCategory
    ? getDesignCategoryLabel(project.designCategory)
    : 'Design & Editorial';

  const aspectClass =
    forceAspect === 'landscape'
      ? 'aspect-[16/10]'
      : forceAspect === 'stage'
        ? isPortrait
          ? 'aspect-[4/3] sm:aspect-[16/10] architectural-dot-grid p-4 sm:p-6'
          : 'aspect-[16/10]'
        : isPortrait
          ? 'aspect-[502/657]'
          : 'aspect-[16/10]';

  const showStackEdge = isPortrait && pageCount > 1 && !compact && forceAspect !== 'stage';

  return (
    <div className={`relative ${showStackEdge ? 'pb-1.5 pr-1.5' : ''}`}>
      {showStackEdge && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1.5 right-0 bottom-0 left-1.5 border border-zinc-900/12 bg-[#ECEAE4] dark:border-white/10 dark:bg-[#17171C]"
        />
      )}

      <div
        className={`relative overflow-hidden border bg-[#F4F4F5] transition-colors duration-200 dark:bg-[#111113] ${
          isActive
            ? 'border-zinc-900/25 shadow-[0_14px_34px_-22px_rgba(9,9,11,0.32)] dark:border-white/25 dark:shadow-[0_18px_42px_-22px_rgba(0,0,0,0.85)]'
            : 'border-zinc-900/12 dark:border-white/10'
        }`}
      >
        {showChrome && (
          <div className="flex h-7 items-center justify-between gap-2 border-b border-zinc-900/10 bg-[#FAFAFA] px-2.5 dark:border-white/10 dark:bg-[#141418]">
            <span className="truncate font-mono text-[9.5px] tracking-[0.12em] uppercase text-[#52525B] dark:text-[#A1A1AA]">
              <span className="tabular-nums text-[#09090B] dark:text-white">
                {indexLabel}
              </span>{' '}
              {'//'} {categoryLabel}
            </span>
            {pageCount > 1 && (
              <span className="shrink-0 font-mono text-[9px] tabular-nums tracking-[0.1em] uppercase text-[#71717A]">
                {pageCount} {isPortrait ? 'PP' : 'SC'}
              </span>
            )}
          </div>
        )}

        <div className={`relative w-full overflow-hidden ${aspectClass}`}>
          {entry ? (
            entry.darkSrc && entry.darkSrc !== entry.src ? (
              <ThemeAwareImage
                key={`${project.id}-${entry.id}`}
                lightSrc={entry.src}
                darkSrc={entry.darkSrc}
                alt={entry.alt}
                width={entry.width}
                height={entry.height}
                activeOnly
                sizes={
                  compact
                    ? '200px'
                    : isPortrait
                      ? '(max-width: 1024px) 75vw, 440px'
                      : '(max-width: 1024px) 92vw, 760px'
                }
                className="flex h-full w-full items-center justify-center"
                imgClassName={
                  forceAspect === 'stage' && isPortrait
                    ? 'block max-h-full w-auto max-w-full border border-zinc-900/15 bg-white object-contain shadow-sm dark:border-white/15'
                    : 'block h-full w-full object-cover object-top'
                }
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <SafeSpecimenImg
                  src={entry.src}
                  alt={entry.alt}
                  width={entry.width}
                  height={entry.height}
                  sizes={
                    compact
                      ? '200px'
                      : isPortrait
                        ? '(max-width: 1024px) 75vw, 440px'
                        : '(max-width: 1024px) 92vw, 760px'
                  }
                  className={
                    forceAspect === 'stage' && isPortrait
                      ? 'block max-h-full w-auto max-w-full border border-zinc-900/15 bg-white object-contain shadow-sm dark:border-white/15'
                      : forceAspect === 'landscape' && isPortrait
                        ? 'block h-full w-full object-cover object-top'
                        : 'block h-full w-full object-cover object-top'
                  }
                />
              </div>
            )
          ) : (
            <ProjectPlaceholderFrame
              label={project.placeholderLabel}
              tone={project.placeholderTone}
              iconType={project.iconType}
              aspectRatio={project.aspectRatio}
            />
          )}
        </div>
      </div>
    </div>
  );
}
