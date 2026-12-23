'use client';

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  PRINT_FEED_DURATION_MS,
  PRINTER_BUTTON_PRESS_MS,
  PRINTER_CLICK_DRAG_THRESHOLD_PX,
  PRINTER_DPR_CAP,
  PRINTER_HERO_PITCH_DEG,
  PRINTER_HERO_YAW_DEG,
  clampPrinterDragYaw,
  computeCurlDisplacement,
  computeFeedCadenceProgress,
  computePrinterButtonPress,
  computePrinterScrollStaging,
  normalizeNotePaperStockId,
  stepPrinterDragSpring,
  type PaperStockId,
  type PrintSequenceStage,
  type ViewportRectLike,
} from '../lib/notePrinter';
import {
  formatEditorialNoteDate,
  type VisitorNoteRole,
  type VisitorStampId,
} from '../lib/notesValidation';
import {
  NOTE_PAPER_STOCKS,
  drawReceiptToCanvas,
} from '../lib/receiptRenderer';
import {
  DEFAULT_NOTE_PRINTER_CONFIG,
  resolveHeroSyncedNotePrinter,
  type CmsNotePrinterConfig,
  type HeroSceneId,
  type NotePaperStockId,
  type PrinterChassisFinish,
} from '../lib/siteExperience';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';
import { AudioSynth } from './hero-workbench/engine/AudioSynth';

export interface WorkbenchPrinter3DHandle {
  getPaperExitViewportRect: () => ViewportRectLike | null;
}

export interface WorkbenchPrinter3DProps {
  authorName: string;
  role: VisitorNoteRole;
  message: string;
  paperStock: PaperStockId | NotePaperStockId;
  printStage: PrintSequenceStage;
  onCyclePaperStock?: () => void;
  disabled?: boolean;
  printingSnapshot?: {
    authorName: string;
    role: VisitorNoteRole;
    message: string;
    paperStock: PaperStockId | NotePaperStockId;
    stampId?: VisitorStampId | null;
  } | null;
  printerConfig?: CmsNotePrinterConfig;
  activeHeroScene?: HeroSceneId;
  slipCount?: number;
  activeStampId?: VisitorStampId | null;
  awaitingManualPull?: boolean;
  onManualPullTear?: () => void;
  reloadEventNonce?: number;
}

const SLIP_WIDTH = 0.94;
const SLIP_SEGMENTS_Y = 10;
const SLOT_THROAT_Y = 0.255;
const SLOT_THROAT_Z = -0.1;
const SLIP_IDLE_EXPOSED_H = 0.36;
const SLIP_FEED_MAX_EXPOSED_H = 0.86;
const DECK_TILT_RAD = 0.28;
const DEG_TO_RAD = Math.PI / 180;

const _projCorner = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();

