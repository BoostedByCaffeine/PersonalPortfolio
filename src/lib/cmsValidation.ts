import { CERTIFICATES, type CertificateItem } from '../data/certificates';
import {
  CONTACT_LINKS,
  PROFILE,
  SKILL_ITEMS,
  TOOL_ITEMS,
  type ContactLinkItem,
  type SkillGroupKey,
  type SkillIconKey,
  type SkillItem,
  type ToolIconKey,
  type ToolItem,
} from '../data/profile';
import {
  PROJECTS,
  type DesignCategory,
  type PlaceholderTone,
  type ProjectArchitectureLayer,
  type ProjectAspectRatio,
  type ProjectEditorialSpecs,
  type ProjectIconType,
  type ProjectItem,
  type ProjectMetricItem,
  type ProjectPrototypeConfig,
  type ProjectScreenItem,
  type ProjectSpreadItem,
  type ProjectTier,
} from '../data/projects';
import type {
  AvatarMode,
  CmsAvatarConfig,
  CmsCertificateRecord,
  CmsProfileData,
  CmsProjectRecord,
  CmsProjectSection,
  CurrentWorkItem,
  PortfolioCmsData,
} from './cmsTypes';
import {
  DEFAULT_COMPANION_CONFIG,
  mergeCompanionConfig,
} from './companionConfig';
import {
  DEFAULT_SHOWCASE_LAYOUT,
  mergeShowcaseLayoutConfig,
} from './showcaseLayout';
import {
  DEFAULT_SITE_CONTROLS_CONFIG,
  mergeSiteControlsConfig,
} from './siteControls';
import {
  DEFAULT_THEME_AND_PARTICLES_CONFIG,
  mergeThemeAndParticlesConfig,
} from './themeAndParticles';
import {
  DEFAULT_WORKBENCH_CONFIG,
  mergeWorkbenchConfig,
} from './workbenchConfig';

export const PORTFOLIO_MEDIA_BUCKET = 'portfolio-media';
export const CMS_UPLOAD_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
export const CMS_GLB_UPLOAD_MAX_BYTES = 10 * 1024 * 1024; // 10 MB for custom 3D companion .glb

export const VALID_SECTIONS: readonly CmsProjectSection[] = [
  'client',
  'hobbyist',
  'editorial',
] as const;

export const VALID_SKILL_ICON_KEYS: readonly SkillIconKey[] = [
  'html',
  'css',
  'javascript',
  'bootstrap',
  'tailwind',
  'figma',
  'uiux',
  'nextjs',
  'threejs',
  'webgl2',
  'phpmysql',
  'supabase',
] as const;

export const VALID_SKILL_CATEGORIES: readonly SkillGroupKey[] = [
  'craft',
  'stack',
] as const;

export const SKILL_GROUP_OPTIONS: readonly {
  readonly id: SkillGroupKey;
  readonly label: string;
}[] = [
  { id: 'craft', label: 'Direct Craft (Hands-On)' },
  { id: 'stack', label: 'Production Stack (Agentic-Assisted)' },
] as const;

const DIRECT_CRAFT_MATCH_KEYS = new Set([
  'html',
  'css',
  'bootstrap',
  'bootstrap 5',
  'bootstrap-5',
  'figma',
  'uiux',
  'ui-ux',
  'ui/ux systems',
  'ui-ux-systems',
  'javascript',
  'js',
]);

const PRODUCTION_STACK_MATCH_KEYS = new Set([
  'tailwind',
  'tailwind css',
  'tailwind-css',
  'nextjs',
  'next.js',
  'next-js',
  'threejs',
  'three.js',
  'three-js',
  'webgl2',
  'webgl2 / webgpu exploration',
  'webgl2-webgpu-exploration',
  'phpmysql',
  'php/mysql',
  'php-mysql',
  'supabase',
]);

/**
 * Maps explicit `'craft' | 'stack'` categories and gracefully upgrades legacy
 * Supabase skill categories (`Web Foundations`, `Styling`, `Design`,
 * `Frameworks & 3D`, `Backend`) using exact skill ID/name matching first so
 * existing saved rows split cleanly without manual re-entry.
 */
export function classifySkillGroup(
  rawCategory: unknown,
  id?: string,
  label?: string,
): SkillGroupKey {
  if (rawCategory === 'craft' || rawCategory === 'stack') {
    return rawCategory;
  }

  const candidates = [id, label]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.trim().toLowerCase());

  for (const key of candidates) {
    if (DIRECT_CRAFT_MATCH_KEYS.has(key)) return 'craft';
    if (PRODUCTION_STACK_MATCH_KEYS.has(key)) return 'stack';
  }

  if (typeof rawCategory === 'string') {
    const legacy = rawCategory.trim().toLowerCase();
    if (legacy === 'design' || legacy === 'web foundations') {
      return 'craft';
    }
    if (
      legacy === 'styling' ||
      legacy === 'frameworks & 3d' ||
      legacy === 'backend'
    ) {
      return 'stack';
    }
  }

  return 'stack';
}

export function resolveSkillFieldNote(
  skill: Pick<SkillItem, 'id' | 'label' | 'category' | 'note'>,
  builtInQuips: Readonly<Record<string, string>>,
): string {
  if (typeof skill.note === 'string' && skill.note.trim().length > 0) {
    return skill.note.trim();
  }
  if (builtInQuips[skill.id]) {
    return builtInQuips[skill.id];
  }
  const group = classifySkillGroup(skill.category, skill.id, skill.label);
  return group === 'craft'
    ? 'Hands-on interface & architecture capability.'
    : 'Shipped in production through agentic-assisted builds.';
}

export const VALID_TOOL_ICON_KEYS: readonly ToolIconKey[] = [
  'figma',
  'google-ai-studio',
  'antigravity',
  'vscode',
  'vercel',
  'hostinger',
] as const;

export const VALID_DESIGN_CATEGORIES: readonly DesignCategory[] = [
  'editorial-print',
  'figma-uiux',
  'frontend-prototype',
] as const;

export const VALID_PROJECT_CRT_DISKS: readonly {
  readonly id: string;
  readonly label: string;
}[] = [
  { id: 'bloomhub-pos', label: 'BLOOMHUB_POS.DSK' },
  { id: 'kuryentipid', label: 'KURYENTIPID.DSK' },
  { id: 'klasik-3d', label: 'KLASIK_3D.DSK' },
  { id: 'lilo-garden', label: 'LILO_GARDEN.DSK' },
  { id: 'aseet-view', label: 'ASEET_VIEW.DSK' },
  { id: 'brewing-bad', label: 'BREWING_BAD.DSK' },
] as const;

const VALID_ASPECT_RATIOS: readonly ProjectAspectRatio[] = ['16:9', '4:3'];
const VALID_PLACEHOLDER_TONES: readonly PlaceholderTone[] = [
  'light-gray',
  'mid-gray',
  'soft-gray',
  'dark-graphite',
];
const VALID_PROJECT_ICONS: readonly ProjectIconType[] = [
  'layout-dashboard',
  'box',
  'flower-2',
  'grid-3x3',
  'book-open',
  'figma',
  'layout-template',
  'zap',
];

const DEFAULT_CRT_DISK_BY_SLUG: Record<string, string> = {
  bloomhub: 'bloomhub-pos',
  kuryentipid: 'kuryentipid',
  'klasik-3d': 'klasik-3d',
  'lilos-garden': 'lilo-garden',
  aseet: 'aseet-view',
};

