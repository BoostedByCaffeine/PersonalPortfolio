'use client';

import { ArrowUpRight, X } from 'lucide-react';
import { useState } from 'react';
import type { CmsAnnouncementConfig } from '../lib/siteControls';
import { useSiteExperience } from './SiteExperienceProvider';

interface StudioAnnouncementBannerProps {
  announcement: CmsAnnouncementConfig;
}

export default function StudioAnnouncementBanner({
  announcement,
}: StudioAnnouncementBannerProps) {
  const { effectiveRecruiterClean } = useSiteExperience();
  const [dismissed, setDismissed] = useState(false);

  if (
    effectiveRecruiterClean ||
    !announcement.enabled ||
    !announcement.text.trim() ||
    dismissed
  ) {
    return null;
  }

  const isExternal = Boolean(
    announcement.linkHref && /^https?:\/\//i.test(announcement.linkHref),
  );

  return (
    <div
      role="status"
      data-testid="studio-announcement-banner"
      className="relative z-50 border-b border-[var(--av-border)] bg-[var(--av-accent)] text-[var(--av-accent-ink)]"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 text-xs sm:px-6 lg:px-8">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px]">
          <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-80" />
          <span className="truncate sm:whitespace-normal">{announcement.text}</span>
          {announcement.linkHref && announcement.linkLabel ? (
            <a
              href={announcement.linkHref}
              target={isExternal ? '_blank' : undefined}
              rel={isExternal ? 'noopener noreferrer' : undefined}
              className="inline-flex shrink-0 items-center gap-1 underline underline-offset-4 opacity-90 transition-opacity hover:opacity-100"
            >
              <span>{announcement.linkLabel}</span>
              <ArrowUpRight className="h-3 w-3" strokeWidth={1.7} />
            </a>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss announcement"
          className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-sm opacity-75 transition-opacity hover:opacity-100"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.7} />
        </button>
      </div>
    </div>
  );
}
