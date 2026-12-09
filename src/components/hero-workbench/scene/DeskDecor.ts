import * as THREE from 'three';
import { resolveAssetUrl } from '../../../lib/imageLoader';
import type { DeskPropMaterials } from './DeskProps';

export interface DecorTrackers {
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  trackTex: <T extends THREE.Texture>(t: T) => T;
  addContactShadow: (
    x: number,
    z: number,
    sx: number,
    sz: number,
    y?: number,
  ) => void;
}

export interface PottedDaisyRig {
  group: THREE.Group;
  stemsGroup: THREE.Group;
}

// ============================================================================
// 1. POTTED DAISY FLOWER (FAR-LEFT BACK CORNER OF DESK)
// ============================================================================

export function buildPottedDaisy(
  trackers: DecorTrackers,
  enableShadows: boolean,
): PottedDaisyRig {
  const group = new THREE.Group();
  // Nestled cleanly in the far-left back corner, clear of left speaker, floppy case, and overhead shelf
  const posX = -2.34;
  const posZ = -0.80;
  group.position.set(posX, 0, posZ);

  // Matte off-white speckled ceramic planter pot
  const potMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#EAE6DE',
      roughness: 0.78,
      metalness: 0.04,
    }),
  );
  const potRimAccentMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#C79B74',
      roughness: 0.82,
      metalness: 0.02,
    }),
  );
  const soilMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#2B211A',
      roughness: 0.96,
      metalness: 0.0,
    }),
  );
  const stemMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#3F6E42',
      roughness: 0.72,
      metalness: 0.02,
    }),
  );
  const leafMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#4B7D4B',
      roughness: 0.68,
      metalness: 0.02,
    }),
  );
  const petalMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FAF9F5',
      roughness: 0.56,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );
  const pollenMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F0B429',
      roughness: 0.84,
      metalness: 0.02,
    }),
  );
  const pollenCenterMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#D98A16',
      roughness: 0.88,
      metalness: 0.02,
    }),
  );

  // Sculpted tapered ceramic pot with subtle lip & terracotta saucer
  const saucerProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.105, 0.0),
    new THREE.Vector2(0.118, 0.022),
    new THREE.Vector2(0.108, 0.024),
    new THREE.Vector2(0.098, 0.008),
    new THREE.Vector2(0.0, 0.008),
  ];
  const saucer = new THREE.Mesh(
    trackers.trackGeo(new THREE.LatheGeometry(saucerProfile, 24)),
    potRimAccentMat,
  );
  saucer.castShadow = enableShadows;
  saucer.receiveShadow = enableShadows;
  group.add(saucer);

  const potProfile = [
    new THREE.Vector2(0.0, 0.008),
    new THREE.Vector2(0.082, 0.008),
    new THREE.Vector2(0.112, 0.165),
    new THREE.Vector2(0.120, 0.178),
    new THREE.Vector2(0.120, 0.206),
    new THREE.Vector2(0.104, 0.206),
    new THREE.Vector2(0.100, 0.175),
  ];
  const pot = new THREE.Mesh(
    trackers.trackGeo(new THREE.LatheGeometry(potProfile, 24)),
    potMat,
  );
  pot.castShadow = enableShadows;
  pot.receiveShadow = enableShadows;
  group.add(pot);

  // Dark potting soil mound
  const soil = new THREE.Mesh(
    trackers.trackGeo(new THREE.CircleGeometry(0.102, 20)),
    soilMat,
  );
  soil.rotation.x = -Math.PI / 2;
  soil.position.set(0, 0.184, 0);
  group.add(soil);

  const stemsGroup = new THREE.Group();
  stemsGroup.position.set(0, 0.184, 0);
  group.add(stemsGroup);

  // Basal foliage leaves spilling softly around the ceramic rim
  const leafGeo = trackers.trackGeo(new THREE.SphereGeometry(0.036, 10, 8));
  const leafConfigs = [
    { angle: 0.2, radius: 0.068, y: 0.035, tilt: 1.05, scale: [0.68, 0.22, 1.85] },
    { angle: 1.15, radius: 0.072, y: 0.042, tilt: 0.92, scale: [0.74, 0.22, 1.95] },
    { angle: 2.1, radius: 0.066, y: 0.036, tilt: 1.08, scale: [0.64, 0.22, 1.75] },
    { angle: 3.1, radius: 0.074, y: 0.032, tilt: 1.12, scale: [0.72, 0.22, 1.85] },
    { angle: 4.15, radius: 0.065, y: 0.044, tilt: 0.88, scale: [0.66, 0.22, 1.8] },
    { angle: 5.2, radius: 0.070, y: 0.038, tilt: 1.0, scale: [0.70, 0.22, 1.9] },
    { angle: 0.7, radius: 0.048, y: 0.075, tilt: 0.62, scale: [0.58, 0.2, 1.45] },
    { angle: 2.7, radius: 0.046, y: 0.082, tilt: 0.58, scale: [0.56, 0.2, 1.4] },
    { angle: 4.65, radius: 0.050, y: 0.072, tilt: 0.65, scale: [0.58, 0.2, 1.45] },
  ];
  for (const lf of leafConfigs) {
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.scale.set(lf.scale[0], lf.scale[1], lf.scale[2]);
    leaf.position.set(Math.cos(lf.angle) * lf.radius, lf.y, Math.sin(lf.angle) * lf.radius);
    leaf.rotation.y = -lf.angle + Math.PI / 2;
    leaf.rotation.x = lf.tilt;
    leaf.castShadow = enableShadows;
    stemsGroup.add(leaf);
  }

  // Shared petal, sepal, and golden pollen geometries for crisp multi-bloom daisies
  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, 0);
  petalShape.quadraticCurveTo(0.013, 0.022, 0.008, 0.048);
  petalShape.quadraticCurveTo(0, 0.056, -0.008, 0.048);
  petalShape.quadraticCurveTo(-0.013, 0.022, 0, 0);

  const petalGeo = trackers.trackGeo(new THREE.ShapeGeometry(petalShape, 6));
  const diskGeo = trackers.trackGeo(new THREE.SphereGeometry(0.022, 14, 10));
  const diskInnerGeo = trackers.trackGeo(new THREE.SphereGeometry(0.014, 12, 8));
  const calyxGeo = trackers.trackGeo(new THREE.ConeGeometry(0.022, 0.018, 10));

  interface DaisyStemSpec {
    baseX: number;
    baseZ: number;
    midX: number;
    midY: number;
    midZ: number;
    tipX: number;
    tipY: number;
    tipZ: number;
    scale: number;
    faceDir: [number, number, number];
    petalCount: number;
  }

  const blooms: DaisyStemSpec[] = [
    // Tall centerpiece daisy facing gently toward viewer/right
    {
      baseX: 0.0,
      baseZ: 0.0,
      midX: 0.012,
      midY: 0.145,
      midZ: 0.018,
      tipX: 0.018,
      tipY: 0.285,
      tipZ: 0.032,
      scale: 1.12,
      faceDir: [0.35, 0.55, 0.76],
      petalCount: 14,
    },
    // Right-leaning companion daisy
    {
      baseX: 0.022,
      baseZ: 0.012,
      midX: 0.072,
      midY: 0.115,
      midZ: 0.038,
      tipX: 0.112,
      tipY: 0.228,
      tipZ: 0.058,
      scale: 0.96,
      faceDir: [0.58, 0.48, 0.65],
      petalCount: 13,
    },
    // Left-high daisy
    {
      baseX: -0.02,
      baseZ: -0.008,
      midX: -0.068,
      midY: 0.125,
      midZ: 0.016,
      tipX: -0.105,
      tipY: 0.242,
      tipZ: 0.035,
      scale: 0.94,
      faceDir: [-0.22, 0.62, 0.75],
      petalCount: 13,
    },
    // Forward-low daisy
    {
      baseX: -0.008,
      baseZ: 0.024,
      midX: -0.028,
      midY: 0.088,
      midZ: 0.078,
      tipX: -0.042,
      tipY: 0.162,
      tipZ: 0.115,
      scale: 0.86,
      faceDir: [0.18, 0.44, 0.88],
      petalCount: 12,
    },
    // Back-right budding daisy
    {
      baseX: 0.018,
      baseZ: -0.022,
      midX: 0.056,
      midY: 0.135,
      midZ: -0.046,
      tipX: 0.086,
      tipY: 0.258,
      tipZ: -0.052,
      scale: 0.82,
      faceDir: [0.42, 0.68, 0.60],
      petalCount: 12,
    },
  ];

  const upVec = new THREE.Vector3(0, 1, 0);

  for (const b of blooms) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(b.baseX, -0.01, b.baseZ),
      new THREE.Vector3(b.midX, b.midY, b.midZ),
      new THREE.Vector3(b.tipX, b.tipY, b.tipZ),
    ]);
    const stemMesh = new THREE.Mesh(
      trackers.trackGeo(new THREE.TubeGeometry(curve, 10, 0.0055, 5, false)),
      stemMat,
    );
    stemsGroup.add(stemMesh);

    // Flower head group oriented toward its natural sun-seeking direction
    const flowerHead = new THREE.Group();
    flowerHead.position.set(b.tipX, b.tipY, b.tipZ);
    flowerHead.scale.setScalar(b.scale);
    const dir = new THREE.Vector3(...b.faceDir).normalize();
    flowerHead.quaternion.setFromUnitVectors(upVec, dir);

    // Green calyx cup underneath
    const calyx = new THREE.Mesh(calyxGeo, stemMat);
    calyx.rotation.x = Math.PI;
    calyx.position.set(0, -0.008, 0);
    flowerHead.add(calyx);

    // Warm golden pollen center dome
    const disk = new THREE.Mesh(diskGeo, pollenMat);
    disk.scale.set(1.0, 0.56, 1.0);
    disk.position.set(0, 0.006, 0);
    flowerHead.add(disk);

    const diskInner = new THREE.Mesh(diskInnerGeo, pollenCenterMat);
    diskInner.scale.set(1.0, 0.45, 1.0);
    diskInner.position.set(0, 0.012, 0);
    flowerHead.add(diskInner);

    // Ring of crisp white radiating daisy petals
    for (let i = 0; i < b.petalCount; i++) {
      const a = (i / b.petalCount) * Math.PI * 2;
      const petalPivot = new THREE.Group();
      petalPivot.rotation.y = a;

      const petal = new THREE.Mesh(petalGeo, petalMat);
      petal.rotation.x = Math.PI / 2 - 0.14 - (i % 2) * 0.05;
      petal.position.set(0, 0.004, 0.014);
      petalPivot.add(petal);
      flowerHead.add(petalPivot);
    }

    stemsGroup.add(flowerHead);
  }

  trackers.addContactShadow(posX, posZ, 0.34, 0.34);
  return { group, stemsGroup };
}

