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
};

const VALID_AVAILABILITY = new Set<string>(['available', 'selective', 'booked']);
const VALID_WINTER_MODES = new Set<string>(['auto', 'force-on', 'force-off']);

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
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      sections: { ...fallback.sections },
      availability: { ...fallback.availability },
      announcement: { ...fallback.announcement },
      seasonal: { ...fallback.seasonal },
    };
  }

  const rec = raw as Record<string, unknown>;
  const sec = (rec.sections && typeof rec.sections === 'object'
    ? rec.sections
    : {}) as Record<string, unknown>;
  const av = (rec.availability && typeof rec.availability === 'object'
    ? rec.availability
    : {}) as Record<string, unknown>;
  const ann = (rec.announcement && typeof rec.announcement === 'object'
    ? rec.announcement
    : {}) as Record<string, unknown>;
  const sea = (rec.seasonal && typeof rec.seasonal === 'object'
    ? rec.seasonal
    : {}) as Record<string, unknown>;

  const boolOr = (val: unknown, fb: boolean) =>
    typeof val === 'boolean' ? val : fb;

  const linkLabel =
    typeof ann.linkLabel === 'string' && ann.linkLabel.trim().length > 0
      ? ann.linkLabel.trim().slice(0, 48)
      : undefined;
  const linkHref = isSafeBannerHref(ann.linkHref)
    ? ann.linkHref.trim()
    : undefined;

  return {
    sections: {
      showSelectedWork: boolOr(
        sec.showSelectedWork,
        fallback.sections.showSelectedWork,
      ),
      showCurrentlyBuilding: boolOr(
        sec.showCurrentlyBuilding,
        fallback.sections.showCurrentlyBuilding,
      ),
      showDesignEditorial: boolOr(
        sec.showDesignEditorial,
        fallback.sections.showDesignEditorial,
      ),
      showWorkflow: boolOr(sec.showWorkflow, fallback.sections.showWorkflow),
      showGitHubActivity: boolOr(
        sec.showGitHubActivity,
        fallback.sections.showGitHubActivity,
      ),
      showCertificates: boolOr(
        sec.showCertificates,
        fallback.sections.showCertificates,
      ),
      showWorkbenchNotes: boolOr(
        sec.showWorkbenchNotes,
        fallback.sections.showWorkbenchNotes,
      ),
    },
    availability: {
      visible: boolOr(av.visible, fallback.availability.visible),
      status:
        typeof av.status === 'string' && VALID_AVAILABILITY.has(av.status)
          ? (av.status as AvailabilityStatus)
          : fallback.availability.status,
      label:
        typeof av.label === 'string' && av.label.trim().length > 0
          ? av.label.trim().slice(0, 64)
          : fallback.availability.label,
    },
    announcement: {
      enabled: boolOr(ann.enabled, fallback.announcement.enabled),
      text:
        typeof ann.text === 'string'
          ? ann.text.trim().slice(0, 180)
          : fallback.announcement.text,
      ...(linkLabel ? { linkLabel } : {}),
      ...(linkHref ? { linkHref } : {}),
    },
    seasonal: {
      winterMode:
        typeof sea.winterMode === 'string' &&
        VALID_WINTER_MODES.has(sea.winterMode)
          ? (sea.winterMode as SeasonalWinterOverride)
          : fallback.seasonal.winterMode,
    },
  };
}
