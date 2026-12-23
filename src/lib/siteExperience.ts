import type { SecretTapFeedbackMode } from './secretTapTrigger';
import type { CmsShowcaseLayoutConfig } from './showcaseLayout';
import type { CmsThemeAndParticlesConfig } from './themeAndParticles';

export type HeroSceneId =
  | 'workbench'
  | 'signal-lab'
  | 'gachapon'
  | 'potting-bench';
export type HeroStageComposition =
  | 'full-bleed'
  | 'editorial-split'
  | 'blueprint-frame'
  | 'compact-banner';
export type HeroTimeOfDay =
  | 'morning'
  | 'golden-hour'
  | 'rainy-twilight'
  | 'auto-local';
export type AmbientAudioBed = 'none' | 'rain' | 'vinyl' | 'cafe';

export type HomepageSectionId =
  | 'selectedWork'
  | 'currentlyBuilding'
  | 'designEditorial'
  | 'workflow'
  | 'github'
  | 'certificates'
  | 'notes';

export const DEFAULT_SECTION_ORDER: readonly HomepageSectionId[] = [
  'selectedWork',
  'currentlyBuilding',
  'designEditorial',
  'workflow',
  'github',
  'certificates',
  'notes',
] as const;

export type SectionVisibilityState = 'visible' | 'collapsed' | 'hidden';
export type ArchiveDensityMode =
  | 'editorial'
  | 'magazine-bento'
  | 'swiss-table'
  | 'contact-sheet';
export type NavigationShellMode =
  | 'floating-pill'
  | 'editorial-bar'
  | 'side-rail'
  | 'auto-hide';
export type DrawerPresentationMode =
  | 'slide-over'
  | 'full-reader'
  | 'split-sticky';

export type MotionRevealPreset =
  | 'clip-mask'
  | 'spring-lift'
  | 'rack-focus'
  | 'terminal-decode'
  | 'instant';
export type ScrollPhysicsMode = 'native' | 'smooth-inertia' | 'proximity-snap';
export type ScrollTopToyMode =
  | 'rocket'
  | 'cassette-spool'
  | 'elevator-dial'
  | 'thermal-feed'
  | 'progress-ring';

export type PointerPhysicsMode =
  | 'system'
  | 'spotlight-border'
  | 'magnetic-cta'
  | 'card-tilt'
  | 'cad-crosshair';
export type UiSoundscapeMode =
  | 'silent'
  | 'mechanical'
  | 'analog-clicks'
  | 'crt-chirps';
export type SectionDividerMode =
  | 'hairline'
  | 'receipt-tear'
  | 'status-marquee'
  | 'ruler-ticks'
  | 'open';
export type UtilityDockMode =
  | 'scattered'
  | 'unified-dock'
  | 'header-integrated';

export type SurfaceMaterialMode =
  | 'matte-paper'
  | 'frosted-glass'
  | 'blueprint-wireframe'
  | 'molded-hardware';
export type TypographyPairMode =
  | 'mono-grotesque'
  | 'editorial-serif'
  | 'neo-industrial'
  | 'studio-humanist';
export type TypeScaleMode = 'compact' | 'balanced' | 'airy';
export type AmbientPackMode =
  | 'geometric'
  | 'clean'
  | 'winter-snow'
  | 'monsoon-rain'
  | 'dust-motes'
  | 'blueprint-drift';
export type ScanlineScopeMode = 'off' | 'hero-only' | 'full-page';

export type PrinterChassisFinish =
  | 'beige-pos'
  | 'brushed-aluminum'
  | 'smoked-acrylic'
  | 'walnut-terracotta'
  | 'matte-obsidian';
export type PrinterOledReadout =
  | 'slip-count'
  | 'custom-ticker'
  | 'paper-percent'
  | 'local-clock';
export type PrinterTearBarStyle =
  | 'serrated-steel'
  | 'brass-guillotine'
  | 'matte-perforator'
  | 'flush-slot';
export type PrinterCompanionProp =
  | 'spare-roll'
  | 'brass-weight'
  | 'ceramic-cat'
  | 'terracotta-sprout'
  | 'none';
export type PrinterLedMode = 'amber' | 'emerald' | 'site-accent' | 'off';

export type NotePaperStockId =
  | 'thermal-white'
  | 'archive-cream'
  | 'blueprint-grid'
  | 'botanical-kraft'
  | 'inverted-carbon';
export type NoteInkToneId =
  | 'deep-carbon'
  | 'faded-slate'
  | 'cobalt-blue'
  | 'espresso-sepia'
  | 'botanical-green';
export type ReceiptTemplateId =
  | 'pos-classic'
  | 'signal-telemetry'
  | 'studio-postage'
  | 'editorial-specimen'
  | 'archive-tag';
export type ReceiptHeaderEmblem =
  | 'none'
  | 'monogram'
  | 'spark'
  | 'leaf'
  | 'wave';
export type ReceiptFooterCode = 'none' | 'barcode-1d' | 'portfolio-qr';
export type ReceiptTearEdgeStyle =
  | 'zigzag'
  | 'torn-fiber'
  | 'straight'
  | 'perforated';
export type PrinterFeedCadence =
  | 'smooth-thermal'
  | 'stepped-mechanical'
  | 'dot-matrix'
  | 'instant';
export type PrinterDetachMode = 'auto-detach' | 'manual-pull';
export type PrinterFoleyProfile =
  | 'silent'
  | 'thermal-whir'
  | 'mechanical-clicks'
  | 'dot-matrix-buzz';
export type NotesBoardLayout =
  | 'order-rail'
  | 'continuous-feed'
  | 'magnetic-grid'
  | 'desk-pile'
  | 'ledger-index';
export type VisibleSlipCap = 6 | 12 | 18 | 24;
export type NoteTimestampFormat = 'exact' | 'relative';

export type BuiltInStudioSnapshotId =
  | 'classic-workbench'
  | 'signal-lab-industrial'
  | 'gachapon-gallery'
  | 'conservatory-botanist'
  | 'recruiter-crisp';