// ============================================================================
// 2. FLOATING SHELF HARDCOVER BOOKS (4 TITLED BOOKS + STEEL BOOKEND)
// ============================================================================

interface BookTextureSpec {
  id: string;
  titleLines: string[];
  subtitle: string;
  author: string;
  spineTitle: string;
  bgColor: string;
  accentColor: string;
  textColor: string;
  spineBg: string;
  spineText: string;
  spineAuthor: string;
  style: 'manson-orange' | 'manson-teal' | 'greene-power' | 'greene-war';
  coverImageSrc?: string;
  coverCrop?: [number, number, number, number]; // normalized sx, sy, sw, sh
}

function createBookCoverCanvas(spec: BookTextureSpec): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = spec.bgColor;
  ctx.fillRect(0, 0, 256, 384);

  if (spec.style === 'manson-orange' || spec.style === 'manson-teal') {
    // Bold modernist Mark Manson jacket layout
    ctx.fillStyle = spec.style === 'manson-orange' ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, 18, 256, 18);
    ctx.fillStyle = spec.style === 'manson-orange' ? '#FFFFFF' : '#09090B';
    ctx.font = 'bold 9px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      spec.style === 'manson-orange'
        ? '#1 NEW YORK TIMES BESTSELLER'
        : 'AUTHOR OF THE SUBTLE ART OF NOT GIVING A F*CK',
      128,
      30,
    );

    ctx.textAlign = 'left';
    ctx.fillStyle = spec.textColor;
    ctx.font = '900 32px system-ui, -apple-system, sans-serif';
    let y = 78;
    for (const line of spec.titleLines) {
      ctx.fillText(line, 22, y);
      y += 35;
    }

    // Iconic paint-splat asterisk
    ctx.fillStyle = '#09090B';
    const splatX = spec.style === 'manson-orange' ? 84 : 58;
    const splatY = spec.style === 'manson-orange' ? 238 : 174;
    ctx.beginPath();
    ctx.arc(splatX, splatY, 10, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(splatX, splatY);
      ctx.lineTo(splatX + Math.cos(a) * 18, splatY + Math.sin(a) * 18);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#09090B';
      ctx.stroke();
    }

    // Subtitle
    ctx.fillStyle = '#FAFAFA';
    ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
    ctx.fillText(spec.subtitle, 22, 304);

    // Author
    ctx.fillStyle = '#09090B';
    ctx.font = '900 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(spec.author, 22, 356);
  } else if (spec.style === 'greene-power') {
    // Crimson cover with iconic vertical cobalt stripe & stacked gold POWER
    ctx.fillStyle = '#2F3A9E';
    ctx.fillRect(88, 0, 80, 384);

    ctx.fillStyle = '#F3D266';
    ctx.font = 'bold 10px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE 48 LAWS OF', 128, 30);

    ctx.font = 'bold 42px Georgia, serif';
    const letters = ['P', 'O', 'W', 'E', 'R'];
    letters.forEach((ch, idx) => {
      ctx.fillText(ch, 128, 92 + idx * 46);
    });

    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText('ROBERT', 128, 336);
    ctx.fillText('GREENE', 128, 354);

    // Small gold bestseller seal on left crimson panel
    ctx.fillStyle = '#EAB308';
    ctx.beginPath();
    ctx.arc(46, 72, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1E3A8A';
    ctx.beginPath();
    ctx.arc(46, 72, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.font = 'bold 7px system-ui, sans-serif';
    ctx.fillText('BEST', 46, 70);
    ctx.fillText('SELLER', 46, 79);
  } else {
    // Robert Greene — Art of War / 33 Strategies of War slate + crimson cover
    ctx.fillStyle = '#2A2F35';
    ctx.fillRect(0, 0, 256, 384);
    ctx.fillStyle = '#C92A2A';
    ctx.fillRect(0, 0, 256, 54);
    ctx.fillRect(0, 326, 256, 58);

    // Gold/crimson architectural border frame
    ctx.strokeStyle = '#E03131';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 70, 220, 240);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#F4F4F5';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.fillText('THE 33 STRATEGIES OF', 128, 34);

    ctx.fillStyle = '#E03131';
    ctx.font = '900 54px Georgia, serif';
    ctx.fillText('ART', 128, 148);
    ctx.fillStyle = '#E4E4E7';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText('OF', 128, 182);
    ctx.fillStyle = '#E03131';
    ctx.font = '900 58px Georgia, serif';
    ctx.fillText('WAR', 128, 244);

    ctx.fillStyle = '#D4D4D8';
    ctx.font = 'bold 11px Georgia, serif';
    ctx.fillText('A JOOST ELFFERS BOOK', 128, 290);

    ctx.fillStyle = '#FAFAFA';
    ctx.font = 'bold 18px Georgia, serif';
    ctx.fillText('ROBERT GREENE', 128, 362);
  }

  return canvas;
}

