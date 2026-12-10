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
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ARCHIVAL_PAPER_STOCKS,
  PRINT_FEED_DURATION_MS,
  PRINTER_BUTTON_PRESS_MS,
  PRINTER_CLICK_DRAG_THRESHOLD_PX,
  PRINTER_DPR_CAP,
  PRINTER_HERO_PITCH_DEG,
  PRINTER_HERO_YAW_DEG,
  clampPrinterDragYaw,
  computePrinterButtonPress,
  computePrinterScrollStaging,
  computePrinterStepperPose,
  stepPrinterDragSpring,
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
  dispatchWorkbenchAudioCue,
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
  /** Invoked when the visitor clicks the physical metallic key on the 3D printer front bezel */
  onCyclePaperStock?: () => void;
  /** Disables direct stock-switch clicks while a print/submission is in flight */
  disabled?: boolean;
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
const SLIP_IDLE_EXPOSED_H = 0.36;
const SLIP_FEED_MAX_EXPOSED_H = 0.86;
const SLIP_HIDDEN_EXPOSED_H = 0.04;
const DECK_TILT_RAD = 0.28;
const DEG_TO_RAD = Math.PI / 180;

// Module-scope reusable scratch objects (zero per-frame / per-event GC allocation)
const _projCorner = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();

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
    pushTri(x0, baseY, zFront, x1, baseY, zFront, xMid, tipY, 0);
    pushTri(x1, baseY, zBack, x0, baseY, zBack, xMid, tipY, 0);
  }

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
    ctx.fillStyle = '#24252C';
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = 'rgba(228, 228, 236, 0.48)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, 248, 56);
    ctx.fillStyle = '#F4F4F6';
    ctx.font = 'bold 20px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('AV // PRN-07', 16, 33);
    ctx.fillStyle = '#B4B4BE';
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
    const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.38)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.14)');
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

  ctx.fillStyle = stock.bgHex;
  ctx.fillRect(0, 0, W, H);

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

  ctx.strokeStyle = stock.ruleHex;
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, W - 36, H - 36);

  ctx.fillStyle = stock.mutedInkHex;
  ctx.font = '600 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('AV // DISPATCH SLIP', 36, 36);

  ctx.textAlign = 'right';
  ctx.fillText(formatEditorialNoteDate(new Date().toISOString()), W - 36, 36);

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

  const displayAuthor = params.authorName.trim() || 'YOUR NAME';
  ctx.fillStyle = params.authorName.trim() ? stock.inkHex : stock.mutedInkHex;
  ctx.font = 'bold 28px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(displayAuthor.toUpperCase().slice(0, 24), 36, 136, W - 72);

  ctx.fillStyle = stock.ruleHex;
  ctx.fillRect(36, 180, W - 72, 2);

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
 * so the bottom stays tucked inside the top slot while the exposed top arcs forward
 * gently over the serrated platinum tear bar.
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

  for (let row = 0; row <= SLIP_SEGMENTS_Y; row++) {
    const fracFromTop = row / SLIP_SEGMENTS_Y;
    const fracFromSlot = 1 - fracFromTop;
    const y = SLOT_THROAT_Y - 0.02 + fracFromSlot * safeH;
    const z =
      SLOT_THROAT_Z +
      Math.pow(fracFromSlot, 1.85) * curlAmount * (0.35 + exposedFraction * 0.65);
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
  envRT: THREE.WebGLRenderTarget | null;
  printerRoot: THREE.Group;
  chassisMat: THREE.MeshStandardMaterial;
  deckMat: THREE.MeshStandardMaterial;
  platinumMat: THREE.MeshStandardMaterial;
  feedKeyMat: THREE.MeshStandardMaterial;
  feedKeyMesh: THREE.Mesh;
  feedKeyHitMesh: THREE.Mesh;
  feedKeyRestPos: THREE.Vector3;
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
  edgeLight: THREE.DirectionalLight;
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
  renderer.toneMappingExposure = 1.18;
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

  // Compact studio PMREM RoomEnvironment so beveled anodized edges, platinum tear bar,
  // and front stock button catch realistic highlights against both light & dark modes
  let envRT: THREE.WebGLRenderTarget | null = null;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    envRT = pmrem.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    pmrem.dispose();
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.88;
  } catch {
    envRT = null;
  }

  const camera = new THREE.PerspectiveCamera(
    32,
    Math.max(width, 160) / Math.max(height, 140),
    0.1,
    20,
  );
  // Generous borderless framing with headroom for peak-fed paper slip & ±35° drag inspection
  camera.position.set(0.0, 1.32, 3.12);
  camera.lookAt(0, 0.32, -0.02);

  // Calibrated 3-point studio lighting: hemisphere fill + top key + dual cool rim kickers
  const hemiLight = new THREE.HemisphereLight('#FFFFFF', '#4B4E5C', 1.45);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#FFFDF7', 2.35);
  keyLight.position.set(1.85, 3.85, 2.8);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#DCEBFF', 2.75);
  rimLight.position.set(-2.7, 2.3, -2.0);
  scene.add(rimLight);

  const edgeLight = new THREE.DirectionalLight('#D4E4FF', 1.95);
  edgeLight.position.set(2.7, 1.5, -1.6);
  scene.add(edgeLight);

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

  // Calibrated monochrome satin-anodized & brushed-platinum materials
  const chassisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#202128',
      roughness: 0.36,
      metalness: 0.38,
    }),
  );
  const deckMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#131318',
      roughness: 0.52,
      metalness: 0.28,
    }),
  );
  const platinumMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#E2E2EC',
      roughness: 0.22,
      metalness: 0.85,
    }),
  );
  const feedKeyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ECECF4',
      emissive: new THREE.Color('#E2E8F0'),
      emissiveIntensity: 0.0,
      roughness: 0.2,
      metalness: 0.86,
    }),
  );
  const slotCavityMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#050507' }),
  );
  const rollerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#2B2B34',
      roughness: 0.82,
      metalness: 0.1,
    }),
  );

  // 1. Contact shadow plane (2 tris)
  const shadowTex = trackTex(createContactShadowTexture());
  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
    }),
  );
  const contactShadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.94, 1.34)),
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

  // 3. Satin anodized obsidian main chassis (108 tris, segments=1 chamfer)
  const chassis = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(1.56, 0.52, 1.04, 1, 0.048)),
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
  deck.rotation.x = DECK_TILT_RAD;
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
      roughness: 0.34,
      metalness: 0.52,
    }),
  );
  const badge = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.42, 0.078, 0.018)),
    badgeMat,
  );
  badge.position.set(-0.44, 0.015, 0.545);
  badge.rotation.x = DECK_TILT_RAD;
  printerRoot.add(badge);

  // 9. Recessed collar (12 tris) + clickable tactile metallic stock-switch keycap (12 tris)
  const feedKeyCollar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.185, 0.024, 0.105)),
    deckMat,
  );
  feedKeyCollar.position.set(0.34, 0.012, 0.542);
  feedKeyCollar.rotation.x = DECK_TILT_RAD;
  printerRoot.add(feedKeyCollar);

  const feedKeyRestPos = new THREE.Vector3(0.34, 0.022, 0.556);
  const feedKeyMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.148, 0.042, 0.078)),
    feedKeyMat,
  );
  feedKeyMesh.position.copy(feedKeyRestPos);
  feedKeyMesh.rotation.x = DECK_TILT_RAD;
  printerRoot.add(feedKeyMesh);

  // Generous invisible raycast hit proxy (material.visible = false -> 0 rendered GPU tris)
  const feedKeyHitMat = trackMat(
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  const feedKeyHitMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.28, 0.15, 0.18)),
    feedKeyHitMat,
  );
  feedKeyHitMesh.position.set(0.34, 0.024, 0.562);
  feedKeyHitMesh.rotation.x = DECK_TILT_RAD;
  printerRoot.add(feedKeyHitMesh);

  // 10. Recessed front status LED bezel (40 tris) + emissive core (10 tris)
  const ledBezel = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.014, 10)),
    platinumMat,
  );
  ledBezel.position.set(0.55, 0.015, 0.548);
  ledBezel.rotation.x = Math.PI / 2 + DECK_TILT_RAD;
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
  ledCore.rotation.x = DECK_TILT_RAD;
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
    new THREE.PlaneGeometry(
      SLIP_WIDTH,
      SLIP_FEED_MAX_EXPOSED_H,
      1,
      SLIP_SEGMENTS_Y,
    ),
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
    envRT,
    printerRoot,
    chassisMat,
    deckMat,
    platinumMat,
    feedKeyMat,
    feedKeyMesh,
    feedKeyHitMesh,
    feedKeyRestPos,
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
    edgeLight,
    geometries,
    materials,
    textures,
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
      envRT?.dispose();
      renderer.dispose();
    },
  };
}

