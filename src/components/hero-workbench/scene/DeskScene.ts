import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  canEjectDisk,
  canInsertDisk,
  getDiskById,
  IDLE_PHOSPHOR_TINT,
  type DiskId,
  type LightingMood,
  type WorkbenchMode,
} from '../data/diskManifest';
import { AudioSynth } from '../engine/AudioSynth';
import { ScreenBridge, type DiskApp } from '../engine/ScreenBridge';
import { IdleBiosApp } from '../engine/disks/IdleBiosApp';
import { MazeGame } from '../engine/disks/arcade/MazeGame';
import { SnakeGame } from '../engine/disks/arcade/SnakeGame';
import { SwarmGame } from '../engine/disks/arcade/SwarmGame';
import { TankGame } from '../engine/disks/arcade/TankGame';
import { AseetInspectorMini } from '../engine/disks/portfolio/AseetInspectorMini';
import { BloomHubPosMini } from '../engine/disks/portfolio/BloomHubPosMini';
import { KlasikMini } from '../engine/disks/portfolio/KlasikMini';
import { LiloGardenMini } from '../engine/disks/portfolio/LiloGardenMini';
import { createCrtMaterial, type CrtMaterialHandle } from './CrtMaterial';
import { buildDeskRig, type DeskRig, type DiskRigEntry } from './DeskGeometry';
import { RaycastController, type HoverInfo } from './RaycastController';

export interface DeskSceneCallbacks {
  onModeChange: (mode: WorkbenchMode, activeDiskId: DiskId | null) => void;
  onHoverChange: (hover: HoverInfo | null) => void;
  onWallFrameSelect: (projectSlug: string) => void;
  onLightingMoodChange: (mood: LightingMood) => void;
  onPauseChange: (paused: boolean) => void;
}

export interface DeskSceneOptions {
  container: HTMLElement;
  initialMood: LightingMood;
  prefersReducedMotion: boolean;
  mobileMode: boolean;
  callbacks: DeskSceneCallbacks;
}

interface DiskFlightAnimation {
  entry: DiskRigEntry;
  direction: 'insert' | 'eject';
  curve: THREE.CubicBezierCurve3;
  startQuat: THREE.Quaternion;
  endQuat: THREE.Quaternion;
  elapsed: number;
  duration: number;
}

const IDLE_CAMERA_POS = new THREE.Vector3(0.02, 1.54, 4.22);
const IDLE_CAMERA_TARGET = new THREE.Vector3(0.0, 0.92, -0.22);

const SOFTWARE_GL_REGEX = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i;

function detectSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const rendererStr = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '');
    return SOFTWARE_GL_REGEX.test(rendererStr);
  } catch {
    return false;
  }
}

