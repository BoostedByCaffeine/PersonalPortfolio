'use client';

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
} from 'react';
import { AnimatePresence, motion, useScroll } from 'motion/react';
import { Volume2, VolumeX } from 'lucide-react';
import {
  dispatchStudioMonitorSelect,
  STUDIO_MONITOR_ACTIVE_CHANNEL_EVENT,
  type StudioChannelGroup,
  type StudioChannelSlug,
  type StudioMonitorActiveChannelDetail,
} from '../lib/studioMonitor';
import type { CmsSiteControlsConfig } from '../lib/siteControls';
import type { HomepageSectionId } from '../lib/siteExperience';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';
import BrandMark from './BrandMark';
import { EDITORIAL_EASE } from './EditorialReveal';
import { useSiteExperience } from './SiteExperienceProvider';
import ThemeToggle from './ThemeToggle';
import WinterToggle from './WinterToggle';

interface NavLinkItem {
  id: 'work' | 'projects' | 'design' | 'bio' | 'github' | 'certificates' | 'notes';
  label: string;
  href: string;
  sectionNumber: string;
  scrollTargetId: 'work' | 'design' | 'bio' | 'github' | 'certificates' | 'notes';
  sectionKey: HomepageSectionId;
  monitorSlug?: StudioChannelSlug;
}

const ALL_NAV_LINKS: readonly NavLinkItem[] = [
  {
    id: 'work',
    label: 'Work',
    href: '#work',
    sectionNumber: '02',
    scrollTargetId: 'work',
    sectionKey: 'selectedWork',
    monitorSlug: 'bloomhub',
  },
  {
    id: 'projects',
    label: 'Projects',
    href: '#projects',
    sectionNumber: '02',
    scrollTargetId: 'work',
    sectionKey: 'selectedWork',
    monitorSlug: 'kuryentipid',
  },
  {
    id: 'design',
    label: 'Design',
    href: '#design',
    sectionNumber: '03',
    scrollTargetId: 'design',
    sectionKey: 'designEditorial',
  },
  {
    id: 'bio',
    label: 'Bio',
    href: '#bio',
    sectionNumber: '04',
    scrollTargetId: 'bio',
    sectionKey: 'workflow',
  },
  {
    id: 'github',
    label: 'GitHub',
    href: '#github',
    sectionNumber: '05',
    scrollTargetId: 'github',
    sectionKey: 'github',
  },
  {
    id: 'certificates',
    label: 'Certificates',
    href: '#certificates',
    sectionNumber: '06',
    scrollTargetId: 'certificates',
    sectionKey: 'certificates',
  },
  {
    id: 'notes',
    label: 'Notes',
    href: '#notes',
    sectionNumber: '07',
    scrollTargetId: 'notes',
    sectionKey: 'notes',
  },
] as const;

