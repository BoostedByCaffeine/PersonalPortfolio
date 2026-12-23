'use client';

import { useState } from 'react';
import type { HeatmapRange } from '../lib/github';
import EditorialReveal, { KineticSectionNumber } from './EditorialReveal';
import GitHubActivitySection from './GitHubActivitySection';

interface GitHubStandaloneSectionProps {
  username: string;
  sectionNumber?: string;
}

export default function GitHubStandaloneSection({
  username,
  sectionNumber = '05',
}: GitHubStandaloneSectionProps) {
  const [githubRange, setGithubRange] = useState<HeatmapRange>('12M');
  const githubWeeksLabel = githubRange === '6M' ? '26-week' : '52-week';

  return (
    <section
      id="github"
      aria-labelledby="github-standalone-heading"
      className="w-full scroll-mt-20 py-16 sm:py-20 lg:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2.5 font-mono text-xs text-[var(--av-muted)]">
              <KineticSectionNumber value={`${sectionNumber}.`} />
              <span
                aria-hidden="true"
                className="inline-block h-px w-6 bg-[var(--av-ink)]"
              />
              <span>Activity Log</span>
            </div>
            <EditorialReveal>
              <h2
                id="github-standalone-heading"
                className="font-serif text-3xl font-medium tracking-tight text-[var(--av-ink)] sm:text-4xl"
              >
                GitHub Activity
              </h2>
            </EditorialReveal>
          </div>
          <p className="max-w-md text-xs text-[var(--av-muted)]">
            Live {githubWeeksLabel} contribution ledger for @{username} showing recent build cadence and repositories.
          </p>
        </div>

        <GitHubActivitySection
          embedded
          range={githubRange}
          onRangeChange={setGithubRange}
        />
      </div>
    </section>
  );
}
