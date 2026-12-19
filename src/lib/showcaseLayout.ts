import type { Transition } from 'motion/react';

export type SelectedWorkLayoutId =
  | 'editorial-split'
  | 'miniature-carousel'
  | 'folio-stack'
  | 'contact-filmstrip';

export type DesignEditorialLayoutId =
  | 'archival-grid'
  | 'miniature-rail'
  | 'specimen-stack'
  | 'light-table';

export type ShowcaseFrameStyle = 'window-chrome' | 'frameless-hairline';

export type ShowcaseMotionProfile =
  | 'fluid-spring'
  | 'crisp-editorial'
  | 'minimal';

export interface CmsShowcaseLayoutConfig {
  selectedWorkLayout: SelectedWorkLayoutId;
  designEditorialLayout: DesignEditorialLayoutId;
  frameStyle: ShowcaseFrameStyle;
  motionProfile: ShowcaseMotionProfile;
  showScreenStrip: boolean;
  showNavigationRail: boolean;
}

export interface ShowcaseLayoutOptionMeta<TId extends string> {
  readonly id: TId;
  readonly index: string;
  readonly label: string;
  readonly shortLabel: string;
  readonly badge: string;
  readonly description: string;
  readonly traits: readonly string[];
}

export const VALID_SELECTED_WORK_LAYOUTS: readonly SelectedWorkLayoutId[] = [
  'editorial-split',
  'miniature-carousel',
  'folio-stack',
  'contact-filmstrip',
] as const;

export const VALID_DESIGN_EDITORIAL_LAYOUTS: readonly DesignEditorialLayoutId[] =
  ['archival-grid', 'miniature-rail', 'specimen-stack', 'light-table'] as const;

export const VALID_SHOWCASE_FRAME_STYLES: readonly ShowcaseFrameStyle[] = [
  'window-chrome',
  'frameless-hairline',
] as const;

export const VALID_SHOWCASE_MOTION_PROFILES: readonly ShowcaseMotionProfile[] = [
  'fluid-spring',
  'crisp-editorial',
  'minimal',
] as const;

export const DEFAULT_SHOWCASE_LAYOUT: CmsShowcaseLayoutConfig = {
  selectedWorkLayout: 'miniature-carousel',
  designEditorialLayout: 'miniature-rail',
  frameStyle: 'window-chrome',
  motionProfile: 'fluid-spring',
  showScreenStrip: true,
  showNavigationRail: true,
};

export const ORIGINAL_SHOWCASE_LAYOUT: CmsShowcaseLayoutConfig = {
  selectedWorkLayout: 'editorial-split',
  designEditorialLayout: 'archival-grid',
  frameStyle: 'frameless-hairline',
  motionProfile: 'crisp-editorial',
  showScreenStrip: true,
  showNavigationRail: true,
};

export const SELECTED_WORK_LAYOUT_OPTIONS: readonly ShowcaseLayoutOptionMeta<SelectedWorkLayoutId>[] =
  [
    {
      id: 'miniature-carousel',
      index: '01',
      label: 'Miniature Pages Carousel',
      shortLabel: 'Mini Carousel',
      badge: 'DEFAULT',
      description:
        'Scrollable snap deck of miniature app & web sheets with peeking neighbors, focus emphasis, and inline screen flipping.',
      traits: ['Scroll-Snap', 'Drag Rail', 'Peeking Sheets'],
    },
    {
      id: 'folio-stack',
      index: '02',
      label: 'Depth Folio Stack',
      shortLabel: 'Folio Stack',
      badge: 'DEPTH',
      description:
        'Layered focal sheet on an architectural dot-grid stage with adjacent project pages peeking behind in spring-driven depth.',
      traits: ['Spring Deck', 'Swipe / Click', 'Dot-Grid Stage'],
    },
    {
      id: 'contact-filmstrip',
      index: '03',
      label: 'Contact-Sheet Filmstrip',
      shortLabel: 'Filmstrip',
      badge: 'ARCHIVE',
      description:
        'Full-clarity showcase stage above paired with a scrollable horizontal contact strip of indexed miniature frames below.',
      traits: ['Stage + Dock', '01A Frames', 'Fast Scrub'],
    },
    {
      id: 'editorial-split',
      index: '04',
      label: 'Original · Editorial Split',
      shortLabel: 'Original Split',
      badge: 'ORIGINAL',
      description:
        'Classic unboxed 62 / 38 split layout with a flush top project tab index and inline monospace view links.',
      traits: ['62 / 38 Split', 'Flush Tabs', 'Ultra-Quiet'],
    },
  ] as const;

