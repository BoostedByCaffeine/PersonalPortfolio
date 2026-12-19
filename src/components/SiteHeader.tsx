'use client';

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
} from 'react';
import { AnimatePresence, motion, useScroll } from 'motion/react';
import {
  dispatchStudioMonitorSelect,
  STUDIO_MONITOR_ACTIVE_CHANNEL_EVENT,
  type StudioChannelGroup,
  type StudioChannelSlug,
  type StudioMonitorActiveChannelDetail,
} from '../lib/studioMonitor';
import type { CmsSiteControlsConfig } from '../lib/siteControls';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';
import BrandMark from './BrandMark';
import { EDITORIAL_EASE } from './EditorialReveal';
import ThemeToggle from './ThemeToggle';
import WinterToggle from './WinterToggle';

interface NavLinkItem {
  id: 'work' | 'projects' | 'design' | 'bio' | 'certificates' | 'notes';
  label: string;
  href: string;
  sectionNumber: string;
  scrollTargetId: 'work' | 'design' | 'bio' | 'certificates' | 'notes';
  monitorSlug?: StudioChannelSlug;
}

const NAV_LINKS: readonly NavLinkItem[] = [
  {
    id: 'work',
    label: 'Work',
    href: '#work',
    sectionNumber: '02',
    scrollTargetId: 'work',
    monitorSlug: 'bloomhub',
  },
  {
    id: 'projects',
    label: 'Projects',
    href: '#projects',
    sectionNumber: '02',
    scrollTargetId: 'work',
    monitorSlug: 'kuryentipid',
  },
  {
    id: 'design',
    label: 'Design',
    href: '#design',
    sectionNumber: '03',
    scrollTargetId: 'design',
  },
  {
    id: 'bio',
    label: 'Bio',
    href: '#bio',
    sectionNumber: '04',
    scrollTargetId: 'bio',
  },
  {
    id: 'certificates',
    label: 'Certificates',
    href: '#certificates',
    sectionNumber: '05',
    scrollTargetId: 'certificates',
  },
  {
    id: 'notes',
    label: 'Notes',
    href: '#notes',
    sectionNumber: '06',
    scrollTargetId: 'notes',
  },
] as const;

type ObservedSectionId = NavLinkItem['scrollTargetId'];
const OBSERVED_SECTION_IDS: readonly ObservedSectionId[] = [
  'work',
  'design',
  'bio',
  'certificates',
  'notes',
];

const HEADER_COMPRESS_THRESHOLD = 120;

function subscribeScroll(callback: () => void) {
  window.addEventListener('scroll', callback, { passive: true });
  return () => window.removeEventListener('scroll', callback);
}

function getCompressedSnapshot() {
  return window.scrollY > HEADER_COMPRESS_THRESHOLD;
}

function getServerCompressedSnapshot() {
  return false;
}

