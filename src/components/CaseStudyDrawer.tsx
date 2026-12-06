'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Code2,
  Layers,
  Maximize2,
  X,
} from 'lucide-react';
import type { ProjectItem, ProjectScreenItem } from '../data/projects';
import {
  cycleScreenIndex,
  formatLightboxCounter,
  getDrawerSections,
  type DrawerSectionId,
} from '../lib/drawerNavigation';
import { getProjectTierLabel } from '../lib/portfolio';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';
import ProjectPlaceholderFrame from './ProjectPlaceholderFrame';
import ThemeAwareImage from './ThemeAwareImage';

const DRAWER_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface CaseStudyDrawerProps {
  project: ProjectItem | null;
  previousProject: ProjectItem | null;
  nextProject: ProjectItem | null;
  onClose: () => void;
  onNavigate: (project: ProjectItem) => void;
}

/**
 * Modular Case Study Body — cleanly decoupled from drawer chrome so it can be
 * migrated directly into a Next.js `/work/[slug]/page.tsx` route later.
 */
export function CaseStudyBody({
  project,
  onInspectScreen,
}: {
  project: ProjectItem;
  onInspectScreen?: (screen: ProjectScreenItem) => void;
}) {
  const hasThemeAdaptiveHero =
    project.heroMedia &&
    project.heroMedia.lightSrc !== project.heroMedia.darkSrc;
  const hasThemeAdaptiveGallery = Boolean(
    project.galleryScreens?.some((screen) => screen.lightSrc !== screen.darkSrc),
  );

  return (
    <div className="space-y-10 px-6 py-7 sm:px-8 sm:py-8">
      {/* 2. Hero Visual (Screenshot when available, else architectural placeholder) */}
      <div className="border border-[#E4E4E7] bg-white dark:border-[#27272A] dark:bg-[#09090B]">
        {project.heroMedia ? (
          <div>
            <ThemeAwareImage
              lightSrc={project.heroMedia.lightSrc}
              darkSrc={project.heroMedia.darkSrc}
              alt={project.heroMedia.alt}
              sizes="(max-width: 768px) 100vw, 640px"
            />
            {project.heroMedia.caption && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E4E7] bg-[#FAFAFA] px-4 py-2.5 font-mono text-[11px] text-[#71717A] dark:border-[#27272A] dark:bg-[#161618] dark:text-[#A1A1AA]">
                <span>{project.heroMedia.caption}</span>
                <span>
                  {hasThemeAdaptiveHero ? 'Synced with theme' : 'Live capture'}
                </span>
              </div>
            )}
          </div>
        ) : (
          <ProjectPlaceholderFrame
            label={project.placeholderLabel}
            tone={project.placeholderTone}
            iconType={project.iconType}
            aspectRatio="16:9"
            showRegistrationMarks
          />
        )}
      </div>

      {/* 3. Prominent "Project Specs & Build Transparency" Card (2x2 metadata grid + optional evaluation strip) */}
      <section
        id="drawer-section-specs"
        data-drawer-section="specs"
        aria-labelledby="drawer-specs-heading"
        className="scroll-mt-6"
      >
        <div className="mb-3 flex items-baseline justify-between">
          <h3
            id="drawer-specs-heading"
            className="text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]"
          >
            Project Specs &amp; Build Transparency
          </h3>
          <span className="font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
            {project.index} · {project.slug}
          </span>
        </div>

        <div className="grid grid-cols-1 border border-[#E4E4E7] bg-[#FAFAFA] dark:border-[#27272A] dark:bg-[#161618] sm:grid-cols-2">
          {/* Cell 1: Role */}
          <div className="border-b border-[#E4E4E7] p-4 dark:border-[#27272A] sm:border-r">
            <div className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
              Role
            </div>
            <p className="mt-1.5 text-sm font-medium leading-snug text-[#09090B] dark:text-[#FAFAFA]">
              {project.role}
            </p>
          </div>

          {/* Cell 2: Scope / Context */}
          <div className="border-b border-[#E4E4E7] p-4 dark:border-[#27272A]">
            <div className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
              Scope / Context
            </div>
            <p className="mt-1.5 text-sm font-medium leading-snug text-[#09090B] dark:text-[#FAFAFA]">
              {project.clientOrContext}
            </p>
          </div>

          {/* Cell 3: Build Approach */}
          <div className="border-b border-[#E4E4E7] p-4 dark:border-[#27272A] sm:border-r sm:border-b-0">
            <div className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
              Build Approach
            </div>
            <p className="mt-1.5 text-sm font-medium leading-snug text-[#09090B] dark:text-[#FAFAFA]">
              {project.buildApproach}
            </p>
          </div>

          {/* Cell 4: Tech Stack (clean unboxed monospace list) */}
          <div className="p-4">
            <div className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
              Tech Stack
            </div>
            <p className="mt-1.5 font-mono text-xs leading-relaxed text-[#18181B] dark:text-[#E4E4E7]">
              {project.stack.join(' · ')}
            </p>
          </div>
        </div>

        {/* Verified Evaluation / Architecture Metrics Strip */}
        {project.metrics && project.metrics.length > 0 && (
          <div className="grid grid-cols-2 border-x border-b border-[#E4E4E7] bg-white dark:border-[#27272A] dark:bg-[#111113] sm:grid-cols-4">
            {project.metrics.map((metric, idx) => (
              <div
                key={metric.label}
                className={`p-3.5 ${
                  idx % 2 === 0
                    ? 'border-r border-[#E4E4E7] dark:border-[#27272A]'
                    : ''
                } ${
                  idx < 2
                    ? 'border-b border-[#E4E4E7] dark:border-[#27272A] sm:border-b-0'
                    : ''
                } ${
                  idx < project.metrics!.length - 1
                    ? 'sm:border-r sm:border-[#E4E4E7] sm:dark:border-[#27272A]'
                    : ''
                }`}
              >
                <div className="font-mono text-base font-medium tabular-nums text-[#09090B] dark:text-[#FAFAFA]">
                  {metric.value}
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-[#18181B] dark:text-[#E4E4E7]">
                  {metric.label}
                </div>
                {metric.detail && (
                  <div className="mt-0.5 font-mono text-[10px] text-[#71717A] dark:text-[#A1A1AA]">
                    {metric.detail}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Problem & UX Goal */}
      <section
        id="drawer-section-problem"
        data-drawer-section="problem"
        aria-labelledby="drawer-problem-heading"
        className="scroll-mt-6"
      >
        <h3
          id="drawer-problem-heading"
          className="font-serif text-xl font-medium tracking-[-0.015em] text-[#09090B] dark:text-[#FAFAFA]"
        >
          Problem &amp; UX Goal
        </h3>
        <p className="mt-3 text-sm leading-relaxed text-[#52525B] dark:text-[#D4D4D8] sm:text-[15px]">
          {project.problemStatement}
        </p>
      </section>

      {/* 4b. System Architecture Blueprint (when documented) */}
      {project.architectureLayers && project.architectureLayers.length > 0 && (
        <section
          id="drawer-section-architecture"
          data-drawer-section="architecture"
          aria-labelledby="drawer-architecture-heading"
          className="scroll-mt-6"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h3
              id="drawer-architecture-heading"
              className="font-serif text-xl font-medium tracking-[-0.015em] text-[#09090B] dark:text-[#FAFAFA]"
            >
              {project.architectureHeading ?? '4-Layer System Architecture'}
            </h3>
            <span className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
              {project.architectureTag ?? 'Modular Monolith'}
            </span>
          </div>

          <div className="mt-4 divide-y divide-[#E4E4E7] border-t border-b border-[#E4E4E7] dark:divide-[#27272A] dark:border-[#27272A]">
            {project.architectureLayers.map((layer) => (
              <div
                key={layer.index}
                className="grid grid-cols-1 gap-2 py-3.5 sm:grid-cols-12 sm:gap-4"
              >
                <div className="flex items-baseline gap-2.5 sm:col-span-4">
                  <span className="font-mono text-[11px] font-medium tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                    {layer.index}
                  </span>
                  <span className="text-xs font-medium text-[#09090B] dark:text-[#FAFAFA]">
                    {layer.name}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#52525B] dark:text-[#D4D4D8] sm:col-span-8">
                  {layer.summary}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 5. Production Interface Showcase (Screenshots) OR Visual Wireframe Exploration */}
      <section
        id="drawer-section-screens"
        data-drawer-section="screens"
        aria-labelledby="drawer-wireframes-heading"
        className="scroll-mt-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3
            id="drawer-wireframes-heading"
            className="font-serif text-xl font-medium tracking-[-0.015em] text-[#09090B] dark:text-[#FAFAFA]"
          >
            {project.galleryScreens && project.galleryScreens.length > 0
              ? 'Production Interface Showcase'
              : 'Visual Wireframe Exploration'}
          </h3>
          <span className="font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
            {project.galleryScreens && project.galleryScreens.length > 0
              ? `${project.galleryScreens.length} screens · ${
                  hasThemeAdaptiveGallery
                    ? 'Light / Dark adaptive'
                    : 'Click to inspect'
                }`
              : `${project.wireframeLabels.length} artifacts`}
          </span>
        </div>

        {project.galleryScreens && project.galleryScreens.length > 0 ? (
          <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2">
            {project.galleryScreens.map((screen) => {
              const isCompactRatio =
                screen.orientation === 'portrait' ||
                screen.orientation === 'square';
              return (
                <figure
                  key={screen.id}
                  className={`flex flex-col border border-[#E4E4E7] bg-[#FAFAFA] dark:border-[#27272A] dark:bg-[#161618] ${
                    isCompactRatio ? '' : 'sm:col-span-2'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onInspectScreen?.(screen)}
                    aria-label={`Inspect ${screen.title} full screen`}
                    className={`group relative block w-full cursor-zoom-in overflow-hidden text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
                      isCompactRatio
                        ? 'architectural-dot-grid flex h-[340px] items-center justify-center bg-[#F4F4F5] p-3.5 dark:bg-[#141416]'
                        : 'bg-white dark:bg-[#09090B]'
                    }`}
                  >
                    <ThemeAwareImage
                      lightSrc={screen.lightSrc}
                      darkSrc={screen.darkSrc}
                      alt={screen.alt}
                      width={screen.width}
                      height={screen.height}
                      sizes={
                        isCompactRatio
                          ? '(max-width: 768px) 100vw, 320px'
                          : '(max-width: 768px) 100vw, 640px'
                      }
                      className={
                        isCompactRatio
                          ? 'flex h-full w-full items-center justify-center'
                          : ''
                      }
                      imgClassName={
                        isCompactRatio
                          ? 'block max-h-full w-auto max-w-full border border-[#D4D4D8] object-contain shadow-xs dark:border-[#27272A]'
                          : 'block h-auto w-full object-cover object-top'
                      }
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1.5 border border-[#09090B]/20 bg-white/95 px-2.5 py-1 font-mono text-[10px] text-[#09090B] opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 dark:border-[#FAFAFA]/20 dark:bg-[#09090B]/95 dark:text-[#FAFAFA]"
                    >
                      <Maximize2 className="h-3 w-3" strokeWidth={1.5} />
                      <span>Inspect</span>
                    </span>
                  </button>

                  <figcaption className="flex-1 border-t border-[#E4E4E7] bg-white px-4 py-3.5 dark:border-[#27272A] dark:bg-[#111113]">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-xs font-medium text-[#09090B] dark:text-[#FAFAFA]">
                        {screen.title}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                        {screen.index}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                      {screen.subtitle}
                    </p>
                  </figcaption>
                </figure>
              );
            })}
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {project.wireframeLabels.map((label, idx) => (
              <div
                key={label}
                className="flex flex-col border border-[#E4E4E7] bg-[#FAFAFA] dark:border-[#27272A] dark:bg-[#161618]"
              >
                <div className="architectural-wire-grid relative flex aspect-[4/3] w-full flex-col items-center justify-center bg-[#EAEAEA] px-4 text-center dark:bg-[#141416]">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-2.5 left-2.5 h-2.5 w-2.5 border-t border-l border-[#18181B]/30 dark:border-[#E4E4E7]/25"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-2.5 right-2.5 h-2.5 w-2.5 border-t border-r border-[#18181B]/30 dark:border-[#E4E4E7]/25"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-2.5 left-2.5 h-2.5 w-2.5 border-b border-l border-[#18181B]/30 dark:border-[#E4E4E7]/25"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-2.5 right-2.5 h-2.5 w-2.5 border-b border-r border-[#18181B]/30 dark:border-[#E4E4E7]/25"
                  />
                  <Layers
                    className="h-5 w-5 text-[#71717A] dark:text-[#A1A1AA]"
                    strokeWidth={1.5}
                  />
                  <span className="mt-2 font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                    Figma Wireframe 0{idx + 1}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-[#E4E4E7] bg-white px-3.5 py-2.5 dark:border-[#27272A] dark:bg-[#111113]">
                  <span className="text-xs font-medium text-[#18181B] dark:text-[#FAFAFA]">
                    {label}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                    0{idx + 1}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 6. Key UX & Engineering Decisions */}
      <section
        id="drawer-section-decisions"
        data-drawer-section="decisions"
        aria-labelledby="drawer-decisions-heading"
        className="scroll-mt-6"
      >
        <h3
          id="drawer-decisions-heading"
          className="font-serif text-xl font-medium tracking-[-0.015em] text-[#09090B] dark:text-[#FAFAFA]"
        >
          Key UX &amp; Engineering Decisions
        </h3>

        <ol className="mt-4 divide-y divide-[#E4E4E7] border-t border-b border-[#E4E4E7] dark:divide-[#27272A] dark:border-[#27272A]">
          {project.uxDecisions.map((decision, idx) => (
            <li key={decision} className="flex items-start gap-4 py-4">
              <span className="mt-0.5 font-mono text-xs font-medium tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                0{idx + 1}
              </span>
              <p className="text-sm leading-relaxed text-[#18181B] dark:text-[#E4E4E7]">
                {decision}
              </p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export default function CaseStudyDrawer({
  project,
  previousProject,
  nextProject,
  onClose,
  onNavigate,
}: CaseStudyDrawerProps) {
  const prefersReducedMotion = useSafeReducedMotion();
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const isJumpingRef = useRef(false);
  const jumpTimeoutRef = useRef<number | null>(null);
  const [inspectedScreenId, setInspectedScreenId] = useState<string | null>(
    null,
  );
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeSection, setActiveSection] = useState<DrawerSectionId>('specs');

  const isOpen = project !== null;
  const galleryScreens = useMemo(
    () => project?.galleryScreens ?? [],
    [project?.galleryScreens],
  );
  const activeScreenIndex =
    project && inspectedScreenId
      ? galleryScreens.findIndex((s) => s.id === inspectedScreenId)
      : -1;
  const activeScreen: ProjectScreenItem | null =
    activeScreenIndex >= 0 ? galleryScreens[activeScreenIndex] : null;
  const drawerSections = useMemo(
    () => (project ? getDrawerSections(project) : []),
    [project],
  );

  // Scrollbar-compensated body lock + focus capture & restoration
  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    const prevPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPaddingRight;
      const target = previousFocusRef.current;
      previousFocusRef.current = null;
      if (target && target.isConnected) {
        target.focus();
      }
    };
  }, [isOpen]);

  const handleStepLightbox = useCallback(
    (direction: -1 | 1) => {
      if (galleryScreens.length <= 1 || activeScreenIndex < 0) return;
      const nextIdx = cycleScreenIndex(
        activeScreenIndex,
        galleryScreens.length,
        direction,
      );
      if (nextIdx >= 0 && galleryScreens[nextIdx]) {
        setInspectedScreenId(galleryScreens[nextIdx].id);
      }
    },
    [activeScreenIndex, galleryScreens],
  );

  // Keyboard handling: Esc closes lightbox first then drawer; ArrowLeft/Right cycles lightbox
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (activeScreen) {
          setInspectedScreenId(null);
        } else {
          onClose();
        }
        return;
      }
      if (activeScreen && galleryScreens.length > 1) {
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          handleStepLightbox(1);
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          handleStepLightbox(-1);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, activeScreen, galleryScreens.length, handleStepLightbox, onClose]);

  // Reset drawer scroll position when switching projects & focus close button on open
  useEffect(() => {
    if (!project) return;
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = 0;
    }
    const rafId = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [project]);

  useEffect(() => {
    return () => {
      if (jumpTimeoutRef.current !== null) {
        window.clearTimeout(jumpTimeoutRef.current);
      }
    };
  }, []);

  // Track drawer scroll progress and active jump-nav section
  const handleDrawerScroll = useCallback(() => {
    const el = scrollAreaRef.current;
    if (!el) return;
    const maxScroll = Math.max(el.scrollHeight - el.clientHeight, 1);
    const ratio = Math.max(0, Math.min(1, el.scrollTop / maxScroll));
    setScrollProgress(ratio);

    if (isJumpingRef.current) {
      if (jumpTimeoutRef.current !== null) {
        window.clearTimeout(jumpTimeoutRef.current);
      }
      jumpTimeoutRef.current = window.setTimeout(() => {
        isJumpingRef.current = false;
        jumpTimeoutRef.current = null;
      }, 140);
      return;
    }

    const sections = el.querySelectorAll<HTMLElement>('[data-drawer-section]');
    const containerTop = el.getBoundingClientRect().top;
    let current: DrawerSectionId = 'specs';

    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 4 && sections.length > 0) {
      const lastId = sections[sections.length - 1].dataset
        .drawerSection as DrawerSectionId | undefined;
      if (lastId) {
        setActiveSection(lastId);
        return;
      }
    }

    sections.forEach((sec) => {
      const offsetTop = sec.getBoundingClientRect().top - containerTop;
      if (offsetTop <= 140) {
        const id = sec.dataset.drawerSection as DrawerSectionId | undefined;
        if (id) current = id;
      }
    });
    setActiveSection(current);
  }, []);

  const handleJumpToSection = (sectionId: DrawerSectionId, domId: string) => {
    const container = scrollAreaRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(`#${domId}`);
    if (!target) return;
    if (jumpTimeoutRef.current !== null) {
      window.clearTimeout(jumpTimeoutRef.current);
      jumpTimeoutRef.current = null;
    }
    if (!prefersReducedMotion) {
      isJumpingRef.current = true;
      jumpTimeoutRef.current = window.setTimeout(() => {
        isJumpingRef.current = false;
        jumpTimeoutRef.current = null;
      }, 900);
    } else {
      isJumpingRef.current = false;
    }
    setActiveSection(sectionId);
    const topOffset =
      target.getBoundingClientRect().top -
      container.getBoundingClientRect().top +
      container.scrollTop -
      20;
    container.scrollTo({
      top: Math.max(0, topOffset),
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  const handleCloseDrawer = () => {
    setInspectedScreenId(null);
    setScrollProgress(0);
    setActiveSection('specs');
    onClose();
  };

  const handleNavigateProject = (target: ProjectItem) => {
    setInspectedScreenId(null);
    setScrollProgress(0);
    setActiveSection('specs');
    onNavigate(target);
  };

  const transitionDuration = prefersReducedMotion ? 0.01 : 0.34;

  return (
    <>
      <AnimatePresence>
        {project && (
          <motion.div
            key="case-study-drawer-root"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0.01 : 0.24,
              ease: DRAWER_EASE,
            }}
            className="fixed inset-0 z-50"
          >
            {/* Translucent charcoal backdrop overlay */}
            <div
              onClick={handleCloseDrawer}
              aria-hidden="true"
              className="absolute inset-0 bg-black/35 backdrop-blur-[2px] dark:bg-black/60"
            />

            {/* Slide-over drawer panel — stays mounted with full content during exit */}
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="case-study-drawer-title"
              data-testid="case-study-drawer"
              initial={prefersReducedMotion ? { opacity: 0 } : { x: '100%' }}
              animate={prefersReducedMotion ? { opacity: 1 } : { x: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { x: '100%' }}
              transition={{
                duration: transitionDuration,
                ease: DRAWER_EASE,
              }}
              className="absolute top-0 right-0 flex h-full w-full max-w-[680px] flex-col border-l border-[#E4E4E7] bg-white shadow-2xl dark:border-[#27272A] dark:bg-[#111113]"
            >
              {/* 1. Sticky Drawer Header + Compact Jump-Nav + 1px Reading Progress Hairline */}
              <header className="sticky top-0 z-20 border-b border-[#E4E4E7] bg-white dark:border-[#27272A] dark:bg-[#111113]">
                <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-3.5 sm:px-8">
                  <div className="min-w-0">
                    <div className="font-mono text-xs tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                      {getProjectTierLabel(project)}
                    </div>
                    <h2
                      id="case-study-drawer-title"
                      className="mt-1 truncate font-serif text-2xl font-medium tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA] sm:text-3xl"
                    >
                      {project.title}
                    </h2>
                  </div>

                  <button
                    ref={closeButtonRef}
                    type="button"
                    onClick={handleCloseDrawer}
                    aria-label="Close case study drawer"
                    className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-[#E4E4E7] bg-white text-[#18181B] transition-colors duration-150 hover:border-[#09090B] hover:bg-[#FAFAFA] dark:border-[#27272A] dark:bg-[#161618] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                  >
                    <X className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>

                {/* Compact Monospace Jump-Nav */}
                <nav
                  aria-label="Case study sections"
                  className="flex items-center gap-4 overflow-x-auto border-t border-[#E4E4E7]/80 px-6 py-2.5 dark:border-[#27272A]/80 sm:px-8"
                >
                  {drawerSections.map((sec) => {
                    const isActive = activeSection === sec.id;
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => handleJumpToSection(sec.id, sec.domId)}
                        aria-current={isActive ? 'true' : undefined}
                        className={`shrink-0 cursor-pointer font-mono text-[11px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
                          isActive
                            ? 'font-medium text-[#09090B] underline underline-offset-4 dark:text-[#FAFAFA]'
                            : 'text-[#71717A] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]'
                        }`}
                      >
                        {sec.label}
                      </button>
                    );
                  })}
                </nav>

                {/* 1px scaleX Reading Progress Hairline */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-px overflow-hidden bg-transparent"
                >
                  <div
                    data-testid="drawer-progress-bar"
                    style={{ transform: `scaleX(${scrollProgress})` }}
                    className="h-full w-full origin-left bg-[#09090B] dark:bg-[#FAFAFA]"
                  />
                </div>
              </header>

              {/* Scrollable Drawer Content (Blocks 2–6) with subtle crossfade when cycling projects */}
              <div
                ref={scrollAreaRef}
                onScroll={handleDrawerScroll}
                className="flex-1 overflow-y-auto overscroll-contain"
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={project.slug}
                    initial={
                      prefersReducedMotion ? false : { opacity: 0, y: 8 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
                    transition={{
                      duration: prefersReducedMotion ? 0.01 : 0.22,
                      ease: DRAWER_EASE,
                    }}
                  >
                    <CaseStudyBody
                      project={project}
                      onInspectScreen={(screen) =>
                        setInspectedScreenId(screen.id)
                      }
                    />
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* 7. Sticky Bottom Drawer Navigation */}
              <footer className="sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E4E7] bg-white px-6 py-4 dark:border-[#27272A] dark:bg-[#111113] sm:px-8">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!previousProject}
                    onClick={() =>
                      previousProject && handleNavigateProject(previousProject)
                    }
                    aria-label={
                      previousProject
                        ? `Previous Project: ${previousProject.title}`
                        : 'Previous Project'
                    }
                    className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-sm border border-[#E4E4E7] bg-white px-3.5 py-2 text-xs font-medium text-[#18181B] transition-colors duration-150 hover:border-[#09090B] hover:bg-[#FAFAFA] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#27272A] dark:bg-[#161618] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>Previous Project</span>
                  </button>

                  <button
                    type="button"
                    disabled={!nextProject}
                    onClick={() =>
                      nextProject && handleNavigateProject(nextProject)
                    }
                    aria-label={
                      nextProject
                        ? `Next Project: ${nextProject.title}`
                        : 'Next Project'
                    }
                    className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-sm border border-[#E4E4E7] bg-white px-3.5 py-2 text-xs font-medium text-[#18181B] transition-colors duration-150 hover:border-[#09090B] hover:bg-[#FAFAFA] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#27272A] dark:bg-[#161618] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                  >
                    <span>Next Project</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {project.repoUrl && (
                    <a
                      href={project.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-sm border border-[#E4E4E7] bg-white px-3 py-2 font-mono text-[11px] font-medium text-[#18181B] transition-colors duration-150 hover:border-[#09090B] hover:bg-[#FAFAFA] dark:border-[#27272A] dark:bg-[#161618] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                    >
                      <Code2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>GitHub</span>
                    </a>
                  )}

                  {project.liveUrl ? (
                    <a
                      href={project.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-sm border border-[#09090B] bg-[#09090B] px-3.5 py-2 font-mono text-[11px] font-medium text-white transition-colors duration-150 hover:bg-[#27272A] dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                    >
                      <span>
                        {project.liveLabel ??
                          project.liveUrl.replace(/^https?:\/\//, '')}
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="inline-flex min-h-9 cursor-not-allowed items-center rounded-sm border border-[#E4E4E7] bg-[#FAFAFA] px-3.5 py-1.5 font-mono text-[11px] text-[#71717A] dark:border-[#27272A] dark:bg-[#161618] dark:text-[#A1A1AA] whitespace-nowrap"
                    >
                      Live Preview Coming Soon
                    </button>
                  )}
                </div>
              </footer>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* High-contrast Monochrome Fullscreen Lightbox with Keyboard & Button Cycling */}
      <AnimatePresence>
        {activeScreen && (
          <motion.div
            key="screen-lightbox-overlay"
            role="dialog"
            aria-modal="true"
            aria-label={`${activeScreen.title} fullscreen preview`}
            data-testid="screen-lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0.01 : 0.2,
              ease: DRAWER_EASE,
            }}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs sm:p-8"
            onClick={() => setInspectedScreenId(null)}
          >
            <motion.div
              initial={
                prefersReducedMotion ? false : { opacity: 0, scale: 0.985 }
              }
              animate={{ opacity: 1, scale: 1 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.985 }}
              transition={{
                duration: prefersReducedMotion ? 0.01 : 0.22,
                ease: DRAWER_EASE,
              }}
              className="w-full max-w-6xl border border-[#27272A] bg-white shadow-2xl dark:bg-[#111113]"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-4 border-b border-[#E4E4E7] px-5 py-3.5 dark:border-[#27272A]">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                    <span>{activeScreen.index}</span>
                    <span aria-hidden="true">·</span>
                    <span>{project?.title}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {activeScreen.lightSrc !== activeScreen.darkSrc
                        ? 'Adaptive Light / Dark UI'
                        : 'Production Capture'}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-sm font-medium text-[#09090B] dark:text-[#FAFAFA]">
                    {activeScreen.title}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {galleryScreens.length > 1 && (
                    <>
                      <span
                        data-testid="lightbox-counter"
                        className="mr-1 font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]"
                      >
                        {formatLightboxCounter(
                          activeScreenIndex,
                          galleryScreens.length,
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleStepLightbox(-1)}
                        aria-label="Previous screen"
                        className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-[#E4E4E7] bg-white text-[#18181B] transition-colors hover:border-[#09090B] dark:border-[#27272A] dark:bg-[#161618] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                      >
                        <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStepLightbox(1)}
                        aria-label="Next screen"
                        className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-[#E4E4E7] bg-white text-[#18181B] transition-colors hover:border-[#09090B] dark:border-[#27272A] dark:bg-[#161618] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                      >
                        <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => setInspectedScreenId(null)}
                    aria-label="Close fullscreen preview"
                    className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-[#E4E4E7] bg-white text-[#18181B] transition-colors hover:border-[#09090B] dark:border-[#27272A] dark:bg-[#161618] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                  >
                    <X className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>
              </div>

              <div className="bg-[#FAFAFA] p-3 dark:bg-[#09090B] sm:p-5">
                <div className="flex items-center justify-center border border-[#E4E4E7] bg-white p-2 dark:border-[#27272A] dark:bg-[#111113]">
                  <ThemeAwareImage
                    lightSrc={activeScreen.lightSrc}
                    darkSrc={activeScreen.darkSrc}
                    alt={activeScreen.alt}
                    width={activeScreen.width}
                    height={activeScreen.height}
                    sizes="(max-width: 1280px) 100vw, 1152px"
                    className="flex items-center justify-center"
                    imgClassName="block max-h-[74vh] w-auto max-w-full object-contain"
                  />
                </div>
                <p className="mt-3 text-xs leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                  {activeScreen.subtitle}
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