export const DESIGN_EDITORIAL_LAYOUT_OPTIONS: readonly ShowcaseLayoutOptionMeta<DesignEditorialLayoutId>[] =
  [
    {
      id: 'miniature-rail',
      index: '01',
      label: 'Miniature Spread Rail',
      shortLabel: 'Spread Rail',
      badge: 'DEFAULT',
      description:
        'Baseline-aligned scrollable rail balancing tall print monograph spreads beside landscape UI & prototype sheets.',
      traits: ['Scroll-Snap', 'Print + UI Ratio', 'Page Strip'],
    },
    {
      id: 'specimen-stack',
      index: '02',
      label: 'Specimen Folio Stack',
      shortLabel: 'Specimen Stack',
      badge: 'DEPTH',
      description:
        'Tactile layered specimen deck centering the active spread or prototype with peeking adjacent folios.',
      traits: ['Spring Focus', 'Drag / Swipe', 'Archival Card'],
    },
    {
      id: 'light-table',
      index: '03',
      label: 'Light-Table Contact Sheet',
      shortLabel: 'Light Table',
      badge: 'ARCHIVE',
      description:
        'Dot-grid illuminated light-table viewer above paired with a scrollable FRAME 01A contact-sheet index strip below.',
      traits: ['Light Table', 'FRAME 01A', 'In-Place Flip'],
    },
    {
      id: 'archival-grid',
      index: '04',
      label: 'Original · Archival 1+4 Grid',
      shortLabel: 'Original Grid',
      badge: 'ORIGINAL',
      description:
        'Classic asymmetric print flagship paired with a crisp 2×2 grid of landscape UI/UX and prototype studies.',
      traits: ['1 + 4 Grid', 'Monochrome', 'Full Overview'],
    },
  ] as const;

export function getSelectedWorkLayoutMeta(
  id: SelectedWorkLayoutId,
): ShowcaseLayoutOptionMeta<SelectedWorkLayoutId> {
  return (
    SELECTED_WORK_LAYOUT_OPTIONS.find((item) => item.id === id) ??
    SELECTED_WORK_LAYOUT_OPTIONS[0]
  );
}

export function getDesignEditorialLayoutMeta(
  id: DesignEditorialLayoutId,
): ShowcaseLayoutOptionMeta<DesignEditorialLayoutId> {
  return (
    DESIGN_EDITORIAL_LAYOUT_OPTIONS.find((item) => item.id === id) ??
    DESIGN_EDITORIAL_LAYOUT_OPTIONS[0]
  );
}

export function isSelectedWorkLayoutId(
  value: unknown,
): value is SelectedWorkLayoutId {
  return (
    typeof value === 'string' &&
    (VALID_SELECTED_WORK_LAYOUTS as readonly string[]).includes(value)
  );
}

export function isDesignEditorialLayoutId(
  value: unknown,
): value is DesignEditorialLayoutId {
  return (
    typeof value === 'string' &&
    (VALID_DESIGN_EDITORIAL_LAYOUTS as readonly string[]).includes(value)
  );
}

export function isShowcaseFrameStyle(
  value: unknown,
): value is ShowcaseFrameStyle {
  return (
    typeof value === 'string' &&
    (VALID_SHOWCASE_FRAME_STYLES as readonly string[]).includes(value)
  );
}

export function isShowcaseMotionProfile(
  value: unknown,
): value is ShowcaseMotionProfile {
  return (
    typeof value === 'string' &&
    (VALID_SHOWCASE_MOTION_PROFILES as readonly string[]).includes(value)
  );
}

/**
 * Safely merges a partial or untrusted showcase layout object with defaults,
 * rejecting any unrecognized enum values without throwing.
 */
export function mergeShowcaseLayoutConfig(
  raw: unknown,
  fallback: CmsShowcaseLayoutConfig = DEFAULT_SHOWCASE_LAYOUT,
): CmsShowcaseLayoutConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...fallback };
  }

  const rec = raw as Record<string, unknown>;

  return {
    selectedWorkLayout: isSelectedWorkLayoutId(rec.selectedWorkLayout)
      ? rec.selectedWorkLayout
      : fallback.selectedWorkLayout,
    designEditorialLayout: isDesignEditorialLayoutId(rec.designEditorialLayout)
      ? rec.designEditorialLayout
      : fallback.designEditorialLayout,
    frameStyle: isShowcaseFrameStyle(rec.frameStyle)
      ? rec.frameStyle
      : fallback.frameStyle,
    motionProfile: isShowcaseMotionProfile(rec.motionProfile)
      ? rec.motionProfile
      : fallback.motionProfile,
    showScreenStrip:
      typeof rec.showScreenStrip === 'boolean'
        ? rec.showScreenStrip
        : fallback.showScreenStrip,
    showNavigationRail:
      typeof rec.showNavigationRail === 'boolean'
        ? rec.showNavigationRail
        : fallback.showNavigationRail,
  };
}

/**
 * Returns a consistent motion/react transition tuned to the owner's selected
 * motion feel, always collapsing cleanly to instant motion when reduced motion
 * is requested.
 */
export function getShowcaseSpringTransition(
  motionProfile: ShowcaseMotionProfile,
  prefersReducedMotion: boolean,
): Transition {
  if (prefersReducedMotion) {
    return { duration: 0 };
  }

  switch (motionProfile) {
    case 'fluid-spring':
      return {
        type: 'spring',
        stiffness: 290,
        damping: 30,
        mass: 0.72,
      };
    case 'crisp-editorial':
      return {
        duration: 0.28,
        ease: [0.22, 1, 0.36, 1],
      };
    case 'minimal':
      return {
        duration: 0.12,
        ease: 'easeOut',
      };
  }
}

/**
 * Pure carousel index stepper supporting bounded clamping or circular wrapping.
 */
export function stepCarouselIndex(
  current: number,
  delta: number,
  total: number,
  wrap = true,
): number {
  if (total <= 0 || !Number.isFinite(total)) return 0;
  const safeCurrent = Number.isFinite(current) ? Math.trunc(current) : 0;
  const safeDelta = Number.isFinite(delta) ? Math.trunc(delta) : 0;
  const next = safeCurrent + safeDelta;
  if (wrap) {
    return ((next % total) + total) % total;
  }
  return Math.max(0, Math.min(total - 1, next));
}