function applyThemeToPrinter(handle: PrinterSceneHandle, isDark: boolean): void {
  if (isDark) {
    // Satin graphite-obsidian with bright cool rim separation against #09090B dark mode
    handle.chassisMat.color.set('#202128');
    handle.chassisMat.roughness = 0.36;
    handle.chassisMat.metalness = 0.38;
    handle.deckMat.color.set('#131318');
    handle.platinumMat.color.set('#E6E6F0');
    handle.feedKeyMat.color.set('#F2F2FA');
    handle.contactShadowMat.opacity = 0.65;
    handle.scene.environmentIntensity = 0.96;
    handle.hemiLight.color.set('#FFFFFF');
    handle.hemiLight.groundColor.set('#3A3D4A');
    handle.hemiLight.intensity = 1.45;
    handle.keyLight.intensity = 2.45;
    handle.rimLight.color.set('#DCEBFF');
    handle.rimLight.intensity = 2.95;
    handle.edgeLight.color.set('#D4E4FF');
    handle.edgeLight.intensity = 2.15;
  } else {
    // Crisp dark anodized hardware contrasting sharply against #FAFAFA light studio
    handle.chassisMat.color.set('#23242B');
    handle.chassisMat.roughness = 0.35;
    handle.chassisMat.metalness = 0.32;
    handle.deckMat.color.set('#16161C');
    handle.platinumMat.color.set('#D8D8E2');
    handle.feedKeyMat.color.set('#E8E8F0');
    handle.contactShadowMat.opacity = 0.34;
    handle.scene.environmentIntensity = 0.72;
    handle.hemiLight.color.set('#FFFFFF');
    handle.hemiLight.groundColor.set('#DDDAD2');
    handle.hemiLight.intensity = 1.55;
    handle.keyLight.intensity = 2.15;
    handle.rimLight.color.set('#E2E8F0');
    handle.rimLight.intensity = 1.75;
    handle.edgeLight.color.set('#E2E8F0');
    handle.edgeLight.intensity = 1.25;
  }
}

