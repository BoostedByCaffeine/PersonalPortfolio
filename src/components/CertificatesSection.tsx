'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Maximize2,
  X,
} from 'lucide-react';
import { CERTIFICATES, type CertificateItem } from '../data/certificates';
import {
  getAdjacentCertificates,
  getCertificateById,
  getTotalTrainingHours,
  resolveCertificatePdfHref,
} from '../lib/certificates';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';
import EditorialReveal, { EDITORIAL_EASE } from './EditorialReveal';

export default function CertificatesSection() {
  const prefersReducedMotion = useSafeReducedMotion();
  const [activeId, setActiveId] = useState<string | null>(null);

  const activeCertificate: CertificateItem | null = getCertificateById(
    CERTIFICATES,
    activeId,
  );
  const { previous, next } = activeCertificate
    ? getAdjacentCertificates(CERTIFICATES, activeCertificate.id)
    : { previous: null, next: null };

  const totalHours = getTotalTrainingHours(CERTIFICATES);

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
      className="w-full bg-[#FAFAFA] transition-colors duration-200 dark:bg-[#09090B]"
    >
      <EditorialReveal variant="hairline" />

      <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24 lg:px-8 lg:py-28">
        {/* Section Header */}
        <div className="mb-12">
          <div className="flex flex-col gap-2 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-xs tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                05.
              </span>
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
                {CERTIFICATES.length} verified DICT credentials · {totalHours}{' '}
                training hours
              </p>
            </EditorialReveal>
          </div>
          <EditorialReveal variant="hairline" />
        </div>

        {/* 3-Column Architectural Certificate Gallery */}
        <div
          data-testid="certificates-grid"
          className="grid grid-cols-1 gap-6 md:grid-cols-3"
        >
          {CERTIFICATES.map((cert, idx) => {
            const pdfHref = resolveCertificatePdfHref(cert);
            return (
              <EditorialReveal key={cert.id} delay={idx * 0.07}>
                <article
                  data-testid={`certificate-card-${cert.index}`}
                  className="group flex h-full flex-col border border-[#E4E4E7] bg-white transition-colors duration-200 hover:border-[#09090B] dark:border-[#27272A] dark:bg-[#111113] dark:hover:border-[#FAFAFA]"
                >
                  {/* Visual Certificate Preview Frame */}
                  <button
                    type="button"
                    onClick={() => setActiveId(cert.id)}
                    aria-label={`Inspect ${cert.shortTitle} certificate`}
                    className="relative block w-full cursor-pointer overflow-hidden border-b border-[#E4E4E7] bg-[#F4F4F5] p-3 text-left dark:border-[#27272A] dark:bg-[#161618] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                  >
                    <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden">
                      <Image
                        src={cert.previewSrc}
                        alt={cert.alt}
                        width={cert.previewWidth}
                        height={cert.previewHeight}
                        sizes="(max-width: 768px) 100vw, 360px"
                        referrerPolicy="no-referrer"
                        className="max-h-full w-auto border border-[#E4E4E7]/80 bg-white object-contain shadow-[0_1px_3px_rgba(9,9,11,0.08)] transition-transform duration-300 ease-out group-hover:scale-[1.025] dark:border-[#27272A]"
                      />
                    </div>

                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-5 right-5 inline-flex h-7 w-7 items-center justify-center rounded-sm border border-[#E4E4E7] bg-white/95 text-[#09090B] opacity-0 transition-opacity duration-150 group-hover:opacity-100 dark:border-[#27272A] dark:bg-[#09090B]/90 dark:text-[#FAFAFA]"
                    >
                      <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </span>
                  </button>

                  {/* Certificate Metadata Ledger */}
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                        <span>{cert.index}</span>
                        <span aria-hidden="true">·</span>
                        <span>{cert.dateIssued}</span>
                        <span aria-hidden="true">·</span>
                        <span>{cert.durationLabel}</span>
                      </div>

                      <h3 className="mt-2.5 font-serif text-lg font-medium leading-snug tracking-[-0.015em] text-[#09090B] dark:text-[#FAFAFA]">
                        <button
                          type="button"
                          onClick={() => setActiveId(cert.id)}
                          className="cursor-pointer text-left transition-colors hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                        >
                          {cert.shortTitle}
                        </button>
                      </h3>

                      <p className="mt-2 text-xs leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                        {cert.issuer}
                      </p>

                      {cert.certificateNo ? (
                        <p className="mt-1.5 font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#71717A]">
                          Cert. No. {cert.certificateNo}
                        </p>
                      ) : (
                        <p className="mt-1.5 font-mono text-[11px] text-[#71717A] dark:text-[#71717A]">
                          {cert.program}
                        </p>
                      )}
                    </div>

                    {/* Footer Action Strip */}
                    <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#E4E4E7] pt-3.5 dark:border-[#27272A]">
                      <button
                        type="button"
                        onClick={() => setActiveId(cert.id)}
                        className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-xs font-medium text-[#09090B] underline-offset-4 transition-colors hover:underline dark:text-[#FAFAFA] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                      >
                        <span>Inspect</span>
                        <Maximize2 className="h-3 w-3" strokeWidth={1.5} />
                      </button>

                      <div className="flex items-center gap-3.5">
                        <a
                          href={pdfHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${cert.shortTitle} PDF in new tab`}
                          className="inline-flex items-center gap-1 font-mono text-[11px] text-[#52525B] transition-colors hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                        >
                          <span>Open PDF</span>
                          <ArrowUpRight className="h-3 w-3" strokeWidth={1.5} />
                        </a>

                        <a
                          href={pdfHref}
                          download={cert.downloadFilename}
                          aria-label={`Download ${cert.shortTitle} PDF`}
                          className="inline-flex items-center gap-1 font-mono text-[11px] text-[#52525B] transition-colors hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                        >
                          <Download className="h-3 w-3" strokeWidth={1.5} />
                          <span>Save</span>
                        </a>
                      </div>
                    </div>
                  </div>
                </article>
              </EditorialReveal>
            );
          })}
        </div>
      </div>

      {/* Fullscreen Certificate Lightbox Modal */}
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
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#09090B]/88 p-4 backdrop-blur-[4px] sm:p-6 lg:p-8"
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
                    {String(CERTIFICATES.length).padStart(2, '0')}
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
                  <Image
                    src={activeCertificate.previewSrc}
                    alt={activeCertificate.alt}
                    width={activeCertificate.previewWidth}
                    height={activeCertificate.previewHeight}
                    sizes="(max-width: 1024px) 95vw, 960px"
                    referrerPolicy="no-referrer"
                    className="max-h-[58vh] w-auto border border-[#E4E4E7] bg-white object-contain shadow-sm dark:border-[#27272A]"
                  />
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
                        <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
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
      </AnimatePresence>
    </section>
  );
}
