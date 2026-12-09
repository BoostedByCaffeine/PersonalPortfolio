'use client';

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  ARCHIVAL_PAPER_STOCKS,
  PRINT_FEED_DURATION_MS,
  PRINTER_DPR_CAP,
  computePrinterStepperPose,
  type PaperStockId,
  type PrintSequenceStage,
  type ViewportRectLike,
} from '../lib/notePrinter';
import {
  formatEditorialNoteDate,
  type VisitorNoteRole,
} from '../lib/notesValidation';
import {
  WORKBENCH_ACTIVITY_EVENT,
  type WorkbenchActivityDetail,
} from '../lib/telemetry';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';

export interface WorkbenchPrinter3DHandle {
  /** Projects the live 3D paper slip's exposed bounds into exact viewport CSS coordinates for FLIP handoff */
  getPaperExitViewportRect: () => ViewportRectLike | null;
}

export interface WorkbenchPrinter3DProps {
  authorName: string;
  role: VisitorNoteRole;
  message: string;
  paperStock: PaperStockId;
  printStage: PrintSequenceStage;
  /** Optional frozen snapshot shown on the 3D slip during active printing/feeding */
  printingSnapshot?: {
    authorName: string;
    role: VisitorNoteRole;
    message: string;
    paperStock: PaperStockId;
  } | null;
}

const SLIP_WIDTH = 0.94;
const SLIP_SEGMENTS_Y = 10;
const SLOT_THROAT_Y = 0.255;
const SLOT_THROAT_Z = -0.1;
const SLIP_IDLE_EXPOSED_H = 0.34;
const SLIP_FEED_MAX_EXPOSED_H = 0.86;
const SLIP_HIDDEN_EXPOSED_H = 0.04;

function readDocumentDarkTheme(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.classList.contains('dark');
}

/**
 * Procedural 14-tooth serrated metallic tear bar geometry (40 triangles total):
 * thin mounting spine (12 tris) + 14 crisp double-sided triangular sawtooth teeth (28 tris).
 */
function buildSerratedTearBarGeometry(width = 1.06, teeth = 14): THREE.BufferGeometry {
  const positions: number[] = [];
  const toothW = width / teeth;
  const startX = -width / 2;
  const baseY = 0;
  const tipY = 0.036;
  const zFront = 0.008;
  const zBack = -0.008;

  const pushTri = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
  };

  for (let i = 0; i < teeth; i++) {
    const x0 = startX + i * toothW;
    const x1 = x0 + toothW;
    const xMid = (x0 + x1) * 0.5;
    // Front tooth face (+Z)
    pushTri(x0, baseY, zFront, x1, baseY, zFront, xMid, tipY, 0);
    // Back tooth face (-Z)
    pushTri(x1, baseY, zBack, x0, baseY, zBack, xMid, tipY, 0);
  }

  // Thin spine bar beneath the teeth (12 tris)
  const spineH = 0.022;
  const y0 = baseY - spineH;
  const y1 = baseY;
  const xL = -width / 2;
  const xR = width / 2;
  const pushQuad = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
    dx: number,
    dy: number,
    dz: number,
  ) => {
    pushTri(ax, ay, az, bx, by, bz, cx, cy, cz);
    pushTri(ax, ay, az, cx, cy, cz, dx, dy, dz);
  };
  // +Z, -Z, +Y, -Y, -X, +X
  pushQuad(xL, y0, zFront, xR, y0, zFront, xR, y1, zFront, xL, y1, zFront);
  pushQuad(xR, y0, zBack, xL, y0, zBack, xL, y1, zBack, xR, y1, zBack);
  pushQuad(xL, y1, zFront, xR, y1, zFront, xR, y1, zBack, xL, y1, zBack);
  pushQuad(xL, y0, zBack, xR, y0, zBack, xR, y0, zFront, xL, y0, zFront);
  pushQuad(xL, y0, zBack, xL, y0, zFront, xL, y1, zFront, xL, y1, zBack);
  pushQuad(xR, y0, zFront, xR, y0, zBack, xR, y1, zBack, xR, y1, zFront);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an embossed monochrome brushed-platinum studio nameplate CanvasTexture.
 */
function createStudioBadgeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#202026';
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = 'rgba(228, 228, 231, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, 248, 56);
    ctx.fillStyle = '#E4E4E7';
    ctx.font = 'bold 20px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('AV // PRN-07', 16, 33);
    ctx.fillStyle = '#A1A1AA';
    ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'right';
    ctx.fillText('DISPATCH', 238, 33);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 62);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.34)');
    grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.12)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const testLine = current ? `${current} ${word}` : word;
    if (ctx.measureText(testLine).width <= maxWidth) {
      current = testLine;
    } else if (!current) {
      // Break overly long unspaced token cleanly
      let slice = word;
      while (slice.length > 1 && ctx.measureText(`${slice}…`).width > maxWidth) {
        slice = slice.slice(0, -1);
      }
      lines.push(`${slice}…`);
      if (lines.length >= maxLines) return lines;
      current = '';
    } else {
      lines.push(current);
      if (lines.length >= maxLines) return lines;
      current = word;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

/**
 * Draws the live visitor note preview onto the 3D paper slip's offscreen 2D canvas.
 */
function drawPaperSlipCanvas(
  canvas: HTMLCanvasElement,
  params: {
    authorName: string;
    role: VisitorNoteRole;
    message: string;
    paperStock: PaperStockId;
    isPrinting: boolean;
  },
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  const stock = ARCHIVAL_PAPER_STOCKS[params.paperStock];

  // Paper stock fill
  ctx.fillStyle = stock.bgHex;
  ctx.fillRect(0, 0, W, H);

  // Subtle deterministic archival paper grain dots (zero external assets)
  ctx.fillStyle = stock.isDarkStock
    ? 'rgba(255, 255, 255, 0.032)'
    : 'rgba(24, 24, 27, 0.032)';
  let seed = 41807;
  for (let i = 0; i < 160; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const gx = (seed >>> 16) % W;
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const gy = (seed >>> 16) % H;
    ctx.fillRect(gx, gy, 2, 2);
  }

  // Crisp inner archival perimeter hairline
  ctx.strokeStyle = stock.ruleHex;
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, W - 36, H - 36);

  // Top perforation marks & dispatch serial
  ctx.fillStyle = stock.mutedInkHex;
  ctx.font = '600 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('AV // DISPATCH SLIP', 36, 36);

  ctx.textAlign = 'right';
  ctx.fillText(formatEditorialNoteDate(new Date().toISOString()), W - 36, 36);

  // Rubber-stamp role box
  const roleLabel = params.role.toUpperCase();
  ctx.font = 'bold 20px ui-monospace, SFMono-Regular, Menlo, monospace';
  const roleWidth = ctx.measureText(roleLabel).width + 28;
  ctx.strokeStyle = stock.stampInkHex;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(36, 76, roleWidth, 38);
  ctx.fillStyle = stock.stampInkHex;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(roleLabel, 50, 96);

  // Author name
  const displayAuthor = params.authorName.trim() || 'YOUR NAME';
  ctx.fillStyle = params.authorName.trim() ? stock.inkHex : stock.mutedInkHex;
  ctx.font = 'bold 28px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(displayAuthor.toUpperCase().slice(0, 24), 36, 136, W - 72);

  // Hairline divider
  ctx.fillStyle = stock.ruleHex;
  ctx.fillRect(36, 180, W - 72, 2);

  // Live wrapped message body
  const hasMessage = params.message.trim().length > 0;
  ctx.fillStyle = hasMessage ? stock.inkHex : stock.mutedInkHex;
  ctx.font = hasMessage
    ? '500 26px system-ui, -apple-system, sans-serif'
    : 'italic 24px Georgia, serif';
  const previewText = hasMessage
    ? params.message
    : 'Type a quick note on the dispatch pad — live preview prints here.';
  const lines = wrapCanvasLines(ctx, previewText, W - 72, 6);
  lines.forEach((line, idx) => {
    ctx.fillText(line, 36, 206 + idx * 38);
  });

  // Footer stock metadata bar
  ctx.fillStyle = stock.ruleHex;
  ctx.fillRect(36, H - 84, W - 72, 2);
  ctx.fillStyle = stock.mutedInkHex;
  ctx.font = '600 17px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `STOCK: ${stock.label.toUpperCase()} · ${params.isPrinting ? 'FEEDING' : 'READY'}`,
    36,
    H - 54,
  );
  ctx.textAlign = 'right';
  ctx.fillText('UNIT 07', W - 36, H - 54);
}

/**
 * Updates the 10-segment paper slip geometry in place (zero per-frame GC allocation)
 * so the bottom always stays tucked inside the top slot while the exposed top arcs
 * forward gently over the serrated platinum tear bar.
 */
