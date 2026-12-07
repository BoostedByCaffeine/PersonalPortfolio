import type { ProjectItem } from '../data/projects';

export type DrawerSectionId =
  | 'specs'
  | 'problem'
  | 'editorial'
  | 'architecture'
  | 'screens'
  | 'decisions';

export interface DrawerSectionItem {
  id: DrawerSectionId;
  domId: string;
  label: string;
}

/**
 * Computes the ordered jump-navigation sections for a given case study or design artifact.
 */
export function getDrawerSections(project: ProjectItem): DrawerSectionItem[] {
  const sections: DrawerSectionItem[] = [
    { id: 'specs', domId: 'drawer-section-specs', label: 'Specs' },
    { id: 'problem', domId: 'drawer-section-problem', label: 'Problem' },
  ];

  if (project.editorialSpecs) {
    sections.push({
      id: 'editorial',
      domId: 'drawer-section-editorial',
      label: 'Publication',
    });
  }

  if (project.architectureLayers && project.architectureLayers.length > 0) {
    sections.push({
      id: 'architecture',
      domId: 'drawer-section-architecture',
      label: 'Architecture',
    });
  }

  const hasSpreads = Boolean(project.spreads && project.spreads.length > 0);
  const hasPrototype = Boolean(project.prototype);
  const hasGalleryScreens = Boolean(
    project.galleryScreens && project.galleryScreens.length > 0,
  );

  let screensLabel = 'Wireframes';
  if (hasSpreads) {
    screensLabel = 'Spreads';
  } else if (hasPrototype) {
    screensLabel = 'Screens & Prototype';
  } else if (hasGalleryScreens) {
    screensLabel = 'Screens';
  }

  sections.push({
    id: 'screens',
    domId: 'drawer-section-screens',
    label: screensLabel,
  });

  sections.push({
    id: 'decisions',
    domId: 'drawer-section-decisions',
    label: 'Decisions',
  });

  return sections;
}

/**
 * Cycles an index forward or backward with clean wrap-around for lightbox navigation.
 */
export function cycleScreenIndex(
  currentIndex: number,
  total: number,
  direction: -1 | 1,
): number {
  if (total <= 0) return -1;
  const normalized = ((currentIndex % total) + total) % total;
  return (normalized + direction + total) % total;
}

/**
 * Formats zero-padded monospace lightbox counter text (e.g., "02 / 06").
 */
export function formatLightboxCounter(index: number, total: number): string {
  const pad = (n: number) => String(Math.max(0, n)).padStart(2, '0');
  return `${pad(index + 1)} / ${pad(total)}`;
}

/**
 * Extracts and validates the `?project=<slug>` query parameter against known projects.
 */
export function parseProjectSlugFromSearch(
  search: string,
  projects: readonly ProjectItem[],
): string | null {
  if (!search) return null;
  const params = new URLSearchParams(search);
  const slug = params.get('project')?.trim();
  if (!slug) return null;
  return projects.some((p) => p.slug === slug) ? slug : null;
}

/**
 * Builds an updated relative URL (pathname + search + hash) with or without `?project=<slug>`.
 */
export function buildProjectRelativeUrl(
  currentUrl: string,
  slug: string | null,
): string {
  const url = new URL(currentUrl, 'https://portfolio.local');
  if (slug) {
    url.searchParams.set('project', slug);
  } else {
    url.searchParams.delete('project');
  }
  const searchStr = url.searchParams.toString();
  return `${url.pathname}${searchStr ? `?${searchStr}` : ''}${url.hash}`;
}

export const PORTFOLIO_URL_CHANGE_EVENT = 'portfolio:urlchange';

/**
 * Synchronizes `?project=<slug>` in browser history and notifies subscribers
 * (PortfolioShowcase) so any component—including AV-WORKBENCH wall frames and
 * portfolio CRT disks—can open or close the unified CaseStudyDrawer.
 */
export function syncProjectDrawerUrl(
  nextSlug: string | null,
  mode: 'push' | 'replace' = 'push',
): void {
  if (typeof window === 'undefined') return;
  const nextUrl = buildProjectRelativeUrl(window.location.href, nextSlug);
  if (mode === 'push') {
    window.history.pushState({ project: nextSlug }, '', nextUrl);
  } else {
    window.history.replaceState({ project: nextSlug }, '', nextUrl);
  }
  window.dispatchEvent(new Event(PORTFOLIO_URL_CHANGE_EVENT));
}