export interface CmsHeroExperienceConfig {
  activeScene: HeroSceneId;
  stageComposition: HeroStageComposition;
  timeOfDay: HeroTimeOfDay;
  ambientAudioBed: AmbientAudioBed;
  companionCameo: boolean;
  secretTrigger: {
    requiredTaps: number; // 3..5
    windowMs: number; // 800..2500
    feedbackMode: SecretTapFeedbackMode;
  };
}

export interface CmsLayoutExperienceConfig {
  sectionOrder: HomepageSectionId[];
  sectionVisibility: Record<HomepageSectionId, SectionVisibilityState>;
  archiveDensity: ArchiveDensityMode;
  navigationShell: NavigationShellMode;
  drawerPresentation: DrawerPresentationMode;
}

export interface CmsMotionExperienceConfig {
  revealPreset: MotionRevealPreset;
  scrollCameraScrub: number; // 0..100
  scrollPhysics: ScrollPhysicsMode;
  scrollTopToy: ScrollTopToyMode;
  staggerMs: number; // 20..120
  triggerThreshold: number; // 0.1..0.35
  mobileLiteAutoThrottle: boolean;
}

export interface CmsMicroControlsConfig {
  pointerPhysics: PointerPhysicsMode;
  uiSoundscape: UiSoundscapeMode;
  sectionDivider: SectionDividerMode;
  marqueeText: string;
  utilityDockMode: UtilityDockMode;
  recruiterCleanMode: boolean;
}

export interface CmsAtmosphereExperienceConfig {
  surfaceMaterial: SurfaceMaterialMode;
  typographyPair: TypographyPairMode;
  typeScale: TypeScaleMode;
  ambientPack: AmbientPackMode;
  filmGrainOpacity: number; // 0..12
  scanlineScope: ScanlineScopeMode;
  vignetteDepth: number; // 0..100
  activeSnapshot?: string;
}

export interface CmsNotePrinterConfig {
  autoSyncWithHero: boolean;
  chassisFinish: PrinterChassisFinish;
  oledReadout: PrinterOledReadout;
  oledCustomTicker: string;
  tearBarStyle: PrinterTearBarStyle;
  companionProp: PrinterCompanionProp;
  ledMode: PrinterLedMode;
  deskLampRimLight: boolean;
  paperStock: NotePaperStockId;
  inkTone: NoteInkToneId;
  thermalGrit: number; // 0..100
  receiptTemplate: ReceiptTemplateId;
  headerTitle: string;
  headerSubtitle: string;
  headerEmblem: ReceiptHeaderEmblem;
  footerCode: ReceiptFooterCode;
  tearEdgeStyle: ReceiptTearEdgeStyle;
  feedCadence: PrinterFeedCadence;
  paperCurlTension: number; // 0..100
  detachMode: PrinterDetachMode;
  foleyProfile: PrinterFoleyProfile;
  lowPaperReloadInterval: number; // 0..50 (0 = disabled)
  boardLayout: NotesBoardLayout;
  enableVisitorStamps: boolean;
  pinnedWelcomeEnabled: boolean;
  pinnedWelcomeText: string;
  enablePngExport: boolean;
  visibleSlipCap: VisibleSlipCap;
  timestampFormat: NoteTimestampFormat;
}

export interface CustomStudioSnapshot {
  id: string;
  name: string;
  createdAt: string;
  hero: CmsHeroExperienceConfig;
  layout: CmsLayoutExperienceConfig;
  motion: CmsMotionExperienceConfig;
  microControls: CmsMicroControlsConfig;
  atmosphere: CmsAtmosphereExperienceConfig;
  notePrinter: CmsNotePrinterConfig;
  themePreset?: CmsThemeAndParticlesConfig['theme']['preset'];
}

export interface CmsSiteExperienceConfig {
  hero: CmsHeroExperienceConfig;
  layout: CmsLayoutExperienceConfig;
  motion: CmsMotionExperienceConfig;
  microControls: CmsMicroControlsConfig;
  atmosphere: CmsAtmosphereExperienceConfig;
  notePrinter: CmsNotePrinterConfig;
  customSnapshots: CustomStudioSnapshot[];
}

export const DEFAULT_HERO_CONFIG: CmsHeroExperienceConfig = {
  activeScene: 'workbench',
  stageComposition: 'full-bleed',
  timeOfDay: 'golden-hour',
  ambientAudioBed: 'none',
  companionCameo: true,
  secretTrigger: {
    requiredTaps: 3,
    windowMs: 2000,
    feedbackMode: 'stealth',
  },
};

export const DEFAULT_LAYOUT_CONFIG: CmsLayoutExperienceConfig = {
  sectionOrder: [...DEFAULT_SECTION_ORDER],
  sectionVisibility: {
    selectedWork: 'visible',
    currentlyBuilding: 'visible',
    designEditorial: 'visible',
    workflow: 'visible',
    github: 'visible',
    certificates: 'visible',
    notes: 'visible',
  },
  archiveDensity: 'editorial',
  navigationShell: 'editorial-bar',
  drawerPresentation: 'slide-over',
};

export const DEFAULT_MOTION_CONFIG: CmsMotionExperienceConfig = {
  revealPreset: 'clip-mask',
  scrollCameraScrub: 0,
  scrollPhysics: 'native',
  scrollTopToy: 'rocket',
  staggerMs: 60,
  triggerThreshold: 0.15,
  mobileLiteAutoThrottle: true,
};

export const DEFAULT_MICRO_CONTROLS_CONFIG: CmsMicroControlsConfig = {
  pointerPhysics: 'magnetic-cta',
  uiSoundscape: 'silent',
  sectionDivider: 'hairline',
  marqueeText: 'DESIGN SYSTEMS · INTERACTIVE 3D · UI/UX PROTOTYPING · AVAILABLE FOR OJT',
  utilityDockMode: 'header-integrated',
  recruiterCleanMode: false,
};

