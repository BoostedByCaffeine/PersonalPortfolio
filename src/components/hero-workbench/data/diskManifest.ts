export type WorkbenchMode =
  | 'IDLE'
  | 'INSERTING'
  | 'PLAYING'
  | 'EJECTING'
  | 'INSPECTING';
export type DiskGroup = 'work' | 'arcade';
export type LightingMood = 'bright' | 'warm' | 'off';

export type DiskId =
  | 'bloomhub-pos'
  | 'kuryentipid'
  | 'lilo-garden'
  | 'klasik-3d'
  | 'aseet-view'
  | 'brewing-bad'
  | 'super-tonio'
  | 'faith-87'
  | 't-rex'
  | 'snake'
  | 'swarm'
  | 'maze'
  | 'tank90';

export const DEFAULT_AUTO_BOOT_DISK_ID: DiskId = 'super-tonio';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface DiskManifestItem {
  id: DiskId;
  fileName: string;
  shortLabel: string;
  title: string;
  description: string;
  group: DiskGroup;
  /** Subtle CRT phosphor tint hex applied to shader uniform uTint */
  phosphorTint: string;
  /** Thin label accent strip color on the physical 3D disk */
  accentColor: string;
  /** Resting world position in left flip-top case or right-hand tray */
  restPosition: Vec3Tuple;
  /** Resting Euler rotation in radians */
  restRotation: Vec3Tuple;
  /** Standing upright in storage case/tray vs. flat on desk */
  orientation: 'upright' | 'flat';
  /** Portfolio drawer slug (when deep link opens slide-over case study) */
  drawerSlug?: string;
  /** Live external project URL (when deep link launches live app) */
  externalUrl?: string;
  /** Human-readable bottom-right deep link CTA label */
  deepLinkLabel?: string;
}

export interface WallFrameManifestItem {
  id: string;
  title: string;
  subtitle: string;
  projectSlug: string;
  imageSrc: string;
  position: Vec3Tuple;
  width: number;
  height: number;
}

export const CRT_CANVAS_WIDTH = 640;
export const CRT_CANVAS_HEIGHT = 480;
export const IDLE_PHOSPHOR_TINT = '#E8ECEF';

