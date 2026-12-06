'use client';

import { useState } from 'react';
import { ArrowUpRight, Check, Copy } from 'lucide-react';
import AvMonogram from './AvMonogram';
import EditorialReveal from './EditorialReveal';

const CONTACT_EMAIL = '2nioqty@gmail.com';

const SOCIAL_LINKS = [
  { label: 'GitHub', href: 'https://github.com/BoostedByCaffeine' },
  { label: 'LinkedIn', href: 'https://linkedin.com' },
  { label: 'Behance', href: 'https://behance.net' },
] as const;

export default function SiteFooter() {
  const [copied, setCopied] = useState(false);

  const handleCopyEmail = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(CONTACT_EMAIL);
      } else {
        const tempInput = document.createElement('textarea');
        tempInput.value = CONTACT_EMAIL;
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
                Inquiries &amp; Commissions
              </p>
              <h2 className="mt-4 font-serif text-balance text-3xl font-medium tracking-[-0.02em] text-white sm:text-4xl lg:leading-[1.15]">
                Available for selective UI/UX systems and creative WebGL
                engagements.
              </h2>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="font-mono text-lg tracking-tight text-white underline decoration-[#3F3F46] underline-offset-8 transition-colors hover:decoration-white sm:text-xl"
                >
                  {CONTACT_EMAIL}
                </a>

                <button
                  type="button"
                  onClick={handleCopyEmail}
                  aria-label={copied ? 'Email address copied' : 'Copy email address'}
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

            {/* Minimal External Links */}
            <div className="flex flex-wrap items-center gap-7 lg:col-span-5 lg:justify-end">
              {SOCIAL_LINKS.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex items-center gap-1.5 text-sm font-medium text-[#D4D4D8] transition-colors duration-150 hover:text-white whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                >
                  <span>{item.label}</span>
                  <ArrowUpRight
                    className="h-4 w-4 text-[#A1A1AA] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white"
                    strokeWidth={1.5}
                  />
                </a>
              ))}
            </div>
          </div>

          {/* Quiet Human Colophon with AV Monogram */}
          <div className="mt-16 flex flex-col gap-4 border-t border-[#27272A] pt-8 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <AvMonogram inverted className="h-6 w-6" />
              <p className="text-xs text-[#A1A1AA]">
                © 2026 Anton Valois
              </p>
            </div>
            <p className="font-mono text-[11px] text-[#71717A]">
              UI/UX Design &amp; Creative Engineering
            </p>
          </div>
        </EditorialReveal>
      </div>
    </footer>
  );
}