export const DEFAULT_ATMOSPHERE_CONFIG: CmsAtmosphereExperienceConfig = {
  surfaceMaterial: 'matte-paper',
  typographyPair: 'editorial-serif',
  typeScale: 'balanced',
  ambientPack: 'geometric',
  filmGrainOpacity: 0,
  scanlineScope: 'off',
  vignetteDepth: 0,
  activeSnapshot: 'classic-workbench',
};

export const DEFAULT_NOTE_PRINTER_CONFIG: CmsNotePrinterConfig = {
  autoSyncWithHero: false,
  chassisFinish: 'beige-pos',
  oledReadout: 'slip-count',
  oledCustomTicker: 'DISPATCH READY // LEAVE A NOTE',
  tearBarStyle: 'serrated-steel',
  companionProp: 'spare-roll',
  ledMode: 'amber',
  deskLampRimLight: true,
  paperStock: 'thermal-white',
  inkTone: 'deep-carbon',
  thermalGrit: 18,
  receiptTemplate: 'pos-classic',
  headerTitle: 'AV // DISPATCH SLIP',
  headerSubtitle: 'WORKBENCH ARCHIVE',
  headerEmblem: 'monogram',
  footerCode: 'barcode-1d',
  tearEdgeStyle: 'zigzag',
  feedCadence: 'stepped-mechanical',
  paperCurlTension: 35,
  detachMode: 'auto-detach',
  foleyProfile: 'thermal-whir',
  lowPaperReloadInterval: 0,
  boardLayout: 'magnetic-grid',
  enableVisitorStamps: true,
  pinnedWelcomeEnabled: false,
  pinnedWelcomeText:
    'Thanks for exploring the studio! Drop a short note, pick a stamp, and print it to the wall.',
  enablePngExport: true,
  visibleSlipCap: 18,
  timestampFormat: 'exact',
};

export const DEFAULT_SITE_EXPERIENCE_CONFIG: CmsSiteExperienceConfig = {
  hero: DEFAULT_HERO_CONFIG,
  layout: DEFAULT_LAYOUT_CONFIG,
  motion: DEFAULT_MOTION_CONFIG,
  microControls: DEFAULT_MICRO_CONTROLS_CONFIG,
  atmosphere: DEFAULT_ATMOSPHERE_CONFIG,
  notePrinter: DEFAULT_NOTE_PRINTER_CONFIG,
  customSnapshots: [],
};

// Validation sets
const HERO_SCENES = new Set<HeroSceneId>([
  'workbench',
  'signal-lab',
  'gachapon',
  'potting-bench',
]);
const STAGE_COMPOSITIONS = new Set<HeroStageComposition>([
  'full-bleed',
  'editorial-split',
  'blueprint-frame',
  'compact-banner',
]);
const TIMES_OF_DAY = new Set<HeroTimeOfDay>([
  'morning',
  'golden-hour',
  'rainy-twilight',
  'auto-local',
]);
const AUDIO_BEDS = new Set<AmbientAudioBed>(['none', 'rain', 'vinyl', 'cafe']);
const FEEDBACK_MODES = new Set<SecretTapFeedbackMode>(['stealth', 'tactile']);
const SECTION_IDS = new Set<HomepageSectionId>(DEFAULT_SECTION_ORDER);
const SECTION_VIS_STATES = new Set<SectionVisibilityState>([
  'visible',
  'collapsed',
  'hidden',
]);
const ARCHIVE_DENSITIES = new Set<ArchiveDensityMode>([
  'editorial',
  'magazine-bento',
  'swiss-table',
  'contact-sheet',
]);
const NAV_SHELLS = new Set<NavigationShellMode>([
  'floating-pill',
  'editorial-bar',
  'side-rail',
  'auto-hide',
]);
const DRAWER_MODES = new Set<DrawerPresentationMode>([
  'slide-over',
  'full-reader',
  'split-sticky',
]);
const REVEAL_PRESETS = new Set<MotionRevealPreset>([
  'clip-mask',
  'spring-lift',
  'rack-focus',
  'terminal-decode',
  'instant',
]);
const SCROLL_PHYSICS = new Set<ScrollPhysicsMode>([
  'native',
  'smooth-inertia',
  'proximity-snap',
]);
const SCROLL_TOP_TOYS = new Set<ScrollTopToyMode>([
  'rocket',
  'cassette-spool',
  'elevator-dial',
  'thermal-feed',
  'progress-ring',
]);
const POINTER_PHYSICS = new Set<PointerPhysicsMode>([
  'system',
  'spotlight-border',
  'magnetic-cta',
  'card-tilt',
  'cad-crosshair',
]);
const UI_SOUNDSCAPES = new Set<UiSoundscapeMode>([
  'silent',
  'mechanical',
  'analog-clicks',
  'crt-chirps',
]);
const SECTION_DIVIDERS = new Set<SectionDividerMode>([
  'hairline',
  'receipt-tear',
  'status-marquee',
  'ruler-ticks',
  'open',
]);
const UTILITY_DOCKS = new Set<UtilityDockMode>([
  'scattered',
  'unified-dock',
  'header-integrated',
]);
const SURFACE_MATERIALS = new Set<SurfaceMaterialMode>([
  'matte-paper',
  'frosted-glass',
  'blueprint-wireframe',
  'molded-hardware',
]);
const TYPOGRAPHY_PAIRS = new Set<TypographyPairMode>([
  'mono-grotesque',
  'editorial-serif',
  'neo-industrial',
  'studio-humanist',
]);
const TYPE_SCALES = new Set<TypeScaleMode>(['compact', 'balanced', 'airy']);
const AMBIENT_PACKS = new Set<AmbientPackMode>([
  'geometric',
  'clean',
  'winter-snow',
  'monsoon-rain',
  'dust-motes',
  'blueprint-drift',
]);
const SCANLINE_SCOPES = new Set<ScanlineScopeMode>([
  'off',
  'hero-only',
  'full-page',
]);
const CHASSIS_FINISHES = new Set<PrinterChassisFinish>([
  'beige-pos',
  'brushed-aluminum',
  'smoked-acrylic',
  'walnut-terracotta',
  'matte-obsidian',
]);
const OLED_READOUTS = new Set<PrinterOledReadout>([
  'slip-count',
  'custom-ticker',
  'paper-percent',
  'local-clock',
]);
const TEAR_BAR_STYLES = new Set<PrinterTearBarStyle>([
  'serrated-steel',
  'brass-guillotine',
  'matte-perforator',
  'flush-slot',
]);
const COMPANION_PROPS = new Set<PrinterCompanionProp>([
  'spare-roll',
  'brass-weight',
  'ceramic-cat',
  'terracotta-sprout',
  'none',
]);
const LED_MODES = new Set<PrinterLedMode>([
  'amber',
  'emerald',
  'site-accent',
  'off',
]);
const PAPER_STOCKS = new Set<NotePaperStockId>([
  'thermal-white',
  'archive-cream',
  'blueprint-grid',
  'botanical-kraft',
  'inverted-carbon',
]);
const INK_TONES = new Set<NoteInkToneId>([
  'deep-carbon',
  'faded-slate',
  'cobalt-blue',
  'espresso-sepia',
  'botanical-green',
]);
const RECEIPT_TEMPLATES = new Set<ReceiptTemplateId>([
  'pos-classic',
  'signal-telemetry',
  'studio-postage',
  'editorial-specimen',
  'archive-tag',
]);
const HEADER_EMBLEMS = new Set<ReceiptHeaderEmblem>([
  'none',
  'monogram',
  'spark',
  'leaf',
  'wave',
]);
const FOOTER_CODES = new Set<ReceiptFooterCode>([
  'none',
  'barcode-1d',
  'portfolio-qr',
]);
const TEAR_EDGE_STYLES = new Set<ReceiptTearEdgeStyle>([
  'zigzag',
  'torn-fiber',
  'straight',
  'perforated',
]);
const FEED_CADENCES = new Set<PrinterFeedCadence>([
  'smooth-thermal',
  'stepped-mechanical',
  'dot-matrix',
  'instant',
]);
const DETACH_MODES = new Set<PrinterDetachMode>(['auto-detach', 'manual-pull']);
const FOLEY_PROFILES = new Set<PrinterFoleyProfile>([
  'silent',
  'thermal-whir',
  'mechanical-clicks',
  'dot-matrix-buzz',
]);
const BOARD_LAYOUTS = new Set<NotesBoardLayout>([
  'order-rail',
  'continuous-feed',
  'magnetic-grid',
  'desk-pile',
  'ledger-index',
]);
const SLIP_CAPS = new Set<number>([6, 12, 18, 24]);
const TIMESTAMP_FORMATS = new Set<NoteTimestampFormat>(['exact', 'relative']);