function updatePaperSlipRibbonGeometry(
  geometry: THREE.PlaneGeometry,
  exposedHeight: number,
  curlAmount: number,
): void {
  const posAttr = geometry.attributes.position as THREE.BufferAttribute;
  const uvAttr = geometry.attributes.uv as THREE.BufferAttribute;
  const safeH = Math.max(0.02, exposedHeight);
  const exposedFraction = Math.min(1, safeH / SLIP_FEED_MAX_EXPOSED_H);

  // PlaneGeometry(w, h, 1, SLIP_SEGMENTS_Y) lays out (SLIP_SEGMENTS_Y + 1) rows x 2 cols,
  // row 0 at top -> row SLIP_SEGMENTS_Y at bottom.
  for (let row = 0; row <= SLIP_SEGMENTS_Y; row++) {
    const fracFromTop = row / SLIP_SEGMENTS_Y; // 0 = top edge, 1 = slot throat
    const fracFromSlot = 1 - fracFromTop; // 0 = slot throat, 1 = top edge
    const y = SLOT_THROAT_Y - 0.02 + fracFromSlot * safeH;
    // Natural forward paper curl above the serrated tear bar
    const z =
      SLOT_THROAT_Z +
      Math.pow(fracFromSlot, 1.85) * curlAmount * (0.35 + exposedFraction * 0.65);
    // Progressive UV reveal from top (v=1) downward so text feeds out line-by-line
    const v = 1 - fracFromTop * exposedFraction;

    for (let col = 0; col < 2; col++) {
      const idx = row * 2 + col;
      posAttr.setY(idx, y);
      posAttr.setZ(idx, z);
      uvAttr.setY(idx, v);
    }
  }
  posAttr.needsUpdate = true;
  uvAttr.needsUpdate = true;
  geometry.computeVertexNormals();
}

interface PrinterSceneHandle {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  printerRoot: THREE.Group;
  chassisMat: THREE.MeshStandardMaterial;
  deckMat: THREE.MeshStandardMaterial;
  platinumMat: THREE.MeshStandardMaterial;
  rollerMesh: THREE.Mesh;
  ledMat: THREE.MeshStandardMaterial;
  paperSlipGeo: THREE.PlaneGeometry;
  paperSlipMesh: THREE.Mesh;
  paperCanvas: HTMLCanvasElement;
  paperTexture: THREE.CanvasTexture;
  contactShadowMat: THREE.MeshBasicMaterial;
  hemiLight: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  textures: THREE.Texture[];
  dispose: () => void;
}

