import {
  DEFAULT_ATMOSPHERE_CONFIG,
  DEFAULT_HERO_CONFIG,
  DEFAULT_LAYOUT_CONFIG,
  DEFAULT_MICRO_CONTROLS_CONFIG,
  DEFAULT_MOTION_CONFIG,
  DEFAULT_NOTE_PRINTER_CONFIG,
  mergeAtmosphereConfig,
  mergeCustomSnapshots,
  mergeHeroConfig,
  mergeLayoutConfig,
  mergeMicroControlsConfig,
  mergeMotionConfig,
  mergeNotePrinterConfig,
  type CmsAtmosphereExperienceConfig,
  type CmsHeroExperienceConfig,
  type CmsLayoutExperienceConfig,
  type CmsMicroControlsConfig,
  type CmsMotionExperienceConfig,
  type CmsNotePrinterConfig,
  type CustomStudioSnapshot,
  type HomepageSectionId,
  type SectionVisibilityState,
} from './siteExperience';

export type AvailabilityStatus = 'available' | 'selective' | 'booked';
export type SeasonalWinterOverride = 'auto' | 'force-on' | 'force-off';

export interface CmsSectionVisibilityConfig {
  showSelectedWork: boolean;
  showCurrentlyBuilding: boolean;
  showDesignEditorial: boolean;
  showWorkflow: boolean;
  showGitHubActivity: boolean;
  showCertificates: boolean;
  showWorkbenchNotes: boolean;
}

export interface CmsAvailabilityConfig {
  visible: boolean;
  status: AvailabilityStatus;
  label: string;
}

export interface CmsAnnouncementConfig {
  enabled: boolean;
  text: string;
  linkLabel?: string;
  linkHref?: string;
}

export interface CmsSiteControlsConfig {
  sections: CmsSectionVisibilityConfig;
  availability: CmsAvailabilityConfig;
  announcement: CmsAnnouncementConfig;
  seasonal: {
    winterMode: SeasonalWinterOverride;
  };
  hero: CmsHeroExperienceConfig;
  layout: CmsLayoutExperienceConfig;
  motion: CmsMotionExperienceConfig;
  microControls: CmsMicroControlsConfig;
  atmosphere: CmsAtmosphereExperienceConfig;
  notePrinter: CmsNotePrinterConfig;
  customSnapshots: CustomStudioSnapshot[];
}

export const DEFAULT_SITE_CONTROLS_CONFIG: CmsSiteControlsConfig = {
  sections: {
    showSelectedWork: true,
    showCurrentlyBuilding: true,
    showDesignEditorial: true,
    showWorkflow: true,
    showGitHubActivity: true,
    showCertificates: true,
    showWorkbenchNotes: true,
  },
  availability: {
    visible: true,
    status: 'available',
    label: 'Open for OJT & UI/UX Collab',
  },
  announcement: {
    enabled: false,
    text: '',
  },
  seasonal: {
    winterMode: 'auto',
  },
  hero: DEFAULT_HERO_CONFIG,
  layout: DEFAULT_LAYOUT_CONFIG,
  motion: DEFAULT_MOTION_CONFIG,
  microControls: DEFAULT_MICRO_CONTROLS_CONFIG,
  atmosphere: DEFAULT_ATMOSPHERE_CONFIG,
  notePrinter: DEFAULT_NOTE_PRINTER_CONFIG,
  customSnapshots: [],
};

const VALID_AVAILABILITY = new Set<string>(['available', 'selective', 'booked']);
const VALID_WINTER_MODES = new Set<string>(['auto', 'force-on', 'force-off']);

const SECTION_BOOL_MAP: ReadonlyArray<
  readonly [keyof CmsSectionVisibilityConfig, HomepageSectionId]
> = [
  ['showSelectedWork', 'selectedWork'],
  ['showCurrentlyBuilding', 'currentlyBuilding'],
  ['showDesignEditorial', 'designEditorial'],
  ['showWorkflow', 'workflow'],
  ['showGitHubActivity', 'github'],
  ['showCertificates', 'certificates'],
  ['showWorkbenchNotes', 'notes'],
];