const asObj = (val: unknown): Record<string, unknown> =>
  val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : {};

const pickEnum = <T extends string>(
  val: unknown,
  allowed: Set<T>,
  fallback: T,
): T =>
  typeof val === 'string' && allowed.has(val as T) ? (val as T) : fallback;

const clampNum = (
  val: unknown,
  min: number,
  max: number,
  fallback: number,
  round = true,
): number => {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  const clamped = Math.max(min, Math.min(max, num));
  return round ? Math.round(clamped) : Number(clamped.toFixed(2));
};

const boolOr = (val: unknown, fallback: boolean): boolean =>
  typeof val === 'boolean' ? val : fallback;

const strOr = (val: unknown, fallback: string, maxLen: number): string =>
  typeof val === 'string' ? val.trim().slice(0, maxLen) : fallback;

export function mergeHeroConfig(
  raw: unknown,
  fallback: CmsHeroExperienceConfig = DEFAULT_HERO_CONFIG,
): CmsHeroExperienceConfig {
  const rec = asObj(raw);
  const trigger = asObj(rec.secretTrigger);
  return {
    activeScene: pickEnum(rec.activeScene, HERO_SCENES, fallback.activeScene),
    stageComposition: pickEnum(
      rec.stageComposition,
      STAGE_COMPOSITIONS,
      fallback.stageComposition,
    ),
    timeOfDay: pickEnum(rec.timeOfDay, TIMES_OF_DAY, fallback.timeOfDay),
    ambientAudioBed: pickEnum(
      rec.ambientAudioBed,
      AUDIO_BEDS,
      fallback.ambientAudioBed,
    ),
    companionCameo: boolOr(rec.companionCameo, fallback.companionCameo),
    secretTrigger: {
      requiredTaps: clampNum(
        trigger.requiredTaps,
        3,
        5,
        fallback.secretTrigger.requiredTaps,
      ),
      windowMs: clampNum(
        trigger.windowMs,
        800,
        2500,
        fallback.secretTrigger.windowMs,
      ),
      feedbackMode: pickEnum(
        trigger.feedbackMode,
        FEEDBACK_MODES,
        fallback.secretTrigger.feedbackMode,
      ),
    },
  };
}