const SECTION_SORT_RANK: Record<CmsProjectSection, number> = {
  client: 0,
  hobbyist: 1,
  editorial: 2,
};

export function sectionToTier(section: CmsProjectSection): ProjectTier {
  switch (section) {
    case 'client':
      return 'major';
    case 'hobbyist':
      return 'hobbyist';
    case 'editorial':
      return 'design';
  }
}

export function tierToSection(tier: ProjectTier): CmsProjectSection {
  switch (tier) {
    case 'major':
      return 'client';
    case 'hobbyist':
      return 'hobbyist';
    case 'design':
      return 'editorial';
  }
}

export function isCmsProjectSection(value: unknown): value is CmsProjectSection {
  return (
    typeof value === 'string' &&
    (VALID_SECTIONS as readonly string[]).includes(value)
  );
}

export function isExternalHttpUrl(src: string | null | undefined): boolean {
  if (!src) return false;
  const trimmed = src.trim();
  return /^https?:\/\//i.test(trimmed);
}

/**
 * Validates that a link or media URL uses strictly safe schemes:
 * - https:// or http://
 * - root-relative paths (/assets/...) when allowRelative is true (blocking // protocol-relative)
 * Rejects javascript:, data:, vbscript:, file:, and control characters.
 */
export function isSafeMediaOrLinkUrl(
  raw: string | null | undefined,
  options: { allowRelative?: boolean } = { allowRelative: true },
): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return false;

  if (options.allowRelative !== false) {
    if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
      return !trimmed.includes('..');
    }
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function slugifyIdentifier(input: string, fallback = 'item'): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || fallback;
}

export function getDefaultCmsProfile(): CmsProfileData {
  return {
    fullName: PROFILE.fullName,
    shortName: PROFILE.shortName,
    age: PROFILE.age,
    degree: PROFILE.degree,
    degreeShort: PROFILE.degreeShort,
    university: PROFILE.university,
    universityShort: PROFILE.universityShort,
    role: PROFILE.role,
    email: PROFILE.email,
    githubUsername: PROFILE.githubUsername,
    heroHeadlinePrefix: 'Designing web systems,',
    heroHeadlineEmphasis: 'tactile',
    heroHeadlineSuffix: 'UI/UX, and agentic 3D web experiences.',
    heroFocusSummary: 'UI/UX · System Prototyping · Agentic 3D',
    bioHeadline:
      'Interface clarity first, backed by deliberate system design and agentic 3D web prototyping.',
    bio: PROFILE.bio,
    workflowHeading: 'How I Build',
    workflowCopy:
      'Great software starts with clear system design and strong communication, not just typing syntax. My workflow pairs visual prototyping in Figma with agentic orchestration across Google AI Studio, Antigravity, and VS Code. I own the product direction, data modeling, UI/UX layout, and hands-on QA testing—collaborating smoothly with teammates and iterating rapidly until every screen feels intentional and usable.',
    philosophyHeading: 'Transparent Build Philosophy',
    philosophyCopy:
      'All UI/UX direction, relational schema design, visual hierarchy, and quality assurance are led manually with direct product accountability. Agentic AI workflows are used openly to accelerate implementation, rapid prototyping, and regression checks without trading away clarity or interaction craft.',
    contactHeadline:
      'Open for UI/UX design, rapid system prototyping, and agentic web/3D collaborations.',
    portraitSrc: PROFILE.portraitSrc,
    portraitNoEyesSrc: PROFILE.portraitNoEyesSrc,
    portraitWackyNoEyesSrc: PROFILE.portraitWackyNoEyesSrc,
    portraitAlt: PROFILE.portraitAlt,
    avatar: {
      mode: 'interactive_3d',
      customAvatarUrl: null,
      showSantaHatOnCustomPhoto: false,
    },
    showcaseLayout: { ...DEFAULT_SHOWCASE_LAYOUT },
    workbench: mergeWorkbenchConfig(null, DEFAULT_WORKBENCH_CONFIG),
    themeAndParticles: mergeThemeAndParticlesConfig(
      null,
      DEFAULT_THEME_AND_PARTICLES_CONFIG,
    ),
    companion: mergeCompanionConfig(null, DEFAULT_COMPANION_CONFIG),
    siteControls: mergeSiteControlsConfig(null, DEFAULT_SITE_CONTROLS_CONFIG),
    skills: SKILL_ITEMS.map((item) => ({ ...item })),
    tools: TOOL_ITEMS.map((item) => ({ ...item })),
    contactLinks: CONTACT_LINKS.map((item) => ({ ...item })),
  };
}

export function getDefaultSeedProjects(): CmsProjectRecord[] {
  const counters: Record<CmsProjectSection, number> = {
    client: 0,
    hobbyist: 0,
    editorial: 0,
  };

  return PROJECTS.map((project) => {
    const section = tierToSection(project.tier);
    const sort_order = counters[section];
    counters[section] += 1;
    const crtDiskId =
      project.crtDiskId !== undefined
        ? project.crtDiskId
        : (DEFAULT_CRT_DISK_BY_SLUG[project.slug] ?? null);

    return {
      id: project.id,
      section,
      sort_order,
      is_visible: true,
      data: {
        ...project,
        crtDiskId,
      },
    };
  });
}

export function getDefaultSeedCertificates(): CmsCertificateRecord[] {
  return CERTIFICATES.map((cert, index) => ({
    id: cert.id,
    sort_order: index,
    is_visible: true,
    data: { ...cert },
  }));
}

const BUILT_IN_PROJECT_ID_SET = new Set(PROJECTS.map((p) => p.id));
const BUILT_IN_CERTIFICATE_ID_SET = new Set(CERTIFICATES.map((c) => c.id));

export function isBuiltInProjectId(id: string): boolean {
  return BUILT_IN_PROJECT_ID_SET.has(id);
}

export function getBuiltInProjectById(id: string): CmsProjectRecord | null {
  return getDefaultSeedProjects().find((item) => item.id === id) ?? null;
}

export function isBuiltInCertificateId(id: string): boolean {
  return BUILT_IN_CERTIFICATE_ID_SET.has(id);
}

export function getBuiltInCertificateById(
  id: string,
): CmsCertificateRecord | null {
  return getDefaultSeedCertificates().find((item) => item.id === id) ?? null;
}

export interface RawCmsProjectRowLike {
  id: string;
  section: string;
  sort_order: number;
  is_visible: boolean;
  data: unknown;
  updated_at?: string;
}

export interface RawCmsCertificateRowLike {
  id: string;
  sort_order: number;
  is_visible: boolean;
  data: unknown;
  updated_at?: string;
}

/**
 * Always-merge project resolver: starts with all built-in projects from src/data/projects.ts,
 * overlays any matching Supabase rows (preserving edits, section changes, sort_order, and
 * visibility toggles), and appends custom Supabase projects cleanly.
 */
