'use client';

import { useState, useSyncExternalStore } from 'react';
import { motion, useScroll } from 'motion/react';
import { Menu, X } from 'lucide-react';
import BrandMark from './BrandMark';
import ThemeToggle from './ThemeToggle';

const NAV_LINKS = [
  { label: 'Intro', href: '#introduction' },
  { label: 'Bio', href: '#bio' },
  { label: 'Work', href: '#work' },
  { label: 'Projects', href: '#projects' },
  { label: 'Certificates', href: '#certificates' },
] as const;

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

export default function SiteHeader() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [brandHovered, setBrandHovered] = useState(false);
  const [brandFocused, setBrandFocused] = useState(false);
  const isCompressed = useSyncExternalStore(
    subscribeScroll,
    getCompressedSnapshot,
    getServerCompressedSnapshot,
  );
  const { scrollYProgress } = useScroll();

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#E4E4E7] bg-white/92 backdrop-blur-[6px] transition-colors duration-200 dark:border-[#27272A] dark:bg-[#09090B]/92">
      <div
        className={`mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 transition-[height] duration-300 lg:px-8 ${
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
            className="h-8 w-[88px]"
          />
        </a>

        {/* Zone 2: Single-line editorial navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-8 md:flex"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="shrink-0 whitespace-nowrap text-sm font-medium text-[#71717A] underline-offset-4 transition-colors duration-150 hover:text-[#09090B] hover:underline dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Theme Toggle + Contact CTA + compact mobile menu trigger */}
        <div className="flex shrink-0 items-center gap-2.5">
          <ThemeToggle />

          <a
            href="#contact"
            className="inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-sm bg-[#09090B] px-4 text-xs font-medium text-white transition-colors duration-150 hover:bg-[#27272A] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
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
            className="inline-flex h-9 w-9 items-center justify-center rounded-sm border border-[#E4E4E7] bg-white text-[#18181B] transition-colors hover:border-[#09090B] dark:border-[#27272A] dark:bg-[#111113] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA] md:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <Menu className="h-4 w-4" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible mobile anchor bar */}
      {mobileMenuOpen && (
        <nav
          id="mobile-primary-nav"
          aria-label="Mobile navigation"
          className="border-t border-[#E4E4E7] bg-white px-6 py-3 dark:border-[#27272A] dark:bg-[#09090B] md:hidden"
        >
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="whitespace-nowrap py-2 text-sm font-medium text-[#18181B] hover:text-[#71717A] dark:text-[#FAFAFA] dark:hover:text-[#A1A1AA]"
              >
                {link.label}
              </a>
            ))}
          </div>
        </nav>
      )}

      {/* 1px scaleX page-scroll reading progress hairline (CSS motion-reduce:hidden avoids SSR mismatch) */}
      <motion.div
        aria-hidden="true"
        data-testid="page-scroll-progress"
        style={{ scaleX: scrollYProgress }}
        className="pointer-events-none absolute inset-x-0 bottom-[-1px] h-px origin-left bg-[#09090B] motion-reduce:hidden dark:bg-[#FAFAFA]"
      />
    </header>
  );
}