export function mergeLayoutConfig(
  raw: unknown,
  fallback: CmsLayoutExperienceConfig = DEFAULT_LAYOUT_CONFIG,
): CmsLayoutExperienceConfig {
  const rec = asObj(raw);
  const visRaw = asObj(rec.sectionVisibility);

  const seen = new Set<HomepageSectionId>();
  const order: HomepageSectionId[] = [];
  const rawOrder = Array.isArray(rec.sectionOrder)
    ? rec.sectionOrder
    : fallback.sectionOrder;
  for (const id of rawOrder) {
    if (
      typeof id === 'string' &&
      SECTION_IDS.has(id as HomepageSectionId) &&
      !seen.has(id as HomepageSectionId)
    ) {
      seen.add(id as HomepageSectionId);
      order.push(id as HomepageSectionId);
    }
  }
  for (const id of DEFAULT_SECTION_ORDER) {
    if (!seen.has(id)) {
      order.push(id);
    }
  }

  const sectionVisibility: Record<HomepageSectionId, SectionVisibilityState> = {
    selectedWork: pickEnum(
      visRaw.selectedWork,
      SECTION_VIS_STATES,
      fallback.sectionVisibility.selectedWork,
    ),
    currentlyBuilding: pickEnum(
      visRaw.currentlyBuilding,
      SECTION_VIS_STATES,
      fallback.sectionVisibility.currentlyBuilding,
    ),
    designEditorial: pickEnum(
      visRaw.designEditorial,
      SECTION_VIS_STATES,
      fallback.sectionVisibility.designEditorial,
    ),
    workflow: pickEnum(
      visRaw.workflow,
      SECTION_VIS_STATES,
      fallback.sectionVisibility.workflow,
    ),
    github: pickEnum(
      visRaw.github,
      SECTION_VIS_STATES,
      fallback.sectionVisibility.github,
    ),
    certificates: pickEnum(
      visRaw.certificates,
      SECTION_VIS_STATES,
      fallback.sectionVisibility.certificates,
    ),
    notes: pickEnum(
      visRaw.notes,
      SECTION_VIS_STATES,
      fallback.sectionVisibility.notes,
    ),
  };

  return {
    sectionOrder: order,
    sectionVisibility,
    archiveDensity: pickEnum(
      rec.archiveDensity,
      ARCHIVE_DENSITIES,
      fallback.archiveDensity,
    ),
    navigationShell: pickEnum(
      rec.navigationShell,
      NAV_SHELLS,
      fallback.navigationShell,
    ),
    drawerPresentation: pickEnum(
      rec.drawerPresentation,
      DRAWER_MODES,
      fallback.drawerPresentation,
    ),
  };
}

export function mergeMotionConfig(
  raw: unknown,
  fallback: CmsMotionExperienceConfig = DEFAULT_MOTION_CONFIG,
): CmsMotionExperienceConfig {
  const rec = asObj(raw);
  return {
    revealPreset: pickEnum(
      rec.revealPreset,
      REVEAL_PRESETS,
      fallback.revealPreset,
    ),
    scrollCameraScrub: clampNum(
      rec.scrollCameraScrub,
      0,
      100,
      fallback.scrollCameraScrub,
    ),
    scrollPhysics: pickEnum(
      rec.scrollPhysics,
      SCROLL_PHYSICS,
      fallback.scrollPhysics,
    ),
    scrollTopToy: pickEnum(
      rec.scrollTopToy,
      SCROLL_TOP_TOYS,
      fallback.scrollTopToy,
    ),
    staggerMs: clampNum(rec.staggerMs, 20, 120, fallback.staggerMs),
    triggerThreshold: clampNum(
      rec.triggerThreshold,
      0.1,
      0.35,
      fallback.triggerThreshold,
      false,
    ),
    mobileLiteAutoThrottle: boolOr(
      rec.mobileLiteAutoThrottle,
      fallback.mobileLiteAutoThrottle,
    ),
  };
}

export function mergeMicroControlsConfig(
  raw: unknown,
  fallback: CmsMicroControlsConfig = DEFAULT_MICRO_CONTROLS_CONFIG,
): CmsMicroControlsConfig {
  const rec = asObj(raw);
  return {
    pointerPhysics: pickEnum(
      rec.pointerPhysics,
      POINTER_PHYSICS,
      fallback.pointerPhysics,
    ),
    uiSoundscape: pickEnum(
      rec.uiSoundscape,
      UI_SOUNDSCAPES,
      fallback.uiSoundscape,
    ),
    sectionDivider: pickEnum(
      rec.sectionDivider,
      SECTION_DIVIDERS,
      fallback.sectionDivider,
    ),
    marqueeText:
      typeof rec.marqueeText === 'string' && rec.marqueeText.trim().length > 0
        ? rec.marqueeText.trim().slice(0, 140)
        : fallback.marqueeText,
    utilityDockMode: pickEnum(
      rec.utilityDockMode,
      UTILITY_DOCKS,
      fallback.utilityDockMode,
    ),
    recruiterCleanMode: boolOr(
      rec.recruiterCleanMode,
      fallback.recruiterCleanMode,
    ),
  };
}

export function mergeAtmosphereConfig(
  raw: unknown,
  fallback: CmsAtmosphereExperienceConfig = DEFAULT_ATMOSPHERE_CONFIG,
): CmsAtmosphereExperienceConfig {
  const rec = asObj(raw);
  const activeSnapshot =
    typeof rec.activeSnapshot === 'string' && rec.activeSnapshot.trim()
      ? rec.activeSnapshot.trim().slice(0, 64)
      : fallback.activeSnapshot;
  return {
    surfaceMaterial: pickEnum(
      rec.surfaceMaterial,
      SURFACE_MATERIALS,
      fallback.surfaceMaterial,
    ),
    typographyPair: pickEnum(
      rec.typographyPair,
      TYPOGRAPHY_PAIRS,
      fallback.typographyPair,
    ),
    typeScale: pickEnum(rec.typeScale, TYPE_SCALES, fallback.typeScale),
    ambientPack: pickEnum(
      rec.ambientPack,
      AMBIENT_PACKS,
      fallback.ambientPack,
    ),
    filmGrainOpacity: clampNum(
      rec.filmGrainOpacity,
      0,
      12,
      fallback.filmGrainOpacity,
    ),
    scanlineScope: pickEnum(
      rec.scanlineScope,
      SCANLINE_SCOPES,
      fallback.scanlineScope,
    ),
    vignetteDepth: clampNum(
      rec.vignetteDepth,
      0,
      100,
      fallback.vignetteDepth,
    ),
    ...(activeSnapshot ? { activeSnapshot } : {}),
  };
}