function buildSerratedTearBarGeometry(width = 1.06, teeth = 14): THREE.BufferGeometry {
  const positions: number[] = [];
  const toothW = width / teeth;
  const startX = -width / 2;
  const pushTri = (
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number,
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
  };
  for (let i = 0; i < teeth; i++) {
    const x0 = startX + i * toothW;
    const x1 = x0 + toothW;
    const xMid = (x0 + x1) * 0.5;
    pushTri(x0, 0, 0.008, x1, 0, 0.008, xMid, 0.036, 0);
    pushTri(x1, 0, -0.008, x0, 0, -0.008, xMid, 0.036, 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

function updatePaperSlipGeometry(
  geo: THREE.PlaneGeometry,
  exposedH: number,
  curlTension: number,
  bob = 0,
): void {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const row = Math.floor(i / 2);
    const yNorm = 1 - row / SLIP_SEGMENTS_Y;
    const x = i % 2 === 0 ? -SLIP_WIDTH * 0.5 : SLIP_WIDTH * 0.5;
    const { z, yDrop } = computeCurlDisplacement(yNorm, curlTension);
    const y = SLOT_THROAT_Y + yNorm * exposedH - yDrop + (yNorm > 0.2 ? bob * yNorm : 0);
    pos.setXYZ(i, x, y, SLOT_THROAT_Z + z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

function applyChassisPalette(
  finish: PrinterChassisFinish,
  isDark: boolean,
  chassisMat: THREE.MeshPhysicalMaterial,
  deckMat: THREE.MeshStandardMaterial,
  innerRollVisible: (v: boolean) => void,
): void {
  chassisMat.transparent = false;
  chassisMat.opacity = 1;
  chassisMat.transmission = 0;
  chassisMat.clearcoat = 0;
  innerRollVisible(false);

  if (finish === 'brushed-aluminum') {
    chassisMat.color.set(isDark ? '#8E94A0' : '#C8CDD6');
    chassisMat.metalness = 0.85;
    chassisMat.roughness = 0.24;
    deckMat.color.set('#22262E');
  } else if (finish === 'smoked-acrylic') {
    chassisMat.color.set(isDark ? '#1F2430' : '#3B4252');
    chassisMat.metalness = 0.1;
    chassisMat.roughness = 0.12;
    chassisMat.transparent = true;
    chassisMat.opacity = 0.44;
    chassisMat.clearcoat = 0.9;
    deckMat.color.set('#14171F');
    innerRollVisible(true);
  } else if (finish === 'walnut-terracotta') {
    chassisMat.color.set('#7A5138');
    chassisMat.metalness = 0.06;
    chassisMat.roughness = 0.68;
    deckMat.color.set('#B45A3C');
  } else if (finish === 'matte-obsidian') {
    chassisMat.color.set('#18181D');
    chassisMat.metalness = 0.22;
    chassisMat.roughness = 0.52;
    deckMat.color.set('#0E0E12');
  } else {
    // beige-pos
    chassisMat.color.set(isDark ? '#2B2A28' : '#E5DFD2');
    chassisMat.metalness = 0.08;
    chassisMat.roughness = 0.48;
    deckMat.color.set(isDark ? '#1A1A1E' : '#CFC7B6');
  }
}

function drawOledReadout(
  canvas: HTMLCanvasElement,
  config: CmsNotePrinterConfig,
  slipCount: number,
  paperPct: number,
  elapsed: number,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  ctx.fillStyle = '#0B0D10';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  let text = `SLIPS: ${String(slipCount).padStart(3, '0')}`;
  if (config.oledReadout === 'paper-percent') {
    text = `ROLL: ${Math.round(paperPct)}%`;
  } else if (config.oledReadout === 'local-clock') {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    text = `TIME ${hh}:${mm}`;
  } else if (config.oledReadout === 'custom-ticker') {
    const base = `${config.oledCustomTicker || 'READY'}   //   `;
    const shift = Math.floor(elapsed * 4) % base.length;
    text = `${base}${base}`.slice(shift, shift + 18);
  }

  ctx.fillStyle =
    config.ledMode === 'emerald'
      ? '#34D399'
      : config.ledMode === 'off'
        ? '#A1A1AA'
        : '#FBBF24';
  ctx.font = 'bold 24px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, W / 2, H / 2 + 1);
}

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
    printerConfig = DEFAULT_NOTE_PRINTER_CONFIG,
    activeHeroScene = 'workbench',
    slipCount = 0,
    activeStampId = null,
    awaitingManualPull = false,
    onManualPullTear,
    reloadEventNonce = 0,
  },
  ref,
) {
  const prefersReducedMotion = useSafeReducedMotion();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [cursorMode, setCursorMode] = useState<'grab' | 'grabbing' | 'pointer'>(
    'grab',
  );

  const resolvedConfig = useMemo(
    () => resolveHeroSyncedNotePrinter(printerConfig, activeHeroScene),
    [printerConfig, activeHeroScene],
  );

  const normalizedStock = normalizeNotePaperStockId(
    printStage !== 'idle' && printingSnapshot
      ? printingSnapshot.paperStock
      : paperStock,
    resolvedConfig.paperStock,
  );
  const activePreview = useMemo(
    () =>
      printStage !== 'idle' && printingSnapshot
        ? printingSnapshot
        : { authorName, role, message, paperStock: normalizedStock, stampId: activeStampId },
    [activeStampId, authorName, message, normalizedStock, printStage, printingSnapshot, role],
  );

  const lastExposedHeightRef = useRef(SLIP_IDLE_EXPOSED_H);
  const printerRootRef = useRef<THREE.Group | null>(null);
  const paperSlipMeshRef = useRef<THREE.Mesh | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const paperCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const paperTextureRef = useRef<THREE.CanvasTexture | null>(null);
  const configRef = useRef(resolvedConfig);
  const stageRef = useRef<PrintSequenceStage>(printStage);
  const awaitingManualPullRef = useRef(awaitingManualPull);
  const onManualPullRef = useRef(onManualPullTear);
  const onCycleRef = useRef(onCyclePaperStock);
  const disabledRef = useRef(disabled);
  const slipCountRef = useRef(slipCount);
  const stageStartMsRef = useRef(0);
  const buttonPressStartMsRef = useRef(-1000);
  const reloadAnimRef = useRef(0);
  const audioRef = useRef<AudioSynth | null>(null);
  const dragRef = useRef({
    active: false,
    startX: 0,
    maxTravel: 0,
    offsetRad: 0,
    velocityRad: 0,
  });

  useEffect(() => {
    configRef.current = resolvedConfig;
  }, [resolvedConfig]);
  useEffect(() => {
    stageRef.current = printStage;
    stageStartMsRef.current = performance.now();
    if (printStage === 'feeding') {
      audioRef.current?.setMuted(false);
      audioRef.current?.playPrinterFoley(resolvedConfig.foleyProfile, 'feed');
    } else if (printStage === 'flying') {
      audioRef.current?.playPrinterFoley(resolvedConfig.foleyProfile, 'tear');
    }
  }, [printStage, resolvedConfig.foleyProfile]);
  useEffect(() => {
    awaitingManualPullRef.current = awaitingManualPull;
  }, [awaitingManualPull]);
  useEffect(() => {
    onManualPullRef.current = onManualPullTear;
  }, [onManualPullTear]);
  useEffect(() => {
    onCycleRef.current = onCyclePaperStock;
  }, [onCyclePaperStock]);
  useEffect(() => {
    disabledRef.current = disabled;
  }, [disabled]);
  useEffect(() => {
    slipCountRef.current = slipCount;
  }, [slipCount]);
  useEffect(() => {
    if (reloadEventNonce > 0) {
      reloadAnimRef.current = 1;
      audioRef.current?.playPrinterFoley(resolvedConfig.foleyProfile, 'reload');
    }
  }, [reloadEventNonce, resolvedConfig.foleyProfile]);

  useImperativeHandle(ref, () => ({
    getPaperExitViewportRect(): ViewportRectLike | null {
      const canvas = canvasRef.current;
      const root = printerRootRef.current;
      const mesh = paperSlipMeshRef.current;
      const cam = cameraRef.current;
      if (!canvas || !root || !mesh || !cam) return null;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      root.updateMatrixWorld(true);
      mesh.updateMatrixWorld(true);
      cam.updateMatrixWorld(true);
      const exposedH = Math.max(SLIP_IDLE_EXPOSED_H, lastExposedHeightRef.current);
      const hw = SLIP_WIDTH * 0.5;
      const corners: ReadonlyArray<[number, number, number]> = [
        [-hw, SLOT_THROAT_Y + exposedH, SLOT_THROAT_Z + 0.08],
        [hw, SLOT_THROAT_Y + exposedH, SLOT_THROAT_Z + 0.08],
        [-hw, SLOT_THROAT_Y, SLOT_THROAT_Z],
        [hw, SLOT_THROAT_Y, SLOT_THROAT_Z],
      ];
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const [cx, cy, cz] of corners) {
        _projCorner.set(cx, cy, cz).applyMatrix4(mesh.matrixWorld).project(cam);
        const vx = rect.left + (_projCorner.x * 0.5 + 0.5) * rect.width;
        const vy = rect.top + (-_projCorner.y * 0.5 + 0.5) * rect.height;
        minX = Math.min(minX, vx);
        maxX = Math.max(maxX, vx);
        minY = Math.min(minY, vy);
        maxY = Math.max(maxY, vy);
      }
      return {
        left: minX,
        top: minY,
        width: Math.max(40, maxX - minX),
        height: Math.max(40, maxY - minY),
      };
    },
  }));

  // Redraw live 3D slip texture whenever preview or config updates
  useEffect(() => {
    const canvas = paperCanvasRef.current;
    const tex = paperTextureRef.current;
    if (!canvas || !tex) return;
    drawReceiptToCanvas(canvas, {
      authorName: activePreview.authorName,
      role: activePreview.role,
      message: activePreview.message,
      dateLabel: formatEditorialNoteDate(new Date().toISOString()),
      stockId: normalizedStock,
      config: resolvedConfig,
      stampId: activePreview.stampId ?? null,
      isPrinting: printStage === 'feeding',
      drawTearEdges: false,
    });
    tex.needsUpdate = true;
  }, [activePreview, normalizedStock, printStage, resolvedConfig]);

  // Mount Three.js scene
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    audioRef.current = new AudioSynth();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'default',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, PRINTER_DPR_CAP));

    const scene = new THREE.Scene();
    const w = Math.max(container.clientWidth, 260);
    const h = Math.max(container.clientHeight, 260);
    renderer.setSize(w, h, false);

    let envRT: THREE.WebGLRenderTarget | null = null;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envRT = pmrem.fromScene(roomEnv, 0.04);
      roomEnv.dispose();
      pmrem.dispose();
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.8;
    } catch {
      envRT = null;
    }

    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 20);
    camera.position.set(0.08, 0.92, 3.05);
    camera.lookAt(0.04, 0.28, 0);
    cameraRef.current = camera;

    const hemi = new THREE.HemisphereLight('#FFFFFF', '#52525B', 1.35);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight('#FFFDF8', 2.2);
    keyLight.position.set(2.5, 3.5, 2.8);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight('#FDBA74', 1.8);
    rimLight.position.set(-2.6, 1.8, -1.6);
    scene.add(rimLight);

    const root = new THREE.Group();
    scene.add(root);
    printerRootRef.current = root;

    // Chassis + Deck
    const chassisMat = new THREE.MeshPhysicalMaterial({
      color: '#E5DFD2',
      roughness: 0.45,
      metalness: 0.1,
    });
    const deckMat = new THREE.MeshStandardMaterial({
      color: '#CFC7B6',
      roughness: 0.55,
      metalness: 0.12,
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: '#D8DCE4',
      metalness: 0.86,
      roughness: 0.22,
    });

    const body = new THREE.Mesh(new RoundedBoxGeometry(1.42, 0.52, 1.06, 4, 0.08), chassisMat);
    body.position.set(0, 0.02, 0);
    root.add(body);

    const deck = new THREE.Mesh(new RoundedBoxGeometry(1.36, 0.08, 0.48, 3, 0.02), deckMat);
    deck.position.set(0, 0.11, 0.36);
    deck.rotation.x = DECK_TILT_RAD;
    root.add(deck);

    // Inner spinning thermal paper roll (visible under translucent smoked-acrylic chassis)
    const innerRoll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.92, 20),
      new THREE.MeshStandardMaterial({ color: '#F5F2EB', roughness: 0.88 }),
    );
    innerRoll.rotation.z = Math.PI / 2;
    innerRoll.position.set(0, 0.04, -0.14);
    root.add(innerRoll);

    // Swappable tear bar slots
    const serratedBar = new THREE.Mesh(buildSerratedTearBarGeometry(1.06, 14), metalMat);
    serratedBar.position.set(0, SLOT_THROAT_Y - 0.01, SLOT_THROAT_Z + 0.04);
    root.add(serratedBar);

    const brassBar = new THREE.Mesh(
      new RoundedBoxGeometry(1.12, 0.045, 0.045, 2, 0.01),
      new THREE.MeshStandardMaterial({ color: '#D4AF37', metalness: 0.88, roughness: 0.2 }),
    );
    brassBar.position.set(0, SLOT_THROAT_Y, SLOT_THROAT_Z + 0.05);
    root.add(brassBar);

    const perfBar = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.03, 0.06),
      new THREE.MeshStandardMaterial({ color: '#27272A', roughness: 0.7 }),
    );
    perfBar.position.set(0, SLOT_THROAT_Y - 0.01, SLOT_THROAT_Z + 0.05);
    root.add(perfBar);

    // Companion desk prop slot (right side of printer)
    const propGroup = new THREE.Group();
    propGroup.position.set(0.95, -0.22, 0.12);
    root.add(propGroup);

    const spareRoll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.34, 20),
      new THREE.MeshStandardMaterial({ color: '#F4F1EA', roughness: 0.9 }),
    );
    spareRoll.position.y = 0.17;
    propGroup.add(spareRoll);

    const brassWeight = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.18, 0.12, 24),
      new THREE.MeshStandardMaterial({ color: '#C9A227', metalness: 0.9, roughness: 0.18 }),
    );
    brassWeight.position.y = 0.06;
    propGroup.add(brassWeight);

    const ceramicCat = new THREE.Group();
    const catMat = new THREE.MeshStandardMaterial({ color: '#FAFAFA', roughness: 0.22 });
    const catBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.14, 4, 12), catMat);
    catBody.position.y = 0.14;
    const catHead = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), catMat);
    catHead.position.y = 0.3;
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.07, 4), catMat);
    earL.position.set(-0.045, 0.38, 0);
    const earR = earL.clone();
    earR.position.x = 0.045;
    ceramicCat.add(catBody, catHead, earL, earR);
    propGroup.add(ceramicCat);

    const sproutProp = new THREE.Group();
    const miniPot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.075, 0.14, 14),
      new THREE.MeshStandardMaterial({ color: '#C06B47', roughness: 0.85 }),
    );
    miniPot.position.y = 0.07;
    const miniLeaf = new THREE.Mesh(
      new THREE.ConeGeometry(0.07, 0.18, 6),
      new THREE.MeshStandardMaterial({ color: '#3F7D4C', roughness: 0.65 }),
    );
    miniLeaf.position.y = 0.21;
    sproutProp.add(miniPot, miniLeaf);
    propGroup.add(sproutProp);

    // Dynamic OLED readout screen
    const oledCanvas = document.createElement('canvas');
    oledCanvas.width = 256;
    oledCanvas.height = 64;
    const oledTex = new THREE.CanvasTexture(oledCanvas);
    oledTex.colorSpace = THREE.SRGBColorSpace;
    const oledMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.14),
      new THREE.MeshBasicMaterial({ map: oledTex }),
    );
    oledMesh.position.set(-0.22, 0.155, 0.56);
    oledMesh.rotation.x = DECK_TILT_RAD - Math.PI / 2 + Math.PI / 2;
    root.add(oledMesh);

    // Physical stock-switch button key
    const feedKeyMat = new THREE.MeshStandardMaterial({
      color: '#F4F4F5',
      metalness: 0.65,
      roughness: 0.25,
    });
    const feedKey = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.07, 0.12, 2, 0.015), feedKeyMat);
    const feedKeyRestPos = new THREE.Vector3(0.34, 0.155, 0.54);
    feedKey.position.copy(feedKeyRestPos);
    feedKey.rotation.x = DECK_TILT_RAD;
    feedKey.userData = { kind: 'stock-key' };
    root.add(feedKey);

    // LED indicator
    const ledMat = new THREE.MeshStandardMaterial({
      color: '#FBBF24',
      emissive: new THREE.Color('#FBBF24'),
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    const led = new THREE.Mesh(new THREE.CircleGeometry(0.025, 12), ledMat);
    led.position.set(0.55, 0.155, 0.565);
    led.rotation.x = DECK_TILT_RAD;
    root.add(led);

    // Paper slip canvas + curled geometry
    const paperCanvas = document.createElement('canvas');
    paperCanvas.width = 512;
    paperCanvas.height = 640;
    paperCanvasRef.current = paperCanvas;
    const paperTex = new THREE.CanvasTexture(paperCanvas);
    paperTex.colorSpace = THREE.SRGBColorSpace;
    paperTex.minFilter = THREE.LinearFilter;
    paperTextureRef.current = paperTex;

    const paperGeo = new THREE.PlaneGeometry(SLIP_WIDTH, SLIP_FEED_MAX_EXPOSED_H, 1, SLIP_SEGMENTS_Y);
    updatePaperSlipGeometry(paperGeo, SLIP_IDLE_EXPOSED_H, configRef.current.paperCurlTension);
    const paperMesh = new THREE.Mesh(
      paperGeo,
      new THREE.MeshStandardMaterial({
        map: paperTex,
        roughness: 0.9,
        metalness: 0.02,
        side: THREE.DoubleSide,
      }),
    );
    paperMesh.userData = { kind: 'paper-slip' };
    root.add(paperMesh);
    paperSlipMeshRef.current = paperMesh;

    drawReceiptToCanvas(paperCanvas, {
      authorName: activePreview.authorName,
      role: activePreview.role,
      message: activePreview.message,
      dateLabel: formatEditorialNoteDate(new Date().toISOString()),
      stockId: normalizedStock,
      config: configRef.current,
      stampId: activePreview.stampId ?? null,
      drawTearEdges: false,
    });
    paperTex.needsUpdate = true;

    const setNdc = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      _pointerNdc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      _pointerNdc.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    };

    const onDown = (e: PointerEvent) => {
      setNdc(e);
      _raycaster.setFromCamera(_pointerNdc, camera);
      const hitSlip = _raycaster.intersectObject(paperMesh, false)[0];
      if (hitSlip && awaitingManualPullRef.current) {
        onManualPullRef.current?.();
        return;
      }
      const hitKey = _raycaster.intersectObject(feedKey, false)[0];
      if (hitKey && !disabledRef.current) {
        buttonPressStartMsRef.current = performance.now();
        onCycleRef.current?.();
        return;
      }
      dragRef.current.active = true;
      dragRef.current.startX = e.clientX;
      dragRef.current.maxTravel = 0;
      setCursorMode('grabbing');
    };

    const onMove = (e: PointerEvent) => {
      if (dragRef.current.active) {
        const dx = e.clientX - dragRef.current.startX;
        dragRef.current.maxTravel = Math.max(dragRef.current.maxTravel, Math.abs(dx));
        dragRef.current.offsetRad = clampPrinterDragYaw(dx, container.clientWidth);
        return;
      }
      setNdc(e);
      _raycaster.setFromCamera(_pointerNdc, camera);
      const hitInteractive =
        _raycaster.intersectObject(feedKey, false).length > 0 ||
        (awaitingManualPullRef.current &&
          _raycaster.intersectObject(paperMesh, false).length > 0);
      setCursorMode(hitInteractive ? 'pointer' : 'grab');
    };

    const onUp = () => {
      if (dragRef.current.active && dragRef.current.maxTravel < PRINTER_CLICK_DRAG_THRESHOLD_PX) {
        dragRef.current.velocityRad = 0;
      }
      dragRef.current.active = false;
      setCursorMode('grab');
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const resizeObs = new ResizeObserver(() => {
      const rw = Math.max(container.clientWidth, 260);
      const rh = Math.max(container.clientHeight, 260);
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh, false);
    });
    resizeObs.observe(container);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let lastOledTick = -1;

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      const cfg = configRef.current;
      const isDark = document.documentElement.classList.contains('dark');

      applyChassisPalette(cfg.chassisFinish, isDark, chassisMat, deckMat, (v) => {
        innerRoll.visible = v;
      });
      rimLight.visible = cfg.deskLampRimLight;

      // Tear bars
      serratedBar.visible = cfg.tearBarStyle === 'serrated-steel';
      brassBar.visible = cfg.tearBarStyle === 'brass-guillotine';
      perfBar.visible = cfg.tearBarStyle === 'matte-perforator';

      // Companion props
      spareRoll.visible = cfg.companionProp === 'spare-roll';
      brassWeight.visible = cfg.companionProp === 'brass-weight';
      ceramicCat.visible = cfg.companionProp === 'ceramic-cat';
      sproutProp.visible = cfg.companionProp === 'terracotta-sprout';

      // LED mode
      if (cfg.ledMode === 'off') {
        ledMat.emissiveIntensity = 0;
        ledMat.color.set('#27272A');
      } else {
        const ledColor =
          cfg.ledMode === 'emerald'
            ? '#34D399'
            : cfg.ledMode === 'site-accent'
              ? getComputedStyle(document.documentElement)
                  .getPropertyValue('--av-accent')
                  .trim() || '#60A5FA'
              : '#FBBF24';
        ledMat.color.set(ledColor);
        ledMat.emissive.set(ledColor);
        ledMat.emissiveIntensity =
          stageRef.current === 'feeding'
            ? 1.0 + 0.9 * (0.5 + 0.5 * Math.sin(elapsed * 22))
            : 1.25;
      }

      // Spin inner paper roll during feeding or low-paper reload micro-event
      if (stageRef.current === 'feeding') {
        innerRoll.rotation.x -= dt * 5.2;
      } else if (reloadAnimRef.current > 0) {
        reloadAnimRef.current = Math.max(0, reloadAnimRef.current - dt * 1.4);
        innerRoll.rotation.x += dt * 12;
        innerRoll.position.y = 0.04 + Math.sin(reloadAnimRef.current * Math.PI) * 0.14;
      } else {
        innerRoll.position.y = 0.04;
      }

      // Paper feed height + curl + manual pull pulse
      let targetExposed = SLIP_IDLE_EXPOSED_H;
      if (stageRef.current === 'feeding') {
        const t = Math.min(1, (now - stageStartMsRef.current) / PRINT_FEED_DURATION_MS);
        const eased = computeFeedCadenceProgress(t, cfg.feedCadence);
        targetExposed = SLIP_IDLE_EXPOSED_H + eased * (SLIP_FEED_MAX_EXPOSED_H - SLIP_IDLE_EXPOSED_H);
      } else if (awaitingManualPullRef.current) {
        targetExposed = SLIP_FEED_MAX_EXPOSED_H;
      }
      lastExposedHeightRef.current = targetExposed;
      const pullBob = awaitingManualPullRef.current ? Math.sin(elapsed * 5) * 0.018 : 0;
      updatePaperSlipGeometry(paperGeo, targetExposed, cfg.paperCurlTension, pullBob);

      // Update OLED ~4fps
      if (Math.floor(elapsed * 4) !== lastOledTick) {
        lastOledTick = Math.floor(elapsed * 4);
        const pct = cfg.lowPaperReloadInterval > 0
          ? 100 - ((slipCountRef.current % cfg.lowPaperReloadInterval) / cfg.lowPaperReloadInterval) * 85
          : Math.max(12, 100 - slipCountRef.current * 2);
        drawOledReadout(oledCanvas, cfg, slipCountRef.current, pct, elapsed);
        oledTex.needsUpdate = true;
      }

      // Scroll staging + drag spring-back
      const rect = container.getBoundingClientRect();
      const staging = computePrinterScrollStaging(
        rect.top,
        rect.height,
        window.innerHeight,
        prefersReducedMotion,
      );
      if (!dragRef.current.active && Math.abs(dragRef.current.offsetRad) > 0.0005) {
        const s = stepPrinterDragSpring(dragRef.current.offsetRad, dragRef.current.velocityRad, dt);
        dragRef.current.offsetRad = s.offsetRad;
        dragRef.current.velocityRad = s.velocityRadPerSec;
      }
      root.rotation.y = staging.yawRad + dragRef.current.offsetRad;
      root.rotation.x = staging.pitchRad;

      // Button micro-press
      const pressDepth = computePrinterButtonPress(now - buttonPressStartMsRef.current);
      feedKey.position.y = feedKeyRestPos.y - pressDepth * 0.028;

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      resizeObs.disconnect();
      audioRef.current?.dispose();
      envRT?.dispose();
      oledTex.dispose();
      paperTex.dispose();
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefersReducedMotion]);

  if (webglFailed) {
    const stock = NOTE_PAPER_STOCKS[normalizedStock] ?? NOTE_PAPER_STOCKS['thermal-white'];
    return (
      <div
        style={{ backgroundColor: stock.bgHex, borderColor: stock.borderHex }}
        className="flex min-h-[260px] flex-col items-center justify-center rounded-sm border p-6 text-center font-mono text-xs text-[#18181B]"
      >
        <p className="font-semibold uppercase">UNIT 07 // {resolvedConfig.chassisFinish}</p>
        <p className="mt-2 max-w-[240px] opacity-80">
          {message.trim() || 'Leave a note and pin it to the studio wall.'}
        </p>
        <button
          type="button"
          onClick={onCyclePaperStock}
          className="mt-4 cursor-pointer rounded-sm border border-current px-3 py-1 text-[10px] uppercase"
        >
          Stock: {stock.label}
        </button>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative h-[300px] w-full sm:h-[340px]"
      style={{ cursor: cursorMode }}
    >
      <canvas
        ref={canvasRef}
        aria-label="Interactive 3D thermal note printer. Drag to inspect or click the front key to cycle paper stock."
        className="block h-full w-full touch-pan-y"
      />
      {awaitingManualPull ? (
        <button
          type="button"
          onClick={onManualPullTear}
          className="absolute bottom-3 left-1/2 -translate-x-1/2 cursor-pointer rounded-sm bg-[#09090B] px-3 py-1.5 font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] text-white shadow-md transition-transform hover:scale-105 dark:bg-white dark:text-[#09090B]"
        >
          Pull / Click to Tear &amp; Pin
        </button>
      ) : null}
    </div>
  );
});

export default WorkbenchPrinter3D;
