'use client';

import { ChevronDown } from 'lucide-react';
import { useState, type ReactNode } from 'react';

interface CollapsibleSectionShellProps {
  sectionNumber: string;
  title: string;
  summary: string;
  defaultExpanded?: boolean;
  children: ReactNode;
}

export default function CollapsibleSectionShell({
  sectionNumber,
  title,
  summary,
  defaultExpanded = false,
  children,
}: CollapsibleSectionShellProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <div className="w-full">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
          className="flex w-full cursor-pointer items-center justify-between gap-4 border border-[var(--av-border)] bg-[var(--av-surface)] px-5 py-4 text-left transition-colors hover:border-[var(--av-ink)]"
        >
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-mono text-xs tabular-nums text-[var(--av-muted)]">
              {sectionNumber}.
            </span>
            <span className="font-serif text-xl font-medium text-[var(--av-ink)]">
              {title}
            </span>
            <span className="font-mono text-[11px] text-[var(--av-muted)]">
              {summary}
            </span>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.1em] text-[var(--av-muted)]">
            <span>{expanded ? 'Collapse' : 'Expand'}</span>
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${
                expanded ? 'rotate-180' : ''
              }`}
              strokeWidth={1.6}
            />
          </span>
        </button>
      </div>
      {expanded ? children : null}
    </div>
  );
}