function createBookSpineTexture(
  spec: BookTextureSpec,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = spec.spineBg;
    ctx.fillRect(0, 0, 128, 512);

    // Subtle spine crease shading at left & right hinge edges
    const grad = ctx.createLinearGradient(0, 0, 128, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0.28)');
    grad.addColorStop(0.12, 'rgba(255,255,255,0.08)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0)');
    grad.addColorStop(0.88, 'rgba(0,0,0,0.08)');
    grad.addColorStop(1, 'rgba(0,0,0,0.32)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 512);

    // Top author band
    ctx.fillStyle = spec.spineAuthor;
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const authorParts = spec.author.split(' ');
    ctx.fillText(authorParts[0] ?? '', 64, 42);
    ctx.fillText(authorParts[1] ?? '', 64, 62);

    // Rotated vertical spine title (reads cleanly top-to-bottom like real paperbacks)
    ctx.save();
    ctx.translate(64, 272);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = spec.spineText;
    ctx.font =
      spec.style.startsWith('greene')
        ? '900 28px Georgia, serif'
        : '900 21px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(spec.spineTitle, 0, 0);
    ctx.restore();

    // Small publisher emblem near bottom of spine
    ctx.fillStyle = spec.spineText;
    ctx.beginPath();
    ctx.arc(64, 468, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = spec.spineBg;
    ctx.font = 'bold 11px Georgia, serif';
    ctx.fillText(spec.style.startsWith('greene') ? 'P' : 'H', 64, 469);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function createPageEdgesTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ECE6D8';
    ctx.fillRect(0, 0, 64, 128);
    for (let x = 2; x < 64; x += 3) {
      ctx.fillStyle = x % 6 === 0 ? 'rgba(90, 76, 56, 0.22)' : 'rgba(120, 104, 82, 0.11)';
      ctx.fillRect(x, 0, 1, 128);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildShelfBooks(
  mats: DeskPropMaterials,
  trackers: DecorTrackers,
  enableShadows: boolean,
  basePath: string,
  maxAnisotropy = 8,
): THREE.Group {
  const group = new THREE.Group();
  // Floating shelf top surface sits at y = 0.942, centered at (-1.66, 0.92, -1.10)
  const shelfTopY = 0.942;
  group.position.set(-1.66, shelfTopY, -1.10);

  // Minimalist matte-black steel L-bookend anchoring the left side of the book row
  const bookendBase = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(0.14, 0.008, 0.22)),
    mats.darkMetalMat,
  );
  bookendBase.position.set(-0.36, 0.004, 0.02);
  bookendBase.castShadow = enableShadows;
  group.add(bookendBase);

  const bookendWall = new THREE.Mesh(
    trackers.trackGeo(new THREE.BoxGeometry(0.012, 0.28, 0.22)),
    mats.darkMetalMat,
  );
  bookendWall.position.set(-0.425, 0.14, 0.02);
  bookendWall.castShadow = enableShadows;
  group.add(bookendWall);

  const pageTex = trackers.trackTex(createPageEdgesTexture());
  const pageMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      map: pageTex,
      roughness: 0.9,
      metalness: 0.0,
    }),
  );

  const bookSpecs: Array<
    BookTextureSpec & {
      thickness: number;
      height: number;
      depth: number;
      x: number;
      z: number;
      rotY: number;
      rotZ: number;
    }
  > = [
    {
      id: 'subtle-art',
      titleLines: ['THE SUBTLE', 'ART OF NOT', 'GIVING', 'A F*CK'],
      subtitle: 'LIVING A GOOD LIFE',
      author: 'MARK MANSON',
      spineTitle: 'THE SUBTLE ART OF NOT GIVING A F*CK',
      bgColor: '#F14E15',
      accentColor: '#111111',
      textColor: '#0E0E10',
      spineBg: '#E64610',
      spineText: '#0E0E10',
      spineAuthor: '#FAFAFA',
      style: 'manson-orange',
      coverImageSrc: '/assets/aistudio/image_5840a16e.png',
      coverCrop: [0.51, 0.14, 0.46, 0.72],
      thickness: 0.068,
      height: 0.365,
      depth: 0.24,
      x: -0.378,
      z: 0.02,
      rotY: 0.02,
      rotZ: 0,
    },
    {
      id: 'everything-fcked',
      titleLines: ['EVERY', 'THING', 'IS', 'F*CKED'],
      subtitle: 'A BOOK ABOUT HOPE',
      author: 'MARK MANSON',
      spineTitle: 'EVERYTHING IS F*CKED',
      bgColor: '#0EB4BC',
      accentColor: '#0E0E10',
      textColor: '#0E0E10',
      spineBg: '#10A7B0',
      spineText: '#0E0E10',
      spineAuthor: '#FAFAFA',
      style: 'manson-teal',
      coverImageSrc: '/assets/aistudio/image_5840a16e.png',
      coverCrop: [0.03, 0.14, 0.45, 0.72],
      thickness: 0.072,
      height: 0.365,
      depth: 0.24,
      x: -0.304,
      z: 0.014,
      rotY: -0.015,
      rotZ: 0,
    },
    {
      id: '48-laws-power',
      titleLines: ['THE 48 LAWS', 'OF POWER'],
      subtitle: 'INTERNATIONAL BESTSELLER',
      author: 'ROBERT GREENE',
      spineTitle: '48 LAWS OF POWER',
      bgColor: '#D93C35',
      accentColor: '#2F3A9E',
      textColor: '#F3D266',
      spineBg: '#C82D26',
      spineText: '#E8C55A',
      spineAuthor: '#F3D266',
      style: 'greene-power',
      thickness: 0.088,
      height: 0.395,
      depth: 0.255,
      x: -0.220,
      z: 0.024,
      rotY: 0.01,
      rotZ: 0,
    },
    {
      id: 'art-of-war-greene',
      titleLines: ['ART OF', 'WAR'],
      subtitle: '33 STRATEGIES OF WAR',
      author: 'ROBERT GREENE',
      spineTitle: 'ART OF WAR',
      bgColor: '#3D444C',
      accentColor: '#DC2626',
      textColor: '#EF4444',
      spineBg: '#464D56',
      spineText: '#E03131',
      spineAuthor: '#F4F4F5',
      style: 'greene-war',
      thickness: 0.078,
      height: 0.382,
      depth: 0.248,
      // Leaning naturally against The 48 Laws of Power so both spine & cover show!
      x: -0.072,
      z: 0.034,
      rotY: -0.24,
      rotZ: 0.25,
    },
  ];

  for (const b of bookSpecs) {
    const bookGroup = new THREE.Group();
    bookGroup.position.set(b.x, 0, b.z);
    bookGroup.rotation.y = b.rotY;
    bookGroup.rotation.z = b.rotZ;

    // Cover canvas texture (upgraded asynchronously with cropped reference art where available)
    const coverCanvas = createBookCoverCanvas(b);
    const coverTex = trackers.trackTex(new THREE.CanvasTexture(coverCanvas));
    coverTex.colorSpace = THREE.SRGBColorSpace;
    coverTex.anisotropy = Math.max(1, maxAnisotropy);
    coverTex.needsUpdate = true;

    if (b.coverImageSrc && b.coverCrop && typeof window !== 'undefined') {
      const img = new window.Image();
      img.crossOrigin = 'anonymous';
      img.src = resolveAssetUrl(b.coverImageSrc, basePath);
      const [sx, sy, sw, sh] = b.coverCrop;
      img.onload = () => {
        const ctx = coverCanvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(
          img,
          img.width * sx,
          img.height * sy,
          img.width * sw,
          img.height * sh,
          0,
          0,
          coverCanvas.width,
          coverCanvas.height,
        );
        coverTex.needsUpdate = true;
      };
    }

    const spineTex = trackers.trackTex(createBookSpineTexture(b, maxAnisotropy));

    const coverMat = trackers.trackMat(
      new THREE.MeshStandardMaterial({
        map: coverTex,
        roughness: 0.62,
        metalness: 0.04,
      }),
    );
    const spineMat = trackers.trackMat(
      new THREE.MeshStandardMaterial({
        map: spineTex,
        roughness: 0.58,
        metalness: 0.06,
      }),
    );
    const backBoardMat = trackers.trackMat(
      new THREE.MeshStandardMaterial({
        color: b.spineBg,
        roughness: 0.66,
        metalness: 0.04,
      }),
    );

    // Lift slightly when tilted so bottom corner stays flush on shelf plank
    const tiltLift = Math.sin(Math.abs(b.rotZ)) * (b.thickness * 0.5);
    const centerY = b.height / 2 + tiltLift;
    const boardThick = 0.007;

    // Recessed cream page block inside the hardcover boards
    const pageBlock = new THREE.Mesh(
      trackers.trackGeo(
        new THREE.BoxGeometry(
          b.thickness - boardThick * 1.9,
          b.height - 0.012,
          b.depth - 0.01,
        ),
      ),
      pageMat,
    );
    pageBlock.position.set(0, centerY, -0.002);
    pageBlock.castShadow = enableShadows;
    pageBlock.receiveShadow = enableShadows;
    bookGroup.add(pageBlock);

    // Front hardcover board (+X outer face carries cover art)
    const frontBoardMats = [
      coverMat,
      backBoardMat,
      backBoardMat,
      backBoardMat,
      backBoardMat,
      backBoardMat,
    ];
    const frontBoard = new THREE.Mesh(
      trackers.trackGeo(new THREE.BoxGeometry(boardThick, b.height, b.depth)),
      frontBoardMats,
    );
    frontBoard.position.set(b.thickness / 2 - boardThick / 2, centerY, 0);
    frontBoard.castShadow = enableShadows;
    frontBoard.receiveShadow = enableShadows;
    bookGroup.add(frontBoard);

    // Back hardcover board (-X)
    const backBoard = new THREE.Mesh(
      trackers.trackGeo(new THREE.BoxGeometry(boardThick, b.height, b.depth)),
      backBoardMat,
    );
    backBoard.position.set(-b.thickness / 2 + boardThick / 2, centerY, 0);
    backBoard.castShadow = enableShadows;
    backBoard.receiveShadow = enableShadows;
    bookGroup.add(backBoard);

    // Hardcover spine facing viewer (+Z)
    const spineMats = [
      backBoardMat,
      backBoardMat,
      backBoardMat,
      backBoardMat,
      spineMat,
      backBoardMat,
    ];
    const spineBoard = new THREE.Mesh(
      trackers.trackGeo(new THREE.BoxGeometry(b.thickness, b.height, boardThick)),
      spineMats,
    );
    spineBoard.position.set(0, centerY, b.depth / 2 - boardThick / 2 + 0.001);
    spineBoard.castShadow = enableShadows;
    spineBoard.receiveShadow = enableShadows;
    bookGroup.add(spineBoard);

    group.add(bookGroup);
  }

  return group;
}

