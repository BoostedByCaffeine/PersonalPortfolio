import type {
  DesignCategory,
  DesignFilterValue,
  PlaceholderTone,
  ProjectItem,
  ProjectTier,
} from '../data/projects';

export interface DesignFilterOption {
  value: DesignFilterValue;
  label: string;
}

export const DESIGN_FILTER_OPTIONS: readonly DesignFilterOption[] = [
  { value: 'all', label: 'All' },
  { value: 'editorial-print', label: 'Editorial Print' },
  { value: 'figma-uiux', label: 'UI/UX & Figma' },
  { value: 'frontend-prototype', label: 'Frontend Prototype' },
] as const;

export function getProjectsByTier(
  projects: readonly ProjectItem[],
  tier: ProjectTier,
): ProjectItem[] {
  return projects.filter((project) => project.tier === tier);
}

export function getDesignCategoryLabel(category: DesignCategory): string {
  switch (category) {
    case 'editorial-print':
      return 'Editorial Print';
    case 'figma-uiux':
      return 'UI/UX & Figma';
    case 'frontend-prototype':
      return 'Frontend Prototype';
  }
}

export function filterDesignProjects(
  projects: readonly ProjectItem[],
  filter: DesignFilterValue,
): ProjectItem[] {
  const designProjects = getProjectsByTier(projects, 'design');
  if (filter === 'all') {
    return designProjects;
  }
  return designProjects.filter((project) => project.designCategory === filter);
}

export function countDesignProjectsByCategory(
  projects: readonly ProjectItem[],
): Record<DesignFilterValue, number> {
  const designProjects = getProjectsByTier(projects, 'design');
  return {
    all: designProjects.length,
    'editorial-print': designProjects.filter(
      (p) => p.designCategory === 'editorial-print',
    ).length,
    'figma-uiux': designProjects.filter(
      (p) => p.designCategory === 'figma-uiux',
    ).length,
    'frontend-prototype': designProjects.filter(
      (p) => p.designCategory === 'frontend-prototype',
    ).length,
  };
}

/**
 * Validates whether a configured prototype embed URL is a real HTTPS URL
 * rather than an unreplaced scaffold placeholder token (e.g., "[FIGMA_EMBED_URL]").
 */
export function isLiveEmbedUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getProjectBySlug(
  projects: readonly ProjectItem[],
  slug: string | null,
): ProjectItem | null {
  if (!slug) return null;
  return projects.find((project) => project.slug === slug) ?? null;
}

export function getAdjacentProjects(
  projects: readonly ProjectItem[],
  currentSlug: string,
): { previous: ProjectItem | null; next: ProjectItem | null } {
  if (projects.length === 0) {
    return { previous: null, next: null };
  }
  const idx = projects.findIndex((project) => project.slug === currentSlug);
  if (idx === -1) {
    return { previous: null, next: null };
  }
  const previousIndex = (idx - 1 + projects.length) % projects.length;
  const nextIndex = (idx + 1) % projects.length;
  return {
    previous: projects[previousIndex],
    next: projects[nextIndex],
  };
}

export function getProjectTierLabel(project: ProjectItem): string {
  if (project.tier === 'major') {
    return `${project.index}. Main Project`;
  }
  if (project.tier === 'hobbyist') {
    return `${project.index}. Hobbyist Project`;
  }
  const categoryLabel = project.designCategory
    ? getDesignCategoryLabel(project.designCategory)
    : 'Design & Editorial';
  return `${project.designIndex ?? project.index}. ${categoryLabel}`;
}

export function formatProjectRoute(slug: string): string {
  return `/work/${encodeURIComponent(slug)}`;
}

export interface PlaceholderToneStyles {
  containerBg: string;
  gridClass: string;
  iconColor: string;
  labelColor: string;
  regMarkColor: string;
  plinthClass: string;
  isDark: boolean;
}

export function getPlaceholderToneStyles(
  tone: PlaceholderTone,
): PlaceholderToneStyles {
  switch (tone) {
    case 'light-gray':
      return {
        containerBg: 'bg-[#EAEAEA] dark:bg-[#161618]',
        gridClass: 'architectural-wire-grid',
        iconColor: 'text-[#18181B] dark:text-[#E4E4E7]',
        labelColor: 'text-[#52525B] dark:text-[#A1A1AA]',
        regMarkColor: 'border-[#18181B]/30 dark:border-[#E4E4E7]/25',
        plinthClass:
          'border-[#D4D4D8] bg-white/80 dark:border-[#2E2E32] dark:bg-[#0E0E10]/85',
        isDark: false,
      };
    case 'mid-gray':
      return {
        containerBg: 'bg-[#DFDFE3] dark:bg-[#19191C]',
        gridClass: 'architectural-wire-grid',
        iconColor: 'text-[#18181B] dark:text-[#E4E4E7]',
        labelColor: 'text-[#52525B] dark:text-[#A1A1AA]',
        regMarkColor: 'border-[#18181B]/30 dark:border-[#E4E4E7]/25',
        plinthClass:
          'border-[#C8C8CE] bg-white/80 dark:border-[#323236] dark:bg-[#111113]/85',
        isDark: false,
      };
    case 'soft-gray':
      return {
        containerBg: 'bg-[#EBEBEF] dark:bg-[#1C1C20]',
        gridClass: 'architectural-wire-grid',
        iconColor: 'text-[#18181B] dark:text-[#E4E4E7]',
        labelColor: 'text-[#52525B] dark:text-[#A1A1AA]',
        regMarkColor: 'border-[#18181B]/30 dark:border-[#E4E4E7]/25',
        plinthClass:
          'border-[#D4D4D8] bg-white/80 dark:border-[#34343A] dark:bg-[#121215]/85',
        isDark: false,
      };
    case 'dark-graphite':
      return {
        containerBg: 'bg-[#27272A] dark:bg-[#0D0D0F]',
        gridClass: 'architectural-wire-grid-dark',
        iconColor: 'text-[#D4D4D8] dark:text-[#E4E4E7]',
        labelColor: 'text-[#A1A1AA] dark:text-[#A1A1AA]',
        regMarkColor: 'border-[#D4D4D8]/35 dark:border-[#E4E4E7]/30',
        plinthClass:
          'border-[#3F3F46] bg-[#18181B]/75 dark:border-[#27272A] dark:bg-[#141416]/90',
        isDark: true,
      };
  }
}