export default function SiteHeader({
  siteControls,
}: {
  siteControls?: CmsSiteControlsConfig;
}) {
  const prefersReducedMotion = useSafeReducedMotion();
  const visibleNavLinks = NAV_LINKS.filter((link) => {
    if (!siteControls) return true;
    const s = siteControls.sections;
    if (link.id === 'work' || link.id === 'projects') return s.showSelectedWork;
    if (link.id === 'design') return s.showDesignEditorial;
    if (link.id === 'bio') return s.showWorkflow;
    if (link.id === 'certificates') return s.showCertificates;
    if (link.id === 'notes') return s.showWorkbenchNotes;
    return true;
  });
  const headerRef = useRef<HTMLElement | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [brandHovered, setBrandHovered] = useState(false);
  const [brandFocused, setBrandFocused] = useState(false);
  const [observedSection, setObservedSection] =
    useState<ObservedSectionId | null>(null);
  const [monitorGroup, setMonitorGroup] =
    useState<StudioChannelGroup>('client-flagship');

  const isCompressed = useSyncExternalStore(
    subscribeScroll,
    getCompressedSnapshot,
    getServerCompressedSnapshot,
  );
  const { scrollYProgress } = useScroll();

  // Auto-close mobile nav on Escape or desktop breakpoint resize
  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };

    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize, { passive: true });
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
    };
  }, [mobileMenuOpen]);

  // Sync active Studio Monitor channel group so scroll-spy distinguishes Work vs Projects
  useEffect(() => {
    const handleMonitorChannelChange = (event: Event) => {
      const detail = (event as CustomEvent<StudioMonitorActiveChannelDetail>)
        .detail;
      if (detail?.group) {
        setMonitorGroup(detail.group);
      }
    };
    window.addEventListener(
      STUDIO_MONITOR_ACTIVE_CHANNEL_EVENT,
      handleMonitorChannelChange,
    );
    return () => {
      window.removeEventListener(
        STUDIO_MONITOR_ACTIVE_CHANNEL_EVENT,
        handleMonitorChannelChange,
      );
    };
  }, []);

  // Scroll-spy syncing top navigation anchor highlight with work-first sections
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof IntersectionObserver === 'undefined'
    ) {
      return;
    }

    const elements = OBSERVED_SECTION_IDS.map((id) =>
      document.getElementById(id),
    ).filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const visibleSet = new Set<ObservedSectionId>();

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const id = entry.target.id as ObservedSectionId;
          if (entry.isIntersecting) {
            visibleSet.add(id);
          } else {
            visibleSet.delete(id);
          }
        });

        if (window.scrollY < 160) {
          setObservedSection(null);
          return;
        }

        const firstVisible = OBSERVED_SECTION_IDS.find((id) =>
          visibleSet.has(id),
        );
        if (firstVisible) {
          setObservedSection(firstVisible);
        }
      },
      {
        rootMargin: '-18% 0px -58% 0px',
        threshold: [0, 0.15, 0.4],
      },
    );

    elements.forEach((el) => observer.observe(el));

    const handleTopCheck = () => {
      if (window.scrollY < 160) {
        setObservedSection(null);
      }
    };
    window.addEventListener('scroll', handleTopCheck, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', handleTopCheck);
    };
  }, []);

  const activeNavId: NavLinkItem['id'] | null =
    observedSection === 'work'
      ? monitorGroup === 'hobbyist-lab'
        ? 'projects'
        : 'work'
      : observedSection;

  const barTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.24, ease: EDITORIAL_EASE };

  const scrollToNavLink = (
    event: MouseEvent<HTMLAnchorElement>,
    link: NavLinkItem,
    closeMobileDrawer: boolean,
  ) => {
    event.preventDefault();
    if (closeMobileDrawer) {
      setMobileMenuOpen(false);
    }

    if (link.monitorSlug) {
      dispatchStudioMonitorSelect(link.monitorSlug);
      setMonitorGroup(
        link.monitorSlug === 'bloomhub' ? 'client-flagship' : 'hobbyist-lab',
      );
    }
    setObservedSection(link.scrollTargetId);

    const targetEl = document.getElementById(link.scrollTargetId);
    if (!targetEl) {
      try {
        window.history.replaceState(null, '', link.href);
      } catch {
        // Ignore restricted history environments
      }
      return;
    }

    const headerHeight =
      headerRef.current?.getBoundingClientRect().height ?? 64;
    const targetTop = Math.max(
      0,
      Math.round(
        targetEl.getBoundingClientRect().top + window.scrollY - headerHeight - 8,
      ),
    );

    try {
      window.history.replaceState(null, '', link.href);
    } catch {
      // Ignore restricted history environments
    }

    requestAnimationFrame(() => {
      window.scrollTo({
        top: targetTop,
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      });
    });
  };

  return (
    <>
      {/* Full-viewport tap-outside dismiss layer below the sticky header */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            key="mobile-nav-backdrop"
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-30 bg-black/25 md:hidden"
          />
        )}
      </AnimatePresence>

      <motion.header
        ref={headerRef}
        initial={prefersReducedMotion ? false : { y: -12, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{
          duration: prefersReducedMotion ? 0 : 0.42,
          ease: EDITORIAL_EASE,
        }}
        className="sticky top-0 z-40 w-full border-b border-[#E4E4E7] bg-white/96 transition-colors duration-200 dark:border-[#27272A] dark:bg-[#09090B]/96"
      >
      <div
        className={`mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 transition-[height] duration-300 sm:gap-8 sm:px-6 lg:px-8 ${
          isCompressed ? 'h-14' : 'h-16'
        }`}
      >
        {/* Zone 1: Interactive geometric SVG BrandMark (< / > <-> compact AV monogram at scrollY > 120) */}
        <a
          href="#top"
          aria-label="Home"
          onMouseEnter={() => setBrandHovered(true)}
          onMouseLeave={() => setBrandHovered(false)}
          onFocus={() => setBrandFocused(true)}
          onBlur={() => setBrandFocused(false)}
          className="inline-flex h-10 shrink-0 items-center text-[#09090B] transition-colors duration-150 dark:text-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
        >
          <BrandMark
            isHovered={brandHovered}
            isFocused={brandFocused}
            scrollThreshold={HEADER_COMPRESS_THRESHOLD + 1}
            className="h-7 w-[72px] sm:h-8 sm:w-[88px]"
          />
        </a>

        {/* Zone 2: Work-first single-line editorial navigation with scroll-spy */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 md:flex lg:gap-8"
        >
          {visibleNavLinks.map((link, idx) => {
            const isActive = activeNavId === link.id;
            return (
              <motion.a
                key={link.href}
                href={link.href}
                onClick={(event) => scrollToNavLink(event, link, false)}
                aria-current={isActive ? 'location' : undefined}
                initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.34,
                  delay: prefersReducedMotion ? 0 : 0.08 + idx * 0.04,
                  ease: EDITORIAL_EASE,
                }}
                className={`shrink-0 whitespace-nowrap text-sm font-medium underline-offset-4 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
                  isActive
                    ? 'text-[#09090B] underline dark:text-[#FAFAFA]'
                    : 'text-[#71717A] hover:text-[#09090B] hover:underline dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]'
                }`}
              >
                {link.label}
              </motion.a>
            );
          })}
        </nav>

        {/* Zone 3: Tactile Studio Switch Pod (Winter + Theme) + Contact CTA + animated 3-bar mobile menu trigger */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <div
            role="group"
            aria-label="Studio environment switches"
            data-testid="studio-switch-pod"
            className="studio-switch-pod inline-flex h-9 shrink-0 items-center gap-[3px] rounded-[4px] border border-[#D4D4D8] bg-[#ECEAE4] p-[3px] transition-colors duration-200 dark:border-[#27272A] dark:bg-[#0B0B0D]"
          >
            <WinterToggle />
            <ThemeToggle />
          </div>

          <a
            href="#contact"
            className="inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-sm bg-[#09090B] px-3 text-xs font-medium text-white transition-colors duration-150 hover:bg-[#27272A] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7] sm:px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
          >
            Contact
          </a>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-primary-nav"
            aria-label={
              mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'
            }
            data-testid="mobile-menu-toggle"
            className="inline-flex h-10 w-10 touch-manipulation cursor-pointer items-center justify-center rounded-sm border border-[#E4E4E7] bg-white text-[#18181B] transition-colors duration-150 hover:border-[#09090B] dark:border-[#27272A] dark:bg-[#111113] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA] md:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
          >
            <span
              aria-hidden="true"
              className="relative flex h-4 w-4 flex-col items-center justify-center"
            >
              <motion.span
                animate={
                  mobileMenuOpen
                    ? { y: 0, rotate: 45, width: 15 }
                    : { y: -4.5, rotate: 0, width: 15 }
                }
                transition={barTransition}
                className="absolute block h-[1.5px] bg-current"
              />
              <motion.span
                animate={
                  mobileMenuOpen
                    ? { opacity: 0, scaleX: 0.25 }
                    : { opacity: 1, scaleX: 1 }
                }
                transition={barTransition}
                className="absolute block h-[1.5px] w-[15px] origin-center bg-current"
              />
              <motion.span
                animate={
                  mobileMenuOpen
                    ? { y: 0, rotate: -45, width: 15 }
                    : { y: 4.5, rotate: 0, width: 15 }
                }
                transition={barTransition}
                className="absolute block h-[1.5px] bg-current"
              />
            </span>
          </button>
        </div>
      </div>

      {/* Out-of-flow floating mobile anchor drawer (never shifts sticky header layout height) */}
      <AnimatePresence initial={false}>
        {mobileMenuOpen && (
          <motion.nav
            id="mobile-primary-nav"
            aria-label="Mobile navigation"
            initial={
              prefersReducedMotion
                ? { opacity: 1, y: 0 }
                : { opacity: 0, y: -8 }
            }
            animate={{ opacity: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0, y: 0 }
                : { opacity: 0, y: -8 }
            }
            transition={{
              duration: prefersReducedMotion ? 0 : 0.2,
              ease: EDITORIAL_EASE,
            }}
            className="absolute inset-x-0 top-full z-50 border-t border-b border-[#E4E4E7] bg-white shadow-lg dark:border-[#27272A] dark:bg-[#09090B] md:hidden"
          >
            <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
              <ul className="divide-y divide-[#E4E4E7]/75 dark:divide-[#27272A]/75">
                {visibleNavLinks.map((link) => {
                  const isActive = activeNavId === link.id;
                  return (
                    <li key={link.href}>
                      <a
                        href={link.href}
                        onClick={(event) => scrollToNavLink(event, link, true)}
                        aria-current={isActive ? 'location' : undefined}
                        className={`flex min-h-11 touch-manipulation items-center justify-between py-2 text-sm font-medium transition-colors duration-150 ${
                          isActive
                            ? 'text-[#09090B] dark:text-[#FAFAFA]'
                            : 'text-[#52525B] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]'
                        }`}
                      >
                        <span>{link.label}</span>
                        <span className="font-mono text-[11px] tabular-nums text-[#A1A1AA] dark:text-[#71717A]">
                          {link.sectionNumber}
                        </span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>

      {/* 1px scaleX page-scroll reading progress hairline */}
      <motion.div
        aria-hidden="true"
        data-testid="page-scroll-progress"
        style={{ scaleX: scrollYProgress }}
        className="pointer-events-none absolute inset-x-0 bottom-[-1px] h-px origin-left bg-[#09090B] motion-reduce:hidden dark:bg-[#FAFAFA]"
      />
      </motion.header>
    </>
  );
}