export function mergeProjectsWithDefaults(
  projectRows: readonly RawCmsProjectRowLike[],
): CmsProjectRecord[] {
  const validDbRows = projectRows.filter((row) =>
    isCmsProjectSection(row.section),
  );

  const normalizedDbRecords: CmsProjectRecord[] = validDbRows.map((row) => {
    const section = row.section as CmsProjectSection;
    const sortOrder = Number(row.sort_order) || 0;
    const normalized = normalizeProjectData(
      row.data,
      section,
      row.id,
      String(sortOrder + 1).padStart(2, '0'),
    );
    return {
      id: row.id,
      section,
      sort_order: sortOrder,
      is_visible: Boolean(row.is_visible),
      data: {
        ...normalized,
        id: row.id,
        tier: sectionToTier(section),
      },
      updated_at: row.updated_at,
    };
  });

  const dbById = new Map<string, CmsProjectRecord>();
  const dbIdBySlug = new Map<string, string>();
  for (const rec of normalizedDbRecords) {
    dbById.set(rec.id, rec);
    if (!dbIdBySlug.has(rec.data.slug)) {
      dbIdBySlug.set(rec.data.slug, rec.id);
    }
  }

  const defaults = getDefaultSeedProjects();
  const builtInOrderIndex = new Map<string, number>();
  defaults.forEach((def, idx) => builtInOrderIndex.set(def.id, idx));

  const consumedDbIds = new Set<string>();
  const merged: CmsProjectRecord[] = [];

  for (const def of defaults) {
    const matchedById = dbById.get(def.id);
    if (matchedById) {
      consumedDbIds.add(matchedById.id);
      merged.push(matchedById);
      continue;
    }

    const slugMatchId = dbIdBySlug.get(def.data.slug);
    const matchedBySlug = slugMatchId ? dbById.get(slugMatchId) : undefined;
    if (matchedBySlug && !consumedDbIds.has(matchedBySlug.id)) {
      consumedDbIds.add(matchedBySlug.id);
      merged.push(matchedBySlug);
      continue;
    }

    merged.push(def);
  }

  const customIndexById = new Map<string, number>();
  normalizedDbRecords.forEach((rec, idx) => {
    if (!consumedDbIds.has(rec.id)) {
      customIndexById.set(rec.id, idx);
      merged.push(rec);
    }
  });

  return merged.sort((a, b) => {
    const rankDiff =
      SECTION_SORT_RANK[a.section] - SECTION_SORT_RANK[b.section];
    if (rankDiff !== 0) return rankDiff;
    if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;

    const aBuiltInIdx = builtInOrderIndex.get(a.id);
    const bBuiltInIdx = builtInOrderIndex.get(b.id);
    if (aBuiltInIdx !== undefined && bBuiltInIdx !== undefined) {
      return aBuiltInIdx - bBuiltInIdx;
    }
    if (aBuiltInIdx !== undefined) return -1;
    if (bBuiltInIdx !== undefined) return 1;

    return (
      (customIndexById.get(a.id) ?? 0) - (customIndexById.get(b.id) ?? 0)
    );
  });
}

/**
 * Always-merge certificate resolver: starts with all built-in certificates from
 * src/data/certificates.ts, overlays any matching Supabase rows, and appends custom entries.
 */
export function mergeCertificatesWithDefaults(
  certificateRows: readonly RawCmsCertificateRowLike[],
): CmsCertificateRecord[] {
  const normalizedDbRecords: CmsCertificateRecord[] = certificateRows.map(
    (row, idx) => {
      const sortOrder = Number(row.sort_order) || 0;
      const normalized = normalizeCertificateData(
        row.data,
        row.id,
        String(idx + 1).padStart(2, '0'),
      );
      return {
        id: row.id,
        sort_order: sortOrder,
        is_visible: Boolean(row.is_visible),
        data: {
          ...normalized,
          id: row.id,
        },
        updated_at: row.updated_at,
      };
    },
  );

  const dbById = new Map<string, CmsCertificateRecord>();
  for (const rec of normalizedDbRecords) {
    dbById.set(rec.id, rec);
  }

  const defaults = getDefaultSeedCertificates();
  const builtInOrderIndex = new Map<string, number>();
  defaults.forEach((def, idx) => builtInOrderIndex.set(def.id, idx));

  const consumedDbIds = new Set<string>();
  const merged: CmsCertificateRecord[] = [];

  for (const def of defaults) {
    const matched = dbById.get(def.id);
    if (matched) {
      consumedDbIds.add(matched.id);
      merged.push(matched);
    } else {
      merged.push(def);
    }
  }

  const customIndexById = new Map<string, number>();
  normalizedDbRecords.forEach((rec, idx) => {
    if (!consumedDbIds.has(rec.id)) {
      customIndexById.set(rec.id, idx);
      merged.push(rec);
    }
  });

  return merged.sort((a, b) => {
    if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;

    const aBuiltInIdx = builtInOrderIndex.get(a.id);
    const bBuiltInIdx = builtInOrderIndex.get(b.id);
    if (aBuiltInIdx !== undefined && bBuiltInIdx !== undefined) {
      return aBuiltInIdx - bBuiltInIdx;
    }
    if (aBuiltInIdx !== undefined) return -1;
    if (bBuiltInIdx !== undefined) return 1;

    return (
      (customIndexById.get(a.id) ?? 0) - (customIndexById.get(b.id) ?? 0)
    );
  });
}

function cleanString(
  value: unknown,
  fallback: string,
  maxLength = 2000,
): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLength);
}

function cleanOptionalString(
  value: unknown,
  maxLength = 2000,
): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLength) : undefined;
}

function cleanStringList(value: unknown, maxItems = 24, maxLength = 320): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => (typeof entry === 'string' ? entry.trim().slice(0, maxLength) : ''))
    .filter((entry) => entry.length > 0)
    .slice(0, maxItems);
}

function mergeAvatarConfig(
  raw: unknown,
  fallback: CmsAvatarConfig,
): CmsAvatarConfig {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const rec = raw as Record<string, unknown>;
  const mode: AvatarMode =
    rec.mode === 'custom_photo' ? 'custom_photo' : 'interactive_3d';
  const rawUrl =
    typeof rec.customAvatarUrl === 'string'
      ? rec.customAvatarUrl.trim()
      : typeof rec.custom_avatar_url === 'string'
        ? rec.custom_avatar_url.trim()
        : '';
  const customAvatarUrl =
    rawUrl && isSafeMediaOrLinkUrl(rawUrl, { allowRelative: true })
      ? rawUrl
      : null;
  const showSantaHatOnCustomPhoto = Boolean(
    rec.showSantaHatOnCustomPhoto ?? rec.show_santa_hat_on_custom_photo ?? false,
  );
  return {
    mode,
    customAvatarUrl,
    showSantaHatOnCustomPhoto,
  };
}

function normalizeSkills(raw: unknown, fallback: SkillItem[]): SkillItem[] {
  if (!Array.isArray(raw)) return fallback.map((s) => ({ ...s }));
  const cleaned: SkillItem[] = [];
  for (let i = 0; i < raw.length && cleaned.length < 32; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const label = cleanOptionalString(rec.label, 64);
    if (!label) continue;
    const id = slugifyIdentifier(
      typeof rec.id === 'string' ? rec.id : label,
      `skill-${i + 1}`,
    );
    const iconKey: SkillIconKey = (
      VALID_SKILL_ICON_KEYS as readonly string[]
    ).includes(String(rec.iconKey ?? ''))
      ? (rec.iconKey as SkillIconKey)
      : 'uiux';
    const category = classifySkillGroup(rec.category, id, label);
    const note = cleanOptionalString(rec.note, 220);
    cleaned.push({
      id,
      label,
      iconKey,
      category,
      ...(note ? { note } : {}),
    });
  }
  return cleaned;
}