function isSafeBannerHref(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) return false;
  if (trimmed.startsWith('#')) return true;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function mergeSiteControlsConfig(
  raw: unknown,
  fallback: CmsSiteControlsConfig = DEFAULT_SITE_CONTROLS_CONFIG,
): CmsSiteControlsConfig {
  const safeFallback: CmsSiteControlsConfig = {
    sections: { ...fallback.sections },
    availability: { ...fallback.availability },
    announcement: { ...fallback.announcement },
    seasonal: { ...fallback.seasonal },
    hero: mergeHeroConfig(fallback.hero, DEFAULT_HERO_CONFIG),
    layout: mergeLayoutConfig(fallback.layout, DEFAULT_LAYOUT_CONFIG),
    motion: mergeMotionConfig(fallback.motion, DEFAULT_MOTION_CONFIG),
    microControls: mergeMicroControlsConfig(
      fallback.microControls,
      DEFAULT_MICRO_CONTROLS_CONFIG,
    ),
    atmosphere: mergeAtmosphereConfig(
      fallback.atmosphere,
      DEFAULT_ATMOSPHERE_CONFIG,
    ),
    notePrinter: mergeNotePrinterConfig(
      fallback.notePrinter,
      DEFAULT_NOTE_PRINTER_CONFIG,
    ),
    customSnapshots: mergeCustomSnapshots(fallback.customSnapshots, []),
  };

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return safeFallback;
  }

  const rec = raw as Record<string, unknown>;
  const hasSec = Boolean(
    rec.sections && typeof rec.sections === 'object' && !Array.isArray(rec.sections),
  );
  const sec = (hasSec ? rec.sections : {}) as Record<string, unknown>;
  const av = (rec.availability && typeof rec.availability === 'object'
    ? rec.availability
    : {}) as Record<string, unknown>;
  const ann = (rec.announcement && typeof rec.announcement === 'object'
    ? rec.announcement
    : {}) as Record<string, unknown>;
  const sea = (rec.seasonal && typeof rec.seasonal === 'object'
    ? rec.seasonal
    : {}) as Record<string, unknown>;
  const rawLayout = (rec.layout && typeof rec.layout === 'object'
    ? rec.layout
    : {}) as Record<string, unknown>;
  const hasLayoutVis = Boolean(
    rawLayout.sectionVisibility &&
      typeof rawLayout.sectionVisibility === 'object' &&
      !Array.isArray(rawLayout.sectionVisibility),
  );

  const boolOr = (val: unknown, fb: boolean) =>
    typeof val === 'boolean' ? val : fb;

  const linkLabel =
    ann.linkLabel === undefined
      ? safeFallback.announcement.linkLabel
      : typeof ann.linkLabel === 'string' && ann.linkLabel.trim().length > 0
        ? ann.linkLabel.trim().slice(0, 48)
        : undefined;
  const linkHref =
    ann.linkHref === undefined
      ? safeFallback.announcement.linkHref
      : isSafeBannerHref(ann.linkHref)
        ? ann.linkHref.trim()
        : undefined;

  const mergedLayout = mergeLayoutConfig(rec.layout, safeFallback.layout);
  const mergedSections: CmsSectionVisibilityConfig = {
    showSelectedWork: boolOr(
      sec.showSelectedWork,
      safeFallback.sections.showSelectedWork,
    ),
    showCurrentlyBuilding: boolOr(
      sec.showCurrentlyBuilding,
      safeFallback.sections.showCurrentlyBuilding,
    ),
    showDesignEditorial: boolOr(
      sec.showDesignEditorial,
      safeFallback.sections.showDesignEditorial,
    ),
    showWorkflow: boolOr(sec.showWorkflow, safeFallback.sections.showWorkflow),
    showGitHubActivity: boolOr(
      sec.showGitHubActivity,
      safeFallback.sections.showGitHubActivity,
    ),
    showCertificates: boolOr(
      sec.showCertificates,
      safeFallback.sections.showCertificates,
    ),
    showWorkbenchNotes: boolOr(
      sec.showWorkbenchNotes,
      safeFallback.sections.showWorkbenchNotes,
    ),
  };

  // Bidirectionally keep legacy boolean toggles & tri-state visibility aligned
  const nextVisibility: Record<HomepageSectionId, SectionVisibilityState> = {
    ...mergedLayout.sectionVisibility,
  };
  for (const [boolKey, sectionId] of SECTION_BOOL_MAP) {
    if (hasLayoutVis && (rawLayout.sectionVisibility as Record<string, unknown>)[sectionId] !== undefined) {
      mergedSections[boolKey] = nextVisibility[sectionId] !== 'hidden';
    } else if (hasSec && typeof sec[boolKey] === 'boolean') {
      const enabled = sec[boolKey] as boolean;
      if (!enabled) {
        nextVisibility[sectionId] = 'hidden';
      } else if (safeFallback.layout.sectionVisibility[sectionId] === 'hidden') {
        nextVisibility[sectionId] = 'visible';
      } else {
        nextVisibility[sectionId] = safeFallback.layout.sectionVisibility[sectionId];
      }
    }
  }

  return {
    sections: mergedSections,
    availability: {
      visible: boolOr(av.visible, safeFallback.availability.visible),
      status:
        typeof av.status === 'string' && VALID_AVAILABILITY.has(av.status)
          ? (av.status as AvailabilityStatus)
          : safeFallback.availability.status,
      label:
        typeof av.label === 'string' && av.label.trim().length > 0
          ? av.label.trim().slice(0, 64)
          : safeFallback.availability.label,
    },
    announcement: {
      enabled: boolOr(ann.enabled, safeFallback.announcement.enabled),
      text:
        typeof ann.text === 'string'
          ? ann.text.trim().slice(0, 180)
          : safeFallback.announcement.text,
      ...(linkLabel ? { linkLabel } : {}),
      ...(linkHref ? { linkHref } : {}),
    },
    seasonal: {
      winterMode:
        typeof sea.winterMode === 'string' &&
        VALID_WINTER_MODES.has(sea.winterMode)
          ? (sea.winterMode as SeasonalWinterOverride)
          : safeFallback.seasonal.winterMode,
    },
    hero: mergeHeroConfig(rec.hero, safeFallback.hero),
    layout: {
      ...mergedLayout,
      sectionVisibility: nextVisibility,
    },
    motion: mergeMotionConfig(rec.motion, safeFallback.motion),
    microControls: mergeMicroControlsConfig(
      rec.microControls,
      safeFallback.microControls,
    ),
    atmosphere: mergeAtmosphereConfig(rec.atmosphere, safeFallback.atmosphere),
    notePrinter: mergeNotePrinterConfig(
      rec.notePrinter,
      safeFallback.notePrinter,
    ),
    customSnapshots: mergeCustomSnapshots(
      rec.customSnapshots,
      safeFallback.customSnapshots,
    ),
  };
}