export const DISK_MANIFEST: readonly DiskManifestItem[] = [
  // Right-Hand Disk Tray — 6 Portfolio & WIP Builds (standing upright)
  {
    id: 'bloomhub-pos',
    fileName: 'BLOOMHUB_POS.DSK',
    shortLabel: 'BloomHub POS',
    title: 'BloomHub Counter POS',
    description: 'Floral SKU cart, live FEFO stock & scrolling ESC/POS receipt',
    group: 'work',
    phosphorTint: '#F5D8A8',
    accentColor: '#E4E4E7',
    restPosition: { x: 1.54, y: 0.25, z: 0.60 },
    restRotation: { x: 0, y: -0.22, z: 0 },
    orientation: 'upright',
    drawerSlug: 'bloomhub',
    deepLinkLabel: 'Open Case Study',
  },
  {
    id: 'kuryentipid',
    fileName: 'KURYENTIPID.DSK',
    shortLabel: 'KuryenTipid',
    title: 'KuryenTipid Load Sim',
    description: 'Philippine electric meter, utility rates & ±12% bill budget sim',
    group: 'work',
    phosphorTint: '#D9F99D',
    accentColor: '#A3E635',
    restPosition: { x: 1.585, y: 0.25, z: 0.495 },
    restRotation: { x: 0, y: -0.22, z: 0 },
    orientation: 'upright',
    drawerSlug: 'kuryentipid',
    deepLinkLabel: 'Open Case Study',
  },
  {
    id: 'lilo-garden',
    fileName: 'LILO_GARDEN.DSK',
    shortLabel: "Lilo's Garden",
    title: "Lilo's Garden Mini",
    description: 'Sunlit pixel garden with white cats Lilo & Cheeto, shade tree & weather',
    group: 'work',
    phosphorTint: '#EEF8F0',
    accentColor: '#D4D4D8',
    restPosition: { x: 1.63, y: 0.25, z: 0.39 },
    restRotation: { x: 0, y: -0.22, z: 0 },
    orientation: 'upright',
    drawerSlug: 'lilos-garden',
    externalUrl: 'https://boostedbycaffeine.github.io/Lilo-s-Garden/',
    deepLinkLabel: "Open Lilo's Garden",
  },
  {
    id: 'klasik-3d',
    fileName: 'KLASIK_3D.DSK',
    shortLabel: 'Klasik 3D',
    title: 'Klasik 3D Barista',
    description: '1-bit grind, tamp & pour timing bar with daily cup counter',
    group: 'work',
    phosphorTint: '#F3C78E',
    accentColor: '#A1A1AA',
    restPosition: { x: 1.675, y: 0.25, z: 0.285 },
    restRotation: { x: 0, y: -0.22, z: 0 },
    orientation: 'upright',
    drawerSlug: 'klasik-3d',
    externalUrl: 'https://boostedbycaffeine.github.io/Klasik3D/',
    deepLinkLabel: 'Play Klasik 3D',
  },
  {
    id: 'aseet-view',
    fileName: 'ASEET_VIEW.DSK',
    shortLabel: 'aSEEt Studio',
    title: 'aSEEt 3D Inspector',
    description: 'Software-projected 3D wireframe viewer with CRT drag orbit',
    group: 'work',
    phosphorTint: '#CBEAF4',
    accentColor: '#F4F4F5',
    restPosition: { x: 1.72, y: 0.25, z: 0.18 },
    restRotation: { x: 0, y: -0.22, z: 0 },
    orientation: 'upright',
    drawerSlug: 'aseet',
    externalUrl: 'https://boostedbycaffeine.github.io/aSEEt-/',
    deepLinkLabel: 'Launch aSEEt Studio',
  },
  {
    id: 'brewing-bad',
    fileName: 'BREWING_BAD.DSK',
    shortLabel: 'Brewing Bad',
    title: 'Brewing Bad (WIP)',
    description: 'Neon lab batch-brewing game · Balance heat, pressure & 99.1% purity',
    group: 'work',
    phosphorTint: '#4ADE80',
    accentColor: '#22C55E',
    restPosition: { x: 1.765, y: 0.25, z: 0.075 },
    restRotation: { x: 0, y: -0.22, z: 0 },
    orientation: 'upright',
    drawerSlug: 'aseet',
    deepLinkLabel: 'Inspect Lab Tooling',
  },

  // Left-Hand Flip-Top Floppy Case — 7 Playable Arcade Disks (standing upright in tiered slots)
  {
    id: 'super-tonio',
    fileName: 'SUPER_TONIO.DSK',
    shortLabel: 'Super Tonio',
    title: 'SUPER_TONIO.DSK',
    description: 'Mario-inspired platformer starring pixel Tonio · Default game',
    group: 'arcade',
    phosphorTint: '#FFE8C2',
    accentColor: '#F5B041',
    restPosition: { x: -1.582, y: 0.230, z: 0.381 },
    restRotation: { x: 0, y: 0.24, z: 0 },
    orientation: 'upright',
  },
  {
    id: 'faith-87',
    fileName: 'FAITH_87.DSK',
    shortLabel: "Faith '87",
    title: 'FAITH_87.DSK',
    description: '1987 8-bit top-down exorcism survival across 3 nocturnal chapters',
    group: 'arcade',
    phosphorTint: '#EFEFEF',
    accentColor: '#EF4444',
    restPosition: { x: -1.608, y: 0.238, z: 0.274 },
    restRotation: { x: 0, y: 0.24, z: 0 },
    orientation: 'upright',
  },
  {
    id: 't-rex',
    fileName: 'TREX.DSK',
    shortLabel: 'T-Rex',
    title: 'TREX.DSK',
    description: 'Chromium offline endless desert runner with day/night cycle',
    group: 'arcade',
    phosphorTint: '#F2F2EE',
    accentColor: '#E4E4E7',
    restPosition: { x: -1.634, y: 0.246, z: 0.167 },
    restRotation: { x: 0, y: 0.24, z: 0 },
    orientation: 'upright',
  },
  {
    id: 'snake',
    fileName: 'SNAKE.DSK',
    shortLabel: 'Snake',
    title: 'SNAKE.DSK',
    description: '5-stage grid arena with buffered turns & timed bonus fruit',
    group: 'arcade',
    phosphorTint: '#F4F4F0',
    accentColor: '#D4D4D8',
    restPosition: { x: -1.660, y: 0.254, z: 0.060 },
    restRotation: { x: 0, y: 0.24, z: 0 },
    orientation: 'upright',
  },
  {
    id: 'swarm',
    fileName: 'SWARM.DSK',
    shortLabel: 'Swarm',
    title: 'SWARM.DSK',
    description: '5-wave Galaga shooter with Bezier dive paths & bonus stage',
    group: 'arcade',
    phosphorTint: '#4DEEEA',
    accentColor: '#4DEEEA',
    restPosition: { x: -1.686, y: 0.262, z: -0.047 },
    restRotation: { x: 0, y: 0.24, z: 0 },
    orientation: 'upright',
  },
  {
    id: 'maze',
    fileName: 'MAZE.DSK',
    shortLabel: 'Maze',
    title: 'MAZE.DSK',
    description: '3 balanced mazes with responsive turns, scatter waves & power pellets',
    group: 'arcade',
    phosphorTint: '#33FF66',
    accentColor: '#33FF66',
    restPosition: { x: -1.712, y: 0.270, z: -0.154 },
    restRotation: { x: 0, y: 0.24, z: 0 },
    orientation: 'upright',
  },
  {
    id: 'tank90',
    fileName: 'TANK90.DSK',
    shortLabel: 'Tank 90',
    title: 'TANK90.DSK',
    description: '5 Battle City arenas defending base against armored waves',
    group: 'arcade',
    phosphorTint: '#FFB000',
    accentColor: '#FFB000',
    restPosition: { x: -1.738, y: 0.278, z: -0.261 },
    restRotation: { x: 0, y: 0.24, z: 0 },
    orientation: 'upright',
  },
] as const;