function normalizeTools(raw: unknown, fallback: ToolItem[]): ToolItem[] {
  if (!Array.isArray(raw)) return fallback.map((t) => ({ ...t }));
  const cleaned: ToolItem[] = [];
  for (let i = 0; i < raw.length && cleaned.length < 24; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const label = cleanOptionalString(rec.label, 64);
    if (!label) continue;
    const id = slugifyIdentifier(
      typeof rec.id === 'string' ? rec.id : `tool-${label}`,
      `tool-${i + 1}`,
    );
    const iconKey: ToolIconKey = (
      VALID_TOOL_ICON_KEYS as readonly string[]
    ).includes(String(rec.iconKey ?? ''))
      ? (rec.iconKey as ToolIconKey)
      : 'vscode';
    const role = cleanString(rec.role, 'Studio Workflow', 100);
    cleaned.push({ id, label, iconKey, role });
  }
  return cleaned;
}

function normalizeContactLinks(
  raw: unknown,
  fallback: ContactLinkItem[],
): ContactLinkItem[] {
  if (!Array.isArray(raw)) return fallback.map((l) => ({ ...l }));
  const cleaned: ContactLinkItem[] = [];
  for (let i = 0; i < raw.length && cleaned.length < 12; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const label = cleanOptionalString(rec.label, 48);
    const handle = cleanOptionalString(rec.handle, 96);
    const href = cleanOptionalString(rec.href, 512);
    if (!label || !handle || !href) continue;
    if (!isSafeMediaOrLinkUrl(href, { allowRelative: false })) continue;
    const id = slugifyIdentifier(
      typeof rec.id === 'string' ? rec.id : label,
      `link-${i + 1}`,
    );
    cleaned.push({ id, label, handle, href });
  }
  return cleaned;
}

export function mergeCmsProfile(raw: unknown): CmsProfileData {
  const defaults = getDefaultCmsProfile();
  if (!raw || typeof raw !== 'object') return defaults;
  const rec = raw as Record<string, unknown>;

  const rawAge = Number(rec.age);
  const age =
    Number.isFinite(rawAge) && rawAge >= 14 && rawAge <= 120
      ? Math.round(rawAge)
      : defaults.age;

  return {
    fullName: cleanString(rec.fullName, defaults.fullName, 120),
    shortName: cleanString(rec.shortName, defaults.shortName, 80),
    age,
    degree: cleanString(rec.degree, defaults.degree, 160),
    degreeShort: cleanString(rec.degreeShort, defaults.degreeShort, 64),
    university: cleanString(rec.university, defaults.university, 180),
    universityShort: cleanString(
      rec.universityShort,
      defaults.universityShort,
      80,
    ),
    role: cleanString(rec.role, defaults.role, 180),
    email: cleanString(rec.email, defaults.email, 160),
    githubUsername: cleanString(rec.githubUsername, defaults.githubUsername, 64),
    heroHeadlinePrefix: cleanString(
      rec.heroHeadlinePrefix,
      defaults.heroHeadlinePrefix,
      160,
    ),
    heroHeadlineEmphasis: cleanString(
      rec.heroHeadlineEmphasis,
      defaults.heroHeadlineEmphasis,
      64,
    ),
    heroHeadlineSuffix: cleanString(
      rec.heroHeadlineSuffix,
      defaults.heroHeadlineSuffix,
      200,
    ),
    heroFocusSummary: cleanString(
      rec.heroFocusSummary,
      defaults.heroFocusSummary,
      160,
    ),
    bioHeadline: cleanString(rec.bioHeadline, defaults.bioHeadline, 240),
    bio: cleanString(rec.bio, defaults.bio, 1800),
    workflowHeading: cleanString(
      rec.workflowHeading,
      defaults.workflowHeading,
      100,
    ),
    workflowCopy: cleanString(rec.workflowCopy, defaults.workflowCopy, 1800),
    philosophyHeading: cleanString(
      rec.philosophyHeading,
      defaults.philosophyHeading,
      100,
    ),
    philosophyCopy: cleanString(
      rec.philosophyCopy,
      defaults.philosophyCopy,
      1800,
    ),
    contactHeadline: cleanString(
      rec.contactHeadline,
      defaults.contactHeadline,
      240,
    ),
    portraitSrc:
      typeof rec.portraitSrc === 'string' &&
      isSafeMediaOrLinkUrl(rec.portraitSrc)
        ? rec.portraitSrc.trim()
        : defaults.portraitSrc,
    portraitNoEyesSrc:
      typeof rec.portraitNoEyesSrc === 'string' &&
      isSafeMediaOrLinkUrl(rec.portraitNoEyesSrc)
        ? rec.portraitNoEyesSrc.trim()
        : defaults.portraitNoEyesSrc,
    portraitWackyNoEyesSrc:
      typeof rec.portraitWackyNoEyesSrc === 'string' &&
      isSafeMediaOrLinkUrl(rec.portraitWackyNoEyesSrc)
        ? rec.portraitWackyNoEyesSrc.trim()
        : defaults.portraitWackyNoEyesSrc,
    portraitAlt: cleanString(rec.portraitAlt, defaults.portraitAlt, 240),
    avatar: mergeAvatarConfig(rec.avatar, defaults.avatar),
    showcaseLayout: mergeShowcaseLayoutConfig(
      rec.showcaseLayout,
      defaults.showcaseLayout,
    ),
    workbench: mergeWorkbenchConfig(rec.workbench, defaults.workbench),
    themeAndParticles: mergeThemeAndParticlesConfig(
      rec.themeAndParticles,
      defaults.themeAndParticles,
    ),
    companion: mergeCompanionConfig(rec.companion, defaults.companion),
    siteControls: mergeSiteControlsConfig(
      rec.siteControls,
      defaults.siteControls,
    ),
    skills: normalizeSkills(rec.skills, defaults.skills),
    tools: normalizeTools(rec.tools, defaults.tools),
    contactLinks: normalizeContactLinks(rec.contactLinks, defaults.contactLinks),
  };
}

export function sanitizeProfilePayload(
  raw: unknown,
): { ok: true; data: CmsProfileData } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Profile payload must be a JSON object.' };
  }
  const rec = raw as Record<string, unknown>;
  if (typeof rec.fullName === 'string' && rec.fullName.trim().length < 2) {
    return { ok: false, error: 'Full name must be at least 2 characters.' };
  }
  if (
    typeof rec.email === 'string' &&
    rec.email.trim().length > 0 &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rec.email.trim())
  ) {
    return { ok: false, error: 'Please enter a valid contact email address.' };
  }

  // Validate custom avatar URL explicitly if provided
  if (rec.avatar && typeof rec.avatar === 'object') {
    const av = rec.avatar as Record<string, unknown>;
    const rawUrl =
      typeof av.customAvatarUrl === 'string'
        ? av.customAvatarUrl.trim()
        : typeof av.custom_avatar_url === 'string'
          ? av.custom_avatar_url.trim()
          : '';
    if (rawUrl && !isSafeMediaOrLinkUrl(rawUrl, { allowRelative: true })) {
      return {
        ok: false,
        error: 'Custom avatar URL must be a valid http(s) or relative path.',
      };
    }
  }

  // Validate contact links URLs explicitly if provided
  if (Array.isArray(rec.contactLinks)) {
    for (const item of rec.contactLinks) {
      if (!item || typeof item !== 'object') continue;
      const href = (item as Record<string, unknown>).href;
      if (
        typeof href === 'string' &&
        href.trim().length > 0 &&
        !isSafeMediaOrLinkUrl(href, { allowRelative: false })
      ) {
        return {
          ok: false,
          error: 'Social contact links must use valid http:// or https:// URLs.',
        };
      }
    }
  }

  // Validate showcaseLayout structure explicitly if provided
  if (
    rec.showcaseLayout !== undefined &&
    rec.showcaseLayout !== null &&
    (typeof rec.showcaseLayout !== 'object' || Array.isArray(rec.showcaseLayout))
  ) {
    return {
      ok: false,
      error: 'Showcase layout configuration must be a JSON object.',
    };
  }

  return { ok: true, data: mergeCmsProfile(raw) };
}

