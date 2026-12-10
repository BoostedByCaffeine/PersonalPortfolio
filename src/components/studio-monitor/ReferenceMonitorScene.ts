import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  isSoftwareRendererName,
  readRendererName,
} from '../hero-workbench/scene/webglContext';

export type MonitorCameraMode = 'orbit' | 'inspect';

export interface MonitorScreenPayload {
  channelNumber: string;
  osCode: string;
  statusLabel: string;
  title: string;
  role: string;
  summary: string;
  stack: readonly string[];
  imageUrl: string | null;
  isDarkTheme: boolean;
}

export interface ReferenceMonitorCallbacks {
  onScreenClick: () => void;
  onInspectReadyChange: (ready: boolean) => void;
  onWebGLFallback: () => void;
  onOrbitInteract?: () => void;
}

const SCREEN_W = 3.24;
const SCREEN_H = 1.82;
const MONITOR_CENTER_Y = 1.56;
const SCREEN_FRONT_Z = 0.088;

const DEFAULT_ORBIT_TARGET = new THREE.Vector3(0, 1.38, 0);
const DEFAULT_ORBIT_CAM_DESKTOP = new THREE.Vector3(-0.92, 1.62, 5.25);
const DEFAULT_ORBIT_CAM_MOBILE = new THREE.Vector3(-0.58, 1.56, 6.45);
const INSPECT_TARGET = new THREE.Vector3(0, MONITOR_CENTER_Y, SCREEN_FRONT_Z);

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.06,
      size / 2,
      size / 2,
      size * 0.48,
    );
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.44)');
    grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.20)');
    grad.addColorStop(0.8, 'rgba(0, 0, 0, 0.05)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createRearBadgeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#18181d';
    ctx.fillRect(0, 0, 512, 160);

    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 8, 496, 144);

    ctx.fillStyle = '#e4e4e7';
    ctx.font = '600 26px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('AV // STUDIO REF-02', 30, 62);

    ctx.fillStyle = '#8b8b96';
    ctx.font = '500 16px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('CALIBRATED MONOCHROME REFERENCE DISPLAY', 30, 96);
    ctx.fillText('16:9 WIDE · 10-BIT LUT · 100-240V ~ 50/60HZ', 30, 124);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class ReferenceMonitorScene {
  private readonly container: HTMLElement;
  private readonly callbacks: ReferenceMonitorCallbacks;
  private readonly prefersReducedMotion: boolean;

  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls | null = null;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  private monitorGroup: THREE.Group;
  private screenHitMesh: THREE.Mesh | null = null;
  private contactShadowMaterial: THREE.MeshBasicMaterial | null = null;
  private ambientHemi: THREE.HemisphereLight | null = null;
  private keyLight: THREE.DirectionalLight | null = null;
  private rimLight: THREE.DirectionalLight | null = null;

  private screenCanvas: HTMLCanvasElement;
  private screenCtx: CanvasRenderingContext2D | null;
  private screenTexture: THREE.CanvasTexture;
  private loadedImageCache = new Map<string, HTMLImageElement>();
  private currentPayload: MonitorScreenPayload | null = null;

  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private isPointerDown = false;
  private isHoveringScreen = false;
  private isMobileViewport = false;
  private isSoftwareGl = false;

  private mode: MonitorCameraMode = 'orbit';
  private transitionProgress = 0; // 0 = orbit, 1 = inspect
  private isTransitioning = false;
  private inspectReadyNotified = false;

  private savedOrbitCamPos = DEFAULT_ORBIT_CAM_DESKTOP.clone();
  private savedOrbitTarget = DEFAULT_ORBIT_TARGET.clone();
  private startTransitionCamPos = new THREE.Vector3();
  private startTransitionTarget = new THREE.Vector3();
  private targetInspectCamPos = new THREE.Vector3(0, MONITOR_CENTER_Y, 3.1);

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private isIntersecting = true;
  private isDocumentHidden = false;
  private isDisposed = false;
  private needsRender = true;
  private settleFrames = 0;
  private prevCamPos = new THREE.Vector3();
  private prevCamQuat = new THREE.Quaternion();

  private intersectionObserver: IntersectionObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private disposables: Array<{ dispose: () => void }> = [];

  constructor(
    container: HTMLElement,
    initialPayload: MonitorScreenPayload,
    callbacks: ReferenceMonitorCallbacks,
    prefersReducedMotion: boolean,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.prefersReducedMotion = prefersReducedMotion;
    this.currentPayload = initialPayload;

    this.scene = new THREE.Scene();
    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 360);
    this.isMobileViewport = width < 768;

    this.camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 45);
    const initialPos = this.isMobileViewport
      ? DEFAULT_ORBIT_CAM_MOBILE
      : DEFAULT_ORBIT_CAM_DESKTOP;
    this.camera.position.copy(initialPos);
    this.savedOrbitCamPos.copy(initialPos);

    this.screenCanvas = document.createElement('canvas');
    this.screenCanvas.width = 1280;
    this.screenCanvas.height = 720;
    this.screenCtx = this.screenCanvas.getContext('2d');
    this.screenTexture = new THREE.CanvasTexture(this.screenCanvas);
    this.screenTexture.colorSpace = THREE.SRGBColorSpace;
    this.screenTexture.minFilter = THREE.LinearMipmapLinearFilter;
    this.screenTexture.magFilter = THREE.LinearFilter;
    this.disposables.push(this.screenTexture);

    this.monitorGroup = new THREE.Group();
    this.scene.add(this.monitorGroup);

    const initialized = this.initRenderer(width, height);
    if (!initialized) {
      this.callbacks.onWebGLFallback();
      return;
    }

    this.setupLighting(initialPayload.isDarkTheme);
    this.buildMonitorHardware();
    this.setupControls();
    this.updateInspectCameraTarget(width, height);
    this.setScreenPayload(initialPayload);
    this.bindEvents();

    this.requestRender(18);
  }

  private initRenderer(width: number, height: number): boolean {
    try {
      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        stencil: false,
      });

      const gl = renderer.getContext();
      if (!gl || gl.isContextLost()) {
        renderer.dispose();
        return false;
      }

      const rendererName = readRendererName(gl);
      this.isSoftwareGl = isSoftwareRendererName(rendererName);

      const dprCap = this.isSoftwareGl
        ? 1
        : this.isMobileViewport
          ? Math.min(window.devicePixelRatio || 1, 1.5)
          : Math.min(window.devicePixelRatio || 1, 1.75);

      renderer.setPixelRatio(dprCap);
      renderer.setSize(width, height, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.16;
      renderer.shadowMap.enabled = false;
      renderer.setClearColor(0x000000, 0);

      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      this.screenTexture.anisotropy = this.isSoftwareGl
        ? 1
        : Math.min(maxAniso, 8);

      if (!this.isSoftwareGl && renderer.capabilities.isWebGL2) {
        const pmrem = new THREE.PMREMGenerator(renderer);
        const roomEnv = new RoomEnvironment();
        this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
        this.scene.environment = this.envRenderTarget.texture;
        this.scene.environmentIntensity = 0.62;
        roomEnv.dispose();
        pmrem.dispose();
      }

      const dom = renderer.domElement;
      dom.style.width = '100%';
      dom.style.height = '100%';
      dom.style.display = 'block';
      dom.style.outline = 'none';
      dom.style.touchAction = this.isMobileViewport ? 'pan-y' : 'none';
      dom.setAttribute('aria-label', 'Interactive 3D Studio Reference Monitor');
      dom.setAttribute('role', 'img');

      this.container.innerHTML = '';
      this.container.appendChild(dom);
      this.renderer = renderer;
      return true;
    } catch {
      return false;
    }
  }

  private setupLighting(isDarkTheme: boolean): void {
    const hemi = new THREE.HemisphereLight(
      isDarkTheme ? 0xe4e8f5 : 0xf8fafc,
      isDarkTheme ? 0x111116 : 0x52525b,
      isDarkTheme ? 1.15 : 1.35,
    );
    hemi.position.set(0, 6, 0);
    this.scene.add(hemi);
    this.ambientHemi = hemi;

    const key = new THREE.DirectionalLight(0xfff6ea, isDarkTheme ? 2.15 : 1.85);
    key.position.set(4.5, 5.2, 5.4);
    this.scene.add(key);
    this.keyLight = key;

    const rim = new THREE.DirectionalLight(0xdbeafe, isDarkTheme ? 1.85 : 1.35);
    rim.position.set(-4.2, 3.6, -4.6);
    this.scene.add(rim);
    this.rimLight = rim;

    const underFill = new THREE.DirectionalLight(0x94a3b8, 0.48);
    underFill.position.set(0.8, -1.8, 3.2);
    this.scene.add(underFill);
  }

  private buildMonitorHardware(): void {
    const darkAluminumMat = new THREE.MeshStandardMaterial({
      color: 0x1b1c20,
      metalness: 0.78,
      roughness: 0.34,
    });
    const satinAnodizedMat = new THREE.MeshStandardMaterial({
      color: 0x26272d,
      metalness: 0.82,
      roughness: 0.28,
    });
    const chamferTrimMat = new THREE.MeshStandardMaterial({
      color: 0x52545e,
      metalness: 0.88,
      roughness: 0.22,
    });
    const ventRecessMat = new THREE.MeshStandardMaterial({
      color: 0x0b0b0e,
      metalness: 0.25,
      roughness: 0.78,
    });
    const rubberPadMat = new THREE.MeshStandardMaterial({
      color: 0x121215,
      metalness: 0.05,
      roughness: 0.92,
    });
    const screenDisplayMat = new THREE.MeshStandardMaterial({
      color: 0x09090b,
      map: this.screenTexture,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: this.screenTexture,
      emissiveIntensity: 0.92,
      roughness: 0.24,
      metalness: 0.04,
    });
    const antiGlareGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.09,
      roughness: 0.07,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      depthWrite: false,
    });
    const powerLedMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: new THREE.Color(0x10b981),
      emissiveIntensity: 2.2,
      roughness: 0.2,
      metalness: 0.1,
    });

    const rearBadgeTex = createRearBadgeTexture();
    const rearBadgeMat = new THREE.MeshStandardMaterial({
      map: rearBadgeTex,
      roughness: 0.42,
      metalness: 0.35,
    });

    const shadowTex = createContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: this.currentPayload?.isDarkTheme ? 0.72 : 0.42,
      depthWrite: false,
    });
    this.contactShadowMaterial = shadowMat;

    this.disposables.push(
      darkAluminumMat,
      satinAnodizedMat,
      chamferTrimMat,
      ventRecessMat,
      rubberPadMat,
      screenDisplayMat,
      antiGlareGlassMat,
      powerLedMat,
      rearBadgeTex,
      rearBadgeMat,
      shadowTex,
      shadowMat,
    );

    const addBox = (
      w: number,
      h: number,
      d: number,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      rotX = 0,
      parent: THREE.Object3D = this.monitorGroup,
    ) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      this.disposables.push(geo);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      if (rotX !== 0) mesh.rotation.x = rotX;
      parent.add(mesh);
      return mesh;
    };

    // 1. Soft studio contact shadow plane resting at Y = 0
    const shadowGeo = new THREE.PlaneGeometry(3.7, 2.25);
    this.disposables.push(shadowGeo);
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, 0.002, -0.08);
    this.monitorGroup.add(shadowPlane);

    // 2. Weighted Machined Studio Stand Base (grounded cleanly at Y = 0)
    addBox(1.56, 0.016, 0.96, rubberPadMat, 0, 0.008, -0.14);
    addBox(1.66, 0.056, 1.04, darkAluminumMat, 0, 0.044, -0.14);
    addBox(1.54, 0.014, 0.94, satinAnodizedMat, 0, 0.079, -0.14);
    // Machined front bevel highlight strip along base edge
    addBox(1.66, 0.008, 0.012, chamferTrimMat, 0, 0.072, 0.376);

    // 3. Angled CNC Pedestal Column & VESA Tilt Yoke
    addBox(0.24, 1.16, 0.12, satinAnodizedMat, 0, 0.64, -0.34, 0.08);
    // Column side bevel fins
    addBox(0.018, 1.12, 0.135, chamferTrimMat, -0.124, 0.64, -0.34, 0.08);
    addBox(0.018, 1.12, 0.135, chamferTrimMat, 0.124, 0.64, -0.34, 0.08);
    // Cable routing cutout collar near lower back of column
    addBox(0.11, 0.24, 0.025, ventRecessMat, 0, 0.32, -0.42, 0.08);

    // VESA Hinge Knuckle & Mounting Plate
    const hingeGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.34, 24);
    this.disposables.push(hingeGeo);
    const hinge = new THREE.Mesh(hingeGeo, chamferTrimMat);
    hinge.rotation.z = Math.PI / 2;
    hinge.position.set(0, 1.24, -0.26);
    this.monitorGroup.add(hinge);

    addBox(0.46, 0.42, 0.06, darkAluminumMat, 0, 1.38, -0.21);
    // 4 VESA hex studs
    const studGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.02, 12);
    this.disposables.push(studGeo);
    for (const sx of [-0.17, 0.17]) {
      for (const sy of [1.23, 1.53]) {
        const stud = new THREE.Mesh(studGeo, chamferTrimMat);
        stud.rotation.x = Math.PI / 2;
        stud.position.set(sx, sy, -0.246);
        this.monitorGroup.add(stud);
      }
    }

    // 4. Main Reference Monitor Chassis & Recessed Screen Bezel
    const chassisW = SCREEN_W + 0.2;
    const chassisH = SCREEN_H + 0.26;
    const chinExtra = 0.05;
    const bodyY = MONITOR_CENTER_Y - chinExtra * 0.5;

    // Core slab behind display
    addBox(chassisW, chassisH, 0.11, darkAluminumMat, 0, bodyY, 0.01);

    // 4 Machined Front Bezel Rails creating a real physical recess around the glass
    const topRailH = 0.095;
    const bottomRailH = 0.165;
    const sideRailW = 0.1;
    const railDepth = 0.052;
    const railZ = 0.09;

    addBox(
      chassisW,
      topRailH,
      railDepth,
      satinAnodizedMat,
      0,
      MONITOR_CENTER_Y + SCREEN_H / 2 + topRailH / 2,
      railZ,
    );
    addBox(
      chassisW,
      bottomRailH,
      railDepth,
      satinAnodizedMat,
      0,
      MONITOR_CENTER_Y - SCREEN_H / 2 - bottomRailH / 2,
      railZ,
    );
    addBox(
      sideRailW,
      SCREEN_H,
      railDepth,
      satinAnodizedMat,
      -SCREEN_W / 2 - sideRailW / 2,
      MONITOR_CENTER_Y,
      railZ,
    );
    addBox(
      sideRailW,
      SCREEN_H,
      railDepth,
      satinAnodizedMat,
      SCREEN_W / 2 + sideRailW / 2,
      MONITOR_CENTER_Y,
      railZ,
    );

    // Precision outer anodized chamfer perimeter strips catching key & rim light
    addBox(
      chassisW + 0.008,
      0.012,
      0.164,
      chamferTrimMat,
      0,
      MONITOR_CENTER_Y + SCREEN_H / 2 + topRailH + 0.004,
      0.036,
    );
    addBox(
      chassisW + 0.008,
      0.012,
      0.164,
      chamferTrimMat,
      0,
      MONITOR_CENTER_Y - SCREEN_H / 2 - bottomRailH - 0.004,
      0.036,
    );
    addBox(
      0.012,
      chassisH + 0.008,
      0.164,
      chamferTrimMat,
      -chassisW / 2 - 0.004,
      bodyY,
      0.036,
    );
    addBox(
      0.012,
      chassisH + 0.008,
      0.164,
      chamferTrimMat,
      chassisW / 2 + 0.004,
      bodyY,
      0.036,
    );

    // Subtle tiny engraved center chin mark + Power LED + 3 tactile bottom OSD nubs
    addBox(
      0.24,
      0.012,
      0.006,
      chamferTrimMat,
      0,
      MONITOR_CENTER_Y - SCREEN_H / 2 - bottomRailH / 2,
      railZ + railDepth / 2 + 0.003,
    );
    const ledGeo = new THREE.SphereGeometry(0.014, 14, 14);
    this.disposables.push(ledGeo);
    const ledMesh = new THREE.Mesh(ledGeo, powerLedMat);
    ledMesh.position.set(
      SCREEN_W / 2 - 0.08,
      MONITOR_CENTER_Y - SCREEN_H / 2 - bottomRailH / 2,
      railZ + railDepth / 2 + 0.002,
    );
    this.monitorGroup.add(ledMesh);

    for (let i = 0; i < 3; i++) {
      addBox(
        0.048,
        0.014,
        0.022,
        chamferTrimMat,
        SCREEN_W / 2 - 0.24 - i * 0.085,
        MONITOR_CENTER_Y - SCREEN_H / 2 - bottomRailH - 0.008,
        0.068,
      );
    }

    // 5. Stepped Rear Electronics Housing, Ventilation Fin Array & I/O Port Bay
    addBox(2.74, 1.48, 0.11, darkAluminumMat, 0, bodyY + 0.02, -0.095);
    addBox(2.44, 1.24, 0.07, satinAnodizedMat, 0, bodyY + 0.02, -0.155);

    // Dark vent recess pocket along top spine of rear enclosure
    addBox(2.24, 0.34, 0.024, ventRecessMat, 0, bodyY + 0.44, -0.184);

    // 10 crisp horizontal machined cooling louver fins
    for (let i = 0; i < 10; i++) {
      const finY = bodyY + 0.3 + i * 0.031;
      addBox(2.2, 0.012, 0.03, chamferTrimMat, 0, finY, -0.194);
    }

    // Rear calibration spec plate
    const badgeGeo = new THREE.PlaneGeometry(0.92, 0.28);
    this.disposables.push(badgeGeo);
    const badgeMesh = new THREE.Mesh(badgeGeo, rearBadgeMat);
    badgeMesh.rotation.y = Math.PI;
    badgeMesh.position.set(-0.62, bodyY - 0.06, -0.192);
    this.monitorGroup.add(badgeMesh);

    // Lower rear recessed I/O port bay (SDI, DisplayPort, USB-C, IEC Power)
    addBox(1.18, 0.16, 0.032, ventRecessMat, 0.56, bodyY - 0.42, -0.184);
    for (let p = 0; p < 4; p++) {
      addBox(
        0.13,
        0.055,
        0.018,
        chamferTrimMat,
        0.14 + p * 0.27,
        bodyY - 0.42,
        -0.192,
      );
    }

    // 6. Active Display Surface & Anti-Glare Glass Plane
    const displayGeo = new THREE.PlaneGeometry(SCREEN_W, SCREEN_H);
    this.disposables.push(displayGeo);
    const displayMesh = new THREE.Mesh(displayGeo, screenDisplayMat);
    displayMesh.position.set(0, MONITOR_CENTER_Y, SCREEN_FRONT_Z);
    displayMesh.name = 'studio-monitor-screen';
    this.monitorGroup.add(displayMesh);
    this.screenHitMesh = displayMesh;

    const glassGeo = new THREE.PlaneGeometry(SCREEN_W, SCREEN_H);
    this.disposables.push(glassGeo);
    const glassMesh = new THREE.Mesh(glassGeo, antiGlareGlassMat);
    glassMesh.position.set(0, MONITOR_CENTER_Y, SCREEN_FRONT_Z + 0.008);
    this.monitorGroup.add(glassMesh);
  }

  private setupControls(): void {
    if (!this.renderer) return;
    const controls = new OrbitControls(this.camera, this.renderer.domElement);
    controls.target.copy(DEFAULT_ORBIT_TARGET);
    controls.enableDamping = !this.isSoftwareGl;
    controls.dampingFactor = 0.068;
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.rotateSpeed = 0.72;
    // Allow full 360° horizontal inspection while keeping vertical tilt tastefully clamped
    controls.minAzimuthAngle = -Infinity;
    controls.maxAzimuthAngle = Infinity;
    controls.minPolarAngle = Math.PI * 0.34;
    controls.maxPolarAngle = Math.PI * 0.62;
    controls.update();

    controls.addEventListener('start', () => {
      this.callbacks.onOrbitInteract?.();
      this.requestRender(24);
    });
    controls.addEventListener('change', () => {
      this.requestRender(16);
    });

    this.controls = controls;
  }

  private updateInspectCameraTarget(width: number, height: number): void {
    const aspect = Math.max(width / Math.max(height, 1), 0.5);
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const halfTanV = Math.tan(vFovRad / 2);
    const halfTanH = halfTanV * aspect;

    // Fit monitor bezel snugly with breathing margin
    const fitHeight = (SCREEN_H + 0.36) / 2 / halfTanV;
    const fitWidth = (SCREEN_W + 0.36) / 2 / halfTanH;
    const inspectDist = Math.max(fitHeight, fitWidth);

    this.targetInspectCamPos.set(
      0,
      MONITOR_CENTER_Y,
      SCREEN_FRONT_Z + inspectDist,
    );
  }

  private bindEvents(): void {
    if (!this.renderer) return;
    const dom = this.renderer.domElement;

    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointerleave', this.handlePointerLeave);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    if (typeof IntersectionObserver !== 'undefined') {
      this.intersectionObserver = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          this.isIntersecting = entry ? entry.isIntersecting : true;
          if (this.isIntersecting && !this.isDocumentHidden) {
            this.requestRender(12);
          } else {
            this.stopLoop();
          }
        },
        { threshold: 0.02 },
      );
      this.intersectionObserver.observe(this.container);
    }

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.handleResize();
      });
      this.resizeObserver.observe(this.container);
    }
  }

  private handleResize = (): void => {
    if (!this.renderer || this.isDisposed) return;
    const width = Math.max(this.container.clientWidth, 300);
    const height = Math.max(this.container.clientHeight, 340);
    this.isMobileViewport = width < 768;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    const dprCap = this.isSoftwareGl
      ? 1
      : this.isMobileViewport
        ? Math.min(window.devicePixelRatio || 1, 1.5)
        : Math.min(window.devicePixelRatio || 1, 1.75);
    this.renderer.setPixelRatio(dprCap);
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.touchAction = this.isMobileViewport
      ? 'pan-y'
      : 'none';

    this.updateInspectCameraTarget(width, height);
    if (this.mode === 'inspect' && !this.isTransitioning) {
      this.camera.position.copy(this.targetInspectCamPos);
      this.camera.lookAt(INSPECT_TARGET);
    }
    this.requestRender(8);
  };

  private handleVisibilityChange = (): void => {
    this.isDocumentHidden = document.hidden;
    if (this.isDocumentHidden) {
      this.stopLoop();
    } else if (this.isIntersecting) {
      this.requestRender(10);
    }
  };

  private handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.stopLoop();
    this.callbacks.onWebGLFallback();
  };

  private handleContextRestored = (): void => {
    this.requestRender(14);
  };

  private updatePointerNdc(clientX: number, clientY: number): void {
    if (!this.renderer) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  private hitTestScreen(clientX: number, clientY: number): boolean {
    if (!this.screenHitMesh || this.mode !== 'orbit') return false;
    // Only allow clicking the display when viewing from the front hemisphere
    if (this.camera.position.z < SCREEN_FRONT_Z - 0.15) return false;
    this.updatePointerNdc(clientX, clientY);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObject(this.screenHitMesh, false);
    return hits.length > 0;
  }

  private handlePointerDown = (event: PointerEvent): void => {
    this.isPointerDown = true;
    this.pointerDownPos = { x: event.clientX, y: event.clientY };
    this.requestRender(20);
  };

  private handlePointerMove = (event: PointerEvent): void => {
    if (this.mode !== 'orbit' || !this.renderer) return;
    if (this.isPointerDown) {
      this.requestRender(18);
      return;
    }
    const overScreen = this.hitTestScreen(event.clientX, event.clientY);
    if (overScreen !== this.isHoveringScreen) {
      this.isHoveringScreen = overScreen;
      this.renderer.domElement.style.cursor = overScreen ? 'pointer' : 'grab';
      this.drawScreenTexture(this.currentPayload);
      this.requestRender(6);
    }
  };

  private handlePointerUp = (event: PointerEvent): void => {
    if (!this.isPointerDown) return;
    this.isPointerDown = false;
    const dx = event.clientX - this.pointerDownPos.x;
    const dy = event.clientY - this.pointerDownPos.y;
    const travel = Math.hypot(dx, dy);

    if (travel < 7 && this.mode === 'orbit') {
      if (this.hitTestScreen(event.clientX, event.clientY)) {
        this.callbacks.onScreenClick();
      }
    }
  };

  private handlePointerLeave = (): void => {
    this.isPointerDown = false;
    if (this.isHoveringScreen) {
      this.isHoveringScreen = false;
      if (this.renderer) {
        this.renderer.domElement.style.cursor = 'grab';
      }
      this.drawScreenTexture(this.currentPayload);
      this.requestRender(4);
    }
  };

  public setTheme(isDarkTheme: boolean): void {
    if (this.ambientHemi) {
      this.ambientHemi.color.setHex(isDarkTheme ? 0xe4e8f5 : 0xf8fafc);
      this.ambientHemi.groundColor.setHex(isDarkTheme ? 0x111116 : 0x52525b);
      this.ambientHemi.intensity = isDarkTheme ? 1.15 : 1.35;
    }
    if (this.keyLight) {
      this.keyLight.intensity = isDarkTheme ? 2.15 : 1.85;
    }
    if (this.rimLight) {
      this.rimLight.intensity = isDarkTheme ? 1.85 : 1.35;
    }
    if (this.contactShadowMaterial) {
      this.contactShadowMaterial.opacity = isDarkTheme ? 0.72 : 0.42;
    }
    if (this.currentPayload) {
      this.currentPayload = { ...this.currentPayload, isDarkTheme };
      this.drawScreenTexture(this.currentPayload);
    }
    this.requestRender(8);
  }

  public setScreenPayload(payload: MonitorScreenPayload): void {
    this.currentPayload = payload;
    this.setTheme(payload.isDarkTheme);

    if (payload.imageUrl && !this.loadedImageCache.has(payload.imageUrl)) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.decoding = 'async';
      img.onload = () => {
        if (this.isDisposed || !payload.imageUrl) return;
        this.loadedImageCache.set(payload.imageUrl, img);
        if (this.currentPayload?.imageUrl === payload.imageUrl) {
          this.drawScreenTexture(this.currentPayload);
          this.requestRender(6);
        }
      };
      img.src = payload.imageUrl;
    }

    this.requestRender(10);
  }

  public setMode(nextMode: MonitorCameraMode): void {
    if (this.mode === nextMode || this.isDisposed) return;

    const width = Math.max(this.container.clientWidth, 300);
    const height = Math.max(this.container.clientHeight, 340);
    this.updateInspectCameraTarget(width, height);

    if (nextMode === 'inspect') {
      // Save orbit pose (if user spun behind monitor, return gracefully to front-quarter on exit)
      if (this.camera.position.z > 0.8) {
        this.savedOrbitCamPos.copy(this.camera.position);
      } else {
        this.savedOrbitCamPos.copy(
          this.isMobileViewport
            ? DEFAULT_ORBIT_CAM_MOBILE
            : DEFAULT_ORBIT_CAM_DESKTOP,
        );
      }
      this.savedOrbitTarget.copy(
        this.controls ? this.controls.target : DEFAULT_ORBIT_TARGET,
      );
      this.startTransitionCamPos.copy(this.camera.position);
      this.startTransitionTarget.copy(this.savedOrbitTarget);
      if (this.controls) {
        this.controls.enabled = false;
      }
      this.isHoveringScreen = false;
      if (this.renderer) {
        this.renderer.domElement.style.cursor = 'default';
      }
      this.mode = 'inspect';
      this.transitionProgress = 0;
      this.inspectReadyNotified = false;

      if (this.prefersReducedMotion || this.isSoftwareGl) {
        this.camera.position.copy(this.targetInspectCamPos);
        this.camera.lookAt(INSPECT_TARGET);
        this.transitionProgress = 1;
        this.isTransitioning = false;
        this.inspectReadyNotified = true;
        this.renderOnce();
        this.callbacks.onInspectReadyChange(true);
        this.stopLoop();
        return;
      }

      this.isTransitioning = true;
      this.requestRender(40);
    } else {
      // Exiting Project OS -> Orbit 3D Hardware
      this.callbacks.onInspectReadyChange(false);
      this.inspectReadyNotified = false;
      this.startTransitionCamPos.copy(this.camera.position);
      this.startTransitionTarget.copy(INSPECT_TARGET);
      this.mode = 'orbit';
      this.transitionProgress = 0;

      if (this.prefersReducedMotion || this.isSoftwareGl) {
        this.camera.position.copy(this.savedOrbitCamPos);
        if (this.controls) {
          this.controls.target.copy(this.savedOrbitTarget);
          this.controls.enabled = true;
          this.controls.update();
        }
        this.isTransitioning = false;
        this.requestRender(8);
        return;
      }

      this.isTransitioning = true;
      this.requestRender(40);
    }
  }

  public resetOrbitView(): void {
    if (this.mode !== 'orbit' || !this.controls) return;
    const defaultPos = this.isMobileViewport
      ? DEFAULT_ORBIT_CAM_MOBILE
      : DEFAULT_ORBIT_CAM_DESKTOP;
    this.camera.position.copy(defaultPos);
    this.controls.target.copy(DEFAULT_ORBIT_TARGET);
    this.controls.update();
    this.requestRender(12);
  }

  private drawScreenTexture(payload: MonitorScreenPayload | null): void {
    const ctx = this.screenCtx;
    if (!ctx || !payload) return;

    const W = this.screenCanvas.width;
    const H = this.screenCanvas.height;

    // Obsidian studio reference panel backdrop
    ctx.fillStyle = '#09090c';
    ctx.fillRect(0, 0, W, H);

    // Subtle architectural wire grid fallback behind media
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y <= H; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Draw hero screenshot cleanly framed inside the viewport
    const loadedImg = payload.imageUrl
      ? this.loadedImageCache.get(payload.imageUrl)
      : undefined;

    if (loadedImg && loadedImg.naturalWidth > 0 && loadedImg.naturalHeight > 0) {
      const imgAspect = loadedImg.naturalWidth / loadedImg.naturalHeight;
      const canvasAspect = W / H;
      let sx = 0;
      let sy = 0;
      let sw = loadedImg.naturalWidth;
      let sh = loadedImg.naturalHeight;

      if (imgAspect > canvasAspect) {
        sw = loadedImg.naturalHeight * canvasAspect;
        sx = (loadedImg.naturalWidth - sw) / 2;
      } else {
        sh = loadedImg.naturalWidth / canvasAspect;
        sy = (loadedImg.naturalHeight - sh) / 2;
      }

      ctx.save();
      ctx.drawImage(loadedImg, sx, sy, sw, sh, 0, 0, W, H);
      ctx.restore();
    } else {
      // Crisp editorial loading state
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.font = '500 22px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`LOADING // ${payload.osCode}`, W / 2, H / 2 - 8);
      ctx.textAlign = 'left';
    }

    // Top studio reference gradient scrim
    const topGrad = ctx.createLinearGradient(0, 0, 0, 128);
    topGrad.addColorStop(0, 'rgba(7, 7, 10, 0.88)');
    topGrad.addColorStop(1, 'rgba(7, 7, 10, 0)');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, W, 128);

    // Bottom editorial info gradient scrim
    const botGrad = ctx.createLinearGradient(0, H - 270, 0, H);
    botGrad.addColorStop(0, 'rgba(7, 7, 10, 0)');
    botGrad.addColorStop(0.42, 'rgba(7, 7, 10, 0.78)');
    botGrad.addColorStop(1, 'rgba(7, 7, 10, 0.96)');
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, H - 270, W, 270);

    // Top OS status rail
    ctx.fillStyle = '#f4f4f5';
    ctx.font = '600 20px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(payload.osCode, 44, 52);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#a1a1aa';
    ctx.font = '500 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`${payload.statusLabel}  ·  16:9 REF`, W - 44, 52);
    ctx.textAlign = 'left';

    // Hairline top divider
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(44, 72);
    ctx.lineTo(W - 44, 72);
    ctx.stroke();

    // Bottom Left: Channel Title & Role
    ctx.fillStyle = '#a1a1aa';
    ctx.font = '500 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(payload.role.toUpperCase().slice(0, 56), 44, H - 122);

    ctx.fillStyle = '#ffffff';
    ctx.font = '600 50px Georgia, "Times New Roman", serif';
    ctx.fillText(payload.title.slice(0, 32), 44, H - 62);

    // Bottom Right: Interactive Inspect Prompt
    const ctaText = this.isHoveringScreen
      ? 'OPEN PROJECT OS  ↗'
      : 'CLICK SCREEN TO INSPECT';
    ctx.font = '600 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    const textW = ctx.measureText(ctaText).width;
    const btnW = textW + 40;
    const btnH = 44;
    const btnX = W - 44 - btnW;
    const btnY = H - 96;

    roundRectPath(ctx, btnX, btnY, btnW, btnH, 3);
    ctx.fillStyle = this.isHoveringScreen
      ? '#fafafa'
      : 'rgba(15, 15, 19, 0.86)';
    ctx.fill();
    ctx.strokeStyle = this.isHoveringScreen
      ? '#ffffff'
      : 'rgba(255, 255, 255, 0.36)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = this.isHoveringScreen ? '#09090b' : '#f4f4f5';
    ctx.textAlign = 'center';
    ctx.fillText(ctaText, btnX + btnW / 2, btnY + 28);
    ctx.textAlign = 'left';

    // Subtle precision corner crop ticks inside the reference screen
    const tick = 14;
    ctx.strokeStyle = this.isHoveringScreen
      ? 'rgba(255, 255, 255, 0.62)'
      : 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 1.5;
    const corners: Array<[number, number, number, number]> = [
      [20, 20, 1, 1],
      [W - 20, 20, -1, 1],
      [20, H - 20, 1, -1],
      [W - 20, H - 20, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + dy * tick);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + dx * tick, cy);
      ctx.stroke();
    }

    this.screenTexture.needsUpdate = true;
  }

  private requestRender(minFrames = 10): void {
    if (this.isDisposed || !this.renderer) return;
    this.needsRender = true;
    this.settleFrames = Math.max(this.settleFrames, minFrames);
    if (
      this.rafId === null &&
      this.isIntersecting &&
      !this.isDocumentHidden
    ) {
      this.lastTimestamp = performance.now();
      this.rafId = window.requestAnimationFrame(this.tick);
    }
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private renderOnce(): void {
    if (!this.renderer || this.isDisposed) return;
    this.renderer.render(this.scene, this.camera);
  }

  private tick = (now: number): void => {
    this.rafId = null;
    if (
      this.isDisposed ||
      !this.renderer ||
      !this.isIntersecting ||
      this.isDocumentHidden
    ) {
      return;
    }

    const dt = Math.min((now - this.lastTimestamp) / 1000, 0.05);
    this.lastTimestamp = now;

    if (this.isTransitioning) {
      // Smooth cubic ease-out dolly-zoom (~520ms)
      this.transitionProgress = Math.min(1, this.transitionProgress + dt / 0.52);
      const t = 1 - Math.pow(1 - this.transitionProgress, 3);

      if (this.mode === 'inspect') {
        this.camera.position.lerpVectors(
          this.startTransitionCamPos,
          this.targetInspectCamPos,
          t,
        );
        const lookAtPoint = new THREE.Vector3().lerpVectors(
          this.startTransitionTarget,
          INSPECT_TARGET,
          t,
        );
        this.camera.lookAt(lookAtPoint);

        if (this.transitionProgress >= 0.78 && !this.inspectReadyNotified) {
          this.inspectReadyNotified = true;
          this.callbacks.onInspectReadyChange(true);
        }

        if (this.transitionProgress >= 1) {
          this.isTransitioning = false;
          this.camera.position.copy(this.targetInspectCamPos);
          this.camera.lookAt(INSPECT_TARGET);
          this.renderOnce();
          // Pause GPU completely while Project OS covers the screen
          return;
        }
      } else {
        this.camera.position.lerpVectors(
          this.startTransitionCamPos,
          this.savedOrbitCamPos,
          t,
        );
        const lookAtPoint = new THREE.Vector3().lerpVectors(
          this.startTransitionTarget,
          this.savedOrbitTarget,
          t,
        );
        this.camera.lookAt(lookAtPoint);

        if (this.transitionProgress >= 1) {
          this.isTransitioning = false;
          this.camera.position.copy(this.savedOrbitCamPos);
          if (this.controls) {
            this.controls.target.copy(this.savedOrbitTarget);
            this.controls.enabled = true;
            this.controls.update();
          }
          this.settleFrames = 8;
        }
      }

      this.renderOnce();
      this.rafId = window.requestAnimationFrame(this.tick);
      return;
    }

    // Orbit mode: update damped controls and sleep automatically once camera settles
    if (this.mode === 'orbit' && this.controls) {
      this.prevCamPos.copy(this.camera.position);
      this.prevCamQuat.copy(this.camera.quaternion);

      this.controls.update();
      this.renderOnce();

      const movedPos = this.camera.position.distanceToSquared(this.prevCamPos);
      const movedRot = 1 - Math.abs(this.camera.quaternion.dot(this.prevCamQuat));
      const stillMoving = movedPos > 1e-7 || movedRot > 1e-7 || this.isPointerDown;

      if (stillMoving) {
        this.settleFrames = 10;
      } else if (this.settleFrames > 0) {
        this.settleFrames -= 1;
      }

      if (stillMoving || this.settleFrames > 0 || this.needsRender) {
        this.needsRender = false;
        this.rafId = window.requestAnimationFrame(this.tick);
      }
    }
  };

  public dispose(): void {
    this.isDisposed = true;
    this.stopLoop();
    this.intersectionObserver?.disconnect();
    this.resizeObserver?.disconnect();
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);

    if (this.renderer) {
      const dom = this.renderer.domElement;
      dom.removeEventListener('pointerdown', this.handlePointerDown);
      dom.removeEventListener('pointermove', this.handlePointerMove);
      dom.removeEventListener('pointerup', this.handlePointerUp);
      dom.removeEventListener('pointerleave', this.handlePointerLeave);
      dom.removeEventListener('webglcontextlost', this.handleContextLost);
      dom.removeEventListener('webglcontextrestored', this.handleContextRestored);
    }

    this.controls?.dispose();
    this.envRenderTarget?.dispose();
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables = [];
    this.loadedImageCache.clear();

    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.domElement.remove();
      this.renderer = null;
    }
  }
}