export const WALL_FRAME_MANIFEST: readonly WallFrameManifestItem[] = [
  {
    id: 'frame-influence',
    title: 'INFLUENCE Magazine — Issue No. 6',
    subtitle: 'Editorial Print · Click to inspect spreads',
    projectSlug: 'school-magazine-editorial',
    imageSrc: '/assets/aistudio/image_2a4b7bdb.webp',
    position: { x: -1.65, y: 1.98, z: -1.26 },
    width: 0.78,
    height: 0.92,
  },
  {
    id: 'frame-slide-study',
    title: 'Philippine Landmarks — Carousel Study (2024)',
    subtitle: 'Figma UI/UX · Click to inspect prototype',
    projectSlug: 'figma-uiux-template-01',
    imageSrc: '/assets/aistudio/image_c1b7b34f.webp',
    position: { x: -0.02, y: 1.98, z: -1.26 },
    width: 1.38,
    height: 0.78,
  },
  {
    id: 'frame-elyu-travels',
    title: 'ELYU TRAVELS (2024)',
    subtitle: 'HCI Finals · Click to inspect booking flow',
    projectSlug: 'figma-uiux-template-03',
    imageSrc: '/assets/aistudio/image_94bcf5f8.webp',
    position: { x: 1.56, y: 1.94, z: -1.26 },
    width: 1.32,
    height: 0.78,
  },
] as const;

export function getDiskById(id: string | null | undefined): DiskManifestItem | null {
  if (!id) return null;
  return DISK_MANIFEST.find((disk) => disk.id === id) ?? null;
}

export function getDisksByGroup(group: DiskGroup): readonly DiskManifestItem[] {
  return DISK_MANIFEST.filter((disk) => disk.group === group);
}

export function getWallFrameById(
  id: string | null | undefined,
): WallFrameManifestItem | null {
  if (!id) return null;
  return WALL_FRAME_MANIFEST.find((frame) => frame.id === id) ?? null;
}

export function canInsertDisk(mode: WorkbenchMode): boolean {
  return mode === 'IDLE';
}

export function canEjectDisk(mode: WorkbenchMode): boolean {
  return mode === 'PLAYING';
}

export function canInspectCollectible(mode: WorkbenchMode): boolean {
  return mode === 'IDLE';
}

export function cycleLightingMood(current: LightingMood): LightingMood {
  if (current === 'bright') return 'warm';
  if (current === 'warm') return 'off';
  return 'bright';
}

/**
 * Maps a Three.js plane UV coordinate (origin bottom-left) to offscreen
 * 640×480 HTML5 2D canvas coordinates (origin top-left), clamped cleanly.
 */
export function mapUvToCanvas(
  u: number,
  v: number,
  width = CRT_CANVAS_WIDTH,
  height = CRT_CANVAS_HEIGHT,
): { x: number; y: number } {
  const clampedU = Math.max(0, Math.min(1, u));
  const clampedV = Math.max(0, Math.min(1, v));
  return {
    x: clampedU * width,
    y: (1 - clampedV) * height,
  };
}

const BLOCKED_GAMEPLAY_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
]);

/**
 * Returns true if the keyboard event code should prevent native page scrolling
 * while the CRT is focused in PLAYING mode.
 */
export function isBlockedGameplayKey(code: string): boolean {
  return BLOCKED_GAMEPLAY_KEYS.has(code);
}