function normalizeProjectScreens(raw: unknown): ProjectScreenItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const list: ProjectScreenItem[] = [];
  for (let i = 0; i < raw.length && list.length < 16; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const lightSrc = cleanOptionalString(rec.lightSrc, 1024);
    const darkSrc = cleanOptionalString(rec.darkSrc, 1024) ?? lightSrc;
    if (
      !lightSrc ||
      !darkSrc ||
      !isSafeMediaOrLinkUrl(lightSrc) ||
      !isSafeMediaOrLinkUrl(darkSrc)
    ) {
      continue;
    }
    const title = cleanString(rec.title, `Screen ${i + 1}`, 120);
    const subtitle = cleanString(rec.subtitle, '', 500);
    const alt = cleanString(rec.alt, title, 240);
    const orientation =
      rec.orientation === 'portrait' ||
      rec.orientation === 'square' ||
      rec.orientation === 'landscape'
        ? rec.orientation
        : 'landscape';
    const width =
      typeof rec.width === 'number' && Number.isFinite(rec.width) && rec.width > 0
        ? Math.round(rec.width)
        : undefined;
    const height =
      typeof rec.height === 'number' &&
      Number.isFinite(rec.height) &&
      rec.height > 0
        ? Math.round(rec.height)
        : undefined;

    list.push({
      id: cleanString(rec.id, `screen-${i + 1}`, 80),
      index: String(i + 1).padStart(2, '0'),
      title,
      subtitle,
      lightSrc,
      darkSrc,
      alt,
      orientation,
      width,
      height,
    });
  }
  return list.length > 0 ? list : undefined;
}

function normalizeProjectSpreads(raw: unknown): ProjectSpreadItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const list: ProjectSpreadItem[] = [];
  for (let i = 0; i < raw.length && list.length < 16; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const rawImg = cleanOptionalString(rec.imageSrc, 1024);
    const imageSrc =
      rawImg && isSafeMediaOrLinkUrl(rawImg) ? rawImg : undefined;
    const title = cleanString(rec.title, `Spread ${i + 1}`, 160);
    list.push({
      id: cleanString(rec.id, `spread-${i + 1}`, 80),
      index: String(i + 1).padStart(2, '0'),
      label: cleanString(rec.label, `Page ${i + 1}`, 48),
      title,
      caption: cleanString(rec.caption, '', 500),
      imageSrc,
      alt: cleanString(rec.alt, title, 240),
      aspectRatio:
        rec.aspectRatio === '4:3' ||
        rec.aspectRatio === '16:10' ||
        rec.aspectRatio === '3:4'
          ? rec.aspectRatio
          : undefined,
      orientation:
        rec.orientation === 'portrait' ||
        rec.orientation === 'square' ||
        rec.orientation === 'landscape'
          ? rec.orientation
          : undefined,
      width:
        typeof rec.width === 'number' && Number.isFinite(rec.width)
          ? Math.round(rec.width)
          : undefined,
      height:
        typeof rec.height === 'number' && Number.isFinite(rec.height)
          ? Math.round(rec.height)
          : undefined,
      placeholderToken: cleanOptionalString(rec.placeholderToken, 120),
    });
  }
  return list.length > 0 ? list : undefined;
}

function normalizeProjectMetrics(raw: unknown): ProjectMetricItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const list: ProjectMetricItem[] = [];
  for (let i = 0; i < raw.length && list.length < 8; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const label = cleanOptionalString(rec.label, 80);
    const value = cleanOptionalString(rec.value, 48);
    if (!label || !value) continue;
    list.push({
      label,
      value,
      detail: cleanOptionalString(rec.detail, 120),
    });
  }
  return list.length > 0 ? list : undefined;
}

function normalizeArchitectureLayers(
  raw: unknown,
): ProjectArchitectureLayer[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const list: ProjectArchitectureLayer[] = [];
  for (let i = 0; i < raw.length && list.length < 8; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const name = cleanOptionalString(rec.name, 100);
    const summary = cleanOptionalString(rec.summary, 600);
    if (!name || !summary) continue;
    list.push({
      index: cleanString(rec.index, `L${i + 1}`, 12),
      name,
      summary,
    });
  }
  return list.length > 0 ? list : undefined;
}

