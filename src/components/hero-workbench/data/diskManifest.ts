export type WorkbenchMode = 'IDLE' | 'INSERTING' | 'PLAYING' | 'EJECTING';
export type DiskGroup = 'work' | 'arcade';
export type LightingMood = 'tungsten' | 'daylight';

export type DiskId =
  | 'bloomhub-pos'
  | 'lilo-garden'
  | 'klasik-3d'
  | 'aseet-view'
  | 'super-tonio'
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
  /** Resting world position on desk or right-hand tray */
  restPosition: Vec3Tuple;
  /** Resting Euler rotation in radians */
  restRotation: Vec3Tuple;
  /** Standing upright in tray vs. flat/fanned on desk */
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
  // Right-Hand Disk Tray — 4 Portfolio Builds (standing upright)
  {
    id: 'bloomhub-pos',
    fileName: 'BLOOMHUB_POS.DSK',
    shortLabel: 'BloomHub POS',
    title: 'BloomHub Counter POS',
    description: 'Floral SKU cart, live FEFO stock & scrolling ESC/POS receipt',
    group: 'work',
    phosphorTint: '#F5D8A8',
    accentColor: '#E4E4E7',
    restPosition: { x: 1.56, y: 0.25, z: 0.56 },
    restRotation: { x: 0, y: -0.22, z: 0 },
    orientation: 'upright',
    drawerSlug: 'bloomhub',
    deepLinkLabel: 'Open Case Study',
  },
  {
    id: 'lilo-garden',
    fileName: 'LILO_GARDEN.DSK',
    shortLabel: "Lilo's Garden",
    title: "Lilo's Garden Mini",
    description: '2D pixel pet sanctuary with Lilo, Cheeto & weather toggle',
    group: 'work',
    phosphorTint: '#B9E8C8',
    accentColor: '#D4D4D8',
    restPosition: { x: 1.62, y: 0.25, z: 0.42 },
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
    restPosition: { x: 1.68, y: 0.25, z: 0.28 },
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
    restPosition: { x: 1.74, y: 0.25, z: 0.14 },
    restRotation: { x: 0, y: -0.22, z: 0 },
    orientation: 'upright',
    drawerSlug: 'aseet',
    externalUrl: 'https://boostedbycaffeine.github.io/aSEEt-/',
    deepLinkLabel: 'Launch aSEEt Studio',
  },

  // Left-Hand Desk Stack — 6 Playable Arcade Classics (cleanly spaced clear of keyboard)
  {
    id: 'super-tonio',
    fileName: 'SUPER_TONIO.DSK',
    shortLabel: 'Super Tonio',
    title: 'SUPER_TONIO.DSK',
    description: 'Mario-inspired platformer starring pixel Tonio · Default game',
    group: 'arcade',
    phosphorTint: '#FFE4B8',
    accentColor: '#F5B041',
    restPosition: { x: -1.36, y: 0.025, z: 0.78 },
    restRotation: { x: -Math.PI / 2, y: 0, z: 0.22 },
    orientation: 'flat',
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
    restPosition: { x: -1.84, y: 0.025, z: 0.72 },
    restRotation: { x: -Math.PI / 2, y: 0, z: -0.14 },
    orientation: 'flat',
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
    restPosition: { x: -1.42, y: 0.025, z: 0.30 },
    restRotation: { x: -Math.PI / 2, y: 0, z: 0.12 },
    orientation: 'flat',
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
    restPosition: { x: -1.92, y: 0.025, z: 0.24 },
    restRotation: { x: -Math.PI / 2, y: 0, z: -0.20 },
    orientation: 'flat',
  },
  {
    id: 'maze',
    fileName: 'MAZE.DSK',
    shortLabel: 'Maze',
    title: 'MAZE.DSK',
    description: '3 symmetrical mazes, 4 ghost AIs & chained power pellets',
    group: 'arcade',
    phosphorTint: '#33FF66',
    accentColor: '#33FF66',
    restPosition: { x: -1.40, y: 0.025, z: -0.16 },
    restRotation: { x: -Math.PI / 2, y: 0, z: 0.08 },
    orientation: 'flat',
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
    restPosition: { x: -1.88, y: 0.025, z: -0.22 },
    restRotation: { x: -Math.PI / 2, y: 0, z: -0.28 },
    orientation: 'flat',
  },
] as const;

export const WALL_FRAME_MANIFEST: readonly WallFrameManifestItem[] = [
  {
    id: 'frame-influence',
    title: 'INFLUENCE Magazine (Issue 06)',
    subtitle: 'Editorial Print · Click to inspect spreads',
    projectSlug: 'school-magazine-editorial',
    imageSrc: '/assets/aistudio/image_2a4b7bdb.png',
    position: { x: -1.65, y: 1.88, z: -1.26 },
    width: 0.86,
    height: 1.12,
  },
  {
    id: 'frame-slide-study',
    title: 'Slide Study (2024)',
    subtitle: 'Figma UI/UX · Click to inspect prototype',
    projectSlug: 'figma-uiux-template-01',
    imageSrc: '/assets/aistudio/image_c1b7b34f.png',
    position: { x: -0.02, y: 1.98, z: -1.26 },
    width: 1.38,
    height: 0.78,
  },
  {
    id: 'frame-elyu-travels',
    title: 'ELYU TRAVELS (2024)',
    subtitle: 'HCI Finals · Click to inspect booking flow',
    projectSlug: 'figma-uiux-template-03',
    imageSrc: '/assets/aistudio/image_94bcf5f8.png',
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