export function mergeNotePrinterConfig(
  raw: unknown,
  fallback: CmsNotePrinterConfig = DEFAULT_NOTE_PRINTER_CONFIG,
): CmsNotePrinterConfig {
  const rec = asObj(raw);
  const rawCap = Number(rec.visibleSlipCap);
  const visibleSlipCap: VisibleSlipCap = SLIP_CAPS.has(rawCap)
    ? (rawCap as VisibleSlipCap)
    : fallback.visibleSlipCap;
  return {
    autoSyncWithHero: boolOr(rec.autoSyncWithHero, fallback.autoSyncWithHero),
    chassisFinish: pickEnum(
      rec.chassisFinish,
      CHASSIS_FINISHES,
      fallback.chassisFinish,
    ),
    oledReadout: pickEnum(
      rec.oledReadout,
      OLED_READOUTS,
      fallback.oledReadout,
    ),
    oledCustomTicker: strOr(
      rec.oledCustomTicker,
      fallback.oledCustomTicker,
      48,
    ),
    tearBarStyle: pickEnum(
      rec.tearBarStyle,
      TEAR_BAR_STYLES,
      fallback.tearBarStyle,
    ),
    companionProp: pickEnum(
      rec.companionProp,
      COMPANION_PROPS,
      fallback.companionProp,
    ),
    ledMode: pickEnum(rec.ledMode, LED_MODES, fallback.ledMode),
    deskLampRimLight: boolOr(rec.deskLampRimLight, fallback.deskLampRimLight),
    paperStock: pickEnum(rec.paperStock, PAPER_STOCKS, fallback.paperStock),
    inkTone: pickEnum(rec.inkTone, INK_TONES, fallback.inkTone),
    thermalGrit: clampNum(rec.thermalGrit, 0, 100, fallback.thermalGrit),
    receiptTemplate: pickEnum(
      rec.receiptTemplate,
      RECEIPT_TEMPLATES,
      fallback.receiptTemplate,
    ),
    headerTitle:
      typeof rec.headerTitle === 'string' && rec.headerTitle.trim()
        ? rec.headerTitle.trim().slice(0, 42)
        : fallback.headerTitle,
    headerSubtitle: strOr(rec.headerSubtitle, fallback.headerSubtitle, 42),
    headerEmblem: pickEnum(
      rec.headerEmblem,
      HEADER_EMBLEMS,
      fallback.headerEmblem,
    ),
    footerCode: pickEnum(rec.footerCode, FOOTER_CODES, fallback.footerCode),
    tearEdgeStyle: pickEnum(
      rec.tearEdgeStyle,
      TEAR_EDGE_STYLES,
      fallback.tearEdgeStyle,
    ),
    feedCadence: pickEnum(
      rec.feedCadence,
      FEED_CADENCES,
      fallback.feedCadence,
    ),
    paperCurlTension: clampNum(
      rec.paperCurlTension,
      0,
      100,
      fallback.paperCurlTension,
    ),
    detachMode: pickEnum(rec.detachMode, DETACH_MODES, fallback.detachMode),
    foleyProfile: pickEnum(
      rec.foleyProfile,
      FOLEY_PROFILES,
      fallback.foleyProfile,
    ),
    lowPaperReloadInterval: clampNum(
      rec.lowPaperReloadInterval,
      0,
      50,
      fallback.lowPaperReloadInterval,
    ),
    boardLayout: pickEnum(
      rec.boardLayout,
      BOARD_LAYOUTS,
      fallback.boardLayout,
    ),
    enableVisitorStamps: boolOr(
      rec.enableVisitorStamps,
      fallback.enableVisitorStamps,
    ),
    pinnedWelcomeEnabled: boolOr(
      rec.pinnedWelcomeEnabled,
      fallback.pinnedWelcomeEnabled,
    ),
    pinnedWelcomeText: strOr(
      rec.pinnedWelcomeText,
      fallback.pinnedWelcomeText,
      200,
    ),
    enablePngExport: boolOr(rec.enablePngExport, fallback.enablePngExport),
    visibleSlipCap,
    timestampFormat: pickEnum(
      rec.timestampFormat,
      TIMESTAMP_FORMATS,
      fallback.timestampFormat,
    ),
  };
}

export function mergeCustomSnapshots(
  raw: unknown,
  fallback: readonly CustomStudioSnapshot[] = [],
): CustomStudioSnapshot[] {
  if (!Array.isArray(raw)) {
    return fallback.slice(0, 6).map((s) => ({
      ...s,
      hero: mergeHeroConfig(s.hero),
      layout: mergeLayoutConfig(s.layout),
      motion: mergeMotionConfig(s.motion),
      microControls: mergeMicroControlsConfig(s.microControls),
      atmosphere: mergeAtmosphereConfig(s.atmosphere),
      notePrinter: mergeNotePrinterConfig(s.notePrinter),
    }));
  }

  const out: CustomStudioSnapshot[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (out.length >= 6) break;
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    const id = strOr(rec.id, '', 64).replace(/[^a-zA-Z0-9_-]/g, '');
    const name = strOr(rec.name, '', 48);
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    const createdAt =
      typeof rec.createdAt === 'string' && !Number.isNaN(Date.parse(rec.createdAt))
        ? rec.createdAt
        : new Date().toISOString();
    out.push({
      id,
      name,
      createdAt,
      hero: mergeHeroConfig(rec.hero),
      layout: mergeLayoutConfig(rec.layout),
      motion: mergeMotionConfig(rec.motion),
      microControls: mergeMicroControlsConfig(rec.microControls),
      atmosphere: mergeAtmosphereConfig(rec.atmosphere),
      notePrinter: mergeNotePrinterConfig(rec.notePrinter),
      themePreset:
        typeof rec.themePreset === 'string'
          ? (rec.themePreset as CmsThemeAndParticlesConfig['theme']['preset'])
          : undefined,
    });
  }
  return out;
}

