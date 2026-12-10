'use client';

import Image from 'next/image';
import type { CurrentWorkItem } from '../lib/cmsTypes';
import { isExternalHttpUrl } from '../lib/cmsValidation';

interface CurrentlyBuildingSectionProps {
  items: readonly CurrentWorkItem[];
}

function PreviewImage({
  src,
  alt,
}: {
  src: string;
  alt: string;
}) {
  if (isExternalHttpUrl(src)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        width={1200}
        height={750}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className="block h-full w-full object-cover object-top"
      />
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={1200}
      height={750}
      sizes="(max-width: 1024px) 100vw, 520px"
      loading="lazy"
      className="block h-full w-full object-cover object-top"
    />
  );
}

function CurrentWorkEntry({
  item,
  singleRowLayout,
}: {
  item: CurrentWorkItem;
  singleRowLayout: boolean;
}) {
  const hasPreview = Boolean(item.preview_image_url);
  const hasSafeRepoUrl = Boolean(
    item.repo_url && isExternalHttpUrl(item.repo_url),
  );

  return (
    <article
      data-testid={`current-work-item-${item.id}`}
      className={
        singleRowLayout && hasPreview
          ? 'grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,44fr)_minmax(0,56fr)] lg:gap-12'
          : 'flex flex-col'
      }
    >
      {hasPreview && item.preview_image_url && (
        <div
          className={`relative aspect-[16/10] w-full overflow-hidden border border-zinc-900/10 bg-[#F4F4F5] dark:border-white/10 dark:bg-[#111113] ${
            singleRowLayout ? '' : 'mb-5'
          }`}
        >
          <PreviewImage
            src={item.preview_image_url}
            alt={`${item.title} work-in-progress preview`}
          />
        </div>
      )}

      <div className="flex flex-col">
        {/* Tiny pulsing monochrome dot + plain monospace stage label */}
        <div className="inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.14em] uppercase text-[#71717A] dark:text-[#A1A1AA]">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#09090B] animate-pulse motion-reduce:animate-none dark:bg-white"
          />
          <span>{item.stage}</span>
        </div>

        <h3 className="mt-2.5 font-serif text-2xl font-medium tracking-tight text-[#09090B] dark:text-white">
          {item.title}
        </h3>

        {item.summary && (
          <p className="mt-2.5 text-sm leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
            {item.summary}
          </p>
        )}

        {(item.current_focus || item.stack.length > 0) && (
          <dl className="mt-5 divide-y divide-zinc-900/10 border-t border-zinc-900/10 dark:divide-white/10 dark:border-white/10">
            {item.current_focus && (
              <div className="grid grid-cols-[6.75rem_minmax(0,1fr)] items-baseline gap-4 py-2.5">
                <dt className="font-mono text-[11px] tracking-[0.1em] uppercase text-[#71717A]">
                  Current Focus
                </dt>
                <dd className="text-sm text-[#09090B] dark:text-[#FAFAFA]">
                  {item.current_focus}
                </dd>
              </div>
            )}

            {item.stack.length > 0 && (
              <div className="grid grid-cols-[6.75rem_minmax(0,1fr)] items-baseline gap-4 py-2.5">
                <dt className="font-mono text-[11px] tracking-[0.1em] uppercase text-[#71717A]">
                  Stack
                </dt>
                <dd className="font-mono text-xs leading-relaxed text-[#27272A] dark:text-[#D4D4D8]">
                  {item.stack.join(' · ')}
                </dd>
              </div>
            )}
          </dl>
        )}

        {hasSafeRepoUrl && item.repo_url && (
          <div className="mt-4">
            <a
              href={item.repo_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 border-b border-transparent pb-0.5 font-mono text-xs text-[#52525B] transition-colors duration-150 hover:border-[#09090B] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:border-white dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-white"
            >
              <span>Repository ↗</span>
            </a>
          </div>
        )}
      </div>
    </article>
  );
}

export default function CurrentlyBuildingSection({
  items,
}: CurrentlyBuildingSectionProps) {
  // Strict auto-hide: render zero DOM elements, dividers, headings, or vertical margins when empty
  if (!items || items.length === 0) {
    return null;
  }

  const isSingle = items.length === 1;

  return (
    <section
      aria-labelledby="currently-building-heading"
      data-testid="currently-building-section"
      className="pb-16 sm:pb-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="border-t border-zinc-900/10 pt-10 dark:border-white/10 sm:pt-12">
          {/* Header Strip */}
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-baseline sm:justify-between">
            <h2
              id="currently-building-heading"
              className="font-mono text-xs tracking-[0.14em] uppercase text-[#09090B] dark:text-[#FAFAFA]"
            >
              IN THE WORKSHOP // CURRENTLY BUILDING
            </h2>
            <p className="font-mono text-[11px] text-[#71717A] dark:text-[#71717A]">
              Active &amp; unfinished builds
            </p>
          </div>

          {/* Single editorial row (1 item) or balanced 2-column hairline split (2+ items) */}
          {isSingle ? (
            <div className="mt-8">
              <CurrentWorkEntry item={items[0]} singleRowLayout />
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 gap-y-10 md:grid-cols-2 md:gap-x-10 md:gap-y-12">
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  className={
                    idx % 2 === 1
                      ? 'border-t border-zinc-900/10 pt-8 dark:border-white/10 md:border-t-0 md:border-l md:pt-0 md:pl-10'
                      : idx >= 2
                        ? 'border-t border-zinc-900/10 pt-8 dark:border-white/10'
                        : ''
                  }
                >
                  <CurrentWorkEntry item={item} singleRowLayout={false} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
