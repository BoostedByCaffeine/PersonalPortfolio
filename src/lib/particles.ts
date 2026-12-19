import type {
  CmsParticleConfig,
  CustomMixShapeKey,
  ParticlePresetId,
} from './themeAndParticles';

export type ParticleShape = 'cross' | 'circle' | 'triangle' | 'square';
export type ExtendedParticleShape =
  | ParticleShape
  | 'cube'
  | 'octahedron'
  | 'tetrahedron'
  | 'hexprism'
  | 'glyph'
  | 'node'
  | 'bokeh';

export const CODE_GLYPH_TOKENS: readonly string[] = [
  '</>',
  '{ }',
  '01',
  '::',
  '[]',
  '+',
] as const;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ShapeWireframe {
  vertices: readonly Vec3[];
  frontEdges: readonly [number, number][];
  depthEdges: readonly [number, number][];
}

export interface GeometricParticle {
  id: number;
  shape: ParticleShape;
  extendedShape: ExtendedParticleShape;
  glyph: string;
  colorSlot: 0 | 1 | 2;
  /** Normalized base coordinates: x in [-1, 1], y in [-1, 1] */
  baseX: number;
  baseY: number;
  /** Depth layer in [0.45, 1.45] (smaller = closer to viewer) */
  depth: number;
  /** Base radius in CSS pixels before perspective projection */
  size: number;
  /** Initial 3D Euler angles in radians */
  rotX: number;
  rotY: number;
  rotZ: number;
  /** Slow ambient angular velocities (rad/s) */
  velRotX: number;
  velRotY: number;
  velRotZ: number;
  /** Gentle ambient drift speed & phase */
  driftSpeedX: number;
  driftSpeedY: number;
  phase: number;
  /** Dynamic runtime cursor repulsion offsets (px) */
  offsetX: number;
  offsetY: number;
  spinBoost: number;
}

export interface ProjectedPoint {
  x: number;
  y: number;
  z: number;
  scale: number;
}

const SHAPE_ORDER: readonly ParticleShape[] = [
  'cross',
  'circle',
  'triangle',
  'square',
];

function buildPrismWireframe(
  polygon2D: readonly [number, number][],
  halfThickness: number,
): ShapeWireframe {
  const n = polygon2D.length;
  const vertices: Vec3[] = [];
  const frontEdges: [number, number][] = [];
  const depthEdges: [number, number][] = [];

  for (let i = 0; i < n; i++) {
    vertices.push({ x: polygon2D[i][0], y: polygon2D[i][1], z: halfThickness });
  }
  for (let i = 0; i < n; i++) {
    vertices.push({ x: polygon2D[i][0], y: polygon2D[i][1], z: -halfThickness });
  }

  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    frontEdges.push([i, next]);
    depthEdges.push([n + i, n + next]);
    // Connect every strut on low-vertex shapes, or every 2nd on circles for crispness
    if (n <= 8 || i % 2 === 0) {
      depthEdges.push([i, n + i]);
    }
  }

  return { vertices, frontEdges, depthEdges };
}

function buildCrossWireframe(halfThickness: number): ShapeWireframe {
  // Two crisp intersecting diagonals (45° & -45°) with front and back extruded bars
  const s = 0.86;
  const vertices: Vec3[] = [
    // Front face (+z)
    { x: -s, y: -s, z: halfThickness }, // 0
    { x: s, y: s, z: halfThickness }, // 1
    { x: s, y: -s, z: halfThickness }, // 2
    { x: -s, y: s, z: halfThickness }, // 3
    // Back face (-z)
    { x: -s, y: -s, z: -halfThickness }, // 4
    { x: s, y: s, z: -halfThickness }, // 5
    { x: s, y: -s, z: -halfThickness }, // 6
    { x: -s, y: s, z: -halfThickness }, // 7
  ];

  const frontEdges: [number, number][] = [
    [0, 1],
    [2, 3],
  ];
  const depthEdges: [number, number][] = [
    [4, 5],
    [6, 7],
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
  ];

  return { vertices, frontEdges, depthEdges };
}

function buildCirclePolygon(segments: number): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    pts.push([Math.cos(angle) * 0.92, Math.sin(angle) * 0.92]);
  }
  return pts;
}

