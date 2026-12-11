'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  X,
} from 'lucide-react';
import { CERTIFICATES, type CertificateItem } from '../data/certificates';
import {
  getAdjacentCertificates,
  getCertificateById,
  resolveCertificatePdfHref,
} from '../lib/certificates';
import { isExternalHttpUrl } from '../lib/cmsValidation';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';
import { CERTIFICATE_QUIPS } from '../lib/witty';
import EditorialReveal, {
  EDITORIAL_EASE,
  KineticSectionNumber,
} from './EditorialReveal';

interface CertificatesSectionProps {
  certificates?: readonly CertificateItem[];
}

const emptySubscribe = () => () => {};

export default function CertificatesSection({
  certificates = CERTIFICATES,
}: CertificatesSectionProps) {
  const prefersReducedMotion = useSafeReducedMotion();
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const [activeId, setActiveId] = useState<string | null>(null);

  const activeCertificate: CertificateItem | null = getCertificateById(
    certificates,
    activeId,
  );
  const { previous, next } = activeCertificate
    ? getAdjacentCertificates(certificates, activeCertificate.id)
    : { previous: null, next: null };

  const handleClose = useCallback(() => {
    setActiveId(null);
  }, []);

  const handlePrevious = useCallback(() => {
    if (previous) setActiveId(previous.id);
  }, [previous]);

  const handleNext = useCallback(() => {
    if (next) setActiveId(next.id);
  }, [next]);

  // Body scroll lock & keyboard navigation (Esc, ArrowLeft, ArrowRight)
  useEffect(() => {
    if (!activeCertificate) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        handleClose();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        handlePrevious();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        handleNext();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeCertificate, handleClose, handlePrevious, handleNext]);

  return (
    <section
      id="certificates"
      aria-labelledby="certificates-heading"
      className="w-full scroll-mt-20 bg-transparent transition-colors duration-200"
    >
      <EditorialReveal variant="hairline" />

      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
        {/* Section Header */}
        <div className="mb-10">
          <div className="flex flex-col gap-2 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-baseline gap-3">
              <KineticSectionNumber value="05." />
              <EditorialReveal variant="line">
                <h2
                  id="certificates-heading"
                  className="font-serif text-2xl font-medium tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA] sm:text-3xl"
                >
                  E-Certificates
                </h2>
              </EditorialReveal>
            </div>
            <EditorialReveal delay={0.08} yOffset={10}>
              <p className="font-mono text-xs tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                {certificates.length} verified credentials
              </p>
            </EditorialReveal>
          </div>
          <EditorialReveal variant="hairline" />
        </div>

        {/* Compact Single-Column Hairline Editorial Index Table */}
        <div
          data-testid="certificates-table"
          className="border-t border-b border-[#E4E4E7] dark:border-[#27272A]"
        >
          {/* Desktop Column Labels */}
          <div
            aria-hidden="true"
            className="hidden grid-cols-12 items-center gap-4 border-b border-[#E4E4E7] bg-[#F4F4F5]/70 px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[#71717A] dark:border-[#27272A] dark:bg-[#111113] dark:text-[#A1A1AA] md:grid"
          >
            <span className="col-span-1">No.</span>
            <span className="col-span-2">Date</span>
            <span className="col-span-5">Certificate Title</span>
            <span className="col-span-2">Issuer &amp; Hours</span>
            <span className="col-span-2 text-right">View</span>
          </div>

          <ul className="divide-y divide-[#E4E4E7] dark:divide-[#27272A]">
            {certificates.map((cert) => {
              const pdfHref = resolveCertificatePdfHref(cert);
              return (
                <li
                  key={cert.id}
                  data-testid={`certificate-row-${cert.index}`}
                  className="group relative grid grid-cols-1 items-center gap-y-2.5 px-4 py-4 transition-colors duration-150 hover:bg-white dark:hover:bg-[#111113] md:grid-cols-12 md:gap-4 md:py-4"
                >
                  {/* Index + Mobile Date */}
                  <div className="flex items-center justify-between gap-2 md:col-span-1">
                    <span className="font-mono text-xs font-medium tabular-nums text-[#71717A] transition-colors group-hover:text-[#09090B] dark:text-[#A1A1AA] dark:group-hover:text-[#FAFAFA]">
                      {cert.index}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA] md:hidden">
                      {cert.dateIssued} · {cert.durationLabel}
                    </span>
                  </div>

                  {/* Desktop Date */}
                  <div className="hidden font-mono text-xs tabular-nums text-[#52525B] dark:text-[#A1A1AA] md:col-span-2 md:block">
                    {cert.dateIssued}
                  </div>

                  {/* Certificate Title (stretched row button opens full-color lightbox) */}
                  <div className="min-w-0 md:col-span-5">
                    <button
                      type="button"
                      onClick={() => setActiveId(cert.id)}
                      aria-label={`Inspect ${cert.shortTitle} certificate`}
                      className="cursor-pointer text-left font-serif text-base font-medium leading-snug tracking-[-0.015em] text-[#09090B] transition-colors after:absolute after:inset-0 after:content-[''] group-hover:underline underline-offset-4 dark:text-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                    >
                      {cert.shortTitle}
                    </button>
                    <p className="mt-0.5 font-mono text-[10px] tabular-nums text-[#71717A] dark:text-[#71717A]">
                      {cert.certificateNo
                        ? `Cert. No. ${cert.certificateNo}`
                        : `${cert.program} · Verified PDF`}
                    </p>
                    {CERTIFICATE_QUIPS[cert.id] && (
                      <p className="mt-1 font-mono text-[11px] text-[#71717A] opacity-75 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 dark:text-[#A1A1AA] sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                        — {CERTIFICATE_QUIPS[cert.id]}
                      </p>
                    )}
                  </div>

                  {/* Issuer & Hours */}
                  <div className="md:col-span-2">
                    <p className="text-xs text-[#52525B] dark:text-[#D4D4D8]">
                      {cert.issuer}
                    </p>
                    <p className="mt-0.5 hidden font-mono text-[10px] tabular-nums text-[#71717A] dark:text-[#A1A1AA] md:block">
                      {cert.durationLabel}
                    </p>
                  </div>

                  {/* Direct Actions: Inspect & PDF */}
                  <div className="relative z-10 flex items-center gap-4 pt-1 md:col-span-2 md:justify-end md:pt-0">
                    <button
                      type="button"
                      onClick={() => setActiveId(cert.id)}
                      aria-label={`Inspect ${cert.shortTitle} full view`}
                      className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap font-mono text-xs font-medium text-[#09090B] underline-offset-4 transition-colors hover:underline dark:text-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                    >
                      <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>Inspect</span>
                    </button>

                    <a
                      href={pdfHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open ${cert.shortTitle} PDF in new tab`}
                      className="inline-flex items-center gap-1 whitespace-nowrap font-mono text-xs text-[#52525B] transition-colors hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                    >
                      <span>PDF</span>
                      <ExternalLink className="h-3 w-3" strokeWidth={1.5} />
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Fullscreen Certificate Lightbox Modal (portaled above SiteHeader) */}
      {isClient &&
        createPortal(
          <AnimatePresence>
            {activeCertificate && (
              <motion.div
                key="certificate-lightbox-backdrop"
                role="dialog"
                aria-modal="true"
                aria-labelledby="certificate-lightbox-title"
                data-testid="certificate-lightbox"
                initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0 }}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.2,
                  ease: EDITORIAL_EASE,
                }}
                onClick={handleClose}
                className="fixed inset-0 z-[75] flex items-center justify-center bg-[#09090B]/92 p-3 sm:p-6 lg:p-8"
              >
            <motion.div
              key={activeCertificate.id}
              initial={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : { opacity: 0, y: 10, scale: 0.99 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: 8, scale: 0.99 }
              }
              transition={{
                duration: prefersReducedMotion ? 0 : 0.22,
                ease: EDITORIAL_EASE,
              }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden border border-[#27272A] bg-white text-[#09090B] dark:bg-[#111113] dark:text-[#FAFAFA]"
            >
              {/* Modal Top Bar */}
              <div className="flex items-center justify-between gap-4 border-b border-[#E4E4E7] px-5 py-3.5 dark:border-[#27272A] sm:px-6">
                <div className="flex min-w-0 items-baseline gap-3">
                  <span className="shrink-0 font-mono text-xs tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                    {activeCertificate.index} /{' '}
                    {String(certificates.length).padStart(2, '0')}
                  </span>
                  <h3
                    id="certificate-lightbox-title"
                    className="truncate font-serif text-base font-medium tracking-[-0.015em] text-[#09090B] dark:text-[#FAFAFA] sm:text-lg"
                  >
                    {activeCertificate.title}
                  </h3>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrevious}
                    aria-label="Previous certificate"
                    data-testid="certificate-lightbox-prev"
                    className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-sm border border-[#E4E4E7] text-[#18181B] transition-colors hover:border-[#09090B] dark:border-[#27272A] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                  >
                    <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label="Next certificate"
                    data-testid="certificate-lightbox-next"
                    className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-sm border border-[#E4E4E7] text-[#18181B] transition-colors hover:border-[#09090B] dark:border-[#27272A] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                  >
                    <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                  <button
                    type="button"
                    onClick={handleClose}
                    aria-label="Close certificate viewer"
                    data-testid="certificate-lightbox-close"
                    className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-sm bg-[#09090B] text-white transition-colors hover:bg-[#27272A] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                  >
                    <X className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>
              </div>

              {/* High-Resolution Certificate Plate */}
              <div className="flex-1 overflow-y-auto">
                <div className="flex items-center justify-center bg-[#F4F4F5] p-4 dark:bg-[#09090B] sm:p-6">
                  {activeCertificate.previewSrc ? (
                    isExternalHttpUrl(activeCertificate.previewSrc) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={activeCertificate.previewSrc}
                        alt={activeCertificate.alt}
                        width={activeCertificate.previewWidth}
                        height={activeCertificate.previewHeight}
                        referrerPolicy="no-referrer"
                        className="max-h-[58vh] w-auto border border-[#E4E4E7] bg-white object-contain shadow-sm dark:border-[#27272A]"
                      />
                    ) : (
                      <Image
                        src={activeCertificate.previewSrc}
                        alt={activeCertificate.alt}
                        width={activeCertificate.previewWidth}
                        height={activeCertificate.previewHeight}
                        sizes="(max-width: 1024px) 95vw, 960px"
                        referrerPolicy="no-referrer"
                        className="max-h-[58vh] w-auto border border-[#E4E4E7] bg-white object-contain shadow-sm dark:border-[#27272A]"
                      />
                    )
                  ) : (
                    <div className="flex min-h-[220px] w-full max-w-xl flex-col items-center justify-center border border-[#E4E4E7] bg-white p-8 text-center dark:border-[#27272A] dark:bg-[#111113]">
                      <p className="font-mono text-xs text-[#71717A] dark:text-[#A1A1AA]">
                        PDF Document Credential
                      </p>
                      <p className="mt-2 font-serif text-base text-[#09090B] dark:text-[#FAFAFA]">
                        {activeCertificate.title}
                      </p>
                    </div>
                  )}
                </div>

                {/* Verified Metadata & PDF Actions */}
                <div className="border-t border-[#E4E4E7] px-5 py-5 dark:border-[#27272A] sm:px-6">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <p className="font-mono text-[10px] text-[#71717A] dark:text-[#A1A1AA]">
                        Recipient
                      </p>
                      <p className="mt-1 text-xs font-medium text-[#09090B] dark:text-[#FAFAFA]">
                        {activeCertificate.recipient}
                      </p>
                    </div>

                    <div>
                      <p className="font-mono text-[10px] text-[#71717A] dark:text-[#A1A1AA]">
                        Issuing Authority
                      </p>
                      <p className="mt-1 text-xs font-medium text-[#09090B] dark:text-[#FAFAFA]">
                        {activeCertificate.issuer}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                        {activeCertificate.issuerUnit}
                      </p>
                    </div>

                    <div>
                      <p className="font-mono text-[10px] text-[#71717A] dark:text-[#A1A1AA]">
                        Issued &amp; Duration
                      </p>
                      <p className="mt-1 font-mono text-xs tabular-nums text-[#09090B] dark:text-[#FAFAFA]">
                        {activeCertificate.dateIssued} ·{' '}
                        {activeCertificate.durationLabel}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                        {activeCertificate.platform}
                      </p>
                    </div>

                    <div>
                      <p className="font-mono text-[10px] text-[#71717A] dark:text-[#A1A1AA]">
                        Signatory &amp; Reference
                      </p>
                      <p className="mt-1 text-xs font-medium text-[#09090B] dark:text-[#FAFAFA]">
                        {activeCertificate.signatory}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                        {activeCertificate.certificateNo
                          ? `Cert. ${activeCertificate.certificateNo} · ${activeCertificate.courseCode}`
                          : activeCertificate.signatoryRole}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E4E7] pt-4 dark:border-[#27272A]">
                    <p className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                      Use Left/Right arrow keys to cycle · Esc to close
                    </p>

                    <div className="flex flex-wrap items-center gap-3">
                      <a
                        href={resolveCertificatePdfHref(activeCertificate)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-sm border border-[#E4E4E7] bg-white px-4 py-2 font-mono text-xs font-medium text-[#09090B] transition-colors hover:border-[#09090B] dark:border-[#27272A] dark:bg-[#161618] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                      >
                        <span>Open Original PDF</span>
                        <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </a>

                      <a
                        href={resolveCertificatePdfHref(activeCertificate)}
                        download={activeCertificate.downloadFilename}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-sm bg-[#09090B] px-4 py-2 font-mono text-xs font-medium text-white transition-colors hover:bg-[#27272A] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                      >
                        <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                        <span>Download PDF</span>
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </section>
  );
}
