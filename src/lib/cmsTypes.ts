import type { CertificateItem } from '../data/certificates';
import type { ContactLinkItem, SkillItem, ToolItem } from '../data/profile';
import type { ProjectItem } from '../data/projects';
import type { CmsCompanionConfig } from './companionConfig';
import type { CmsShowcaseLayoutConfig } from './showcaseLayout';
import type { CmsSiteControlsConfig } from './siteControls';
import type { CmsThemeAndParticlesConfig } from './themeAndParticles';
import type { CmsWorkbenchConfig } from './workbenchConfig';

export type {
  CmsCompanionConfig,
  CmsShowcaseLayoutConfig,
  CmsSiteControlsConfig,
  CmsThemeAndParticlesConfig,
  CmsWorkbenchConfig,
};

export type {
  DesignEditorialLayoutId,
  SelectedWorkLayoutId,
  ShowcaseFrameStyle,
  ShowcaseMotionProfile,
} from './showcaseLayout';

export type {
  AmbientAudioBed,
  AmbientPackMode,
  ArchiveDensityMode,
  BuiltInStudioSnapshotId,
  CmsAtmosphereExperienceConfig,
  CmsHeroExperienceConfig,
  CmsLayoutExperienceConfig,
  CmsMicroControlsConfig,
  CmsMotionExperienceConfig,
  CmsNotePrinterConfig,
  CmsSiteExperienceConfig,
  CustomStudioSnapshot,
  DrawerPresentationMode,
  HeroSceneId,
  HeroStageComposition,
  HeroTimeOfDay,
  HomepageSectionId,
  MotionRevealPreset,
  NavigationShellMode,
  NoteInkToneId,
  NotePaperStockId,
  NotesBoardLayout,
  NoteTimestampFormat,
  PointerPhysicsMode,
  PrinterChassisFinish,
  PrinterCompanionProp,
  PrinterDetachMode,
  PrinterFeedCadence,
  PrinterFoleyProfile,
  PrinterLedMode,
  PrinterOledReadout,
  PrinterTearBarStyle,
  ReceiptFooterCode,
  ReceiptHeaderEmblem,
  ReceiptTearEdgeStyle,
  ReceiptTemplateId,
  ScanlineScopeMode,
  ScrollPhysicsMode,
  ScrollTopToyMode,
  SectionDividerMode,
  SectionVisibilityState,
  SurfaceMaterialMode,
  TypeScaleMode,
  TypographyPairMode,
  UiSoundscapeMode,
  UtilityDockMode,
  VisibleSlipCap,
} from './siteExperience';

export type AvatarMode = 'interactive_3d' | 'custom_photo';

export interface CmsAvatarConfig {
  mode: AvatarMode;
  customAvatarUrl: string | null;
  showSantaHatOnCustomPhoto: boolean;
}

export interface CmsProfileData {
  fullName: string;
  shortName: string;
  age: number;
  degree: string;
  degreeShort: string;
  university: string;
  universityShort: string;
  role: string;
  email: string;
  githubUsername: string;
  heroHeadlinePrefix: string;
  heroHeadlineEmphasis: string;
  heroHeadlineSuffix: string;
  heroFocusSummary: string;
  bioHeadline: string;
  bio: string;
  workflowHeading: string;
  workflowCopy: string;
  philosophyHeading: string;
  philosophyCopy: string;
  contactHeadline: string;
  portraitSrc: string;
  portraitNoEyesSrc: string;
  portraitWackyNoEyesSrc: string;
  portraitAlt: string;
  avatar: CmsAvatarConfig;
  showcaseLayout: CmsShowcaseLayoutConfig;
  workbench: CmsWorkbenchConfig;
  themeAndParticles: CmsThemeAndParticlesConfig;
  companion: CmsCompanionConfig;
  siteControls: CmsSiteControlsConfig;
  skills: SkillItem[];
  tools: ToolItem[];
  contactLinks: ContactLinkItem[];
}

export type CmsProjectSection = 'client' | 'hobbyist' | 'editorial';

export interface CmsProjectRecord {
  id: string;
  section: CmsProjectSection;
  sort_order: number;
  is_visible: boolean;
  data: ProjectItem;
  updated_at?: string;
}

export interface CmsCertificateRecord {
  id: string;
  sort_order: number;
  is_visible: boolean;
  data: CertificateItem;
  updated_at?: string;
}

export interface CurrentWorkItem {
  id: string;
  title: string;
  stage: string;
  summary: string;
  current_focus: string;
  stack: string[];
  preview_image_url: string | null;
  repo_url: string | null;
  is_visible: boolean;
  sort_order: number;
  updated_at: string;
}

export interface PortfolioCmsSources {
  profile: 'supabase' | 'fallback';
  projects: 'supabase' | 'fallback';
  certificates: 'supabase' | 'fallback';
}

export interface PortfolioCmsData {
  profile: CmsProfileData;
  projects: ProjectItem[];
  certificates: CertificateItem[];
  currentWork: CurrentWorkItem[];
  sources: PortfolioCmsSources;
}

export interface AdminCmsSnapshot {
  profile: CmsProfileData;
  profileExistsInDb: boolean;
  projects: CmsProjectRecord[];
  certificates: CmsCertificateRecord[];
  currentWork: CurrentWorkItem[];
  hasMissingSeedData: boolean;
  missingCounts: {
    profile: number;
    projects: number;
    certificates: number;
  };
  cmsTablesReady: boolean;
}