function buildTrianglePolygon(): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < 3; i++) {
    const angle = -Math.PI / 2 + (i / 3) * Math.PI * 2;
    pts.push([Math.cos(angle) * 1.04, Math.sin(angle) * 1.04]);
  }
  return pts;
}

function buildSquarePolygon(): [number, number][] {
  const s = 0.84;
  return [
    [-s, -s],
    [s, -s],
    [s, s],
    [-s, s],
  ];
}

function buildOctahedronWireframe(): ShapeWireframe {
  const s = 0.96;
  const vertices: Vec3[] = [
    { x: 0, y: s, z: 0 },
    { x: 0, y: -s, z: 0 },
    { x: s, y: 0, z: 0 },
    { x: -s, y: 0, z: 0 },
    { x: 0, y: 0, z: s },
    { x: 0, y: 0, z: -s },
  ];
  const frontEdges: [number, number][] = [
    [0, 2],
    [0, 4],
    [0, 3],
    [1, 2],
    [1, 4],
    [1, 3],
  ];
  const depthEdges: [number, number][] = [
    [0, 5],
    [1, 5],
    [2, 4],
    [4, 3],
    [3, 5],
    [5, 2],
  ];
  return { vertices, frontEdges, depthEdges };
}

function buildTetrahedronWireframe(): ShapeWireframe {
  const s = 0.92;
  const vertices: Vec3[] = [
    { x: 0, y: s, z: 0 },
    { x: -s * 0.88, y: -s * 0.55, z: s * 0.72 },
    { x: s * 0.88, y: -s * 0.55, z: s * 0.72 },
    { x: 0, y: -s * 0.55, z: -s * 0.88 },
  ];
  return {
    vertices,
    frontEdges: [
      [0, 1],
      [0, 2],
      [1, 2],
    ],
    depthEdges: [
      [0, 3],
      [1, 3],
      [2, 3],
    ],
  };
}

function buildHexPolygon(): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    pts.push([Math.cos(angle) * 0.9, Math.sin(angle) * 0.9]);
  }
  return pts;
}

const WIREFRAME_CACHE: Record<ParticleShape, ShapeWireframe> = {
  cross: buildCrossWireframe(0.24),
  circle: buildPrismWireframe(buildCirclePolygon(14), 0.22),
  triangle: buildPrismWireframe(buildTrianglePolygon(), 0.26),
  square: buildPrismWireframe(buildSquarePolygon(), 0.28),
};

const EXTENDED_WIREFRAME_CACHE: Record<string, ShapeWireframe> = {
  ...WIREFRAME_CACHE,
  cube: buildPrismWireframe(buildSquarePolygon(), 0.84),
  octahedron: buildOctahedronWireframe(),
  tetrahedron: buildTetrahedronWireframe(),
  hexprism: buildPrismWireframe(buildHexPolygon(), 0.42),
};

export function getShapeWireframe(shape: ParticleShape): ShapeWireframe {
  return WIREFRAME_CACHE[shape];
}

export function getExtendedWireframe(
  shape: ExtendedParticleShape,
): ShapeWireframe | null {
  return EXTENDED_WIREFRAME_CACHE[shape] ?? null;
}

export function resolveShapesForPreset(
  preset: ParticlePresetId,
  customShapes?: readonly CustomMixShapeKey[],
): ExtendedParticleShape[] {
  switch (preset) {
    case 'ps-wireframes':
      return ['cross', 'circle', 'triangle', 'square'];
    case 'polyhedra':
      return ['cube', 'octahedron', 'tetrahedron', 'hexprism'];
    case 'constellation':
      return ['node'];
    case 'code-glyphs':
      return ['glyph'];
    case 'orbital-bokeh':
      return ['bokeh'];
    case 'custom-mix': {
      const cleaned = (customShapes ?? []).filter(Boolean);
      return cleaned.length > 0
        ? (cleaned as ExtendedParticleShape[])
        : ['cross', 'circle', 'triangle', 'square'];
    }
  }
}

/**
 * Generates a balanced, deterministic 3D field of PlayStation-style geometric
 * particles (Cross, Circle, Triangle, Square) distributed cleanly across the viewport.
 */