type ObservedSectionId = NavLinkItem['scrollTargetId'];
const OBSERVED_SECTION_IDS: readonly ObservedSectionId[] = [
  'work',
  'design',
  'bio',
  'github',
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
  const {
    siteControls: ctxControls,
    effectiveRecruiterClean,
    uiAudioMuted,
    toggleUiAudioMuted,
  } = useSiteExperience();
  const controls = siteControls ?? ctxControls;
  const navShell = controls.layout.navigationShell;
  const utilityDock = controls.microControls.utilityDockMode;
  const showUiSoundToggle =
    !effectiveRecruiterClean && controls.microControls.uiSoundscape !== 'silent';

  const prefersReducedMotion = useSafeReducedMotion();

  const orderIndex = new Map(
    controls.layout.sectionOrder.map((id, idx) => [id, idx]),
  );
  const visibleNavLinks = ALL_NAV_LINKS.filter(
    (link) => controls.layout.sectionVisibility[link.sectionKey] !== 'hidden',
  ).sort(
    (a, b) =>
      (orderIndex.get(a.sectionKey) ?? 99) -
      (orderIndex.get(b.sectionKey) ?? 99),
  );

  const headerRef = useRef<HTMLElement | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [brandHovered, setBrandHovered] = useState(false);
  const [brandFocused, setBrandFocused] = useState(false);
  const [observedSection, setObservedSection] =
    useState<ObservedSectionId | null>(null);
  const [monitorGroup, setMonitorGroup] =
    useState<StudioChannelGroup>('client-flagship');
  const [hiddenByScroll, setHiddenByScroll] = useState(false);
  const lastScrollYRef = useRef(0);

  const isCompressed = useSyncExternalStore(
    subscribeScroll,
    getCompressedSnapshot,
    getServerCompressedSnapshot,
  );
  const { scrollYProgress } = useScroll();

  // Auto-hide header behavior when navigationShell === 'auto-hide'
  useEffect(() => {
    if (navShell !== 'auto-hide') {
      setHiddenByScroll(false);
      return;
    }
    const onScroll = () => {
      const y = window.scrollY;
      if (y < 140) {
        setHiddenByScroll(false);
      } else if (y > lastScrollYRef.current + 6) {
        setHiddenByScroll(true);
      } else if (y < lastScrollYRef.current - 6) {
        setHiddenByScroll(false);
      }
      lastScrollYRef.current = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [navShell]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };
    const handleResize = () => {
      if (window.innerWidth >= 768) setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize, { passive: true });
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    const handleMonitorChannelChange = (event: Event) => {
      const detail = (event as CustomEvent<StudioMonitorActiveChannelDetail>)
        .detail;
      if (detail?.group) setMonitorGroup(detail.group);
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
          if (entry.isIntersecting) visibleSet.add(id);
          else visibleSet.delete(id);
        });
        if (window.scrollY < 160) {
          setObservedSection(null);
          return;
        }
        const firstVisible = OBSERVED_SECTION_IDS.find((id) =>
          visibleSet.has(id),
        );
        if (firstVisible) setObservedSection(firstVisible);
      },
      { rootMargin: '-18% 0px -58% 0px', threshold: [0, 0.15, 0.4] },
    );
    elements.forEach((el) => observer.observe(el));
    const handleTopCheck = () => {
      if (window.scrollY < 160) setObservedSection(null);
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
    if (closeMobileDrawer) setMobileMenuOpen(false);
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
        // Ignore restricted history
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
      // Ignore
    }
    requestAnimationFrame(() => {
      window.scrollTo({
        top: targetTop,
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      });
    });
  };

  const utilityPod = (
    <div
      role="group"
      aria-label="Studio environment switches"
      data-testid="studio-switch-pod"
      className="studio-switch-pod inline-flex h-9 shrink-0 items-center gap-[3px] rounded-[4px] border border-[var(--av-border)] bg-[var(--av-surface-subtle)] p-[3px] transition-colors duration-200"
    >
      <WinterToggle />
      <ThemeToggle />
      {showUiSoundToggle ? (
        <button
          type="button"
          onClick={toggleUiAudioMuted}
          aria-label={uiAudioMuted ? 'Enable UI soundscape' : 'Mute UI soundscape'}
          title={uiAudioMuted ? 'UI Audio Muted' : 'UI Audio Active'}
          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[3px] text-[var(--av-ink)] transition-colors hover:bg-[var(--av-surface)]"
        >
          {uiAudioMuted ? (
            <VolumeX className="h-3.5 w-3.5" strokeWidth={1.6} />
          ) : (
            <Volume2 className="h-3.5 w-3.5" strokeWidth={1.6} />
          )}
        </button>
      ) : null}
    </div>
  );

  const headerClass =
    navShell === 'floating-pill'
      ? 'sticky top-3 z-40 mx-auto max-w-5xl rounded-full border border-[var(--av-border)] bg-[var(--av-surface)]/92 px-3 shadow-md backdrop-blur-md transition-colors duration-200'
      : 'sticky top-0 z-40 w-full border-b border-[var(--av-border)] bg-[var(--av-surface)]/96 transition-transform duration-200';

  return (
    <>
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

      {/* Desktop left vertical side-rail when navigationShell === 'side-rail' */}
      {navShell === 'side-rail' ? (
        <aside
          aria-label="Vertical studio rail"
          className="fixed top-1/2 left-4 z-40 hidden -translate-y-1/2 flex-col gap-2 rounded-full border border-[var(--av-border)] bg-[var(--av-surface)]/90 px-2 py-4 shadow-md backdrop-blur-md xl:flex"
        >
          {visibleNavLinks.map((link) => {
            const isActive = activeNavId === link.id;
            return (
              <a
                key={link.href}
                href={link.href}
                onClick={(event) => scrollToNavLink(event, link, false)}
                title={link.label}
                className={`flex h-8 w-8 items-center justify-center rounded-full font-mono text-[10px] transition-colors ${
                  isActive
                    ? 'bg-[var(--av-accent)] text-[var(--av-accent-ink)]'
                    : 'text-[var(--av-muted)] hover:bg-[var(--av-surface-subtle)] hover:text-[var(--av-ink)]'
                }`}
              >
                {link.label.slice(0, 2).toUpperCase()}
              </a>
            );
          })}
        </aside>
      ) : null}

      <motion.header
        ref={headerRef}
        initial={prefersReducedMotion ? false : { y: -12, opacity: 0 }}
        animate={{
          y: navShell === 'auto-hide' && hiddenByScroll ? -90 : 0,
          opacity: 1,
        }}
        transition={{
          duration: prefersReducedMotion ? 0 : 0.3,
          ease: EDITORIAL_EASE,
        }}
        className={headerClass}
      >
        <div
          className={`mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 transition-[height] duration-300 sm:gap-6 sm:px-6 lg:px-8 ${
            isCompressed || navShell === 'floating-pill' ? 'h-14' : 'h-16'
          }`}
        >
          <a
            href="#top"
            aria-label="Home"
            onMouseEnter={() => setBrandHovered(true)}
            onMouseLeave={() => setBrandHovered(false)}
            onFocus={() => setBrandFocused(true)}
            onBlur={() => setBrandFocused(false)}
            className="inline-flex h-10 shrink-0 items-center text-[var(--av-ink)] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--av-ink)]"
          >
            <BrandMark
              isHovered={brandHovered}
              isFocused={brandFocused}
              scrollThreshold={HEADER_COMPRESS_THRESHOLD + 1}
              className="h-7 w-[72px] sm:h-8 sm:w-[88px]"
            />
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-5 md:flex lg:gap-7"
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
                    duration: prefersReducedMotion ? 0 : 0.32,
                    delay: prefersReducedMotion ? 0 : 0.06 + idx * 0.03,
                    ease: EDITORIAL_EASE,
                  }}
                  className={`shrink-0 whitespace-nowrap text-sm font-medium underline-offset-4 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--av-ink)] ${
                    isActive
                      ? 'text-[var(--av-ink)] underline'
                      : 'text-[var(--av-muted)] hover:text-[var(--av-ink)] hover:underline'
                  }`}
                >
                  {link.label}
                </motion.a>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {utilityDock !== 'unified-dock' ? utilityPod : null}

            <a
              href="#contact"
              className={`inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap bg-[var(--av-accent)] px-3 text-xs font-medium text-[var(--av-accent-ink)] transition-opacity duration-150 hover:opacity-90 sm:px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--av-ink)] ${
                navShell === 'floating-pill' ? 'rounded-full' : 'rounded-sm'
              }`}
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
              className="inline-flex h-10 w-10 touch-manipulation cursor-pointer items-center justify-center rounded-sm border border-[var(--av-border)] bg-[var(--av-surface)] text-[var(--av-ink)] transition-colors duration-150 hover:border-[var(--av-ink)] md:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--av-ink)]"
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
              className="absolute inset-x-0 top-full z-50 border-t border-b border-[var(--av-border)] bg-[var(--av-surface)] shadow-lg md:hidden"
            >
              <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
                <ul className="divide-y divide-[var(--av-border)]/75">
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
                              ? 'text-[var(--av-ink)]'
                              : 'text-[var(--av-muted)] hover:text-[var(--av-ink)]'
                          }`}
                        >
                          <span>{link.label}</span>
                          <span className="font-mono text-[11px] tabular-nums opacity-70">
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

        {navShell !== 'floating-pill' ? (
          <motion.div
            aria-hidden="true"
            data-testid="page-scroll-progress"
            style={{ scaleX: scrollYProgress }}
            className="pointer-events-none absolute inset-x-0 bottom-[-1px] h-px origin-left bg-[var(--av-ink)] motion-reduce:hidden"
          />
        ) : null}
      </motion.header>

      {/* Unified Floating Utility Dock when utilityDockMode === 'unified-dock' */}
      {utilityDock === 'unified-dock' ? (
        <div className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2 rounded-full border border-[var(--av-border)] bg-[var(--av-surface)]/92 p-1.5 shadow-lg backdrop-blur-md">
          {utilityPod}
        </div>
      ) : null}
    </>
  );
}