// ============================================================================
// 3. JUJUTSU KAISEN POSTER & MANGA PANELS PINNED ON THE BACK WALL
// ============================================================================

interface WallPrintSpec {
  id: string;
  imageSrc: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotZ: number;
  fallbackBg: string;
  fallbackLabel: string;
  crop?: [number, number, number, number]; // normalized sx, sy, sw, sh
  tapeStyle: 'top-corners' | 'top-center';
}

function createWallPrintFallbackCanvas(spec: WallPrintSpec): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round(512 * (spec.height / spec.width));
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = spec.fallbackBg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 6;
    ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);
    ctx.fillStyle = '#FAFAFA';
    ctx.font = 'bold 26px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(spec.fallbackLabel, canvas.width / 2, canvas.height / 2);
  }
  return canvas;
}

export function buildJjkWallArt(
  trackers: DecorTrackers,
  enableShadows: boolean,
  basePath: string,
  maxAnisotropy = 8,
): THREE.Group {
  const group = new THREE.Group();
  const wallZ = -1.304;

  const tapeMat = trackers.trackMat(
    new THREE.MeshStandardMaterial({
      color: '#D6D1C4',
      roughness: 0.9,
      metalness: 0.0,
      transparent: true,
      opacity: 0.86,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );

  // Carefully positioned beside & around the 3 clickable portfolio frames with zero overlap:
  // frame-influence: (-1.65, 1.98, 0.78×0.92), frame-slide-study: (-0.02, 1.98, 1.38×0.78), frame-elyu-travels: (1.56, 1.94, 1.32×0.78)
  const prints: WallPrintSpec[] = [
    // Crimson Jujutsu Kaisen Culling Game poster pinned on the right wall flank
    {
      id: 'jjk-poster-right',
      imageSrc: '/assets/aistudio/image_7625d917.png',
      x: 2.66,
      y: 1.84,
      width: 0.62,
      height: 0.88,
      rotZ: -0.022,
      fallbackBg: '#991B1B',
      fallbackLabel: 'JUJUTSU KAISEN',
      tapeStyle: 'top-corners',
    },
    // Full monochrome manga collage print pinned on the far-left wall flank beside frame-influence
    {
      id: 'jjk-manga-left',
      imageSrc: '/assets/aistudio/image_b961cdb3.webp',
      x: -2.56,
      y: 1.84,
      width: 0.56,
      height: 0.84,
      rotZ: 0.026,
      fallbackBg: '#18181B',
      fallbackLabel: 'MANGA PANEL',
      tapeStyle: 'top-corners',
    },
    // Cropped upper action-strip manga panel pinned below frame-elyu-travels (clear of lamp & speaker)
    {
      id: 'jjk-panel-lower-right',
      imageSrc: '/assets/aistudio/image_b961cdb3.webp',
      x: 1.18,
      y: 1.14,
      width: 0.44,
      height: 0.34,
      rotZ: 0.038,
      fallbackBg: '#18181B',
      fallbackLabel: 'PANEL 01',
      crop: [0.0, 0.0, 1.0, 0.49],
      tapeStyle: 'top-center',
    },
    // Cropped lower manga panel pinned in the gap between frame-influence and frame-slide-study
    {
      id: 'jjk-panel-mid-left',
      imageSrc: '/assets/aistudio/image_b961cdb3.webp',
      x: -0.98,
      y: 1.30,
      width: 0.36,
      height: 0.30,
      rotZ: -0.032,
      fallbackBg: '#18181B',
      fallbackLabel: 'PANEL 02',
      crop: [0.0, 0.51, 1.0, 0.49],
      tapeStyle: 'top-center',
    },
  ];

  const tapeGeoCorner = trackers.trackGeo(new THREE.PlaneGeometry(0.11, 0.028));
  const tapeGeoCenter = trackers.trackGeo(new THREE.PlaneGeometry(0.10, 0.026));

  for (const p of prints) {
    const printGroup = new THREE.Group();
    printGroup.position.set(p.x, p.y, wallZ);
    printGroup.rotation.z = p.rotZ;

    const canvas = createWallPrintFallbackCanvas(p);
    const tex = trackers.trackTex(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.max(1, maxAnisotropy);
    tex.needsUpdate = true;

    if (typeof window !== 'undefined') {
      const img = new window.Image();
      img.crossOrigin = 'anonymous';
      img.src = resolveAssetUrl(p.imageSrc, basePath);
      img.onload = () => {
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const [sx, sy, sw, sh] = p.crop ?? [0, 0, 1, 1];
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(
          img,
          img.width * sx,
          img.height * sy,
          img.width * sw,
          img.height * sh,
          0,
          0,
          canvas.width,
          canvas.height,
        );
        tex.needsUpdate = true;
      };
    }

    // Thin matte-paper print with subtle lifted paper backing
    const paperMat = trackers.trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.78,
        metalness: 0.02,
      }),
    );
    const posterMesh = new THREE.Mesh(
      trackers.trackGeo(new THREE.BoxGeometry(p.width, p.height, 0.005)),
      paperMat,
    );
    posterMesh.castShadow = enableShadows;
    posterMesh.receiveShadow = enableShadows;
    printGroup.add(posterMesh);

    // Masking tape strips holding the pinned prints onto the dark studio wall
    if (p.tapeStyle === 'top-corners') {
      const tl = new THREE.Mesh(tapeGeoCorner, tapeMat);
      tl.position.set(-p.width * 0.44, p.height * 0.46, 0.005);
      tl.rotation.z = 0.62;
      printGroup.add(tl);

      const tr = new THREE.Mesh(tapeGeoCorner, tapeMat);
      tr.position.set(p.width * 0.44, p.height * 0.46, 0.005);
      tr.rotation.z = -0.58;
      printGroup.add(tr);
    } else {
      const tc = new THREE.Mesh(tapeGeoCenter, tapeMat);
      tc.position.set(0, p.height * 0.49, 0.005);
      tc.rotation.z = 0.06;
      printGroup.add(tc);
    }

    group.add(printGroup);
  }

  return group;
}