function createPrinterScene(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
): PrinterSceneHandle | null {
  let renderer: THREE.WebGLRenderer | null = null;
  for (const antialias of [true, false]) {
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias,
        powerPreference: antialias ? 'default' : 'low-power',
        failIfMajorPerformanceCaveat: false,
      });
      break;
    } catch {
      renderer = null;
    }
  }
  if (!renderer) return null;

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = false;
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(
    Math.min(
      typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
      PRINTER_DPR_CAP,
    ),
  );
  renderer.setSize(Math.max(width, 160), Math.max(height, 140), false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    32,
    Math.max(width, 160) / Math.max(height, 140),
    0.1,
    20,
  );
  camera.position.set(0.0, 1.38, 2.75);
  camera.lookAt(0, 0.32, -0.02);

  const hemiLight = new THREE.HemisphereLight('#FFFFFF', '#52525B', 1.35);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#FFFBF2', 2.05);
  keyLight.position.set(2.2, 3.4, 2.6);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#E2E8F0', 1.55);
  rimLight.position.set(-2.6, 2.0, -1.6);
  scene.add(rimLight);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const printerRoot = new THREE.Group();
  scene.add(printerRoot);

  // Calibrated monochrome hardware materials
  const chassisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#18181D',
      roughness: 0.42,
      metalness: 0.3,
    }),
  );
  const deckMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#111115',
      roughness: 0.56,
      metalness: 0.24,
    }),
  );
  const platinumMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#D4D4DC',
      roughness: 0.26,
      metalness: 0.82,
    }),
  );
  const slotCavityMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#050507' }),
  );
  const rollerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#27272E',
      roughness: 0.86,
      metalness: 0.08,
    }),
  );

  // 1. Contact shadow plane (2 tris)
  const shadowTex = trackTex(createContactShadowTexture());
  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    }),
  );
  const contactShadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.88, 1.3)),
    contactShadowMat,
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, -0.295, 0);
  printerRoot.add(contactShadow);

  // 2. Lower rubber plinth base (12 tris)
  const plinth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.42, 0.06, 0.94)),
    deckMat,
  );
  plinth.position.set(0, -0.26, 0);
  printerRoot.add(plinth);

  // 3. Matte obsidian anodized main chassis (108 tris, segments=1 chamfer)
  const chassis = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(1.56, 0.52, 1.04, 1, 0.045)),
    chassisMat,
  );
  chassis.position.set(0, 0.01, 0);
  printerRoot.add(chassis);

  // 4. Angled front control deck fascia (12 tris)
  const deck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.44, 0.18, 0.34)),
    deckMat,
  );
  deck.position.set(0, -0.02, 0.395);
  deck.rotation.x = 0.28;
  printerRoot.add(deck);

  // 5. Brushed platinum top paper-exit slot surround (4 rails = 48 tris) + cavity (2 tris)
  const slotFrameGroup = new THREE.Group();
  slotFrameGroup.position.set(0, 0.275, SLOT_THROAT_Z);
  printerRoot.add(slotFrameGroup);

  const railBack = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.16, 0.026, 0.045)),
    platinumMat,
  );
  railBack.position.set(0, 0, -0.08);
  slotFrameGroup.add(railBack);

  const railFront = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.16, 0.026, 0.045)),
    platinumMat,
  );
  railFront.position.set(0, 0, 0.08);
  slotFrameGroup.add(railFront);

  const railLeft = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.055, 0.026, 0.14)),
    platinumMat,
  );
  railLeft.position.set(-0.555, 0, 0);
  slotFrameGroup.add(railLeft);

  const railRight = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.055, 0.026, 0.14)),
    platinumMat,
  );
  railRight.position.set(0.555, 0, 0);
  slotFrameGroup.add(railRight);

  const slotCavity = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.06, 0.12)),
    slotCavityMat,
  );
  slotCavity.rotation.x = -Math.PI / 2;
  slotCavity.position.set(0, -0.004, 0);
  slotFrameGroup.add(slotCavity);

  // 6. Serrated platinum tear bar (40 tris) mounted along the front exit lip
  const tearBar = new THREE.Mesh(
    trackGeo(buildSerratedTearBarGeometry(1.06, 14)),
    platinumMat,
  );
  tearBar.position.set(0, 0.014, 0.068);
  tearBar.rotation.x = 0.24;
  slotFrameGroup.add(tearBar);

  // 7. Internal rubber platen feed roller (24 tris)
  const rollerMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 1.02, 12, 1, true)),
    rollerMat,
  );
  rollerMesh.rotation.z = Math.PI / 2;
  rollerMesh.position.set(0, -0.038, -0.032);
  slotFrameGroup.add(rollerMesh);

  // 8. Embossed studio badge plate (12 tris)
  const badgeTex = trackTex(createStudioBadgeTexture());
  const badgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: badgeTex,
      roughness: 0.36,
      metalness: 0.55,
    }),
  );
  const badge = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.42, 0.078, 0.018)),
    badgeMat,
  );
  badge.position.set(-0.44, 0.015, 0.545);
  badge.rotation.x = 0.28;
  printerRoot.add(badge);

  // 9. Tactile rectangular manual-feed key (12 tris)
  const feedKey = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.11, 0.032, 0.062)),
    platinumMat,
  );
  feedKey.position.set(0.36, 0.015, 0.55);
  feedKey.rotation.x = 0.28;
  printerRoot.add(feedKey);

  // 10. Recessed front status LED bezel (40 tris) + emissive core (10 tris)
  const ledBezel = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.014, 10)),
    platinumMat,
  );
  ledBezel.position.set(0.55, 0.015, 0.548);
  ledBezel.rotation.x = Math.PI / 2 + 0.28;
  printerRoot.add(ledBezel);

  const ledMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFBEB',
      emissive: new THREE.Color('#FDE68A'),
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.0,
    }),
  );
  const ledCore = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.022, 10)),
    ledMat,
  );
  ledCore.position.set(0.55, 0.018, 0.556);
  ledCore.rotation.x = 0.28;
  printerRoot.add(ledCore);

  // 11. Live 3D archival paper slip mesh (20 tris, 1x10 ribbon)
  const paperCanvas = document.createElement('canvas');
  paperCanvas.width = 512;
  paperCanvas.height = 640;
  const paperTexture = trackTex(new THREE.CanvasTexture(paperCanvas));
  paperTexture.colorSpace = THREE.SRGBColorSpace;
  paperTexture.generateMipmaps = true;
  paperTexture.minFilter = THREE.LinearMipmapLinearFilter;
  paperTexture.magFilter = THREE.LinearFilter;
  paperTexture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());

  const paperSlipGeo = trackGeo(
    new THREE.PlaneGeometry(SLIP_WIDTH, SLIP_FEED_MAX_EXPOSED_H, 1, SLIP_SEGMENTS_Y),
  );
  updatePaperSlipRibbonGeometry(paperSlipGeo, SLIP_IDLE_EXPOSED_H, 0.09);

  const paperSlipMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: paperTexture,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );
  const paperSlipMesh = new THREE.Mesh(paperSlipGeo, paperSlipMat);
  printerRoot.add(paperSlipMesh);

  return {
    renderer,
    scene,
    camera,
    printerRoot,
    chassisMat,
    deckMat,
    platinumMat,
    rollerMesh,
    ledMat,
    paperSlipGeo,
    paperSlipMesh,
    paperCanvas,
    paperTexture,
    contactShadowMat,
    hemiLight,
    keyLight,
    rimLight,
    geometries,
    materials,
    textures,
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
      renderer.dispose();
    },
  };
}