export function mergeSiteExperienceConfig(
  raw: unknown,
  fallback: CmsSiteExperienceConfig = DEFAULT_SITE_EXPERIENCE_CONFIG,
): CmsSiteExperienceConfig {
  const rec = asObj(raw);
  return {
    hero: mergeHeroConfig(rec.hero, fallback.hero),
    layout: mergeLayoutConfig(rec.layout, fallback.layout),
    motion: mergeMotionConfig(rec.motion, fallback.motion),
    microControls: mergeMicroControlsConfig(
      rec.microControls,
      fallback.microControls,
    ),
    atmosphere: mergeAtmosphereConfig(rec.atmosphere, fallback.atmosphere),
    notePrinter: mergeNotePrinterConfig(rec.notePrinter, fallback.notePrinter),
    customSnapshots: mergeCustomSnapshots(
      rec.customSnapshots,
      fallback.customSnapshots,
    ),
  };
}

export const HERO_TO_PRINTER_SYNC_MAP: Readonly<
  Record<
    HeroSceneId,
    {
      readonly chassisFinish: PrinterChassisFinish;
      readonly paperStock: NotePaperStockId;
      readonly inkTone: NoteInkToneId;
    }
  >
> = {
  workbench: {
    chassisFinish: 'beige-pos',
    paperStock: 'thermal-white',
    inkTone: 'deep-carbon',
  },
  'signal-lab': {
    chassisFinish: 'brushed-aluminum',
    paperStock: 'blueprint-grid',
    inkTone: 'cobalt-blue',
  },
  gachapon: {
    chassisFinish: 'smoked-acrylic',
    paperStock: 'archive-cream',
    inkTone: 'deep-carbon',
  },
  'potting-bench': {
    chassisFinish: 'walnut-terracotta',
    paperStock: 'botanical-kraft',
    inkTone: 'botanical-green',
  },
};

export function resolveHeroSyncedNotePrinter(
  notePrinter: CmsNotePrinterConfig,
  activeScene: HeroSceneId,
): CmsNotePrinterConfig {
  if (!notePrinter.autoSyncWithHero) {
    return notePrinter;
  }
  const sync =
    HERO_TO_PRINTER_SYNC_MAP[activeScene] ?? HERO_TO_PRINTER_SYNC_MAP.workbench;
  return {
    ...notePrinter,
    chassisFinish: sync.chassisFinish,
    paperStock: sync.paperStock,
    inkTone: sync.inkTone,
  };
}

export interface BuiltInStudioSnapshot {
  readonly id: BuiltInStudioSnapshotId;
  readonly name: string;
  readonly tagline: string;
  readonly hero: Partial<CmsHeroExperienceConfig>;
  readonly layout: Partial<CmsLayoutExperienceConfig>;
  readonly motion: Partial<CmsMotionExperienceConfig>;
  readonly microControls: Partial<CmsMicroControlsConfig>;
  readonly atmosphere: Partial<CmsAtmosphereExperienceConfig>;
  readonly notePrinter: Partial<CmsNotePrinterConfig>;
  readonly themePreset: CmsThemeAndParticlesConfig['theme']['preset'];
  readonly showcasePatch?: Partial<CmsShowcaseLayoutConfig>;
}