// ============================================================================
// 4. SCATTERED STREETWEAR BRAND STICKERS (STUSSY, CDG PLAY, CHROME HEARTS, BAPE)
// ============================================================================

type KeyMode = 'none' | 'white-flood' | 'black-flood';

interface StickerDecalSpec {
  id: string;
  imageSrc: string;
  crop: [number, number, number, number]; // normalized sx, sy, sw, sh
  keyMode: KeyMode;
  position: [number, number, number];
  rotation: [number, number, number];
  width: number;
  height: number;
  fallbackLabel: string;
  fallbackBg: string;
  fallbackFg: string;
}

/**
 * Flood-fills outer background pixels from the four borders of the cropped sticker canvas
 * so die-cut white vinyl borders stay crisp while the sheet background becomes transparent.
 */
function floodRemoveBorderBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mode: KeyMode,
): void {
  if (mode === 'none') return;
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const matchesBg = (idx: number): boolean => {
    const o = idx * 4;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const a = data[o + 3];
    if (a < 20) return true;
    if (mode === 'white-flood') {
      return r > 236 && g > 236 && b > 236;
    }
    return r < 24 && g < 24 && b < 24;
  };

  const pushIfBg = (x: number, y: number) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    if (matchesBg(idx)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    pushIfBg(x, 0);
    pushIfBg(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    pushIfBg(0, y);
    pushIfBg(w - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    data[idx * 4 + 3] = 0;
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) pushIfBg(x - 1, y);
    if (x < w - 1) pushIfBg(x + 1, y);
    if (y > 0) pushIfBg(x, y - 1);
    if (y < h - 1) pushIfBg(x, y + 1);
  }

  ctx.putImageData(imgData, 0, 0);
}

function createStickerCanvas(spec: StickerDecalSpec): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Clean die-cut vinyl fallback badge while image loads
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = '#F8F8F6';
    ctx.beginPath();
    ctx.roundRect(20, 44, 216, 168, 22);
    ctx.fill();
    ctx.fillStyle = spec.fallbackBg;
    ctx.beginPath();
    ctx.roundRect(28, 52, 200, 152, 16);
    ctx.fill();
    ctx.fillStyle = spec.fallbackFg;
    ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(spec.fallbackLabel, 128, 128);
  }
  return canvas;
}