function applyThemeToPrinter(handle: PrinterSceneHandle, isDark: boolean): void {
  if (isDark) {
    handle.chassisMat.color.set('#18181D');
    handle.chassisMat.roughness = 0.4;
    handle.chassisMat.metalness = 0.34;
    handle.deckMat.color.set('#111115');
    handle.platinumMat.color.set('#D8D8E2');
    handle.contactShadowMat.opacity = 0.8;
    handle.hemiLight.color.set('#FFFFFF');
    handle.hemiLight.groundColor.set('#27272A');
    handle.hemiLight.intensity = 1.3;
    handle.keyLight.intensity = 2.25;
    handle.rimLight.intensity = 1.7;
  } else {
    handle.chassisMat.color.set('#222228');
    handle.chassisMat.roughness = 0.38;
    handle.chassisMat.metalness = 0.28;
    handle.deckMat.color.set('#16161B');
    handle.platinumMat.color.set('#CFCFD8');
    handle.contactShadowMat.opacity = 0.42;
    handle.hemiLight.color.set('#FFFFFF');
    handle.hemiLight.groundColor.set('#DDDAD2');
    handle.hemiLight.intensity = 1.5;
    handle.keyLight.intensity = 2.0;
    handle.rimLight.intensity = 1.45;
  }
}

const _projCorner = new THREE.Vector3();

/**
 * Dedicated ultra-lightweight (< 450 triangles, 1.5x DPR cap, zero .glb files)
 * procedural Three.js Studio Dispatch Printer docked beside/above the note composer.
 * Pauses automatically via IntersectionObserver and sleeps when idle, waking cleanly
 * on hover, live typing/stock edits, theme changes, or active printing.
 */
const WorkbenchPrinter3D = forwardRef<
  WorkbenchPrinter3DHandle,
  WorkbenchPrinter3DProps
