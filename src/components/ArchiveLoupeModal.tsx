'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  X,
} from 'lucide-react';
import type { ProjectItem } from '../data/projects';
import { isExternalHttpUrl } from '../lib/cmsValidation';
import { getDesignCategoryLabel } from '../lib/portfolio';
import { dispatchWorkbenchAudioCue } from '../lib/telemetry';

export interface LoupePlateItem {
  id: string;
  indexLabel: string;
  badge: string;
  title: string;
  caption: string;
  src: string;
  alt: string;
  width: number;
  height: number;
}

export function extractArchiveLoupePlates(
  project: ProjectItem | null,
): LoupePlateItem[] {
  if (!project) return [];

  if (project.spreads && project.spreads.length > 0) {
    return project.spreads
      .filter((spread): spread is typeof spread & { imageSrc: string } =>
        Boolean(spread.imageSrc),
      )
      .map((spread, idx) => ({
        id: spread.id,
        indexLabel: spread.index || String(idx + 1).padStart(2, '0'),
        badge: spread.label,
        title: spread.title,
        caption: spread.caption,
        src: spread.imageSrc,
        alt: spread.alt,
        width: spread.width ?? 1200,
        height: spread.height ?? 1600,
      }));
  }

  if (project.galleryScreens && project.galleryScreens.length > 0) {
    return project.galleryScreens.map((screen, idx) => ({
      id: screen.id,
      indexLabel: screen.index || String(idx + 1).padStart(2, '0'),
      badge: `Screen ${String(idx + 1).padStart(2, '0')}`,
      title: screen.title,
      caption: screen.subtitle,
      src: screen.darkSrc || screen.lightSrc,
      alt: screen.alt,
      width: screen.width ?? 1600,
      height: screen.height ?? 900,
    }));
  }

  if (project.heroMedia) {
    return [
      {
        id: `${project.slug}-hero`,
        indexLabel: '01',
        badge: 'Plate 01',
        title: project.title,
        caption: project.heroMedia.caption ?? project.summary,
        src: project.heroMedia.darkSrc || project.heroMedia.lightSrc,
        alt: project.heroMedia.alt,
        width: project.heroMedia.width ?? 1600,
        height: project.heroMedia.height ?? 900,
      },
    ];
  }

  return [];
}

interface ArchiveLoupeModalProps {
  project: ProjectItem | null;
  onClose: () => void;
  onOpenCaseStudy: (project: ProjectItem) => void;
}

function LoupePlateImage({
  plate,
  sizes,
  className,
}: {
  plate: LoupePlateItem;
  sizes: string;
  className: string;
}) {
  if (isExternalHttpUrl(plate.src)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={plate.src}
        alt={plate.alt}
        width={plate.width}
        height={plate.height}
        decoding="async"
        referrerPolicy="no-referrer"
        className={className}
      />
    );
  }

  return (
    <Image
      src={plate.src}
      alt={plate.alt}
      width={plate.width}
      height={plate.height}
      sizes={sizes}
      priority
      className={className}
    />
  );
}