/**
 * Unboxed floating procedural Three.js Studio Dispatch Printer (< 450 tris, 1.5x DPR cap,
 * transparent borderless canvas). Features scroll-driven 28°->6° 3D staging, ±35° drag
 * inspection with elastic spring-back, and a raycast front hardware stock-switch key.
 */
const WorkbenchPrinter3D = forwardRef<
  WorkbenchPrinter3DHandle,
  WorkbenchPrinter3DProps
>(function WorkbenchPrinter3D(
  {
    authorName,
    role,
    message,
    paperStock,
    printStage,
    onCyclePaperStock,
    disabled = false,
    printingSnapshot,
  },
  ref,
) {
  const prefersReducedMotion = useSafeReducedMotion();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fallbackSlipRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<PrinterSceneHandle | null>(null);

  const [webglFailed, setWebglFailed] = useState(false);
  const [cursorMode, setCursorMode] = useState<'grab' | 'grabbing' | 'pointer'>(
    'grab',
  );

  const visibleRef = useRef(false);
  const mobileArcadeActiveRef = useRef(false);
  const reducedMotionRef = useRef(prefersReducedMotion);
  const stageRef = useRef<PrintSequenceStage>(printStage);
  const disabledRef = useRef(disabled);
  const onCyclePaperStockRef = useRef(onCyclePaperStock);
  const stageStartMsRef = useRef(0);
  const awakeUntilRef = useRef(0);
  const rafIdRef = useRef<number | null>(null);
  const lastFrameMsRef = useRef(0);

  // Scroll staging target & damped current pose
  const scrollTargetRef = useRef({
    yawRad: PRINTER_HERO_YAW_DEG * DEG_TO_RAD,
    pitchRad: PRINTER_HERO_PITCH_DEG * DEG_TO_RAD,
    slipEmergence: 1,
  });
  const scrollCurrentRef = useRef({
    yawRad: PRINTER_HERO_YAW_DEG * DEG_TO_RAD,
    pitchRad: PRINTER_HERO_PITCH_DEG * DEG_TO_RAD,
    slipEmergence: 1,
  });

  // Hover parallax, drag inspection (±35° clamped + spring-back), and physical key micro-press
  const hoverTargetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const hoverCurrentRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const hoverActiveRef = useRef(false);
  const keyHoveredRef = useRef(false);
  const buttonPressStartMsRef = useRef(-1000);
  const dragRef = useRef({
    active: false,
    pointerId: -1,
    pointerType: 'mouse',
    captured: false,
    startX: 0,
    startY: 0,
    maxTravelPx: 0,
    offsetRad: 0,
    velocityRad: 0,
  });

  const lastExposedHeightRef = useRef(SLIP_IDLE_EXPOSED_H);
  const typingPulseRef = useRef(0);
  const scheduleRenderRef = useRef<((wakeMs?: number) => void) | null>(null);

  const activePreview =
    printStage !== 'idle' && printingSnapshot
      ? printingSnapshot
      : { authorName, role, message, paperStock };
  const activeStockMeta = ARCHIVAL_PAPER_STOCKS[activePreview.paperStock];

  useEffect(() => {
    disabledRef.current = disabled;
  }, [disabled]);

  useEffect(() => {
    onCyclePaperStockRef.current = onCyclePaperStock;
  }, [onCyclePaperStock]);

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
              const vx =
                canvasRect.left + (_projCorner.x * 0.5 + 0.5) * canvasRect.width;
              const vy =
                canvasRect.top + (-_projCorner.y * 0.5 + 0.5) * canvasRect.height;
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
    if (prefersReducedMotion) {
      const heroPose = computePrinterScrollStaging(0, 0, 900, true);
      scrollTargetRef.current = {
        yawRad: heroPose.yawRad,
        pitchRad: heroPose.pitchRad,
        slipEmergence: 1,
      };
      scrollCurrentRef.current = {
        yawRad: heroPose.yawRad,
        pitchRad: heroPose.pitchRad,
        slipEmergence: 1,
      };
      dragRef.current.offsetRad = 0;
      dragRef.current.velocityRad = 0;
      scheduleRenderRef.current?.(80);
    }
  }, [prefersReducedMotion]);

  // Mount Three.js scene once, obey IntersectionObserver + passive scroll wake + idle sleep, dispose cleanly
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const handle = createPrinterScene(
      canvas,
      container.clientWidth || 320,
      container.clientHeight || 260,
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

    const readScrollTarget = () => {
      const rect = container.getBoundingClientRect();
      const staging = computePrinterScrollStaging(
        rect.top,
        rect.height,
        window.innerHeight,
        reducedMotionRef.current,
      );
      scrollTargetRef.current = {
        yawRad: staging.yawRad,
        pitchRad: staging.pitchRad,
        slipEmergence: staging.slipEmergence,
      };
    };

    // Initialize current staging immediately so first paint has zero jump
    readScrollTarget();
    scrollCurrentRef.current = { ...scrollTargetRef.current };

    const stopLoop = () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      lastFrameMsRef.current = 0;
    };

    const isAllowedToRender = () =>
      visibleRef.current &&
      !document.hidden &&
      !mobileArcadeActiveRef.current;

    const renderFrame = (now: number) => {
      rafIdRef.current = null;
      if (!sceneRef.current || !isAllowedToRender()) return;

      const dtSec =
        lastFrameMsRef.current > 0
          ? Math.min(0.05, Math.max(0.001, (now - lastFrameMsRef.current) / 1000))
          : 1 / 60;
      lastFrameMsRef.current = now;

      const stage = stageRef.current;
      const reduced = reducedMotionRef.current;
      let keepAnimating = false;

      // 1. Damped scroll-driven 3/4 -> front-facing operating angle + slip emergence
      const sTarget = scrollTargetRef.current;
      const sCur = scrollCurrentRef.current;
      if (reduced) {
        sCur.yawRad = sTarget.yawRad;
        sCur.pitchRad = sTarget.pitchRad;
        sCur.slipEmergence = 1;
      } else {
        const sLerp = 0.14;
        sCur.yawRad += (sTarget.yawRad - sCur.yawRad) * sLerp;
        sCur.pitchRad += (sTarget.pitchRad - sCur.pitchRad) * sLerp;
        sCur.slipEmergence +=
          (sTarget.slipEmergence - sCur.slipEmergence) * sLerp;

        if (
          Math.abs(sTarget.yawRad - sCur.yawRad) > 0.0008 ||
          Math.abs(sTarget.pitchRad - sCur.pitchRad) > 0.0008 ||
          Math.abs(sTarget.slipEmergence - sCur.slipEmergence) > 0.002
        ) {
          keepAnimating = true;
        } else {
          sCur.yawRad = sTarget.yawRad;
          sCur.pitchRad = sTarget.pitchRad;
          sCur.slipEmergence = sTarget.slipEmergence;
        }
      }

      // 2. Subtle hover parallax tilt (suppressed during drag & reduced motion)
      const drag = dragRef.current;
      const targetHoverY =
        reduced || drag.active ? 0 : hoverTargetRef.current.x * 0.1;
      const targetHoverX =
        reduced || drag.active ? 0 : hoverTargetRef.current.y * 0.055;
      if (reduced) {
        hoverCurrentRef.current.x = 0;
        hoverCurrentRef.current.y = 0;
      } else {
        hoverCurrentRef.current.x +=
          (targetHoverY - hoverCurrentRef.current.x) * 0.12;
        hoverCurrentRef.current.y +=
          (targetHoverX - hoverCurrentRef.current.y) * 0.12;
        if (
          Math.abs(targetHoverY - hoverCurrentRef.current.x) > 0.0008 ||
          Math.abs(targetHoverX - hoverCurrentRef.current.y) > 0.0008
        ) {
          keepAnimating = true;
        } else {
          hoverCurrentRef.current.x = targetHoverY;
          hoverCurrentRef.current.y = targetHoverX;
        }
      }

      // 3. Elastic spring-back after drag release (or smooth settle to upright during feeding)
      if (!drag.active) {
        if (reduced) {
          drag.offsetRad = 0;
          drag.velocityRad = 0;
        } else if (
          Math.abs(drag.offsetRad) > 0.0005 ||
          Math.abs(drag.velocityRad) > 0.004
        ) {
          const spring = stepPrinterDragSpring(
            drag.offsetRad,
            drag.velocityRad,
            dtSec,
          );
          drag.offsetRad = spring.offsetRad;
          drag.velocityRad = spring.velocityRadPerSec;
          if (!spring.settled) {
            keepAnimating = true;
          }
        }
      } else {
        keepAnimating = true;
      }

      // 4. Physical 3D stock-switch micro-press depression & subtle hover sheen
      const pressElapsed = now - buttonPressStartMsRef.current;
      const pressDepth = reduced ? 0 : computePrinterButtonPress(pressElapsed);
      if (pressElapsed >= 0 && pressElapsed < PRINTER_BUTTON_PRESS_MS && !reduced) {
        keepAnimating = true;
      }
      const travel = pressDepth * 0.017;
      handle.feedKeyMesh.position.set(
        handle.feedKeyRestPos.x,
        handle.feedKeyRestPos.y - Math.cos(DECK_TILT_RAD) * travel,
        handle.feedKeyRestPos.z - Math.sin(DECK_TILT_RAD) * travel,
      );
      handle.feedKeyMat.emissiveIntensity =
        pressDepth > 0.05 ? 0.34 : keyHoveredRef.current ? 0.22 : 0.0;

      // 5. Decay subtle typing paper nudge
      if (typingPulseRef.current > 0.002 && !reduced) {
        typingPulseRef.current *= 0.84;
        keepAnimating = true;
      } else {
        typingPulseRef.current = 0;
      }

      const totalRotY = sCur.yawRad + hoverCurrentRef.current.x + drag.offsetRad;
      const totalRotX = sCur.pitchRad + hoverCurrentRef.current.y;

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
        handle.printerRoot.rotation.set(totalRotX, totalRotY, 0);
        handle.rollerMesh.rotation.x = stepper.feedRatio * Math.PI * 5;

        handle.ledMat.emissive.set('#FAFAFA');
        handle.ledMat.emissiveIntensity = 0.4 + stepper.ledPulse * 2.6;
        keepAnimating = progress < 1 || keepAnimating;
      } else if (stage === 'flying') {
        lastExposedHeightRef.current = SLIP_HIDDEN_EXPOSED_H;
        updatePaperSlipRibbonGeometry(
          handle.paperSlipGeo,
          SLIP_HIDDEN_EXPOSED_H,
          0.02,
        );
        handle.paperSlipMesh.visible = false;
        handle.printerRoot.position.set(0, 0, 0);
        handle.printerRoot.rotation.set(totalRotX, totalRotY, 0);
        handle.ledMat.emissive.set('#FDE68A');
        handle.ledMat.emissiveIntensity = 1.6;
      } else {
        const stagedIdleH = Math.max(
          0.06,
          SLIP_IDLE_EXPOSED_H * sCur.slipEmergence,
        );
        const exposedH = stagedIdleH + typingPulseRef.current * 0.035;
        lastExposedHeightRef.current = exposedH;
        updatePaperSlipRibbonGeometry(
          handle.paperSlipGeo,
          exposedH,
          0.095 * sCur.slipEmergence,
        );
        handle.paperSlipMesh.visible = true;
        handle.printerRoot.position.set(0, 0, 0);
        handle.printerRoot.rotation.set(totalRotX, totalRotY, 0);
        handle.ledMat.emissive.set('#FDE68A');
        handle.ledMat.emissiveIntensity = 1.4;
      }

      handle.renderer.render(handle.scene, handle.camera);

      if (
        keepAnimating ||
        hoverActiveRef.current ||
        now < awakeUntilRef.current
      ) {
        rafIdRef.current = requestAnimationFrame(renderFrame);
      } else {
        lastFrameMsRef.current = 0;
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

    // Passive scroll/resize listener attached strictly while the printer is intersecting
    let scrollAttached = false;
    const handleViewportScroll = () => {
      readScrollTarget();
      wakePrinter(240);
    };
    const attachScroll = () => {
      if (scrollAttached) return;
      scrollAttached = true;
      window.addEventListener('scroll', handleViewportScroll, { passive: true });
      window.addEventListener('resize', handleViewportScroll, { passive: true });
    };
    const detachScroll = () => {
      if (!scrollAttached) return;
      scrollAttached = false;
      window.removeEventListener('scroll', handleViewportScroll);
      window.removeEventListener('resize', handleViewportScroll);
    };

    // IntersectionObserver pauses rAF & detaches scroll listeners off-screen
    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const isIntersecting = Boolean(entries[0]?.isIntersecting);
        visibleRef.current = isIntersecting;
        if (isIntersecting) {
          attachScroll();
          readScrollTarget();
          wakePrinter(260);
        } else {
          detachScroll();
          stopLoop();
        }
      },
      { rootMargin: '120px 0px 120px 0px', threshold: 0 },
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
      readScrollTarget();
      wakePrinter(140);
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
        readScrollTarget();
        wakePrinter(180);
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

    // Initial synchronous draw at staged angle so printer never flashes blank
    handle.printerRoot.rotation.set(
      scrollCurrentRef.current.pitchRad,
      scrollCurrentRef.current.yawRad,
      0,
    );
    updatePaperSlipRibbonGeometry(
      handle.paperSlipGeo,
      Math.max(0.06, SLIP_IDLE_EXPOSED_H * scrollCurrentRef.current.slipEmergence),
      0.095 * scrollCurrentRef.current.slipEmergence,
    );
    handle.renderer.render(handle.scene, handle.camera);

    return () => {
      scheduleRenderRef.current = null;
      detachScroll();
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
      dragRef.current.active = false;
      scheduleRenderRef.current?.(PRINT_FEED_DURATION_MS + 160);
    } else {
      scheduleRenderRef.current?.(240);
    }
  }, [printStage]);

  const hitTestStockKey = (clientX: number, clientY: number): boolean => {
    const handle = sceneRef.current;
    const canvas = canvasRef.current;
    if (!handle || !canvas) return false;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;

    _pointerNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    handle.printerRoot.updateMatrixWorld(true);
    handle.camera.updateMatrixWorld(true);
    _raycaster.setFromCamera(_pointerNdc, handle.camera);
    return _raycaster.intersectObject(handle.feedKeyHitMesh, false).length > 0;
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const drag = dragRef.current;
    drag.active = true;
    drag.pointerId = event.pointerId;
    drag.pointerType = event.pointerType;
    drag.captured = false;
    drag.startX = event.clientX;
    drag.startY = event.clientY;
    drag.maxTravelPx = 0;
    drag.velocityRad = 0;

    if (event.pointerType === 'mouse') {
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.captured = true;
      } catch {
        // Ignore capture failure on synthetic events
      }
      if (!reducedMotionRef.current) {
        setCursorMode('grabbing');
      }
    }
    scheduleRenderRef.current?.(300);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const drag = dragRef.current;
    if (drag.active && drag.pointerId === event.pointerId) {
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      const travel = Math.hypot(dx, dy);
      if (travel > drag.maxTravelPx) {
        drag.maxTravelPx = travel;
      }

      if (!reducedMotionRef.current) {
        // On touch devices, engage horizontal inspect only when horizontal gesture leads
        const isHorizontalIntent =
          drag.pointerType === 'mouse' || Math.abs(dx) > Math.abs(dy) * 1.15;
        if (travel > PRINTER_CLICK_DRAG_THRESHOLD_PX && isHorizontalIntent) {
          if (!drag.captured) {
            try {
              event.currentTarget.setPointerCapture(event.pointerId);
              drag.captured = true;
            } catch {
              // Ignore capture error
            }
          }
          drag.offsetRad = clampPrinterDragYaw(dx, rect.width);
          setCursorMode('grabbing');
          scheduleRenderRef.current?.(240);
        }
      }
      return;
    }

    // Idle mouse hover: check clickable physical stock switch + gentle parallax
    if (event.pointerType === 'mouse') {
      const overKey =
        !disabledRef.current &&
        stageRef.current === 'idle' &&
        hitTestStockKey(event.clientX, event.clientY);
      if (overKey !== keyHoveredRef.current) {
        keyHoveredRef.current = overKey;
        setCursorMode(overKey ? 'pointer' : 'grab');
        scheduleRenderRef.current?.(160);
      }

      if (!reducedMotionRef.current) {
        const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
        hoverTargetRef.current = { x: nx, y: ny };
        hoverActiveRef.current = true;
        scheduleRenderRef.current?.(260);
      }
    }
  };

  const finishPointerDrag = (
    event: React.PointerEvent<HTMLDivElement>,
    allowClick: boolean,
  ) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== event.pointerId) return;

    const wasCleanTap = drag.maxTravelPx <= PRINTER_CLICK_DRAG_THRESHOLD_PX;
    if (drag.captured) {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // Ignore if already released
      }
    }
    drag.active = false;
    drag.pointerId = -1;
    drag.captured = false;

    if (
      allowClick &&
      wasCleanTap &&
      !disabledRef.current &&
      stageRef.current === 'idle' &&
      hitTestStockKey(event.clientX, event.clientY)
    ) {
      buttonPressStartMsRef.current = performance.now();
      dispatchWorkbenchAudioCue('switch-click');
      onCyclePaperStockRef.current?.();
      scheduleRenderRef.current?.(PRINTER_BUTTON_PRESS_MS + 160);
    } else if (Math.abs(drag.offsetRad) > 0.001) {
      // Elastic spring-back wake window
      scheduleRenderRef.current?.(700);
    }

    const overKey =
      event.pointerType === 'mouse' &&
      !disabledRef.current &&
      stageRef.current === 'idle' &&
      hitTestStockKey(event.clientX, event.clientY);
    keyHoveredRef.current = overKey;
    setCursorMode(overKey ? 'pointer' : 'grab');
  };

  const handlePointerLeave = () => {
    hoverActiveRef.current = false;
    hoverTargetRef.current = { x: 0, y: 0 };
    if (keyHoveredRef.current) {
      keyHoveredRef.current = false;
      setCursorMode('grab');
    }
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

  const cursorClass =
    cursorMode === 'pointer'
      ? 'cursor-pointer'
      : cursorMode === 'grabbing'
        ? 'cursor-grabbing'
        : 'cursor-grab';

  return (
    <div
      data-testid="workbench-printer-3d"
      className="relative flex flex-col items-center bg-transparent"
    >
      {/* Borderless Transparent 3D Hardware Stage (floating freely in open studio) */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishPointerDrag(e, true)}
        onPointerCancel={(e) => finishPointerDrag(e, false)}
        onPointerLeave={handlePointerLeave}
        title={
          cursorMode === 'pointer'
            ? 'Click physical key to cycle archival paper stock'
            : 'Drag horizontally to inspect · Click front key to cycle paper stock'
        }
        className={`relative h-[236px] w-full touch-pan-y select-none bg-transparent sm:h-[264px] lg:h-[296px] ${cursorClass}`}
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
            <div className="flex h-14 w-56 items-center justify-between rounded-sm border border-[#27272A] bg-[#16161A] px-3 font-mono text-[9px] text-[#A1A1AA]">
              <span>AV // PRN-07</span>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  dispatchWorkbenchAudioCue('switch-click');
                  onCyclePaperStock?.();
                }}
                aria-label="Cycle archival paper stock"
                className="h-3.5 w-7 cursor-pointer rounded-[1px] bg-[#E2E2EC] transition-transform active:translate-y-[1px] disabled:opacity-50"
              />
              <span className="h-1.5 w-1.5 rounded-full bg-[#FDE68A]" />
            </div>
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            aria-label="Interactive floating 3D archival studio note printer previewing your live note slip. Drag horizontally to rotate or click the front metallic key to cycle paper stock."
            className="block h-full w-full bg-transparent"
          />
        )}
      </div>

      {/* Soft Ambient Elliptical Drop-Shadow grounding the unboxed 3D printer */}
      <div
        aria-hidden="true"
        className="pointer-events-none mx-auto -mt-3 h-5 w-4/5 max-w-[276px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(9,9,11,0.22)_0%,rgba(9,9,11,0.07)_54%,transparent_76%)] blur-[10px] dark:bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.78)_0%,rgba(0,0,0,0.28)_55%,transparent_76%)]"
      />

      {/* Minimal Borderless Studio Caption beneath the floating printer */}
      <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-center font-mono text-[10px] uppercase tracking-[0.07em] text-[#71717A] dark:text-[#A1A1AA]">
        <span className="inline-flex items-center gap-1.5 text-[#18181B] dark:text-[#E4E4E7]">
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${
              printStage === 'feeding'
                ? 'bg-[#FAFAFA] animate-ping dark:bg-[#FAFAFA]'
                : 'bg-[#F59E0B] shadow-[0_0_5px_rgba(245,158,11,0.75)]'
            }`}
          />
          <span>UNIT 07 // {statusText}</span>
        </span>
        <span aria-hidden="true" className="text-[#D4D4D8] dark:text-[#3F3F46]">
          ·
        </span>
        <span>{activeStockMeta.label}</span>
        <span aria-hidden="true" className="hidden text-[#D4D4D8] sm:inline dark:text-[#3F3F46]">
          ·
        </span>
        <span className="hidden text-[#A1A1AA] sm:inline dark:text-[#71717A]">
          Drag to inspect · Click key for stock
        </span>
      </div>
    </div>
  );
});

export default WorkbenchPrinter3D;