export function buildBrandStickers(
  trackers: DecorTrackers,
  basePath: string,
  maxAnisotropy = 8,
): THREE.Group {
  const group = new THREE.Group();

  // Floppy drive unit sits at (0.88, 0, 0.08), rotY = -0.14, top surface y = 0.30
  // CRT outer casing sits at monitorX = -0.18, monitorZ = -0.22:
  //   front bezel Z = -0.22 + 0.335 = 0.115
  //   left side outer casing X = -0.18 - 0.71 = -0.89
  //   right side outer casing X = -0.18 + 0.71 = 0.53
  const stickers: StickerDecalSpec[] = [
    // --- CRT FRONT BEZEL CORNERS (never overlapping 4:3 glass or sticky notes) ---
    {
      id: 'crt-bezel-stussy-script',
      imageSrc: '/assets/aistudio/image_cb244826.png',
      crop: [0.02, 0.08, 0.96, 0.84],
      keyMode: 'black-flood',
      position: [0.24, 0.215, 0.118],
      rotation: [0, 0, -0.05],
      width: 0.155,
      height: 0.115,
      fallbackLabel: 'STUSSY',
      fallbackBg: '#111113',
      fallbackFg: '#FAFAFA',
    },
    {
      id: 'crt-bezel-cdg-red-heart',
      imageSrc: '/assets/aistudio/image_413e30d8.png',
      crop: [0.01, 0.24, 0.31, 0.26],
      keyMode: 'white-flood',
      position: [-0.785, 1.18, 0.118],
      rotation: [0, 0, 0.11],
      width: 0.088,
      height: 0.088,
      fallbackLabel: 'PLAY',
      fallbackBg: '#E11D48',
      fallbackFg: '#FAFAFA',
    },

    // --- CRT SIDE CASING FLANKS ---
    {
      id: 'crt-side-chrome-hearts-cross',
      imageSrc: '/assets/aistudio/image_74fc48fc.png',
      crop: [0.20, 0.01, 0.26, 0.30],
      keyMode: 'white-flood',
      position: [-0.896, 0.88, -0.02],
      rotation: [0, -Math.PI / 2, 0.08],
      width: 0.16,
      height: 0.20,
      fallbackLabel: 'CH+',
      fallbackBg: '#18181B',
      fallbackFg: '#D4D4D8',
    },
    {
      id: 'crt-side-bape-sta',
      imageSrc: '/assets/aistudio/image_a37c52c1.png',
      crop: [0.14, 0.32, 0.27, 0.17],
      keyMode: 'white-flood',
      position: [0.536, 0.88, -0.02],
      rotation: [0, Math.PI / 2, -0.06],
      width: 0.20,
      height: 0.12,
      fallbackLabel: 'BAPE',
      fallbackBg: '#1E3A8A',
      fallbackFg: '#EF4444',
    },

    // --- FLOPPY DISK DRIVE TOP LID ---
    {
      id: 'drive-top-stussy-dice',
      imageSrc: '/assets/aistudio/image_21668a60.png',
      crop: [0.09, 0.09, 0.82, 0.82],
      keyMode: 'none',
      position: [0.96, 0.304, 0.05],
      rotation: [-Math.PI / 2, 0, -0.22],
      width: 0.185,
      height: 0.185,
      fallbackLabel: 'STUSSY',
      fallbackBg: '#F4F4F0',
      fallbackFg: '#111113',
    },
    {
      id: 'drive-top-cdg-black-heart',
      imageSrc: '/assets/aistudio/image_413e30d8.png',
      crop: [0.68, 0.24, 0.31, 0.26],
      keyMode: 'white-flood',
      position: [0.74, 0.304, 0.16],
      rotation: [-Math.PI / 2, 0, 0.18],
      width: 0.10,
      height: 0.10,
      fallbackLabel: 'PLAY',
      fallbackBg: '#111113',
      fallbackFg: '#FAFAFA',
    },

    // --- WOODEN DESK CORNERS (FLAT ON WALNUT SURFACE) ---
    {
      id: 'desk-front-left-chrome-horseshoe',
      imageSrc: '/assets/aistudio/image_74fc48fc.png',
      crop: [0.03, 0.25, 0.26, 0.26],
      keyMode: 'white-flood',
      position: [-2.26, 0.004, 0.94],
      rotation: [-Math.PI / 2, 0, 0.24],
      width: 0.20,
      height: 0.20,
      fallbackLabel: 'CH',
      fallbackBg: '#111113',
      fallbackFg: '#D4D4D8',
    },
    {
      id: 'desk-mid-left-bape-camo',
      imageSrc: '/assets/aistudio/image_a37c52c1.png',
      crop: [0.42, 0.32, 0.23, 0.17],
      keyMode: 'white-flood',
      position: [-2.24, 0.004, 0.36],
      rotation: [-Math.PI / 2, 0, -0.19],
      width: 0.21,
      height: 0.15,
      fallbackLabel: 'APE',
      fallbackBg: '#4D5D3B',
      fallbackFg: '#FAFAFA',
    },
    {
      id: 'desk-front-right-bape-milo',
      imageSrc: '/assets/aistudio/image_a37c52c1.png',
      crop: [0.18, 0.49, 0.18, 0.19],
      keyMode: 'white-flood',
      position: [2.16, 0.004, 0.88],
      rotation: [-Math.PI / 2, 0, -0.16],
      width: 0.17,
      height: 0.19,
      fallbackLabel: 'MILO',
      fallbackBg: '#B45309',
      fallbackFg: '#FEF3C7',
    },
    {
      id: 'desk-front-right-cdg-striped',
      imageSrc: '/assets/aistudio/image_413e30d8.png',
      crop: [0.68, 0.51, 0.31, 0.26],
      keyMode: 'white-flood',
      position: [1.56, 0.004, 1.02],
      rotation: [-Math.PI / 2, 0, 0.28],
      width: 0.14,
      height: 0.14,
      fallbackLabel: 'PLAY',
      fallbackBg: '#18181B',
      fallbackFg: '#FAFAFA',
    },
    {
      id: 'desk-back-right-stussy-script',
      imageSrc: '/assets/aistudio/image_cb244826.png',
      crop: [0.02, 0.08, 0.96, 0.84],
      keyMode: 'black-flood',
      position: [1.56, 0.004, -0.46],
      rotation: [-Math.PI / 2, 0, -0.26],
      width: 0.22,
      height: 0.17,
      fallbackLabel: 'STUSSY',
      fallbackBg: '#111113',
      fallbackFg: '#FAFAFA',
    },
  ];

  // Cache loaded HTMLImageElements so shared sticker sheets only download once
  const imageCache = new Map<string, Promise<HTMLImageElement>>();
  const loadSheetImage = (src: string): Promise<HTMLImageElement> => {
    const resolved = resolveAssetUrl(src, basePath);
    const existing = imageCache.get(resolved);
    if (existing) return existing;
    const p = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new window.Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = resolved;
    });
    imageCache.set(resolved, p);
    return p;
  };

  for (const s of stickers) {
    const canvas = createStickerCanvas(s);
    const tex = trackers.trackTex(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.max(1, maxAnisotropy);
    tex.needsUpdate = true;

    if (typeof window !== 'undefined') {
      void loadSheetImage(s.imageSrc)
        .then((img) => {
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          const [sx, sy, sw, sh] = s.crop;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(
            img,
            img.width * sx,
            img.height * sy,
            img.width * sw,
            img.height * sh,
            8,
            8,
            canvas.width - 16,
            canvas.height - 16,
          );
          floodRemoveBorderBackground(ctx, canvas.width, canvas.height, s.keyMode);
          tex.needsUpdate = true;
        })
        .catch(() => {
          // Keep crisp die-cut fallback badge quietly if offline
        });
    }

    const stickerMat = trackers.trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.15,
        roughness: 0.44,
        metalness: 0.05,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );

    const mesh = new THREE.Mesh(
      trackers.trackGeo(new THREE.PlaneGeometry(s.width, s.height)),
      stickerMat,
    );
    mesh.position.set(s.position[0], s.position[1], s.position[2]);
    mesh.rotation.set(s.rotation[0], s.rotation[1], s.rotation[2]);
    group.add(mesh);
  }

  return group;
}