function createDiskAppInstance(diskId: DiskId): DiskApp {
  switch (diskId) {
    case 'bloomhub-pos':
      return new BloomHubPosMini();
    case 'lilo-garden':
      return new LiloGardenMini();
    case 'klasik-3d':
      return new KlasikMini();
    case 'aseet-view':
      return new AseetInspectorMini();
    case 'snake':
      return new SnakeGame();
    case 'swarm':
      return new SwarmGame();
    case 'maze':
      return new MazeGame();
    case 'tank90':
      return new TankGame();
  }
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export class DeskScene {
  public readonly audio: AudioSynth;
  public readonly screenBridge: ScreenBridge;

  private readonly container: HTMLElement;
  private readonly callbacks: DeskSceneCallbacks;
  private readonly prefersReducedMotion: boolean;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly envRT: THREE.WebGLRenderTarget;
  private readonly crtHandle: CrtMaterialHandle;
  private readonly rig: DeskRig;
  private readonly raycaster: RaycastController;
  private readonly idleBios: IdleBiosApp;

  // Lights
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly lampSpotLight: THREE.SpotLight;
  private readonly rimLight: THREE.DirectionalLight;

  // Runtime state
  private readonly isSoftwareGl: boolean;
  private mode: WorkbenchMode = 'IDLE';
  private activeDiskId: DiskId | null = null;
  private lightingMood: LightingMood;
  private mobileMode: boolean;
  private visible = true;
  private contextLost = false;
  private disposed = false;

  // Hover & animation state
  private hoveredId: string | null = null;
  private hoveredKind: string | null = null;
  private flight: DiskFlightAnimation | null = null;
  private figurineHopTimer = 0;
  private desiredCameraPos = IDLE_CAMERA_POS.clone();
  private desiredCameraTarget = IDLE_CAMERA_TARGET.clone();
  private cameraSettling = false;
  private lastTickTime = 0;
  private elapsedSeconds = 0;
  private rafId: number | null = null;
  private fenceTimeoutId: number | null = null;

  // Scratch colors for smooth lighting transitions
  private readonly bgColorCurrent = new THREE.Color('#141418');
  private readonly bgColorTarget = new THREE.Color('#141418');
  private readonly lampColorTarget = new THREE.Color('#FFE0B8');
  private readonly wallColorTarget = new THREE.Color('#18181C');
  private readonly hemiSkyTarget = new THREE.Color('#C8CED8');
  private readonly hemiGroundTarget = new THREE.Color('#18181B');
  private lampIntensityTarget = 7.4;
  private hemiIntensityTarget = 0.72;
  private rimIntensityTarget = 0.65;

  constructor(options: DeskSceneOptions) {
    this.container = options.container;
    this.callbacks = options.callbacks;
    this.prefersReducedMotion = options.prefersReducedMotion;
    this.lightingMood = options.initialMood;
    this.mobileMode = options.mobileMode;

    // Probe WebGL renderer capabilities cleanly before constructing the full renderer
    let probedSoftware = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const probeGl =
        probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (probeGl) {
        probedSoftware = detectSoftwareWebGL(probeGl);
      }
    } catch {
      probedSoftware = false;
    }
    this.isSoftwareGl = probedSoftware;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5),
    );

    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 320);
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.container.appendChild(this.renderer.domElement);

    // Procedural RoomEnvironment reflections for machined metal & matte chassis
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmrem.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    pmrem.dispose();

    this.scene = new THREE.Scene();
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.55;

    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
    this.camera.position.copy(IDLE_CAMERA_POS);

    // Offscreen 640×480 CRT engine + default BIOS screen
    this.audio = new AudioSynth();
    this.crtHandle = createCrtMaterial(
      document.createElement('canvas'),
      IDLE_PHOSPHOR_TINT,
    );
    this.screenBridge = new ScreenBridge(this.audio, () => {
      this.crtHandle.markDirty();
    });
    // Swap canvas source to ScreenBridge's actual 640x480 canvas
    this.crtHandle.texture.image = this.screenBridge.canvas;
    this.crtHandle.texture.needsUpdate = true;

    this.idleBios = new IdleBiosApp();
    this.screenBridge.mountApp(this.idleBios);

    // Build modular 3D workbench rig
    this.rig = buildDeskRig(this.crtHandle.material, !this.isSoftwareGl);
    this.scene.add(this.rig.root);

    // Studio lighting setup (single shadow caster: architectural desk lamp SpotLight)
    this.hemiLight = new THREE.HemisphereLight('#C8CED8', '#18181B', 0.72);
    this.scene.add(this.hemiLight);

    this.lampSpotLight = new THREE.SpotLight('#FFE0B8', 7.4, 8.5, Math.PI / 3.1, 0.58, 1.35);
    this.lampSpotLight.position.copy(this.rig.lampHeadWorldPos);
    this.lampSpotLight.target.position.copy(this.rig.lampTargetWorldPos);
    if (!this.isSoftwareGl) {
      this.lampSpotLight.castShadow = true;
      this.lampSpotLight.shadow.mapSize.set(1024, 1024);
      this.lampSpotLight.shadow.bias = -0.0004;
      this.lampSpotLight.shadow.normalBias = 0.015;
    }
    this.scene.add(this.lampSpotLight);
    this.scene.add(this.lampSpotLight.target);

    this.rimLight = new THREE.DirectionalLight('#D8E0EA', 0.65);
    this.rimLight.position.set(-2.6, 2.8, 1.8);
    this.scene.add(this.rimLight);

    // Apply initial lighting targets immediately (no flash on first frame)
    this.applyLightingTargets(this.lightingMood, true);

    // Clamped OrbitControls — strictly never hijacks vertical scroll
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(IDLE_CAMERA_TARGET);
    this.controls.enableZoom = false;
    this.controls.enablePan = false;
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minAzimuthAngle = -0.38;
    this.controls.maxAzimuthAngle = 0.38;
    this.controls.minPolarAngle = 1.18;
    this.controls.maxPolarAngle = 1.48;
    this.controls.update();

    if (this.mobileMode) {
      this.applyMobileCameraImmediate();
    }

    // Raycast controller for hover, disk insert, wall frames, lamp toggle & CRT pointer
    this.raycaster = new RaycastController({
      domElement: this.renderer.domElement,
      camera: this.camera,
      interactiveMeshes: this.rig.interactiveMeshes,
      crtScreenMesh: this.rig.crtScreenMesh,
      getMode: () => this.mode,
      isMobileMode: () => this.mobileMode,
      onHoverChange: (hover) => {
        this.hoveredId = hover?.id ?? null;
        this.hoveredKind = hover?.kind ?? null;
        this.callbacks.onHoverChange(hover);
      },
      onDiskClick: (diskId) => {
        this.insertDisk(diskId);
      },
      onFrameClick: (slug) => {
        this.audio.playTick();
        this.callbacks.onWallFrameSelect(slug);
      },
      onLampClick: () => {
        this.toggleLightingMood();
      },
      onFigurineClick: () => {
        this.triggerFigurineEasterEgg();
      },
      onCrtPointer: (type, x, y) => {
        this.screenBridge.onPointer(type, x, y);
      },
    });

    this.renderer.domElement.addEventListener(
      'webglcontextlost',
      this.handleContextLost,
    );
    this.renderer.domElement.addEventListener(
      'webglcontextrestored',
      this.handleContextRestored,
    );

    this.lastTickTime = performance.now();
    // Render one immediate frame synchronously so the canvas is never blank on first paint
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  public getMode(): WorkbenchMode {
    return this.mode;
  }

  public getActiveDiskId(): DiskId | null {
    return this.activeDiskId;
  }

  public getLightingMood(): LightingMood {
    return this.lightingMood;
  }

  public setLightingMood(mood: LightingMood): void {
    if (this.lightingMood === mood) return;
    this.lightingMood = mood;
    this.applyLightingTargets(mood, false);
    this.callbacks.onLightingMoodChange(mood);
  }

  public toggleLightingMood(): void {
    const next: LightingMood =
      this.lightingMood === 'tungsten' ? 'daylight' : 'tungsten';
    this.audio.playTick();
    this.setLightingMood(next);
  }

  private applyLightingTargets(mood: LightingMood, immediate: boolean): void {
    if (mood === 'daylight') {
      this.bgColorTarget.set('#28282D');
      this.wallColorTarget.set('#2E2E34');
      this.lampColorTarget.set('#F5F8FC');
      this.hemiSkyTarget.set('#F4F4F6');
      this.hemiGroundTarget.set('#27272A');
      this.lampIntensityTarget = 5.4;
      this.hemiIntensityTarget = 1.28;
      this.rimIntensityTarget = 1.05;
      this.rig.lampBulbMat.emissive.set('#F4F8FF');
      this.rig.lampBulbMat.emissiveIntensity = 1.65;
    } else {
      this.bgColorTarget.set('#111114');
      this.wallColorTarget.set('#18181C');
      this.lampColorTarget.set('#FFE0B8');
      this.hemiSkyTarget.set('#B4BAC4');
      this.hemiGroundTarget.set('#141418');
      this.lampIntensityTarget = 8.4;
      this.hemiIntensityTarget = 0.62;
      this.rimIntensityTarget = 0.52;
      this.rig.lampBulbMat.emissive.set('#FFE2BD');
      this.rig.lampBulbMat.emissiveIntensity = 2.4;
    }

    if (immediate) {
      this.bgColorCurrent.copy(this.bgColorTarget);
      this.scene.background = this.bgColorCurrent;
      this.rig.wallBackdropMat.color.copy(this.wallColorTarget);
      this.lampSpotLight.color.copy(this.lampColorTarget);
      this.lampSpotLight.intensity = this.lampIntensityTarget;
      this.hemiLight.color.copy(this.hemiSkyTarget);
      this.hemiLight.groundColor.copy(this.hemiGroundTarget);
      this.hemiLight.intensity = this.hemiIntensityTarget;
      this.rimLight.intensity = this.rimIntensityTarget;
    }
  }

  public setMobileMode(mobile: boolean): void {
    if (this.mobileMode === mobile) return;
    this.mobileMode = mobile;
    if (mobile) {
      this.raycaster.clearHover();
      this.applyMobileCameraImmediate();
    } else if (this.mode === 'IDLE') {
      this.controls.enabled = true;
      this.desiredCameraPos.copy(IDLE_CAMERA_POS);
      this.desiredCameraTarget.copy(IDLE_CAMERA_TARGET);
      this.cameraSettling = true;
    }
  }

  private computeAspectFittedCrtDistance(extraPadding = 1.18): number {
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const halfTanV = Math.tan(fovRad / 2);
    const halfTanH = halfTanV * Math.max(this.camera.aspect, 0.6);
    const screenHalfW = (1.14 * extraPadding) / 2;
    const screenHalfH = (0.855 * extraPadding) / 2;
    return Math.max(screenHalfH / halfTanV, screenHalfW / halfTanH);
  }

  private getFittedFocusCameraPos(isMobile: boolean): THREE.Vector3 {
    const dist = this.computeAspectFittedCrtDistance(isMobile ? 1.14 : 1.24);
    return new THREE.Vector3(
      this.rig.crtFocusTarget.x,
      this.rig.crtFocusTarget.y + 0.01,
      this.rig.crtFocusTarget.z + dist,
    );
  }

  private applyMobileCameraImmediate(): void {
    this.controls.enabled = false;
    const mobilePos = this.getFittedFocusCameraPos(true);
    this.camera.position.copy(mobilePos);
    this.camera.lookAt(this.rig.crtFocusTarget);
    this.controls.target.copy(this.rig.crtFocusTarget);
    this.desiredCameraPos.copy(mobilePos);
    this.desiredCameraTarget.copy(this.rig.crtFocusTarget);
    this.cameraSettling = false;
  }

  public insertDisk(diskId: DiskId): void {
    const meta = getDiskById(diskId);
    const entry = this.rig.diskEntries.get(diskId);
    if (!meta || !entry) return;

    // On mobile quick-swap, allow switching directly between disks cleanly
    if (this.mobileMode) {
      if (this.activeDiskId && this.activeDiskId !== diskId) {
        const prevEntry = this.rig.diskEntries.get(this.activeDiskId);
        if (prevEntry) {
          prevEntry.group.visible = true;
          prevEntry.group.position.copy(prevEntry.restPosition);
          prevEntry.group.quaternion.copy(prevEntry.restQuaternion);
        }
      }
      this.activeDiskId = diskId;
      this.mode = 'PLAYING';
      this.audio.playDiskInsert();
      const app = createDiskAppInstance(diskId);
      this.screenBridge.mountApp(app);
      this.crtHandle.setTint(meta.phosphorTint);
      this.rig.driveLedMat.emissiveIntensity = 1.4;
      this.callbacks.onPauseChange(false);
      this.callbacks.onModeChange('PLAYING', diskId);
      return;
    }

    if (!canInsertDisk(this.mode)) return;

    this.mode = 'INSERTING';
    this.activeDiskId = diskId;
    this.controls.enabled = false;
    this.raycaster.clearHover();
    this.audio.playDiskInsert();
    this.rig.driveLedMat.emissiveIntensity = 2.0;

    // Smooth 3-point CubicBezierCurve3 arcing from resting transform into drive slot
    const startPos = entry.group.position.clone();
    const liftControl = startPos.clone().add(new THREE.Vector3(0, 0.56, 0.24));
    const approachControl = this.rig.driveSlotMidPos.clone();
    const endPos = this.rig.driveSlotEntryPos.clone();

    const targetEuler = new THREE.Euler(-Math.PI / 2, -0.14, 0);
    const endQuat = new THREE.Quaternion().setFromEuler(targetEuler);

    this.flight = {
      entry,
      direction: 'insert',
      curve: new THREE.CubicBezierCurve3(
        startPos,
        liftControl,
        approachControl,
        endPos,
      ),
      startQuat: entry.group.quaternion.clone(),
      endQuat,
      elapsed: 0,
      duration: this.prefersReducedMotion ? 0.05 : 0.65,
    };

    this.desiredCameraPos.copy(this.getFittedFocusCameraPos(false));
    this.desiredCameraTarget.copy(this.rig.crtFocusTarget);
    this.cameraSettling = true;

    this.callbacks.onModeChange('INSERTING', diskId);
  }

  public ejectDisk(): void {
    if (!canEjectDisk(this.mode) || !this.activeDiskId) return;
    const entry = this.rig.diskEntries.get(this.activeDiskId);
    if (!entry) return;

    this.audio.playDiskEject();
    this.screenBridge.mountApp(this.idleBios);
    this.crtHandle.setTint(IDLE_PHOSPHOR_TINT);
    this.callbacks.onPauseChange(false);

    if (this.mobileMode) {
      entry.group.visible = true;
      entry.group.position.copy(entry.restPosition);
      entry.group.quaternion.copy(entry.restQuaternion);
      this.activeDiskId = null;
      this.mode = 'IDLE';
      this.rig.driveLedMat.emissiveIntensity = 0.15;
      this.callbacks.onModeChange('IDLE', null);
      return;
    }

    this.mode = 'EJECTING';
    this.rig.driveLedMat.emissiveIntensity = 1.0;

    entry.group.visible = true;
    const startPos = this.rig.driveSlotEntryPos.clone();
    const outControl = this.rig.driveSlotMidPos.clone();
    const dropControl = entry.restPosition
      .clone()
      .add(new THREE.Vector3(0, 0.52, 0.22));
    const endPos = entry.restPosition.clone();

    const startQuat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(-Math.PI / 2, -0.14, 0),
    );

    this.flight = {
      entry,
      direction: 'eject',
      curve: new THREE.CubicBezierCurve3(
        startPos,
        outControl,
        dropControl,
        endPos,
      ),
      startQuat,
      endQuat: entry.restQuaternion.clone(),
      elapsed: 0,
      duration: this.prefersReducedMotion ? 0.05 : 0.55,
    };

    this.desiredCameraPos.copy(IDLE_CAMERA_POS);
    this.desiredCameraTarget.copy(IDLE_CAMERA_TARGET);
    this.cameraSettling = true;

    this.callbacks.onModeChange('EJECTING', this.activeDiskId);
  }

  public togglePause(): void {
    if (this.mode !== 'PLAYING') return;
    const nextPaused = !this.screenBridge.isPaused();
    this.screenBridge.setPaused(nextPaused);
    this.audio.playTick();
    this.callbacks.onPauseChange(nextPaused);
  }

  public sendKey(type: 'down' | 'up', code: string): void {
    if (this.mode !== 'PLAYING') return;
    this.screenBridge.onKey(type, code);
  }

  private triggerFigurineEasterEgg(): void {
    this.audio.playBlip(620, 0.07);
    this.figurineHopTimer = 0.48;
    if (this.mode === 'IDLE') {
      this.idleBios.pushStatusLine(
        'FIGURINE // ANTON.RESIN · STUDIO COMPANION ONLINE',
      );
      this.screenBridge.forceRender();
    }
  }

  public setVisible(isVisible: boolean): void {
    if (this.visible === isVisible) return;
    this.visible = isVisible;
    if (this.visible && !this.disposed && !this.contextLost) {
      this.lastTickTime = performance.now();
      this.scheduleNextFrame();
    } else {
      this.cancelScheduledFrame();
    }
  }

  public resize(width: number, height: number): void {
    if (this.disposed || width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    if (this.mobileMode) {
      this.applyMobileCameraImmediate();
    } else if (this.mode === 'PLAYING' || this.mode === 'INSERTING') {
      this.desiredCameraPos.copy(this.getFittedFocusCameraPos(false));
    }
  }

  private handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.contextLost = true;
    this.cancelScheduledFrame();
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.lastTickTime = performance.now();
    if (this.visible && !this.disposed) {
      this.scheduleNextFrame();
    }
  };

  private cancelScheduledFrame(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.fenceTimeoutId !== null) {
      clearTimeout(this.fenceTimeoutId);
      this.fenceTimeoutId = null;
    }
  }

  private scheduleNextFrame(): void {
    if (this.disposed || !this.visible || this.contextLost) return;

    if (this.isSoftwareGl) {
      // GPU-fence pacing prevents software WebGL from stalling Playwright/VDI main thread
      const gl = this.renderer.getContext();
      if ('fenceSync' in gl && typeof (gl as WebGL2RenderingContext).fenceSync === 'function') {
        const gl2 = gl as WebGL2RenderingContext;
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          gl2.flush();
          const poll = () => {
            if (this.disposed || !this.visible || this.contextLost) {
              gl2.deleteSync(sync);
              return;
            }
            const status = gl2.clientWaitSync(sync, 0, 0);
            if (
              status === gl2.ALREADY_SIGNALED ||
              status === gl2.CONDITION_SATISFIED ||
              status === gl2.WAIT_FAILED
            ) {
              gl2.deleteSync(sync);
              this.rafId = requestAnimationFrame(this.tick);
            } else {
              this.fenceTimeoutId = window.setTimeout(poll, 12);
            }
          };
          this.fenceTimeoutId = window.setTimeout(poll, 16);
          return;
        }
      }
      this.fenceTimeoutId = window.setTimeout(() => {
        this.rafId = requestAnimationFrame(this.tick);
      }, 24);
      return;
    }

    this.rafId = requestAnimationFrame(this.tick);
  }

  private tick = (now: number): void => {
    this.rafId = null;
    if (this.disposed || !this.visible || this.contextLost) return;

    const rawDt = Math.max((now - this.lastTickTime) / 1000, 0.001);
    const dt = Math.min(rawDt, 0.08);
    const animDt = Math.min(rawDt, 0.35);
    this.lastTickTime = now;
    this.elapsedSeconds += dt;

    // 1. Update CRT offscreen 2D engine (30fps gated inside ScreenBridge)
    this.screenBridge.step(dt);
    this.crtHandle.setTime(this.elapsedSeconds);

    // 2. Smoothly interpolate studio lighting mood
    const lightLerp = Math.min(1, dt * 6);
    this.bgColorCurrent.lerp(this.bgColorTarget, lightLerp);
    this.scene.background = this.bgColorCurrent;
    this.rig.wallBackdropMat.color.lerp(this.wallColorTarget, lightLerp);
    this.lampSpotLight.color.lerp(this.lampColorTarget, lightLerp);
    this.lampSpotLight.intensity = THREE.MathUtils.lerp(
      this.lampSpotLight.intensity,
      this.lampIntensityTarget,
      lightLerp,
    );
    this.hemiLight.color.lerp(this.hemiSkyTarget, lightLerp);
    this.hemiLight.groundColor.lerp(this.hemiGroundTarget, lightLerp);
    this.hemiLight.intensity = THREE.MathUtils.lerp(
      this.hemiLight.intensity,
      this.hemiIntensityTarget,
      lightLerp,
    );
    this.rimLight.intensity = THREE.MathUtils.lerp(
      this.rimLight.intensity,
      this.rimIntensityTarget,
      lightLerp,
    );

    // 3. Hover micro-lift for disks and wall frame edge highlights in IDLE
    if (this.mode === 'IDLE' && !this.mobileMode) {
      for (const [id, entry] of this.rig.diskEntries.entries()) {
        const isHovered = this.hoveredKind === 'disk' && this.hoveredId === id;
        const target = isHovered ? 1 : 0;
        entry.hoverProgress = THREE.MathUtils.lerp(
          entry.hoverProgress,
          target,
          Math.min(1, dt * 12),
        );
        const lift = entry.hoverProgress * (entry.meta.orientation === 'upright' ? 0.075 : 0.045);
        entry.group.position.set(
          entry.restPosition.x,
          entry.restPosition.y + lift,
          entry.restPosition.z,
        );
      }

      for (const frame of this.rig.wallFrames) {
        const isHovered =
          this.hoveredKind === 'frame' && this.hoveredId === frame.meta.id;
        frame.hoverProgress = THREE.MathUtils.lerp(
          frame.hoverProgress,
          isHovered ? 1 : 0,
          Math.min(1, dt * 10),
        );
        const shade = 0.07 + frame.hoverProgress * 0.25;
        frame.borderMat.color.setRGB(shade, shade, shade + 0.01);
      }
    }

    // 4. Figurine tactile hop easter egg
    if (this.figurineHopTimer > 0) {
      this.figurineHopTimer = Math.max(0, this.figurineHopTimer - dt);
      const t = 1 - this.figurineHopTimer / 0.48;
      const bounce = Math.sin(t * Math.PI) * 0.09;
      this.rig.figurineGroup.position.y = this.rig.figurineRestY + bounce;
      this.rig.figurineGroup.rotation.y = -0.36 + Math.sin(t * Math.PI * 2) * 0.28;
    } else {
      this.rig.figurineGroup.position.y = this.rig.figurineRestY;
    }

    // 5. Disk Bezier flight animation (INSERTING / EJECTING)
    if (this.flight) {
      this.flight.elapsed += animDt;
      const rawT = Math.min(1, this.flight.elapsed / this.flight.duration);
      const easedT = easeInOutCubic(rawT);
      const pos = this.flight.curve.getPoint(easedT);
      this.flight.entry.group.position.copy(pos);
      this.flight.entry.group.quaternion.slerpQuaternions(
        this.flight.startQuat,
        this.flight.endQuat,
        easedT,
      );

      if (rawT >= 1) {
        const completed = this.flight;
        this.flight = null;

        if (completed.direction === 'insert' && this.activeDiskId) {
          completed.entry.group.visible = false;
          const diskMeta = getDiskById(this.activeDiskId);
          const app = createDiskAppInstance(this.activeDiskId);
          this.screenBridge.mountApp(app);
          this.crtHandle.setTint(diskMeta?.phosphorTint ?? IDLE_PHOSPHOR_TINT);
          this.mode = 'PLAYING';
          this.rig.driveLedMat.emissiveIntensity = 1.25;
          this.callbacks.onPauseChange(false);
          this.callbacks.onModeChange('PLAYING', this.activeDiskId);
        } else if (completed.direction === 'eject') {
          completed.entry.group.position.copy(completed.entry.restPosition);
          completed.entry.group.quaternion.copy(completed.entry.restQuaternion);
          this.activeDiskId = null;
          this.mode = 'IDLE';
          this.rig.driveLedMat.emissiveIntensity = 0.15;
          if (!this.mobileMode) {
            this.controls.enabled = true;
          }
          this.callbacks.onModeChange('IDLE', null);
        }
      }
    }

    // 6. Camera transitions between IDLE orbit & PLAYING CRT focus
    if (this.mobileMode) {
      const mobilePos = this.getFittedFocusCameraPos(true);
      this.camera.position.copy(mobilePos);
      this.camera.lookAt(this.rig.crtFocusTarget);
    } else if (this.mode === 'INSERTING' || this.mode === 'PLAYING' || this.cameraSettling) {
      const camLerp = this.prefersReducedMotion ? 1 : Math.min(1, animDt * 6.5);
      this.camera.position.lerp(this.desiredCameraPos, camLerp);
      this.controls.target.lerp(this.desiredCameraTarget, camLerp);
      this.camera.lookAt(this.controls.target);

      if (
        this.mode === 'IDLE' &&
        this.camera.position.distanceTo(this.desiredCameraPos) < 0.015 &&
        this.controls.target.distanceTo(this.desiredCameraTarget) < 0.015
      ) {
        this.camera.position.copy(this.desiredCameraPos);
        this.controls.target.copy(this.desiredCameraTarget);
        this.cameraSettling = false;
        this.controls.update();
      }
    } else {
      this.controls.update();
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  public dispose(): void {
    this.disposed = true;
    this.cancelScheduledFrame();
    this.raycaster.dispose();
    this.controls.dispose();
    this.screenBridge.dispose();
    this.audio.dispose();
    this.crtHandle.dispose();
    this.rig.dispose();
    this.envRT.dispose();

    const dom = this.renderer.domElement;
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