export function normalizeProjectData(
  raw: unknown,
  section: CmsProjectSection,
  idFallback: string,
  indexFallback: string,
): ProjectItem {
  const rec = (raw && typeof raw === 'object' ? raw : {}) as Record<
    string,
    unknown
  >;
  const tier = sectionToTier(section);
  const title = cleanString(rec.title, 'Untitled Project', 140);
  const slug = slugifyIdentifier(
    typeof rec.slug === 'string' && rec.slug.trim() ? rec.slug : title,
    slugifyIdentifier(idFallback, 'project'),
  );
  const id = cleanString(rec.id, idFallback || `project-${slug}`, 96);

  const aspectRatio: ProjectAspectRatio = (
    VALID_ASPECT_RATIOS as readonly string[]
  ).includes(String(rec.aspectRatio ?? ''))
    ? (rec.aspectRatio as ProjectAspectRatio)
    : section === 'client'
      ? '16:9'
      : '4:3';

  const placeholderTone: PlaceholderTone = (
    VALID_PLACEHOLDER_TONES as readonly string[]
  ).includes(String(rec.placeholderTone ?? ''))
    ? (rec.placeholderTone as PlaceholderTone)
    : 'light-gray';

  const iconType: ProjectIconType = (
    VALID_PROJECT_ICONS as readonly string[]
  ).includes(String(rec.iconType ?? ''))
    ? (rec.iconType as ProjectIconType)
    : section === 'editorial'
      ? 'book-open'
      : 'layout-dashboard';

  const designCategory: DesignCategory | undefined =
    section === 'editorial'
      ? (VALID_DESIGN_CATEGORIES as readonly string[]).includes(
          String(rec.designCategory ?? ''),
        )
        ? (rec.designCategory as DesignCategory)
        : 'figma-uiux'
      : undefined;

  let heroMedia: ProjectItem['heroMedia'];
  if (rec.heroMedia && typeof rec.heroMedia === 'object') {
    const hm = rec.heroMedia as Record<string, unknown>;
    const lightSrc = cleanOptionalString(hm.lightSrc, 1024);
    const darkSrc = cleanOptionalString(hm.darkSrc, 1024) ?? lightSrc;
    if (
      lightSrc &&
      darkSrc &&
      isSafeMediaOrLinkUrl(lightSrc) &&
      isSafeMediaOrLinkUrl(darkSrc)
    ) {
      heroMedia = {
        lightSrc,
        darkSrc,
        alt: cleanString(hm.alt, `${title} preview`, 240),
        caption: cleanOptionalString(hm.caption, 200),
        width:
          typeof hm.width === 'number' && Number.isFinite(hm.width)
            ? Math.round(hm.width)
            : undefined,
        height:
          typeof hm.height === 'number' && Number.isFinite(hm.height)
            ? Math.round(hm.height)
            : undefined,
        fit: hm.fit === 'contain' || hm.fit === 'cover' ? hm.fit : undefined,
      };
    }
  }

  const galleryScreens = normalizeProjectScreens(rec.galleryScreens);
  // If heroMedia wasn't explicitly provided but galleryScreens has a first screenshot, derive heroMedia cleanly
  if (!heroMedia && galleryScreens && galleryScreens.length > 0) {
    const first = galleryScreens[0];
    heroMedia = {
      lightSrc: first.lightSrc,
      darkSrc: first.darkSrc,
      alt: first.alt,
      caption: first.title,
      width: first.width,
      height: first.height,
    };
  }

  let editorialSpecs: ProjectEditorialSpecs | undefined;
  if (rec.editorialSpecs && typeof rec.editorialSpecs === 'object') {
    const es = rec.editorialSpecs as Record<string, unknown>;
    if (es.role || es.tooling || es.gridTypography || es.publicationContext) {
      editorialSpecs = {
        role: cleanString(es.role, 'Editorial Designer', 120),
        tooling: cleanString(es.tooling, 'Editorial Layout', 160),
        gridTypography: cleanString(es.gridTypography, 'Modular editorial grid', 300),
        publicationContext: cleanString(es.publicationContext, title, 200),
      };
    }
  }

  let prototype: ProjectPrototypeConfig | undefined;
  if (rec.prototype && typeof rec.prototype === 'object') {
    const pr = rec.prototype as Record<string, unknown>;
    const embedUrl = cleanString(pr.embedUrl, '', 1024);
    const externalUrl = cleanOptionalString(pr.externalUrl, 1024);
    if (embedUrl || externalUrl) {
      prototype = {
        embedUrl,
        externalUrl:
          externalUrl && isSafeMediaOrLinkUrl(externalUrl, { allowRelative: false })
            ? externalUrl
            : undefined,
        providerLabel: cleanString(pr.providerLabel, 'Interactive Prototype', 120),
        placeholderToken: cleanString(pr.placeholderToken, '[EMBED_URL]', 120),
        statusNote: cleanString(pr.statusNote, '', 320),
      };
    }
  }

  const rawLiveUrl = cleanOptionalString(rec.liveUrl, 1024);
  const liveUrl =
    rawLiveUrl && isSafeMediaOrLinkUrl(rawLiveUrl, { allowRelative: false })
      ? rawLiveUrl
      : undefined;

  const rawRepoUrl = cleanOptionalString(rec.repoUrl, 1024);
  const repoUrl =
    rawRepoUrl && isSafeMediaOrLinkUrl(rawRepoUrl, { allowRelative: false })
      ? rawRepoUrl
      : undefined;

  const validDiskIds = new Set(VALID_PROJECT_CRT_DISKS.map((d) => d.id));
  const rawCrtDisk =
    typeof rec.crtDiskId === 'string' && validDiskIds.has(rec.crtDiskId.trim())
      ? rec.crtDiskId.trim()
      : null;

  const stack = cleanStringList(rec.stack, 16, 64);
  const tags = cleanStringList(rec.tags, 12, 64);
  const uxDecisions = cleanStringList(rec.uxDecisions, 12, 600);
  const wireframeLabels = cleanStringList(rec.wireframeLabels, 8, 120);

  return {
    id,
    index: cleanString(rec.index, indexFallback, 12),
    slug,
    title,
    tier,
    designCategory,
    designIndex:
      section === 'editorial'
        ? cleanString(rec.designIndex, indexFallback, 12)
        : undefined,
    clientOrContext: cleanString(
      rec.clientOrContext,
      section === 'client'
        ? 'Client Project'
        : section === 'hobbyist'
          ? 'Hobbyist Lab Build'
          : 'Editorial & Design Study',
      240,
    ),
    aspectRatio,
    placeholderLabel: cleanString(rec.placeholderLabel, `${title} — Preview`, 160),
    placeholderTone,
    iconType,
    tags: tags.length > 0 ? tags : stack.slice(0, 4),
    role: cleanString(rec.role, 'UI/UX Designer & Agentic Builder', 140),
    buildApproach: cleanString(
      rec.buildApproach,
      'Human-led UI/UX & System Design · Agentic AI Implementation',
      240,
    ),
    stack,
    summary: cleanString(rec.summary, '', 800),
    problemStatement: cleanString(
      rec.problemStatement,
      cleanString(rec.summary, '', 800),
      1800,
    ),
    uxDecisions,
    wireframeLabels:
      wireframeLabels.length > 0
        ? wireframeLabels
        : (galleryScreens?.slice(0, 3).map((s) => s.title) ?? ['Overview Frame']),
    heroMedia,
    galleryScreens,
    spreads: normalizeProjectSpreads(rec.spreads),
    editorialSpecs,
    prototype,
    metrics: normalizeProjectMetrics(rec.metrics),
    architectureHeading: cleanOptionalString(rec.architectureHeading, 120),
    architectureTag: cleanOptionalString(rec.architectureTag, 80),
    architectureLayers: normalizeArchitectureLayers(rec.architectureLayers),
    liveUrl,
    liveLabel: cleanOptionalString(rec.liveLabel, 48),
    liveStatusLabel: cleanOptionalString(rec.liveStatusLabel, 48),
    repoUrl,
    crtDiskId: rawCrtDisk,
  };
}

export function sanitizeProjectPayload(
  raw: unknown,
):
  | { ok: true; record: Omit<CmsProjectRecord, 'updated_at'> }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Project payload must be a JSON object.' };
  }
  const body = raw as Record<string, unknown>;
  const section = body.section;
  if (!isCmsProjectSection(section)) {
    return {
      ok: false,
      error: "Project section must be 'client', 'hobbyist', or 'editorial'.",
    };
  }

  const rawData =
    body.data && typeof body.data === 'object'
      ? (body.data as Record<string, unknown>)
      : body;

  const title = cleanOptionalString(rawData.title, 140);
  if (!title || title.length < 2) {
    return { ok: false, error: 'Project title must be at least 2 characters.' };
  }

  const summary = cleanOptionalString(rawData.summary, 800);
  if (!summary || summary.length < 8) {
    return { ok: false, error: 'Project summary must be at least 8 characters.' };
  }

  // Validate explicit external URLs if provided
  for (const urlField of ['liveUrl', 'repoUrl'] as const) {
    const val = rawData[urlField];
    if (
      typeof val === 'string' &&
      val.trim().length > 0 &&
      !isSafeMediaOrLinkUrl(val, { allowRelative: false })
    ) {
      return {
        ok: false,
        error: `${urlField} must be a valid http:// or https:// URL.`,
      };
    }
  }

  const rawId = cleanOptionalString(body.id ?? rawData.id, 96);
  const slug = slugifyIdentifier(
    typeof rawData.slug === 'string' && rawData.slug.trim() ? rawData.slug : title,
    'project',
  );
  const id = rawId
    ? slugifyIdentifier(rawId, `project-${slug}`)
    : `${section === 'editorial' ? 'design' : 'project'}-${slug}`;

  const sortOrderNum = Number(body.sort_order ?? 0);
  const sort_order = Number.isFinite(sortOrderNum)
    ? Math.max(0, Math.min(9999, Math.round(sortOrderNum)))
    : 0;

  const is_visible =
    typeof body.is_visible === 'boolean' ? body.is_visible : true;

  const normalized = normalizeProjectData(
    { ...rawData, id, slug },
    section,
    id,
    String(sort_order + 1).padStart(2, '0'),
  );

  return {
    ok: true,
    record: {
      id,
      section,
      sort_order,
      is_visible,
      data: normalized,
    },
  };
}

