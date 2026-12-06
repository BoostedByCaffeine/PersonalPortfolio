'use client';

import { useState } from 'react';
import { ArrowUpRight, Check, Copy } from 'lucide-react';
import { CONTACT_LINKS, PROFILE } from '../data/profile';
import AvMonogram from './AvMonogram';
import EditorialReveal from './EditorialReveal';

export default function SiteFooter() {
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(PROFILE.email);
      } else {
        const tempInput = document.createElement('textarea');
        tempInput.value = PROFILE.email;
        tempInput.setAttribute('readonly', '');
        tempInput.style.position = 'fixed';
        tempInput.style.opacity = '0';
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand('copy');
        document.body.removeChild(tempInput);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    }
  };

  return (
    <footer
      id="contact"
      className="w-full border-t border-[#27272A] bg-[#09090B] text-white dark:bg-[#050506]"
    >
      <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24 lg:px-8">
        <EditorialReveal>
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-end">
            {/* Direct Email Contact Block */}
            <div className="lg:col-span-7">
              <p className="font-mono text-xs text-[#A1A1AA]">
                Contact &amp; Collaborations
              </p>
              <h2 className="mt-4 font-serif text-balance text-3xl font-medium tracking-[-0.02em] text-white sm:text-4xl lg:leading-[1.15]">
                Open for full-stack web projects, UI/UX collaborations, and
                creative 3D builds.
              </h2>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <a
                  href={`mailto:${PROFILE.email}`}
                  className="font-mono text-lg tracking-tight text-white underline decoration-[#3F3F46] underline-offset-8 transition-colors hover:decoration-white sm:text-xl"
                >
                  {PROFILE.email}
                </a>

                <button
                  type="button"
                  onClick={handleCopyEmail}
                  aria-label={
                    copied ? 'Email address copied' : 'Copy email address'
                  }
                  className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-sm border border-[#27272A] bg-[#18181B] px-4 py-2 font-mono text-xs text-white transition-colors duration-150 hover:border-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>Copy Email</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Direct Social & Channel Ledger (GitHub, Facebook, Instagram) */}
            <div className="lg:col-span-5">
              <ul
                data-testid="footer-contact-links"
                className="divide-y divide-[#27272A] border-t border-b border-[#27272A]"
              >
                {CONTACT_LINKS.map((item) => (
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

          {/* Quiet Human Colophon with AV Monogram */}
          <div className="mt-16 flex flex-col gap-4 border-t border-[#27272A] pt-8 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <AvMonogram inverted className="h-6 w-6" />
              <p className="text-xs text-[#A1A1AA]">
                © 2026 {PROFILE.fullName}
              </p>
            </div>
            <p className="font-mono text-[11px] text-[#71717A]">
              {PROFILE.degreeShort} · {PROFILE.universityShort}
            </p>
          </div>
        </EditorialReveal>
      </div>
    </footer>
  );
}