export default function ArchiveLoupeModal({
  project,
  onClose,
  onOpenCaseStudy,
}: ArchiveLoupeModalProps) {
  const plates = useMemo(() => extractArchiveLoupePlates(project), [project]);
  const [plateState, setPlateState] = useState<{
    slug: string | null;
    index: number;
  }>({ slug: project?.slug ?? null, index: 0 });

  const activeIndex =
    plateState.slug === (project?.slug ?? null)
      ? Math.min(plateState.index, Math.max(0, plates.length - 1))
      : 0;

  const setActiveIndex = useCallback(
    (nextIndex: number) => {
      setPlateState({
        slug: project?.slug ?? null,
        index: nextIndex,
      });
    },
    [project?.slug],
  );

  const stepPlate = useCallback(
    (direction: -1 | 1) => {
      if (plates.length <= 1) return;
      dispatchWorkbenchAudioCue('switch-click');
      const nextIndex =
        (activeIndex + direction + plates.length) % plates.length;
      setActiveIndex(nextIndex);
    },
    [activeIndex, plates.length, setActiveIndex],
  );

  // Body scroll lock + keyboard navigation (ArrowLeft / ArrowRight / Escape)
  useEffect(() => {
    if (!project) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        stepPlate(-1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        stepPlate(1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [project, onClose, stepPlate]);

  if (!project || typeof document === 'undefined') {
    return null;
  }

  const activePlate = plates[activeIndex] ?? null;
  const counterLabel = `${String(activeIndex + 1).padStart(2, '0')} / ${String(
    Math.max(1, plates.length),
  ).padStart(2, '0')}`;
  const categoryLabel = project.designCategory
    ? getDesignCategoryLabel(project.designCategory)
    : 'Editorial Archive';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="archive-loupe-title"
      data-testid="archive-loupe-modal"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#09090B]/92 p-3 sm:p-6"
    >
      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden border border-[#2A2A32] bg-[#0D0D10] text-[#FAFAFA] shadow-2xl">
        {/* Top Loupe Chrome Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#23232A] bg-[#121216] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs font-medium tracking-[0.14em] uppercase text-[#FAFAFA]">
              AV // ARCHIVE LOUPE
            </span>
            <span
              aria-hidden="true"
              className="hidden h-3.5 w-px bg-[#2E2E36] sm:inline-block"
            />
            <span
              data-testid="archive-loupe-counter"
              className="font-mono text-xs tabular-nums text-[#A1A1AA]"
            >
              {counterLabel}
            </span>
            <span className="hidden font-mono text-[11px] uppercase text-[#71717A] md:inline">
              · {categoryLabel}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {project.liveUrl && (
              <a
                href={project.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden items-center gap-1.5 border border-[#2E2E36] px-2.5 py-1.5 font-mono text-[11px] text-[#D4D4D8] transition-colors hover:border-[#FAFAFA] hover:text-white sm:inline-flex"
              >
                <span>{project.liveLabel ?? 'Open Link'}</span>
                <ExternalLink className="h-3 w-3" strokeWidth={1.6} />
              </a>
            )}

            <button
              type="button"
              onClick={() => {
                dispatchWorkbenchAudioCue('switch-click');
                onClose();
                onOpenCaseStudy(project);
              }}
              data-testid="archive-loupe-case-study-btn"
              className="inline-flex cursor-pointer items-center gap-1.5 border border-[#FAFAFA] bg-[#FAFAFA] px-3 py-1.5 font-mono text-[11px] font-medium text-[#09090B] transition-colors hover:bg-[#E4E4E7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAFAFA]"
            >
              <span>Full Case Study</span>
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.7} />
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Archive Loupe"
              data-testid="archive-loupe-close-btn"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#2E2E36] bg-transparent text-[#D4D4D8] transition-colors hover:border-[#FAFAFA] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FAFAFA]"
            >
              <X className="h-4 w-4" strokeWidth={1.7} />
            </button>
          </div>
        </div>

        {/* Center Plate Viewer */}
        <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto">
          <div className="relative flex min-h-[300px] flex-1 items-center justify-center bg-[#08080A] px-4 py-6 sm:min-h-[440px] sm:px-14 sm:py-8">
            {/* Subtle corner registration marks inside the loupe viewing table */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-3 left-3 font-mono text-xs text-[#3F3F46]"
            >
              +
            </span>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-3 right-3 font-mono text-xs text-[#3F3F46]"
            >
              +
            </span>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-3 left-3 font-mono text-xs text-[#3F3F46]"
            >
              +
            </span>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-3 bottom-3 font-mono text-xs text-[#3F3F46]"
            >
              +
            </span>

            {activePlate ? (
              <div
                key={activePlate.id}
                className="flex max-h-[56vh] w-full items-center justify-center"
              >
                <LoupePlateImage
                  plate={activePlate}
                  sizes="(max-width: 1024px) 92vw, 960px"
                  className="max-h-[56vh] w-auto max-w-full border border-[#23232A] object-contain shadow-2xl"
                />
              </div>
            ) : (
              <p className="font-mono text-xs text-[#71717A]">
                No plate imagery available for this entry.
              </p>
            )}

            {plates.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => stepPlate(-1)}
                  aria-label="Previous plate"
                  data-testid="archive-loupe-prev-btn"
                  className="absolute top-1/2 left-3 z-10 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center border border-[#3F3F46] bg-[#0D0D10]/90 text-white transition-colors hover:border-[#FAFAFA] hover:bg-[#FAFAFA] hover:text-[#09090B]"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.7} />
                </button>
                <button
                  type="button"
                  onClick={() => stepPlate(1)}
                  aria-label="Next plate"
                  data-testid="archive-loupe-next-btn"
                  className="absolute top-1/2 right-3 z-10 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center border border-[#3F3F46] bg-[#0D0D10]/90 text-white transition-colors hover:border-[#FAFAFA] hover:bg-[#FAFAFA] hover:text-[#09090B]"
                >
                  <ChevronRight className="h-4 w-4" strokeWidth={1.7} />
                </button>
              </>
            )}
          </div>

          {/* Bottom Plate Metadata & Filmstrip Switcher */}
          <div className="border-t border-[#23232A] bg-[#111115] px-4 py-4 sm:px-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="font-mono text-[11px] tracking-wider uppercase text-[#8B8B96]">
                  {project.title}
                  {activePlate ? ` · ${activePlate.badge}` : ''}
                </p>
                <h3
                  id="archive-loupe-title"
                  className="mt-1 font-serif text-lg font-medium text-white sm:text-xl"
                >
                  {activePlate ? activePlate.title : project.title}
                </h3>
                {activePlate?.caption && (
                  <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[#A1A1AA] sm:text-sm">
                    {activePlate.caption}
                  </p>
                )}
              </div>

              {plates.length > 1 && (
                <div className="flex shrink-0 items-center gap-1.5 font-mono text-[11px] text-[#71717A]">
                  <button
                    type="button"
                    onClick={() => stepPlate(-1)}
                    className="inline-flex cursor-pointer items-center gap-1 border border-[#2E2E36] px-2.5 py-1.5 text-[#D4D4D8] transition-colors hover:border-[#FAFAFA] hover:text-white"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.6} />
                    <span>Prev</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => stepPlate(1)}
                    className="inline-flex cursor-pointer items-center gap-1 border border-[#2E2E36] px-2.5 py-1.5 text-[#D4D4D8] transition-colors hover:border-[#FAFAFA] hover:text-white"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.6} />
                  </button>
                </div>
              )}
            </div>

            {/* Plate Index Rail */}
            {plates.length > 1 && (
              <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-[#1E1E24] pt-3">
                {plates.map((plate, idx) => {
                  const isCurrent = idx === activeIndex;
                  return (
                    <button
                      key={plate.id}
                      type="button"
                      onClick={() => {
                        dispatchWorkbenchAudioCue('switch-click');
                        setActiveIndex(idx);
                      }}
                      className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                        isCurrent
                          ? 'border-[#FAFAFA] bg-[#FAFAFA] text-[#09090B]'
                          : 'border-[#27272A] bg-transparent text-[#A1A1AA] hover:border-[#71717A] hover:text-white'
                      }`}
                    >
                      <span className="tabular-nums opacity-70">
                        {plate.indexLabel}
                      </span>
                      <span>{plate.badge}</span>
                    </button>
                  );
                })}
                <span className="ml-auto hidden font-mono text-[10px] tracking-wider uppercase text-[#71717A] sm:inline">
                  ← / → Flip · Esc Close
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