export function normalizeCertificateData(
  raw: unknown,
  idFallback: string,
  indexFallback: string,
): CertificateItem {
  const rec = (raw && typeof raw === 'object' ? raw : {}) as Record<
    string,
    unknown
  >;
  const title = cleanString(rec.title, 'Untitled Certificate', 240);
  const shortTitle = cleanString(rec.shortTitle, title.slice(0, 96), 140);
  const id = cleanString(
    rec.id,
    idFallback || slugifyIdentifier(shortTitle, 'certificate'),
    96,
  );
  const durationNum = Number(rec.durationHours);
  const durationHours =
    Number.isFinite(durationNum) && durationNum >= 0 && durationNum <= 1000
      ? durationNum
      : 2;

  const rawPreview = cleanOptionalString(rec.previewSrc, 1024);
  const previewSrc =
    rawPreview && isSafeMediaOrLinkUrl(rawPreview) ? rawPreview : '';

  const rawPdf = cleanOptionalString(rec.pdfSrc, 1024);
  const pdfSrc =
    rawPdf && isSafeMediaOrLinkUrl(rawPdf) ? rawPdf : previewSrc;

  return {
    id,
    index: cleanString(rec.index, indexFallback, 12),
    title,
    shortTitle,
    certificateType: cleanString(
      rec.certificateType,
      'Certificate of Participation',
      100,
    ),
    issuer: cleanString(rec.issuer, 'Issuing Organization', 140),
    issuerUnit: cleanString(rec.issuerUnit, '', 200),
    program: cleanString(rec.program, 'Verified Credential', 140),
    dateIssued: cleanString(rec.dateIssued, '2025', 64),
    isoDate: cleanString(rec.isoDate, '2025-01-01', 32),
    durationHours,
    durationLabel: cleanString(
      rec.durationLabel,
      `${durationHours} ${durationHours === 1 ? 'Hour' : 'Hours'}`,
      48,
    ),
    platform: cleanString(rec.platform, 'Online', 100),
    recipient: cleanString(rec.recipient, PROFILE.fullName, 140),
    signatory: cleanString(rec.signatory, '', 140),
    signatoryRole: cleanString(rec.signatoryRole, '', 160),
    courseCode: cleanOptionalString(rec.courseCode, 80),
    certificateNo: cleanOptionalString(rec.certificateNo, 80),
    previewSrc,
    previewWidth:
      typeof rec.previewWidth === 'number' &&
      Number.isFinite(rec.previewWidth) &&
      rec.previewWidth > 0
        ? Math.round(rec.previewWidth)
        : 1600,
    previewHeight:
      typeof rec.previewHeight === 'number' &&
      Number.isFinite(rec.previewHeight) &&
      rec.previewHeight > 0
        ? Math.round(rec.previewHeight)
        : 1132,
    pdfSrc,
    downloadFilename: cleanString(
      rec.downloadFilename,
      `${slugifyIdentifier(shortTitle, 'certificate')}.pdf`,
      160,
    ),
    alt: cleanString(
      rec.alt,
      `${title} certificate awarded to ${PROFILE.fullName}`,
      300,
    ),
  };
}

export function sanitizeCertificatePayload(
  raw: unknown,
):
  | { ok: true; record: Omit<CmsCertificateRecord, 'updated_at'> }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Certificate payload must be a JSON object.' };
  }
  const body = raw as Record<string, unknown>;
  const rawData =
    body.data && typeof body.data === 'object'
      ? (body.data as Record<string, unknown>)
      : body;

  const title = cleanOptionalString(rawData.title, 240);
  if (!title || title.length < 3) {
    return {
      ok: false,
      error: 'Certificate title must be at least 3 characters.',
    };
  }

  const issuer = cleanOptionalString(rawData.issuer, 140);
  if (!issuer || issuer.length < 2) {
    return { ok: false, error: 'Certificate issuer is required.' };
  }

  for (const field of ['previewSrc', 'pdfSrc'] as const) {
    const val = rawData[field];
    if (
      typeof val === 'string' &&
      val.trim().length > 0 &&
      !isSafeMediaOrLinkUrl(val, { allowRelative: true })
    ) {
      return {
        ok: false,
        error: `${field} must be a valid http(s) URL or root-relative asset path.`,
      };
    }
  }

  const rawId = cleanOptionalString(body.id ?? rawData.id, 96);
  const id = rawId
    ? slugifyIdentifier(rawId, 'certificate')
    : slugifyIdentifier(
        `${cleanOptionalString(rawData.shortTitle, 80) ?? title}-${cleanOptionalString(rawData.isoDate, 10) ?? 'cert'}`,
        'certificate',
      );

  const sortOrderNum = Number(body.sort_order ?? 0);
  const sort_order = Number.isFinite(sortOrderNum)
    ? Math.max(0, Math.min(9999, Math.round(sortOrderNum)))
    : 0;
  const is_visible =
    typeof body.is_visible === 'boolean' ? body.is_visible : true;

  const normalized = normalizeCertificateData(
    { ...rawData, id },
    id,
    String(sort_order + 1).padStart(2, '0'),
  );

  return {
    ok: true,
    record: {
      id,
      sort_order,
      is_visible,
      data: normalized,
    },
  };
}

/**
 * Pure resolver guaranteeing Zero-Blank-Page portfolio rendering:
 * - Always merges built-in projects & certificates from src/data/*.ts with Supabase rows
 *   so adding or hiding a custom entry can never cause built-in work to disappear.
 * - Supabase rows override matching built-in IDs (respecting edits, order, and is_visible),
 *   custom rows append seamlessly, and clean tabular indices (`01`, `02`, ...) are computed.
 */
export function resolvePortfolioCmsDataFromRows(input: {
  profileRow: { data: unknown } | null;
  projectRows: readonly RawCmsProjectRowLike[];
  certificateRows: readonly RawCmsCertificateRowLike[];
  currentWorkRows?: readonly CurrentWorkItem[];
}): PortfolioCmsData {
  const hasDbProfile = Boolean(
    input.profileRow &&
      input.profileRow.data &&
      typeof input.profileRow.data === 'object',
  );
  const profile = hasDbProfile
    ? mergeCmsProfile(input.profileRow!.data)
    : getDefaultCmsProfile();

  const validDbProjects = input.projectRows.filter((row) =>
    isCmsProjectSection(row.section),
  );
  const mergedProjects = mergeProjectsWithDefaults(validDbProjects);
  const visibleProjects = mergedProjects.filter((rec) => rec.is_visible);

  const sectionCounters: Record<CmsProjectSection, number> = {
    client: 0,
    hobbyist: 0,
    editorial: 0,
  };

  const projects: ProjectItem[] = visibleProjects.map((rec) => {
    sectionCounters[rec.section] += 1;
    const idxLabel = String(sectionCounters[rec.section]).padStart(2, '0');
    return {
      ...rec.data,
      id: rec.id,
      tier: sectionToTier(rec.section),
      index: idxLabel,
      designIndex: rec.section === 'editorial' ? idxLabel : undefined,
    };
  });
  const projectsSource: 'supabase' | 'fallback' =
    validDbProjects.length > 0 ? 'supabase' : 'fallback';

  const mergedCertificates = mergeCertificatesWithDefaults(
    input.certificateRows,
  );
  const visibleCertificates = mergedCertificates.filter(
    (rec) => rec.is_visible,
  );
  const certificates: CertificateItem[] = visibleCertificates.map((rec, idx) => {
    const idxLabel = String(idx + 1).padStart(2, '0');
    return {
      ...rec.data,
      id: rec.id,
      index: idxLabel,
    };
  });
  const certificatesSource: 'supabase' | 'fallback' =
    input.certificateRows.length > 0 ? 'supabase' : 'fallback';

  const currentWork = (input.currentWorkRows ?? [])
    .filter((item) => item.is_visible)
    .sort((a, b) => {
      if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
      return b.updated_at.localeCompare(a.updated_at);
    });

  return {
    profile,
    projects,
    certificates,
    currentWork,
    sources: {
      profile: hasDbProfile ? 'supabase' : 'fallback',
      projects: projectsSource,
      certificates: certificatesSource,
    },
  };
}