export function createParticleField(
  count = 36,
  seed = 202604,
): GeometricParticle[] {
  let state = seed >>> 0;
  const rand = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return (state >>> 16) / 65536;
  };

  const particles: GeometricParticle[] = [];
  const safeCount = Math.max(4, Math.floor(count));

  // Stratified grid jitter so shapes spread evenly without empty voids or ugly clusters
  const cols = Math.max(4, Math.round(Math.sqrt(safeCount * 1.45)));
  const rows = Math.max(3, Math.ceil(safeCount / cols));

  for (let i = 0; i < safeCount; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const cellX = ((col + 0.18 + rand() * 0.64) / cols) * 2 - 1;
    const cellY = ((row + 0.16 + rand() * 0.68) / rows) * 2 - 1;

    // Gentle bias so shapes breathe along outer margins while keeping subtle presence in center
    const depth = 0.48 + rand() * 0.98;
    const size = 13 + rand() * 14;

    const baseShape = SHAPE_ORDER[i % SHAPE_ORDER.length];
    particles.push({
      id: i,
      shape: baseShape,
      extendedShape: baseShape,
      glyph: CODE_GLYPH_TOKENS[i % CODE_GLYPH_TOKENS.length],
      colorSlot: (i % 3) as 0 | 1 | 2,
      baseX: cellX * 1.04,
      baseY: cellY * 1.04,
      depth,
      size,
      rotX: rand() * Math.PI * 2,
      rotY: rand() * Math.PI * 2,
      rotZ: rand() * Math.PI * 2,
      velRotX: (rand() > 0.5 ? 1 : -1) * (0.14 + rand() * 0.22),
      velRotY: (rand() > 0.5 ? 1 : -1) * (0.16 + rand() * 0.24),
      velRotZ: (rand() > 0.5 ? 1 : -1) * (0.08 + rand() * 0.14),
      driftSpeedX: (rand() - 0.5) * 0.018,
      driftSpeedY: 0.008 + rand() * 0.014,
      phase: rand() * Math.PI * 2,
      offsetX: 0,
      offsetY: 0,
      spinBoost: 0,
    });
  }

  return particles;
}

/**
 * Generates a deterministic field configured by any of the 6 owner-customizable presets.
 */
export function createPresetParticleField(
  config: Pick<CmsParticleConfig, 'preset' | 'density' | 'customShapes'>,
  isCompactViewport = false,
  seed = 202604,
): GeometricParticle[] {
  const targetCount = Math.max(
    8,
    Math.min(
      80,
      Math.round(config.density * (isCompactViewport ? 0.62 : 1)),
    ),
  );
  const shapes = resolveShapesForPreset(config.preset, config.customShapes);
  const field = createParticleField(targetCount, seed);
  for (let i = 0; i < field.length; i += 1) {
    field[i].extendedShape = shapes[i % shapes.length];
    field[i].glyph = CODE_GLYPH_TOKENS[i % CODE_GLYPH_TOKENS.length];
    field[i].colorSlot = (i % 3) as 0 | 1 | 2;
  }
  return field;
}

/**
 * Rotates a local 3D vertex around X, Y, Z, translates it to screen-space 3D center,
 * and applies true perspective projection into 2D canvas coordinates.
 */
export function projectParticlePoint(
  local: Vec3,
  center: Vec3,
  rotation: Vec3,
  radius: number,
  viewportW: number,
  viewportH: number,
  focalLength = 640,
): ProjectedPoint {
  const cosX = Math.cos(rotation.x);
  const sinX = Math.sin(rotation.x);
  const cosY = Math.cos(rotation.y);
  const sinY = Math.sin(rotation.y);
  const cosZ = Math.cos(rotation.z);
  const sinZ = Math.sin(rotation.z);

  // Rotate X
  const y1 = local.y * cosX - local.z * sinX;
  const z1 = local.y * sinX + local.z * cosX;
  const x1 = local.x;

  // Rotate Y
  const x2 = x1 * cosY + z1 * sinY;
  const z2 = -x1 * sinY + z1 * cosY;
  const y2 = y1;

  // Rotate Z
  const x3 = x2 * cosZ - y2 * sinZ;
  const y3 = x2 * sinZ + y2 * cosZ;
  const z3 = z2;

  const worldX = center.x + x3 * radius;
  const worldY = center.y + y3 * radius;
  const worldZ = Math.max(80, center.z + z3 * radius);
  const scale = focalLength / worldZ;

  return {
    x: viewportW * 0.5 + worldX * scale,
    y: viewportH * 0.5 + worldY * scale,
    z: worldZ,
    scale,
  };
}
