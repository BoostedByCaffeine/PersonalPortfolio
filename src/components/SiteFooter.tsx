'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, Check, Copy } from 'lucide-react';
import type { CmsProfileData } from '../lib/cmsTypes';
import { getDefaultCmsProfile } from '../lib/cmsValidation';
import { formatEditorialVisitCount } from '../lib/telemetry';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';
import { getColophonStampQuip, getCopyEmailQuip } from '../lib/witty';
import AvMonogram from './AvMonogram';
import EditorialReveal, {
  EDITORIAL_EASE,
  MagneticHover,
} from './EditorialReveal';
import { usePortfolioTelemetry } from './PortfolioTelemetryProvider';

const DEFAULT_PROFILE = getDefaultCmsProfile();

interface SiteFooterProps {
  profile?: CmsProfileData;
}

export default function SiteFooter({
  profile = DEFAULT_PROFILE,
}: SiteFooterProps) {
  const prefersReducedMotion = useSafeReducedMotion();
  const { visits } = usePortfolioTelemetry();
  const [copied, setCopied] = useState(false);
  const [copyCount, setCopyCount] = useState(0);
  const [stampClicks, setStampClicks] = useState(0);
  const [footerVisible, setFooterVisible] = useState(false);
  const [animatedVisits, setAnimatedVisits] = useState<number | null>(null);
  const footerRef = useRef<HTMLElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const el = footerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      queueMicrotask(() => setFooterVisible(true));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setFooterVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (visits === null) return;
    if (prefersReducedMotion || !footerVisible) {
      queueMicrotask(() => setAnimatedVisits(visits));
      return;
    }

    const target = visits;
    const startVal = Math.max(0, target - Math.min(target, 36));
    const durationMs = 520;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(startVal + (target - startVal) * eased);
      setAnimatedVisits(next);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [visits, footerVisible, prefersReducedMotion]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyEmail = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(profile.email);
      } else {
        const tempInput = document.createElement('textarea');
        tempInput.value = profile.email;
        tempInput.setAttribute('readonly', '');
        tempInput.style.position = 'fixed';
        tempInput.style.opacity = '0';
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand('copy');
        document.body.removeChild(tempInput);
      }
    } catch {
      // Clipboard fallback still transitions UI feedback state
    }

    setCopyCount((prev) => prev + 1);
    setCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopied(false);
    }, 2600);
  };

  const copyLabel = copied ? getCopyEmailQuip(copyCount) : 'Copy Email';
  const stampState = getColophonStampQuip(stampClicks);
  const displayVisits =
    visits === null
      ? null
      : prefersReducedMotion || !footerVisible || animatedVisits === null
        ? visits
        : animatedVisits;
  const formattedVisits = formatEditorialVisitCount(displayVisits);

  return (
    <footer
      ref={footerRef}
      id="contact"
      className="relative z-10 w-full scroll-mt-20 border-t border-[#27272A] bg-[#09090B]/90 text-white dark:bg-[#050506]/90"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <EditorialReveal>
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-end">
            {/* Direct Email Contact Block */}
            <div className="lg:col-span-7">
              <p className="font-mono text-xs text-[#A1A1AA]">
                Contact &amp; Collaborations
              </p>
              <h2 className="mt-4 font-serif text-balance text-2xl font-medium tracking-[-0.02em] text-white sm:text-4xl lg:leading-[1.15]">
                {profile.contactHeadline}
              </h2>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <a
                  href={`mailto:${profile.email}`}
                  className="break-all font-mono text-base tracking-tight text-white underline decoration-[#3F3F46] underline-offset-8 transition-colors hover:decoration-white sm:break-normal sm:text-xl"
                >
                  {profile.email}
                </a>

                <MagneticHover>
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    data-testid="copy-email-button"
                    aria-label={
                      copied ? 'Email address copied' : 'Copy email address'
                    }
                    className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-sm border border-[#27272A] bg-[#18181B] px-4 py-2 font-mono text-xs text-white transition-colors duration-150 hover:border-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                        <span>{copyLabel}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                        <span>{copyLabel}</span>
                      </>
                    )}
                  </button>
                </MagneticHover>
              </div>
            </div>

            {/* Direct Social & Channel Ledger (GitHub, Facebook, Instagram) */}
            <div className="lg:col-span-5">
              <ul
                data-testid="footer-contact-links"
                className="divide-y divide-[#27272A] border-t border-b border-[#27272A]"
              >
                {profile.contactLinks.map((item) => (
                  <li key={item.id}>
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-center justify-between gap-4 py-3.5 transition-colors duration-150 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                    >
                      <span className="font-mono text-xs text-[#A1A1AA] transition-colors group-hover:text-white">
                        {item.label}
                      </span>
                      <span className="inline-flex items-center gap-2 text-sm font-medium text-[#E4E4E7] transition-colors group-hover:text-white whitespace-nowrap">
                        <span>{item.handle}</span>
                        <ArrowUpRight
                          className="h-4 w-4 text-[#A1A1AA] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white"
                          strokeWidth={1.5}
                        />
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Quiet Human Colophon with Interactive AV Monogram Studio Stamp */}
          <div className="mt-16 flex flex-col gap-4 border-t border-[#27272A] pt-8 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <motion.button
                type="button"
                onClick={() => setStampClicks((c) => c + 1)}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.88, rotate: -6 }}
                aria-label="Stamp the studio colophon"
                title="Click to stamp the colophon"
                data-testid="colophon-stamp-button"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm border border-transparent transition-colors duration-150 hover:border-[#3F3F46] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <AvMonogram inverted className="h-6 w-6" />
              </motion.button>

              <p className="text-xs text-[#A1A1AA]">
                © 2026 {profile.fullName}
              </p>

              <AnimatePresence mode="wait">
                {stampState && (
                  <motion.span
                    key={stampState.label}
                    data-testid="colophon-stamp-note"
                    initial={
                      prefersReducedMotion
                        ? { opacity: 1 }
                        : { opacity: 0, y: 4 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, y: -4 }
                    }
                    transition={{
                      duration: prefersReducedMotion ? 0 : 0.18,
                      ease: EDITORIAL_EASE,
                    }}
                    className={`border-l border-[#3F3F46] pl-3 font-mono text-[11px] tabular-nums ${
                      stampState.milestone ? 'text-white' : 'text-[#A1A1AA]'
                    }`}
                  >
                    {stampState.label}
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums text-[#71717A]">
              <span
                data-testid="footer-visits-counter"
                aria-label={
                  displayVisits !== null
                    ? `${displayVisits} portfolio visits`
                    : 'Portfolio visits unavailable'
                }
                className="text-[#A1A1AA]"
              >
                VISITS · {formattedVisits}
              </span>
              <span aria-hidden="true" className="text-[#3F3F46]">
                /
              </span>
              <span>
                {profile.degreeShort} · {profile.universityShort}
              </span>
            </div>
          </div>
        </EditorialReveal>
      </div>
    </footer>
  );
}