export function computeMissingSeedCounts(input: {
  profileExists: boolean;
  existingProjectIds: readonly string[];
  existingCertificateIds: readonly string[];
}): {
  profile: number;
  projects: number;
  certificates: number;
  hasMissing: boolean;
} {
  const existingProjects = new Set(input.existingProjectIds);
  const existingCertificates = new Set(input.existingCertificateIds);

  const defaultProjects = getDefaultSeedProjects();
  const defaultCertificates = getDefaultSeedCertificates();

  const missingProfile = input.profileExists ? 0 : 1;
  const missingProjects = defaultProjects.filter(
    (p) => !existingProjects.has(p.id),
  ).length;
  const missingCertificates = defaultCertificates.filter(
    (c) => !existingCertificates.has(c.id),
  ).length;

  return {
    profile: missingProfile,
    projects: missingProjects,
    certificates: missingCertificates,
    hasMissing:
      missingProfile > 0 || missingProjects > 0 || missingCertificates > 0,
  };
}

export type AllowedUploadExtension = 'webp' | 'png' | 'jpg' | 'pdf' | 'glb';

export interface ValidatedUploadFile {
  extension: AllowedUploadExtension;
  contentType:
    | 'image/webp'
    | 'image/png'
    | 'image/jpeg'
    | 'application/pdf'
    | 'model/gltf-binary';
  safeBaseName: string;
}

function hasMagicBytes(
  bytes: Uint8Array,
  expected: readonly number[],
  offset = 0,
): boolean {
  if (bytes.length < offset + expected.length) return false;
  for (let i = 0; i < expected.length; i += 1) {
    if (bytes[offset + i] !== expected[i]) return false;
  }
  return true;
}

function isValidGlbBinary(bytes: Uint8Array): boolean {
  // Binary glTF 2.0 header: "glTF" magic (0x67 0x6C 0x54 0x46), version 2 (LE uint32), declared length
  if (bytes.length < 12) return false;
  if (!hasMagicBytes(bytes, [0x67, 0x6c, 0x54, 0x46], 0)) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = view.getUint32(4, true);
  return version === 2;
}

/**
 * Validates uploaded media files against strict allowlists:
 * - Size <= 5MB for images/PDF, <= 10MB for custom companion .glb models
 * - Declared MIME type (or .glb extension) verified against binary magic bytes
 * - Sanitizes filename base (prevents path traversal & special characters)
 */
export function validateUploadFile(input: {
  name: string;
  mimeType: string;
  size: number;
  bytes: Uint8Array;
  allowGlb?: boolean;
}): { ok: true; file: ValidatedUploadFile } | { ok: false; error: string } {
  if (!Number.isFinite(input.size) || input.size <= 0 || input.bytes.length === 0) {
    return { ok: false, error: 'Uploaded file is empty.' };
  }

  const normalizedMime = input.mimeType.trim().toLowerCase();
  const isGlbCandidate =
    Boolean(input.allowGlb) &&
    (/\.glb$/i.test(input.name.trim()) ||
      normalizedMime === 'model/gltf-binary' ||
      normalizedMime === 'application/octet-stream');

  const maxAllowedBytes = isGlbCandidate
    ? CMS_GLB_UPLOAD_MAX_BYTES
    : CMS_UPLOAD_MAX_BYTES;

  if (input.size > maxAllowedBytes || input.bytes.length > maxAllowedBytes) {
    return {
      ok: false,
      error: isGlbCandidate
        ? 'GLB model exceeds the 10 MB upload limit.'
        : 'File exceeds the 5 MB upload limit.',
    };
  }

  let expectedExt: AllowedUploadExtension | null = null;
  let canonicalMime: ValidatedUploadFile['contentType'] | null = null;

  if (normalizedMime === 'image/webp') {
    const isRiff = hasMagicBytes(input.bytes, [0x52, 0x49, 0x46, 0x46], 0);
    const isWebp = hasMagicBytes(input.bytes, [0x57, 0x45, 0x42, 0x50], 8);
    if (!isRiff || !isWebp) {
      return { ok: false, error: 'File contents do not match a valid WebP image.' };
    }
    expectedExt = 'webp';
    canonicalMime = 'image/webp';
  } else if (normalizedMime === 'image/png') {
    const isPng = hasMagicBytes(
      input.bytes,
      [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
      0,
    );
    if (!isPng) {
      return { ok: false, error: 'File contents do not match a valid PNG image.' };
    }
    expectedExt = 'png';
    canonicalMime = 'image/png';
  } else if (normalizedMime === 'image/jpeg' || normalizedMime === 'image/jpg') {
    const isJpeg = hasMagicBytes(input.bytes, [0xff, 0xd8, 0xff], 0);
    if (!isJpeg) {
      return { ok: false, error: 'File contents do not match a valid JPEG image.' };
    }
    expectedExt = 'jpg';
    canonicalMime = 'image/jpeg';
  } else if (normalizedMime === 'application/pdf') {
    const isPdf = hasMagicBytes(input.bytes, [0x25, 0x50, 0x44, 0x46, 0x2d], 0);
    if (!isPdf) {
      return { ok: false, error: 'File contents do not match a valid PDF document.' };
    }
    expectedExt = 'pdf';
    canonicalMime = 'application/pdf';
  } else if (isGlbCandidate) {
    if (!isValidGlbBinary(input.bytes)) {
      return {
        ok: false,
        error: 'File contents do not match a valid binary glTF 2.0 (.glb) model.',
      };
    }
    expectedExt = 'glb';
    canonicalMime = 'model/gltf-binary';
  } else {
    return {
      ok: false,
      error: input.allowGlb
        ? 'Unsupported file type. Allowed formats: binary .glb (glTF 2.0), WebP, PNG, JPG/JPEG, and PDF.'
        : 'Unsupported file type. Allowed formats: WebP, PNG, JPG/JPEG, and PDF.',
    };
  }

  // Strip directory paths and extension to build a safe object filename base
  const leafName = input.name.split(/[\\/]/).pop() ?? 'asset';
  const withoutExt = leafName.replace(/\.[^.]+$/, '');
  const safeBaseName = slugifyIdentifier(withoutExt, 'asset').slice(0, 48);

  return {
    ok: true,
    file: {
      extension: expectedExt,
      contentType: canonicalMime,
      safeBaseName,
    },
  };
}

export function sanitizeUploadFolder(raw: unknown): string {
  const allowed = new Set([
    'avatar',
    'projects',
    'certificates',
    'media',
    'companion-models',
  ]);
  if (typeof raw !== 'string') return 'media';
  const normalized = raw.trim().toLowerCase();
  return allowed.has(normalized) ? normalized : 'media';
}