>(function WorkbenchPrinter3D(
  { authorName, role, message, paperStock, printStage, printingSnapshot },
  ref,
) {
  const prefersReducedMotion = useSafeReducedMotion();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fallbackSlipRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<PrinterSceneHandle | null>(null);

  const [webglFailed, setWebglFailed] = useState(false);

  const visibleRef = useRef(false);
  const mobileArcadeActiveRef = useRef(false);
  const reducedMotionRef = useRef(prefersReducedMotion);
  const stageRef = useRef<PrintSequenceStage>(printStage);
  const stageStartMsRef = useRef(0);
  const awakeUntilRef = useRef(0);
  const rafIdRef = useRef<number | null>(null);
  const hoverTargetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const hoverCurrentRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const hoverActiveRef = useRef(false);
  const lastExposedHeightRef = useRef(SLIP_IDLE_EXPOSED_H);
  const typingPulseRef = useRef(0);
  const scheduleRenderRef = useRef<((wakeMs?: number) => void) | null>(null);

  const activePreview =
    printStage !== 'idle' && printingSnapshot
      ? printingSnapshot
      : { authorName, role, message, paperStock };
  const activeStockMeta = ARCHIVAL_PAPER_STOCKS[activePreview.paperStock];

  useImperativeHandle(
    ref,
    () => ({
      getPaperExitViewportRect(): ViewportRectLike | null {
        const handle = sceneRef.current;
        const canvas = canvasRef.current;
        if (handle && canvas) {
          const canvasRect = canvas.getBoundingClientRect();
          if (canvasRect.width > 0 && canvasRect.height > 0) {
            handle.printerRoot.updateMatrixWorld(true);
            handle.paperSlipMesh.updateMatrixWorld(true);
            handle.camera.updateMatrixWorld(true);

            const exposedH = Math.max(
              SLIP_IDLE_EXPOSED_H,
              lastExposedHeightRef.current,
            );
            const halfW = SLIP_WIDTH * 0.5;
            const localCorners: ReadonlyArray<[number, number, number]> = [
              [-halfW, SLOT_THROAT_Y + exposedH, SLOT_THROAT_Z + 0.08],
              [halfW, SLOT_THROAT_Y + exposedH, SLOT_THROAT_Z + 0.08],
              [-halfW, SLOT_THROAT_Y, SLOT_THROAT_Z],
              [halfW, SLOT_THROAT_Y, SLOT_THROAT_Z],
            ];

            let minX = Infinity;
            let maxX = -Infinity;
            let minY = Infinity;
            let maxY = -Infinity;

            for (const [cx, cy, cz] of localCorners) {
              _projCorner
                .set(cx, cy, cz)
                .applyMatrix4(handle.paperSlipMesh.matrixWorld)
                .project(handle.camera);
              const vx = canvasRect.left + (_projCorner.x * 0.5 + 0.5) * canvasRect.width;
              const vy = canvasRect.top + (-_projCorner.y * 0.5 + 0.5) * canvasRect.height;
              if (vx < minX) minX = vx;
              if (vx > maxX) maxX = vx;
              if (vy < minY) minY = vy;
              if (vy > maxY) maxY = vy;
            }

            const width = Math.max(80, maxX - minX);
            const height = Math.max(60, maxY - minY);
            if (Number.isFinite(minX) && Number.isFinite(minY)) {
              return { left: minX, top: minY, width, height };
            }
          }
        }

        // Fallback rect when WebGL is disabled
        const fallbackEl = fallbackSlipRef.current ?? containerRef.current;
        if (!fallbackEl) return null;
        const rect = fallbackEl.getBoundingClientRect();
        return {
          left: rect.left,
          top: rect.top,
          width: Math.max(rect.width, 120),
          height: Math.max(rect.height, 80),
        };
      },
    }),
    [],
  );

  useEffect(() => {
    reducedMotionRef.current = prefersReducedMotion;
  }, [prefersReducedMotion]);

  // Mount Three.js scene once, obey IntersectionObserver + idle sleep, dispose completely on unmount
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const handle = createPrinterScene(
      canvas,
      container.clientWidth || 280,
      container.clientHeight || 220,
    );
    if (!handle) {
      queueMicrotask(() => setWebglFailed(true));
      return;
    }

    sceneRef.current = handle;
    applyThemeToPrinter(handle, readDocumentDarkTheme());
    drawPaperSlipCanvas(handle.paperCanvas, {
      authorName,
      role,
      message,
      paperStock,
      isPrinting: printStage === 'feeding',
    });
    handle.paperTexture.needsUpdate = true;

    const stopLoop = () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };

    const isAllowedToRender = () =>
      visibleRef.current &&
      !document.hidden &&
      !mobileArcadeActiveRef.current;

    const renderFrame = (now: number) => {
      rafIdRef.current = null;
      if (!sceneRef.current || !isAllowedToRender()) return;

      const stage = stageRef.current;
      const reduced = reducedMotionRef.current;
      let keepAnimating = false;

      // Smooth subtle hover parallax tilt (snaps to neutral under reduced motion)
      const targetRotY = reduced ? 0 : hoverTargetRef.current.x * 0.14;
      const targetRotX = reduced ? 0 : hoverTargetRef.current.y * 0.07;
      if (reduced) {
        hoverCurrentRef.current.x = 0;
        hoverCurrentRef.current.y = 0;
      } else {
        hoverCurrentRef.current.x += (targetRotY - hoverCurrentRef.current.x) * 0.12;
        hoverCurrentRef.current.y += (targetRotX - hoverCurrentRef.current.y) * 0.12;
        if (
          Math.abs(targetRotY - hoverCurrentRef.current.x) > 0.001 ||
          Math.abs(targetRotX - hoverCurrentRef.current.y) > 0.001
        ) {
          keepAnimating = true;
        }
      }

      // Decay subtle typing paper nudge
      if (typingPulseRef.current > 0.002 && !reduced) {
        typingPulseRef.current *= 0.84;
        keepAnimating = true;
      } else {
        typingPulseRef.current = 0;
      }

      if (stage === 'feeding') {
        const elapsed = Math.max(0, now - stageStartMsRef.current);
        const progress = Math.min(1, elapsed / PRINT_FEED_DURATION_MS);
        const stepper = computePrinterStepperPose(progress);

        const exposedH =
          SLIP_IDLE_EXPOSED_H +
          (SLIP_FEED_MAX_EXPOSED_H - SLIP_IDLE_EXPOSED_H) * stepper.feedRatio;
        lastExposedHeightRef.current = exposedH;
        updatePaperSlipRibbonGeometry(
          handle.paperSlipGeo,
          exposedH,
          0.11 + stepper.feedRatio * 0.09,
        );
        handle.paperSlipMesh.visible = true;

        handle.printerRoot.position.set(
          reduced ? 0 : stepper.jitterX,
          reduced ? 0 : stepper.jitterY,
          0,
        );
        handle.printerRoot.rotation.set(
          hoverCurrentRef.current.y,
          hoverCurrentRef.current.x,
          0,
        );
        handle.rollerMesh.rotation.x = stepper.feedRatio * Math.PI * 5;

        // PRINTING status LED rapid pulse
        handle.ledMat.emissive.set('#FAFAFA');
        handle.ledMat.emissiveIntensity = 0.4 + stepper.ledPulse * 2.6;
        keepAnimating = progress < 1;
      } else if (stage === 'flying') {
        // Slip has torn free into DOM FLIP clone; keep throat retracted cleanly
        lastExposedHeightRef.current = SLIP_HIDDEN_EXPOSED_H;
        updatePaperSlipRibbonGeometry(
          handle.paperSlipGeo,
          SLIP_HIDDEN_EXPOSED_H,
          0.02,
        );
        handle.paperSlipMesh.visible = false;
        handle.printerRoot.position.set(0, 0, 0);
        handle.printerRoot.rotation.set(
          hoverCurrentRef.current.y,
          hoverCurrentRef.current.x,
          0,
        );
        handle.ledMat.emissive.set('#FDE68A');
        handle.ledMat.emissiveIntensity = 1.6;
      } else {
        // READY standby (gentle live preview slip peeking cleanly from platinum slot)
        const exposedH = SLIP_IDLE_EXPOSED_H + typingPulseRef.current * 0.035;
        lastExposedHeightRef.current = exposedH;
        updatePaperSlipRibbonGeometry(handle.paperSlipGeo, exposedH, 0.095);
        handle.paperSlipMesh.visible = true;
        handle.printerRoot.position.set(0, 0, 0);
        handle.printerRoot.rotation.set(
          hoverCurrentRef.current.y,
          hoverCurrentRef.current.x,
          0,
        );
        handle.ledMat.emissive.set('#FDE68A');
        handle.ledMat.emissiveIntensity = 1.35;
      }

      handle.renderer.render(handle.scene, handle.camera);

      if (
        keepAnimating ||
        hoverActiveRef.current ||
        now < awakeUntilRef.current
      ) {
        rafIdRef.current = requestAnimationFrame(renderFrame);
      }
    };

    const wakePrinter = (wakeMs = 260) => {
      const targetUntil = performance.now() + wakeMs;
      if (targetUntil > awakeUntilRef.current) {
        awakeUntilRef.current = targetUntil;
      }
      if (!isAllowedToRender()) return;
      if (rafIdRef.current === null) {
        rafIdRef.current = requestAnimationFrame(renderFrame);
      }
    };
    scheduleRenderRef.current = wakePrinter;

    // IntersectionObserver pauses loop whenever Section 07 is outside the viewport
    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const isIntersecting = Boolean(entries[0]?.isIntersecting);
        visibleRef.current = isIntersecting;
        if (isIntersecting) {
          wakePrinter(200);
        } else {
          stopLoop();
        }
      },
      { threshold: 0.02 },
    );
    intersectionObserver.observe(container);

    // ResizeObserver maintains crisp aspect ratio with DPR <= 1.5
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || !sceneRef.current) return;
      const w = Math.max(Math.round(entry.contentRect.width), 160);
      const h = Math.max(Math.round(entry.contentRect.height), 140);
      handle.camera.aspect = w / h;
      handle.camera.updateProjectionMatrix();
      handle.renderer.setPixelRatio(
        Math.min(window.devicePixelRatio || 1, PRINTER_DPR_CAP),
      );
      handle.renderer.setSize(w, h, false);
      wakePrinter(120);
    });
    resizeObserver.observe(container);

    // Sync lighting mood cleanly when visitor flips dark/light mode
    let lastDark = readDocumentDarkTheme();
    const themeObserver = new MutationObserver(() => {
      const nextDark = readDocumentDarkTheme();
      if (nextDark !== lastDark) {
        lastDark = nextDark;
        applyThemeToPrinter(handle, nextDark);
        wakePrinter(140);
      }
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    const handleVisibility = () => {
      if (document.hidden) {
        stopLoop();
      } else if (visibleRef.current) {
        wakePrinter(160);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    const handleWorkbenchActivity = (event: Event) => {
      const detail = (event as CustomEvent<WorkbenchActivityDetail>).detail;
      const paused = Boolean(detail?.playing && detail?.mobile);
      mobileArcadeActiveRef.current = paused;
      if (paused) {
        stopLoop();
      } else if (visibleRef.current) {
        wakePrinter(160);
      }
    };
    window.addEventListener(WORKBENCH_ACTIVITY_EVENT, handleWorkbenchActivity);

    // Initial synchronous draw so printer never flashes blank
    handle.renderer.render(handle.scene, handle.camera);

    return () => {
      scheduleRenderRef.current = null;
      stopLoop();
      window.removeEventListener(
        WORKBENCH_ACTIVITY_EVENT,
        handleWorkbenchActivity,
      );
      document.removeEventListener('visibilitychange', handleVisibility);
      themeObserver.disconnect();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      handle.dispose();
      sceneRef.current = null;
    };
    // Mount WebGL context strictly once; live prop updates stream via refs & CanvasTexture
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Stream live typing, role stamp, and archival paper stock updates onto the 3D slip CanvasTexture
  useEffect(() => {
    const handle = sceneRef.current;
    if (!handle) return;
    drawPaperSlipCanvas(handle.paperCanvas, {
      authorName: activePreview.authorName,
      role: activePreview.role,
      message: activePreview.message,
      paperStock: activePreview.paperStock,
      isPrinting: printStage === 'feeding',
    });
    handle.paperTexture.needsUpdate = true;
    if (printStage === 'idle' && !reducedMotionRef.current) {
      typingPulseRef.current = 1;
    }
    scheduleRenderRef.current?.(280);
  }, [
    activePreview.authorName,
    activePreview.role,
    activePreview.message,
    activePreview.paperStock,
    printStage,
  ]);

  // Synchronize printStage transitions & wake render loop for the full 750ms mechanical feed
  useEffect(() => {
    stageRef.current = printStage;
    if (printStage === 'feeding') {
      stageStartMsRef.current = performance.now();
      scheduleRenderRef.current?.(PRINT_FEED_DURATION_MS + 120);
    } else {
      scheduleRenderRef.current?.(240);
    }
  }, [printStage]);

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotionRef.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    hoverTargetRef.current = { x: nx, y: ny };
    hoverActiveRef.current = true;
    scheduleRenderRef.current?.(260);
  };

  const handlePointerLeave = () => {
    hoverActiveRef.current = false;
    hoverTargetRef.current = { x: 0, y: 0 };
    scheduleRenderRef.current?.(360);
  };

  const statusText =
    printStage === 'feeding'
      ? 'PRINTING'
      : printStage === 'flying'
        ? 'TEARING'
        : printStage === 'pinning'
          ? 'PINNING'
          : 'READY';

  return (
    <div
      data-testid="workbench-printer-3d"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative flex flex-col justify-between border-b border-[#E4E4E7] bg-[#F1EFEA]/80 dark:border-[#27272A] dark:bg-[#0B0B0D] lg:border-r lg:border-b-0"
    >
      {/* Top hardware telemetry strip */}
      <div className="flex items-center justify-between border-b border-[#E4E4E7]/85 px-3.5 py-2 font-mono text-[10px] tracking-[0.06em] uppercase dark:border-[#27272A]">
        <span className="text-[#52525B] dark:text-[#A1A1AA]">
          UNIT 07 // PRINTER
        </span>
        <span className="inline-flex items-center gap-1.5 text-[#18181B] dark:text-[#E4E4E7]">
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${
              printStage === 'feeding'
                ? 'bg-[#FAFAFA] animate-ping dark:bg-[#FAFAFA]'
                : 'bg-[#F59E0B] shadow-[0_0_5px_rgba(245,158,11,0.7)]'
            }`}
          />
          <span>{statusText}</span>
        </span>
      </div>

      {/* 3D Procedural Printer Viewport (or crisp archival SVG fallback) */}
      <div
        ref={containerRef}
        className="relative h-[196px] w-full overflow-hidden sm:h-[214px] lg:h-[246px]"
      >
        {webglFailed ? (
          <div className="flex h-full w-full flex-col items-center justify-end px-5 pb-4">
            <div
              ref={fallbackSlipRef}
              style={{
                backgroundColor: activeStockMeta.bgHex,
                color: activeStockMeta.inkHex,
                borderColor: activeStockMeta.borderHex,
              }}
              className="w-40 border px-2.5 py-2 font-mono text-[9.5px] shadow-sm transition-colors"
            >
              <p className="truncate font-semibold uppercase">
                {activePreview.authorName.trim() || 'YOUR NAME'}
              </p>
              <p
                style={{ color: activeStockMeta.mutedInkHex }}
                className="mt-1 line-clamp-2 text-[9px]"
              >
                {activePreview.message.trim() || 'Live slip preview ready.'}
              </p>
            </div>
            <div className="h-2.5 w-48 border border-[#3F3F46] bg-[#D4D4DC]" />
            <div className="flex h-14 w-56 items-center justify-between rounded-sm border border-[#27272A] bg-[#16161A] px-3 text-[9px] font-mono text-[#A1A1AA]">
              <span>AV // PRN-07</span>
              <span className="h-1.5 w-1.5 rounded-full bg-[#FDE68A]" />
            </div>
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            aria-label="Interactive 3D monochrome archival studio note printer previewing your live note slip"
            className="block h-full w-full"
          />
        )}
      </div>

      {/* Bottom stock readout */}
      <div className="flex items-center justify-between border-t border-[#E4E4E7]/85 px-3.5 py-2 font-mono text-[10px] text-[#71717A] dark:border-[#27272A] dark:text-[#A1A1AA]">
        <span>STOCK · {activeStockMeta.label.toUpperCase()}</span>
        <span className="tabular-nums">{activeStockMeta.finishLabel}</span>
      </div>
    </div>
  );
});

export default WorkbenchPrinter3D;