export const BUILT_IN_STUDIO_SNAPSHOTS: readonly BuiltInStudioSnapshot[] = [
  {
    id: 'classic-workbench',
    name: 'Classic Workbench',
    tagline: 'Retro CRT desk, editorial serif contrast, crisp hairline rules & beige POS printer.',
    hero: {
      activeScene: 'workbench',
      stageComposition: 'full-bleed',
      timeOfDay: 'golden-hour',
      companionCameo: true,
    },
    layout: {
      archiveDensity: 'editorial',
      navigationShell: 'editorial-bar',
      drawerPresentation: 'slide-over',
    },
    motion: {
      revealPreset: 'clip-mask',
      scrollPhysics: 'native',
      scrollTopToy: 'rocket',
      scrollCameraScrub: 0,
    },
    microControls: {
      pointerPhysics: 'magnetic-cta',
      sectionDivider: 'hairline',
      utilityDockMode: 'header-integrated',
      recruiterCleanMode: false,
    },
    atmosphere: {
      surfaceMaterial: 'matte-paper',
      typographyPair: 'editorial-serif',
      typeScale: 'balanced',
      ambientPack: 'geometric',
      filmGrainOpacity: 0,
      scanlineScope: 'off',
      vignetteDepth: 0,
      activeSnapshot: 'classic-workbench',
    },
    notePrinter: {
      autoSyncWithHero: true,
      receiptTemplate: 'pos-classic',
      tearBarStyle: 'serrated-steel',
      companionProp: 'spare-roll',
      boardLayout: 'magnetic-grid',
    },
    themePreset: 'monochrome',
  },
  {
    id: 'signal-lab-industrial',
    name: 'Signal Lab Industrial',
    tagline: 'Anodized modular deck, CAD blueprint frame, neo-industrial type & telemetry slips.',
    hero: {
      activeScene: 'signal-lab',
      stageComposition: 'blueprint-frame',
      timeOfDay: 'rainy-twilight',
      companionCameo: true,
    },
    layout: {
      archiveDensity: 'editorial',
      navigationShell: 'floating-pill',
      drawerPresentation: 'split-sticky',
    },
    motion: {
      revealPreset: 'terminal-decode',
      scrollPhysics: 'native',
      scrollTopToy: 'elevator-dial',
      scrollCameraScrub: 35,
    },
    microControls: {
      pointerPhysics: 'cad-crosshair',
      sectionDivider: 'ruler-ticks',
      utilityDockMode: 'unified-dock',
      recruiterCleanMode: false,
    },
    atmosphere: {
      surfaceMaterial: 'molded-hardware',
      typographyPair: 'neo-industrial',
      typeScale: 'compact',
      ambientPack: 'blueprint-drift',
      filmGrainOpacity: 4,
      scanlineScope: 'hero-only',
      vignetteDepth: 18,
      activeSnapshot: 'signal-lab-industrial',
    },
    notePrinter: {
      autoSyncWithHero: true,
      receiptTemplate: 'signal-telemetry',
      tearBarStyle: 'matte-perforator',
      companionProp: 'brass-weight',
      boardLayout: 'continuous-feed',
    },
    themePreset: 'amber-braun',
  },
  {
    id: 'gachapon-gallery',
    name: 'Gachapon Gallery',
    tagline: 'Museum turntable & capsule dispenser, frosted glass surfaces & warm archival postage.',
    hero: {
      activeScene: 'gachapon',
      stageComposition: 'full-bleed',
      timeOfDay: 'golden-hour',
      companionCameo: true,
    },
    layout: {
      archiveDensity: 'magazine-bento',
      navigationShell: 'floating-pill',
      drawerPresentation: 'full-reader',
    },
    motion: {
      revealPreset: 'spring-lift',
      scrollPhysics: 'smooth-inertia',
      scrollTopToy: 'cassette-spool',
      scrollCameraScrub: 25,
    },
    microControls: {
      pointerPhysics: 'card-tilt',
      sectionDivider: 'receipt-tear',
      utilityDockMode: 'header-integrated',
      recruiterCleanMode: false,
    },
    atmosphere: {
      surfaceMaterial: 'frosted-glass',
      typographyPair: 'editorial-serif',
      typeScale: 'balanced',
      ambientPack: 'dust-motes',
      filmGrainOpacity: 3,
      scanlineScope: 'off',
      vignetteDepth: 12,
      activeSnapshot: 'gachapon-gallery',
    },
    notePrinter: {
      autoSyncWithHero: true,
      receiptTemplate: 'studio-postage',
      tearBarStyle: 'brass-guillotine',
      companionProp: 'ceramic-cat',
      boardLayout: 'desk-pile',
    },
    themePreset: 'warm-archival',
  },
  {
    id: 'conservatory-botanist',
    name: 'Conservatory Botanist',
    tagline: 'Sunlit potting bench, editorial split framing, kraft receipts & gentle dust motes.',
    hero: {
      activeScene: 'potting-bench',
      stageComposition: 'editorial-split',
      timeOfDay: 'golden-hour',
      companionCameo: true,
    },
    layout: {
      archiveDensity: 'editorial',
      navigationShell: 'auto-hide',
      drawerPresentation: 'split-sticky',
    },
    motion: {
      revealPreset: 'rack-focus',
      scrollPhysics: 'native',
      scrollTopToy: 'thermal-feed',
      scrollCameraScrub: 20,
    },
    microControls: {
      pointerPhysics: 'spotlight-border',
      sectionDivider: 'status-marquee',
      utilityDockMode: 'scattered',
      recruiterCleanMode: false,
    },
    atmosphere: {
      surfaceMaterial: 'matte-paper',
      typographyPair: 'studio-humanist',
      typeScale: 'airy',
      ambientPack: 'dust-motes',
      filmGrainOpacity: 3,
      scanlineScope: 'off',
      vignetteDepth: 10,
      activeSnapshot: 'conservatory-botanist',
    },
    notePrinter: {
      autoSyncWithHero: true,
      receiptTemplate: 'editorial-specimen',
      tearBarStyle: 'brass-guillotine',
      companionProp: 'terracotta-sprout',
      boardLayout: 'order-rail',
    },
    themePreset: 'emerald-terminal',
  },
  {
    id: 'recruiter-crisp',
    name: 'Recruiter Crisp',
    tagline: 'Zero distractions, compact hero, Swiss table index & clean progress ring.',
    hero: {
      activeScene: 'workbench',
      stageComposition: 'compact-banner',
      timeOfDay: 'morning',
      companionCameo: false,
    },
    layout: {
      archiveDensity: 'swiss-table',
      navigationShell: 'editorial-bar',
      drawerPresentation: 'slide-over',
    },
    motion: {
      revealPreset: 'instant',
      scrollPhysics: 'native',
      scrollTopToy: 'progress-ring',
      scrollCameraScrub: 0,
    },
    microControls: {
      pointerPhysics: 'system',
      uiSoundscape: 'silent',
      sectionDivider: 'hairline',
      utilityDockMode: 'header-integrated',
      recruiterCleanMode: true,
    },
    atmosphere: {
      surfaceMaterial: 'matte-paper',
      typographyPair: 'mono-grotesque',
      typeScale: 'compact',
      ambientPack: 'clean',
      filmGrainOpacity: 0,
      scanlineScope: 'off',
      vignetteDepth: 0,
      activeSnapshot: 'recruiter-crisp',
    },
    notePrinter: {
      autoSyncWithHero: false,
      chassisFinish: 'matte-obsidian',
      paperStock: 'thermal-white',
      inkTone: 'deep-carbon',
      receiptTemplate: 'archive-tag',
      boardLayout: 'ledger-index',
    },
    themePreset: 'monochrome',
  },
] as const;

export function applyBuiltInSnapshotToExperience(
  snapshotId: BuiltInStudioSnapshotId,
  current: CmsSiteExperienceConfig,
): {
  experience: CmsSiteExperienceConfig;
  themePreset: CmsThemeAndParticlesConfig['theme']['preset'];
} {
  const snap =
    BUILT_IN_STUDIO_SNAPSHOTS.find((item) => item.id === snapshotId) ??
    BUILT_IN_STUDIO_SNAPSHOTS[0];

  return {
    experience: {
      hero: mergeHeroConfig(
        { ...current.hero, ...snap.hero },
        current.hero,
      ),
      layout: mergeLayoutConfig(
        { ...current.layout, ...snap.layout },
        current.layout,
      ),
      motion: mergeMotionConfig(
        { ...current.motion, ...snap.motion },
        current.motion,
      ),
      microControls: mergeMicroControlsConfig(
        { ...current.microControls, ...snap.microControls },
        current.microControls,
      ),
      atmosphere: mergeAtmosphereConfig(
        { ...current.atmosphere, ...snap.atmosphere },
        current.atmosphere,
      ),
      notePrinter: mergeNotePrinterConfig(
        { ...current.notePrinter, ...snap.notePrinter },
        current.notePrinter,
      ),
      customSnapshots: current.customSnapshots,
    },
    themePreset: snap.themePreset,
  };
}
