import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  canEjectDisk,
  canInsertDisk,
  canInspectCollectible,
  cycleLightingMood,
  getDiskById,
  IDLE_PHOSPHOR_TINT,
  type DiskId,
  type LightingMood,
  type WorkbenchMode,
} from '../data/diskManifest';
import { AudioSynth } from '../engine/AudioSynth';
import { ScreenBridge, type DiskApp } from '../engine/ScreenBridge';
import { IdleBiosApp } from '../engine/disks/IdleBiosApp';
import { AseetInspectorMini } from '../engine/disks/portfolio/AseetInspectorMini';
import { BloomHubPosMini } from '../engine/disks/portfolio/BloomHubPosMini';
import { BrewingBadMini } from '../engine/disks/portfolio/BrewingBadMini';
import { KlasikMini } from '../engine/disks/portfolio/KlasikMini';
import { KuryenTipidMini } from '../engine/disks/portfolio/KuryenTipidMini';
import { LiloGardenMini } from '../engine/disks/portfolio/LiloGardenMini';
import {
  DEFAULT_COMPANION_CONFIG,
  dispatchOpenCompanionChat,
  type CmsCompanionConfig,
} from '../../../lib/companionConfig';
import {
  DEFAULT_WORKBENCH_CONFIG,
  resolveDefaultBootDisk,
  resolveEffectiveDiskStatus,
  type CmsWorkbenchConfig,
} from '../../../lib/workbenchConfig';
import { createCrtMaterial, type CrtMaterialHandle } from './CrtMaterial';
import type { CollectibleId } from './DeskCollectibles';
import { buildDeskRig, type DeskRig, type DiskRigEntry } from './DeskGeometry';
import { RaycastController, type HoverInfo } from './RaycastController';
import { CHRISTMAS_CHANGE_EVENT } from '../../../lib/seasonal';
import { advanceAquaFlaskClickWindow } from '../../../lib/aquaFlaskTrigger';
import {
  WORKBENCH_ACTIVITY_EVENT,
  WORKBENCH_AUDIO_CUE_EVENT,
  type WorkbenchActivityDetail,
  type WorkbenchAudioCueDetail,
} from '../../../lib/telemetry';
import {
  clampMobileOverviewYaw,
  computeMobileOverviewPose,
  DESKTOP_CAMERA_FOV,
  easeOutCubic,
  MOBILE_CAMERA_TRANSITION_SEC,
  MOBILE_CRT_FOCUS_FOV,
  MOBILE_OVERVIEW_FOV,
  type MobileCameraState,
} from './mobileCameraRig';
import {
  acquireResilientWebGLContext,
  clearWebGLSafeTier,
  computeWorkbenchFrameDecision,
  computeWorkbenchQualityProfile,
  recordWebGLContextLoss,
  shouldUseSafeWebGLTier,
  type WorkbenchQualityProfile,
} from './webglContext';

export type { MobileCameraState } from './mobileCameraRig';

export interface InspectedCollectibleSummary {
  id: CollectibleId;
  title: string;
  subtitle: string;
  description: string;
}

export interface CrtViewportRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface DeskSceneCallbacks {
  onModeChange: (mode: WorkbenchMode, activeDiskId: DiskId | null) => void;
  onHoverChange: (hover: HoverInfo | null) => void;
  onWallFrameSelect: (projectSlug: string) => void;
  onLightingMoodChange: (mood: LightingMood) => void;
  onPauseChange: (paused: boolean) => void;
  onInspectChange: (item: InspectedCollectibleSummary | null) => void;
  onContextLostChange?: (lost: boolean) => void;
  onFirstFrameReady?: () => void;
  onCrtRectChange?: (rect: CrtViewportRect | null) => void;
  onMobileCameraStateChange?: (state: MobileCameraState) => void;
  onAdminTrigger?: () => void;
}

export interface DeskSceneOptions {
  container: HTMLElement;
  initialMood: LightingMood;
  prefersReducedMotion: boolean;
  mobileMode: boolean;
  workbenchConfig?: CmsWorkbenchConfig;
  companionConfig?: CmsCompanionConfig;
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

interface MobileCameraTween {
  fromPos: THREE.Vector3;
  toPos: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toTarget: THREE.Vector3;
  fromFov: number;
  toFov: number;
  elapsed: number;
  duration: number;
  targetState: MobileCameraState;
}

const IDLE_CAMERA_POS = new THREE.Vector3(0.02, 1.48, 4.78);
const IDLE_CAMERA_TARGET = new THREE.Vector3(0.0, 0.72, -0.14);

const INTERACTION_WAKE_MS = 550;
const ON_DEMAND_BIOS_POLL_MS = 500;

// Module-scope reusable scratch objects (zero per-frame GC allocation)
const _keyDummy = new THREE.Object3D();
const _mobileFrustum = new THREE.Frustum();
const _mobileProjScreenMatrix = new THREE.Matrix4();
const _mobileCullBox = new THREE.Box3();
const _crtCornerScratch = new THREE.Vector3();

async function loadDiskAppInstance(diskId: DiskId): Promise<DiskApp> {
  switch (diskId) {
    case 'bloomhub-pos':
      return new BloomHubPosMini();
    case 'kuryentipid':
      return new KuryenTipidMini();
    case 'lilo-garden':
      return new LiloGardenMini();
    case 'klasik-3d':
      return new KlasikMini();
    case 'aseet-view':
      return new AseetInspectorMini();
    case 'brewing-bad':
      return new BrewingBadMini();
    case 'super-tonio': {
      const { SuperTonioGame } = await import(
        '../engine/disks/arcade/SuperTonioGame'
      );
      return new SuperTonioGame();
    }
    case 'faith-87': {
      const { FaithHorrorGame } = await import(
        '../engine/disks/arcade/FaithHorrorGame'
      );
      return new FaithHorrorGame();
    }
    case 't-rex': {
      const { TRexGame } = await import('../engine/disks/arcade/TRexGame');
      return new TRexGame();
    }
    case 'snake': {
      const { SnakeGame } = await import('../engine/disks/arcade/SnakeGame');
      return new SnakeGame();
    }
    case 'swarm': {
      const { SwarmGame } = await import('../engine/disks/arcade/SwarmGame');
      return new SwarmGame();
    }
    case 'maze': {
      const { MazeGame } = await import('../engine/disks/arcade/MazeGame');
      return new MazeGame();
    }
    case 'tank90': {
      const { TankGame } = await import('../engine/disks/arcade/TankGame');
      return new TankGame();
    }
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
  private prefersReducedMotion: boolean;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private readonly crtHandle: CrtMaterialHandle;
  private readonly rig: DeskRig;
  private readonly raycaster: RaycastController;
  private readonly idleBios: IdleBiosApp;

  // Lights (single shadow caster + room-brightening bounce fill)
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly lampSpotLight: THREE.SpotLight;
  private readonly roomFillLight: THREE.PointLight;
  private readonly rimLight: THREE.DirectionalLight;

  // Runtime state
  private readonly isSoftwareGl: boolean;
  private readonly qualityProfile: WorkbenchQualityProfile;
  private readonly workbenchConfig: CmsWorkbenchConfig;
  private readonly companionConfig: CmsCompanionConfig;
  private companionExcitedTimer = 0;
  private mode: WorkbenchMode = 'IDLE';
  private activeDiskId: DiskId | null = null;
  private activeCollectibleId: CollectibleId | null = null;
  private lightingMood: LightingMood;
  private mobileMode: boolean;
  private mobileCameraState: MobileCameraState = 'mobile-overview';
  private mobileCurrentYaw = 0;
  private mobileTargetYaw = 0;
  private mobileCameraTween: MobileCameraTween | null = null;
  private visible = true;
  private suspended = false;
  private contextLost = false;
  private disposed = false;
  private diskLoadSeq = 0;
  private pendingDiskPromise: { diskId: DiskId; promise: Promise<DiskApp> } | null =
    null;

  // Hover, hardware & animation state
  private hoveredId: string | null = null;
  private hoveredKind: string | null = null;
  private flight: DiskFlightAnimation | null = null;
  private figurineHopTimer = 0;
  private usagiHopTimer = 0;
  private aquaFlaskTargetRotY = 0;
  private aquaFlaskCurrentRotY = 0;
  private aquaFlaskClickTimestamps: number[] = [];
  private readonly pressedKeys = new Set<string>();
  private stickTiltX = 0;
  private stickTiltZ = 0;
  private btnAPress = 0;
  private btnBPress = 0;

  private desiredCameraPos = IDLE_CAMERA_POS.clone();
  private desiredCameraTarget = IDLE_CAMERA_TARGET.clone();
  private readonly prevCameraPos = IDLE_CAMERA_POS.clone();
  private isOrbitDragging = false;
  private cameraSettling = false;
  private lightingSettling = false;
  private interactionAwakeUntil = 0;
  private lastTickTime = 0;
  private elapsedSeconds = 0;
  private rafId: number | null = null;
  private fenceTimeoutId: number | null = null;
  private deferredEnvTimeoutId: number | null = null;
  private shadowBakeRafId: number | null = null;
  private shadowNeedsUpdate = false;
  private forceNextRender = true;
  private lastEmittedPlaying = false;
  private lastEmittedMobile = false;

  // Scratch colors & dimmer targets for realistic 3-step architect lamp transitions
  private readonly bgColorCurrent = new THREE.Color('#2D2F36');
  private readonly bgColorTarget = new THREE.Color('#2D2F36');
  private readonly lampColorTarget = new THREE.Color('#FFF2DC');
  private readonly roomFillColorTarget = new THREE.Color('#F2F6FF');
  private readonly wallColorTarget = new THREE.Color('#3B3D46');
  private readonly hemiSkyTarget = new THREE.Color('#FFFFFF');
  private readonly hemiGroundTarget = new THREE.Color('#46423E');
  private lampIntensityTarget = 12.5;
  private roomFillIntensityTarget = 4.6;
  private hemiIntensityTarget = 1.75;
  private rimIntensityTarget = 1.25;
  private envIntensityTarget = 0.88;
  private bulbEmissiveTarget = 2.8;
  private innerShadeEmissiveTarget = 1.4;
  private beamOpacityTarget = 0.14;
  private dustOpacityTarget = 0.36;

  constructor(options: DeskSceneOptions) {
    this.container = options.container;
    this.callbacks = options.callbacks;
    this.prefersReducedMotion = options.prefersReducedMotion;
    this.lightingMood = options.initialMood;
    this.mobileMode = options.mobileMode;
    this.workbenchConfig = options.workbenchConfig ?? DEFAULT_WORKBENCH_CONFIG;
    this.companionConfig = options.companionConfig ?? DEFAULT_COMPANION_CONFIG;

    // Read non-sticky safe-tier status (only activates after 2+ context losses in one session)
    const storage =
      typeof window !== 'undefined' ? window.sessionStorage : null;
    const safeTier = shouldUseSafeWebGLTier(storage);

    // Acquire a resilient WebGL context on the single live canvas (no throwaway probe context)
    const canvas = document.createElement('canvas');
    const acquired = acquireResilientWebGLContext(canvas, {
      preferLowPower: safeTier,
    });
    if (!acquired) {
      throw new Error('Unable to acquire WebGL2 or WebGL1 rendering context');
    }

    this.isSoftwareGl = acquired.isSoftwareGl;
    this.qualityProfile = computeWorkbenchQualityProfile({
      isSoftwareGl: acquired.isSoftwareGl,
      isWebGL2: acquired.isWebGL2,
      mobileMode: this.mobileMode,
      devicePixelRatio:
        typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
      hardwareConcurrency:
        typeof navigator !== 'undefined'
          ? navigator.hardwareConcurrency
          : undefined,
      safeTier,
    });

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      context: acquired.gl,
      antialias: acquired.antialias,
      alpha: false,
      powerPreference: acquired.powerPreference,
      failIfMajorPerformanceCaveat: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.renderer.shadowMap.enabled = this.qualityProfile.enableShadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = false;
    this.renderer.setPixelRatio(this.qualityProfile.dprCap);

    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 320);
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
    this.camera.position.copy(IDLE_CAMERA_POS);

    // Offscreen 640×480 (supersampled 1280×960 on hardware WebGL2) CRT engine
    const effectiveMaxAnisotropy = Math.max(
      1,
      Math.min(
        this.qualityProfile.maxAnisotropy,
        this.renderer.capabilities.getMaxAnisotropy(),
      ),
    );
    this.audio = new AudioSynth();
    this.screenBridge = new ScreenBridge(
      this.audio,
      () => {
        // Zero-copy direct 2D CRT stage on mobile PLAYING skips WebGL texImage2D completely
        if (!this.isMobileDirect2dActive()) {
          this.crtHandle?.markDirty();
        }
      },
      this.qualityProfile.crtSupersampleScale,
    );
    this.crtHandle = createCrtMaterial(
      this.screenBridge.canvas,
      IDLE_PHOSPHOR_TINT,
      {
        isWebGL2: acquired.isWebGL2,
        maxAnisotropy: effectiveMaxAnisotropy,
      },
    );

    this.idleBios = new IdleBiosApp({
      mobileMode: this.mobileMode,
      mobileMenuActive: false,
      workbenchConfig: this.workbenchConfig,
      onMobileDiskBoot: (diskId) => {
        this.insertDisk(diskId);
      },
    });

    // Build modular 3D workbench rig (including keyboard, mini joystick, AquaFlask, forward lamp)
    this.rig = buildDeskRig(
      this.crtHandle.material,
      this.qualityProfile.enableShadows,
      effectiveMaxAnisotropy,
      this.workbenchConfig,
      this.companionConfig,
    );
    this.scene.add(this.rig.root);

    this.aquaFlaskTargetRotY = this.rig.aquaFlask.restRotationY;
    this.aquaFlaskCurrentRotY = this.rig.aquaFlask.restRotationY;

    // Studio lighting rig: realistic architect SpotLight + room bounce PointLight + Hemisphere + Rim
    this.hemiLight = new THREE.HemisphereLight('#FFFFFF', '#46423E', 1.75);
    this.scene.add(this.hemiLight);

    this.lampSpotLight = new THREE.SpotLight(
      '#FFF2DC',
      12.5,
      11.5,
      Math.PI / 2.6,
      0.72,
      1.2,
    );
    this.lampSpotLight.position.copy(this.rig.lamp.lampHeadWorldPos);
    this.lampSpotLight.target.position.copy(this.rig.lamp.lampTargetWorldPos);
    if (this.qualityProfile.enableShadows) {
      this.lampSpotLight.castShadow = true;
      this.lampSpotLight.shadow.mapSize.set(
        this.qualityProfile.shadowMapSize,
        this.qualityProfile.shadowMapSize,
      );
      this.lampSpotLight.shadow.camera.near = 0.25;
      this.lampSpotLight.shadow.camera.far = 4.6;
      this.lampSpotLight.shadow.bias = -0.00025;
      this.lampSpotLight.shadow.normalBias = 0.012;
      this.lampSpotLight.shadow.radius = 2.4;
    }
    this.scene.add(this.lampSpotLight);
    this.scene.add(this.lampSpotLight.target);

    // Overhead studio fill light scaled cleanly by the 3-step lamp dimmer
    this.roomFillLight = new THREE.PointLight('#F2F6FF', 4.6, 18, 1.0);
    this.roomFillLight.position.set(0.15, 2.6, 1.65);
    this.scene.add(this.roomFillLight);

    this.rimLight = new THREE.DirectionalLight('#E2E8F0', 1.25);
    this.rimLight.position.set(-2.6, 2.8, 1.8);
    this.scene.add(this.rimLight);

    // Apply initial lighting targets immediately (no flash on first frame)
    this.applyLightingTargets(this.lightingMood, true);

    // Clamped OrbitControls — strictly never hijacks vertical scroll
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(IDLE_CAMERA_TARGET);
    this.controls.enableZoom = false;
    this.controls.enablePan = false;
    this.controls.enableDamping = this.qualityProfile.enableDamping;
    this.controls.dampingFactor = 0.06;
    this.controls.minAzimuthAngle = -0.44;
    this.controls.maxAzimuthAngle = 0.44;
    this.controls.minPolarAngle = 1.08;
    this.controls.maxPolarAngle = 1.55;
    this.controls.addEventListener('start', this.handleControlsStart);
    this.controls.addEventListener('end', this.handleControlsEnd);
    this.controls.update();

    // Boot lightweight monochrome AV // BIOS standby screen immediately on both desktop & mobile
    this.screenBridge.mountApp(this.idleBios);
    this.screenBridge.forceRender();
    this.crtHandle.setTint(IDLE_PHOSPHOR_TINT);
    this.rig.driveLedMat.emissiveIntensity = 0.25;

    if (this.mobileMode) {
      // On mobile (<768px), land on full-desk portrait overview ('mobile-overview')
      // showing the entire workbench with the idle AV standby screen on the CRT
      this.mobileCameraState = 'mobile-overview';
      this.mobileCurrentYaw = 0;
      this.mobileTargetYaw = 0;
      this.renderer.domElement.style.touchAction = 'pan-y';
      this.applyMobileCameraImmediate();
      this.callbacks.onMobileCameraStateChange?.('mobile-overview');
    }
    this.crtHandle.setCloseUpMode(false);
    this.syncMobileFrustumCulling();
    this.emitCrtViewportRect();
    this.emitWorkbenchActivity(true);

    // Raycast controller for hover, disk insert, wall frames, lamp, Usagi, keyboard/joystick, AquaFlask & CRT
    this.raycaster = new RaycastController({
      domElement: this.renderer.domElement,
      camera: this.camera,
      interactiveMeshes: this.rig.interactiveMeshes,
      crtScreenMesh: this.rig.crtScreenMesh,
      crtMonitorCollider: this.rig.crtMonitorCollider,
      getMode: () => this.mode,
      isMobileMode: () => this.mobileMode,
      getMobileCameraState: () => this.mobileCameraState,
      onHoverChange: (hover) => {
        const prevAnimated =
          this.hoveredKind === 'disk' || this.hoveredKind === 'frame';
        this.hoveredId = hover?.id ?? null;
        this.hoveredKind = hover?.kind ?? null;
        const nextAnimated =
          this.hoveredKind === 'disk' || this.hoveredKind === 'frame';
        if (prevAnimated || nextAnimated) {
          this.wakeInteraction(450);
        }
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
      onUsagiClick: () => {
        this.triggerUsagiEasterEgg();
      },
      onCompanionClick: () => {
        this.companionExcitedTimer = 0.85;
        this.audio.playCompanionChirp();
        dispatchOpenCompanionChat();
        this.wakeInteraction(850);
      },
      onHardwareClick: () => {
        this.audio.playTick();
        if (this.mode === 'IDLE' && this.screenBridge.getActiveApp() === this.idleBios) {
          this.idleBios.pushStatusLine('INPUT // READY · SELECT ANY FLOPPY DISK TO BOOT');
          this.screenBridge.forceRender();
        }
        this.wakeInteraction(350);
      },
      onAquaFlaskClick: () => {
        this.triggerAquaFlaskSpin();
      },
      onCollectibleClick: (collectibleId) => {
        this.inspectCollectible(collectibleId);
      },
      onCrtClickInIdle: () => {
        const defaultDisk = resolveDefaultBootDisk(this.workbenchConfig);
        if (defaultDisk) {
          this.insertDisk(defaultDisk);
          return;
        }
        this.audio.playTick();
        if (this.mode === 'IDLE' && this.screenBridge.getActiveApp() === this.idleBios) {
          this.idleBios.pushStatusLine('CRT // STANDBY · NO ACTIVE DISKS AVAILABLE');
          this.screenBridge.forceRender();
        }
        this.wakeInteraction(350);
      },
      onMobileCrtFocusRequest: () => {
        this.enterMobileCrtFocus();
      },
      onMobileOverviewOrbitDrag: (deltaX, viewportWidth) => {
        this.handleMobileOverviewOrbitDrag(deltaX, viewportWidth);
      },
      onCrtPointer: (type, x, y) => {
        this.wakeInteraction();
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
    if (typeof window !== 'undefined') {
      window.addEventListener(CHRISTMAS_CHANGE_EVENT, this.handleChristmasChange);
      window.addEventListener(
        WORKBENCH_AUDIO_CUE_EVENT,
        this.handleWorkbenchAudioCue,
      );
    }

    this.lastTickTime = performance.now();
    // Frame 1: render immediately without blocking on synchronous compile(), PMREM, or shadow bake
    this.renderer.render(this.scene, this.camera);
    this.shadowBakeRafId = requestAnimationFrame(() => {
      this.shadowBakeRafId = null;
      if (this.disposed) return;
      if (!safeTier && typeof window !== 'undefined') {
        clearWebGLSafeTier(window.sessionStorage);
      }
      this.callbacks.onFirstFrameReady?.();

      // Frame 2: bake static studio shadow map once asynchronously
      if (this.qualityProfile.enableShadows && !this.contextLost) {
        this.shadowNeedsUpdate = true;
        this.wakeInteraction(120);
      }

      // Deferred post-first-paint PMREM RoomEnvironment for crisp PBR metallic reflections
      if (this.qualityProfile.useEnvironmentMap && !this.contextLost) {
        this.deferredEnvTimeoutId = window.setTimeout(() => {
          this.deferredEnvTimeoutId = null;
          if (this.disposed || this.contextLost || !this.visible) return;
          try {
            const pmrem = new THREE.PMREMGenerator(this.renderer);
            const roomEnv = new RoomEnvironment();
            const envTarget = pmrem.fromScene(roomEnv, 0.04);
            roomEnv.dispose();
            pmrem.dispose();
            if (this.disposed) {
              envTarget.dispose();
              return;
            }
            this.envRT = envTarget;
            this.scene.environment = envTarget.texture;
            this.scene.environmentIntensity = this.envIntensityTarget;
            this.forceNextRender = true;
            this.wakeInteraction(120);
          } catch {
            this.envRT = null;
          }
        }, 120);
      }
    });
    this.scheduleNextFrame(false, false);
  }

  public setReducedMotion(reduced: boolean): void {
    if (this.prefersReducedMotion === reduced) return;
    this.prefersReducedMotion = reduced;
    this.wakeInteraction(250);
  }

  public setTelemetry(
    visits: number | null,
    latestDispatch: string | null,
  ): void {
    if (this.disposed) return;
    const changed = this.idleBios.setTelemetry(visits, latestDispatch);
    if (
      changed &&
      !this.contextLost &&
      this.mode === 'IDLE' &&
      this.screenBridge.getActiveApp() === this.idleBios
    ) {
      this.screenBridge.forceRender();
      this.wakeInteraction(160);
    }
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
    this.applyLightingTargets(mood, this.prefersReducedMotion);
    this.lightingSettling = !this.prefersReducedMotion;
    this.wakeInteraction();
    this.callbacks.onLightingMoodChange(mood);
  }

  public toggleLightingMood(): void {
    const next = cycleLightingMood(this.lightingMood);
    this.audio.playTick();
    this.setLightingMood(next);
  }

  private applyLightingTargets(mood: LightingMood, immediate: boolean): void {
    if (mood === 'bright') {
      // Bright: crisp overhead studio fill + hemisphere separation + warm architect key
      this.bgColorTarget.set('#2E3038');
      this.wallColorTarget.set('#3E414B');
      this.lampColorTarget.set('#FFF2DC');
      this.roomFillColorTarget.set('#EEF4FF');
      this.hemiSkyTarget.set('#FFFFFF');
      this.hemiGroundTarget.set('#504B46');
      this.lampIntensityTarget = 12.8;
      this.roomFillIntensityTarget = 5.2;
      this.hemiIntensityTarget = 1.9;
      this.rimIntensityTarget = 1.35;
      this.envIntensityTarget = 0.92;
      this.bulbEmissiveTarget = 2.8;
      this.innerShadeEmissiveTarget = 1.4;
      this.beamOpacityTarget = 0.14;
      this.dustOpacityTarget = 0.36;
      this.rig.lamp.bulbMat.emissive.set('#FFE4B8');
      this.rig.lamp.innerShadeMat.emissive.set('#FFE0AD');
    } else if (mood === 'warm') {
      // Warm Desk Pool: cozy warm architect cone balanced by cool overhead fill & lifted hemisphere
      // so dark anodized hardware, walnut desk, floppy racks, and wall frames never crush to black
      this.bgColorTarget.set('#15161C');
      this.wallColorTarget.set('#22242D');
      this.lampColorTarget.set('#FFD28E');
      this.roomFillColorTarget.set('#DCE7FA');
      this.hemiSkyTarget.set('#CBD5E8');
      this.hemiGroundTarget.set('#342C26');
      this.lampIntensityTarget = 16.5;
      this.roomFillIntensityTarget = 1.65;
      this.hemiIntensityTarget = 0.92;
      this.rimIntensityTarget = 0.68;
      this.envIntensityTarget = 0.58;
      this.bulbEmissiveTarget = 3.2;
      this.innerShadeEmissiveTarget = 1.7;
      this.beamOpacityTarget = 0.24;
      this.dustOpacityTarget = 0.64;
      this.rig.lamp.bulbMat.emissive.set('#FFCA7A');
      this.rig.lamp.innerShadeMat.emissive.set('#FFC774');
    } else {
      // Off: lamp completely unlit, crisp cool overhead studio ambient + CRT phosphor glow
      this.bgColorTarget.set('#101218');
      this.wallColorTarget.set('#1C1F2A');
      this.lampColorTarget.set('#FFD08A');
      this.roomFillColorTarget.set('#C8D9F5');
      this.hemiSkyTarget.set('#B6C5E0');
      this.hemiGroundTarget.set('#222630');
      this.lampIntensityTarget = 0.0;
      this.roomFillIntensityTarget = 1.15;
      this.hemiIntensityTarget = 0.82;
      this.rimIntensityTarget = 0.55;
      this.envIntensityTarget = 0.48;
      this.bulbEmissiveTarget = 0.0;
      this.innerShadeEmissiveTarget = 0.0;
      this.beamOpacityTarget = 0.0;
      this.dustOpacityTarget = 0.0;
    }

    if (immediate) {
      this.bgColorCurrent.copy(this.bgColorTarget);
      this.scene.background = this.bgColorCurrent;
      this.rig.wallBackdropMat.color.copy(this.wallColorTarget);
      this.lampSpotLight.color.copy(this.lampColorTarget);
      this.lampSpotLight.intensity = this.lampIntensityTarget;
      this.roomFillLight.color.copy(this.roomFillColorTarget);
      this.roomFillLight.intensity = this.roomFillIntensityTarget;
      this.hemiLight.color.copy(this.hemiSkyTarget);
      this.hemiLight.groundColor.copy(this.hemiGroundTarget);
      this.hemiLight.intensity = this.hemiIntensityTarget;
      this.rimLight.intensity = this.rimIntensityTarget;
      this.scene.environmentIntensity = this.envIntensityTarget;
      this.rig.lamp.bulbMat.emissiveIntensity = this.bulbEmissiveTarget;
      this.rig.lamp.innerShadeMat.emissiveIntensity = this.innerShadeEmissiveTarget;
      this.rig.lamp.beamMaterial.uniforms.uOpacity.value = this.beamOpacityTarget;
      this.rig.lamp.dustMaterial.uniforms.uOpacity.value = this.dustOpacityTarget;
    }
  }

  public setMobileMode(mobile: boolean): void {
    if (this.mobileMode === mobile) return;
    this.mobileMode = mobile;
    this.mobileCameraTween = null;

    if (mobile) {
      this.mobileCameraState =
        this.mode === 'PLAYING' ? 'mobile-crt-focus' : 'mobile-overview';
      this.mobileCurrentYaw = 0;
      this.mobileTargetYaw = 0;
      this.renderer.domElement.style.touchAction = 'pan-y';
      this.idleBios.setMobileMode(true);
      this.idleBios.setMobileMenuActive(
        this.mobileCameraState === 'mobile-crt-focus',
      );
      this.raycaster.clearHover();
      this.applyMobileCameraImmediate();
      this.callbacks.onMobileCameraStateChange?.(this.mobileCameraState);
    } else {
      this.renderer.domElement.style.touchAction = 'none';
      this.idleBios.setMobileMode(false);
      this.camera.fov = DESKTOP_CAMERA_FOV;
      this.camera.updateProjectionMatrix();
      if (this.mode === 'IDLE') {
        this.controls.enabled = true;
        this.desiredCameraPos.copy(IDLE_CAMERA_POS);
        this.desiredCameraTarget.copy(IDLE_CAMERA_TARGET);
        this.cameraSettling = true;
      }
    }

    if (
      this.mode === 'IDLE' &&
      this.screenBridge.getActiveApp() === this.idleBios
    ) {
      this.screenBridge.forceRender();
      this.wakeInteraction(160);
    }

    this.crtHandle.setCloseUpMode(
      this.mode === 'PLAYING' ||
        (mobile && this.mobileCameraState === 'mobile-crt-focus'),
    );
    this.syncMobileFrustumCulling();
    this.emitCrtViewportRect();
    if (!mobile && this.mode === 'PLAYING') {
      this.crtHandle.markDirty();
    }
    this.emitWorkbenchActivity();
    this.forceNextRender = true;
    this.wakeInteraction(220);
  }

  public getMobileCameraState(): MobileCameraState {
    return this.mobileCameraState;
  }

  /**
   * Transitions mobile camera from full-desk 'mobile-overview' (FOV 48°)
   * into close-up 'mobile-crt-focus' (FOV 36°) over ~550ms cubic ease-out,
   * switching the CRT from the idle AV screen to the interactive BIOS menu.
   */
  public enterMobileCrtFocus(): void {
    if (!this.mobileMode || this.disposed) return;
    if (
      this.mobileCameraState === 'mobile-crt-focus' &&
      !this.mobileCameraTween
    ) {
      return;
    }

    this.audio.playTick();
    this.mobileCameraState = 'mobile-crt-focus';
    this.idleBios.setMobileMenuActive(true);
    this.crtHandle.setCloseUpMode(true);
    this.crtHandle.markDirty();
    this.screenBridge.forceRender();
    this.callbacks.onMobileCameraStateChange?.('mobile-crt-focus');

    const targetPos = this.getFittedFocusCameraPos(true, MOBILE_CRT_FOCUS_FOV);
    const targetLook = this.rig.crtFocusTarget.clone();

    if (this.prefersReducedMotion) {
      this.mobileCameraTween = null;
      this.camera.fov = MOBILE_CRT_FOCUS_FOV;
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(targetPos);
      this.controls.target.copy(targetLook);
      this.camera.lookAt(targetLook);
      this.syncMobileFrustumCulling();
      this.emitCrtViewportRect();
      this.forceNextRender = true;
      this.wakeInteraction(220);
      return;
    }

    this.mobileCameraTween = {
      fromPos: this.camera.position.clone(),
      toPos: targetPos,
      fromTarget: this.controls.target.clone(),
      toTarget: targetLook,
      fromFov: this.camera.fov,
      toFov: MOBILE_CRT_FOCUS_FOV,
      elapsed: 0,
      duration: MOBILE_CAMERA_TRANSITION_SEC,
      targetState: 'mobile-crt-focus',
    };
    this.forceNextRender = true;
    this.wakeInteraction(700);
  }

  /**
   * Zooms mobile camera back out from 'mobile-crt-focus' (or an active game/disk)
   * into 'mobile-overview' (FOV 48°) over ~550ms cubic ease-out and restores the
   * CRT to the idle AV standby screen.
   */
  public returnToMobileOverview(): void {
    if (!this.mobileMode || this.disposed) return;

    // Cleanly stop & unmount any active disk/game on mobile before zooming back out
    if (this.mode === 'PLAYING' || this.mode === 'INSERTING') {
      this.diskLoadSeq += 1;
      this.pendingDiskPromise = null;
      if (this.activeDiskId) {
        const entry = this.rig.diskEntries.get(this.activeDiskId);
        if (entry) {
          entry.group.visible = true;
          entry.group.position.copy(entry.restPosition);
          entry.group.quaternion.copy(entry.restQuaternion);
        }
      }
      this.pressedKeys.clear();
      this.activeDiskId = null;
      this.mode = 'IDLE';
      this.screenBridge.setPaused(false);
      this.screenBridge.mountApp(this.idleBios);
      this.crtHandle.setTint(IDLE_PHOSPHOR_TINT);
      this.crtHandle.setScanlineIntensity(0.035);
      this.rig.driveLedMat.emissiveIntensity = 0.15;
      this.callbacks.onPauseChange(false);
      this.callbacks.onModeChange('IDLE', null);
      this.emitWorkbenchActivity();
    }

    this.audio.playTick();
    this.mobileCameraState = 'mobile-overview';
    this.idleBios.setMobileMenuActive(false);
    this.crtHandle.setCloseUpMode(false);
    this.crtHandle.markDirty();
    this.screenBridge.forceRender();
    this.callbacks.onCrtRectChange?.(null);
    this.callbacks.onMobileCameraStateChange?.('mobile-overview');

    // Immediately un-cull all desk props before pulling back so nothing pops in mid-glide
    this.syncMobileFrustumCulling();

    const overviewPose = computeMobileOverviewPose(
      this.camera.aspect,
      this.mobileCurrentYaw,
    );
    const targetPos = new THREE.Vector3(
      overviewPose.position.x,
      overviewPose.position.y,
      overviewPose.position.z,
    );
    const targetLook = new THREE.Vector3(
      overviewPose.target.x,
      overviewPose.target.y,
      overviewPose.target.z,
    );

    if (this.prefersReducedMotion) {
      this.mobileCameraTween = null;
      this.camera.fov = MOBILE_OVERVIEW_FOV;
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(targetPos);
      this.controls.target.copy(targetLook);
      this.camera.lookAt(targetLook);
      this.forceNextRender = true;
      this.wakeInteraction(220);
      return;
    }

    this.mobileCameraTween = {
      fromPos: this.camera.position.clone(),
      toPos: targetPos,
      fromTarget: this.controls.target.clone(),
      toTarget: targetLook,
      fromFov: this.camera.fov,
      toFov: MOBILE_OVERVIEW_FOV,
      elapsed: 0,
      duration: MOBILE_CAMERA_TRANSITION_SEC,
      targetState: 'mobile-overview',
    };
    this.forceNextRender = true;
    this.wakeInteraction(700);
  }

  private handleMobileOverviewOrbitDrag(
    deltaX: number,
    viewportWidth: number,
  ): void {
    if (
      !this.mobileMode ||
      this.mobileCameraState !== 'mobile-overview' ||
      this.mobileCameraTween
    ) {
      return;
    }
    const sensitivity = 1.25;
    const deltaYaw = -(deltaX / Math.max(viewportWidth, 240)) * sensitivity;
    const nextYaw = clampMobileOverviewYaw(this.mobileTargetYaw + deltaYaw);
    if (Math.abs(nextYaw - this.mobileTargetYaw) > 1e-5) {
      this.mobileTargetYaw = nextYaw;
      this.wakeInteraction(450);
    }
  }

  private isMobileDirect2dActive(): boolean {
    return (
      this.mobileMode &&
      this.mobileCameraState === 'mobile-crt-focus' &&
      !this.mobileCameraTween &&
      this.mode === 'PLAYING'
    );
  }

  /**
   * Projects the 4 corners of `crtScreenMesh` into exact container CSS coordinates
   * so mobile PLAYING mode can mount the native 2D ScreenBridge canvas pixel-for-pixel
   * inside the static 3D CRT monitor bezel with zero WebGL texture uploads.
   */
  private emitCrtViewportRect(): void {
    if (!this.callbacks.onCrtRectChange) return;
    if (
      !this.mobileMode ||
      this.mobileCameraState !== 'mobile-crt-focus' ||
      this.mobileCameraTween !== null
    ) {
      this.callbacks.onCrtRectChange(null);
      return;
    }

    const viewW = Math.max(this.container.clientWidth, 1);
    const viewH = Math.max(this.container.clientHeight, 1);
    this.camera.updateMatrixWorld(true);
    this.rig.crtScreenMesh.updateMatrixWorld(true);

    const halfW = 1.14 / 2;
    const halfH = 0.855 / 2;
    const localCorners: ReadonlyArray<[number, number]> = [
      [-halfW, halfH],
      [halfW, halfH],
      [-halfW, -halfH],
      [halfW, -halfH],
    ];

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const [cx, cy] of localCorners) {
      _crtCornerScratch
        .set(cx, cy, 0)
        .applyMatrix4(this.rig.crtScreenMesh.matrixWorld)
        .project(this.camera);
      const sx = (_crtCornerScratch.x * 0.5 + 0.5) * viewW;
      const sy = (-_crtCornerScratch.y * 0.5 + 0.5) * viewH;
      if (sx < minX) minX = sx;
      if (sx > maxX) maxX = sx;
      if (sy < minY) minY = sy;
      if (sy > maxY) maxY = sy;
    }

    const width = Math.max(0, maxX - minX);
    const height = Math.max(0, maxY - minY);
    if (width < 40 || height < 30) {
      this.callbacks.onCrtRectChange(null);
      return;
    }

    this.callbacks.onCrtRectChange({
      left: minX,
      top: minY,
      width,
      height,
    });
  }

  /**
   * Computes exact camera-frustum visibility once per mobile layout change so off-camera
   * room props (daisy, shelf, keyboard, joystick, floppy trays, dust) are skipped on mobile
   * with zero visual difference at any portrait or landscape aspect ratio.
   */
  private syncMobileFrustumCulling(): void {
    const activeDiskGroup =
      this.mode === 'PLAYING' && this.activeDiskId
        ? this.rig.diskEntries.get(this.activeDiskId)?.group ?? null
        : null;

    if (
      !this.mobileMode ||
      this.mobileCameraState === 'mobile-overview' ||
      this.mobileCameraTween !== null
    ) {
      for (const obj of this.rig.mobileCullableObjects) {
        if (this.mobileMode && obj === this.rig.lamp.dustPoints) {
          obj.visible = false;
          continue;
        }
        obj.visible = obj !== activeDiskGroup;
      }
      return;
    }

    this.camera.updateMatrixWorld(true);
    this.rig.root.updateMatrixWorld(true);
    _mobileProjScreenMatrix.multiplyMatrices(
      this.camera.projectionMatrix,
      this.camera.matrixWorldInverse,
    );
    _mobileFrustum.setFromProjectionMatrix(_mobileProjScreenMatrix);

    for (const obj of this.rig.mobileCullableObjects) {
      if (obj === this.rig.lamp.dustPoints || obj === activeDiskGroup) {
        obj.visible = false;
        continue;
      }
      _mobileCullBox.setFromObject(obj);
      if (_mobileCullBox.isEmpty()) {
        obj.visible = false;
        continue;
      }
      _mobileCullBox.expandByScalar(0.08);
      obj.visible = _mobileFrustum.intersectsBox(_mobileCullBox);
    }
  }

  private emitWorkbenchActivity(force = false): void {
    if (typeof window === 'undefined') return;
    const playing = !this.disposed && this.mode === 'PLAYING';
    const mobile = this.mobileMode;
    if (
      !force &&
      playing === this.lastEmittedPlaying &&
      mobile === this.lastEmittedMobile
    ) {
      return;
    }
    this.lastEmittedPlaying = playing;
    this.lastEmittedMobile = mobile;
    const detail: WorkbenchActivityDetail = { playing, mobile };
    window.dispatchEvent(new CustomEvent(WORKBENCH_ACTIVITY_EVENT, { detail }));
  }

  private computeAspectFittedCrtDistance(
    extraPadding = 1.18,
    fovOverride?: number,
  ): number {
    const effectiveFov = fovOverride ?? this.camera.fov;
    const fovRad = THREE.MathUtils.degToRad(effectiveFov);
    const halfTanV = Math.tan(fovRad / 2);
    const halfTanH = halfTanV * Math.max(this.camera.aspect, 0.6);
    const screenHalfW = (1.14 * extraPadding) / 2;
    const screenHalfH = (0.855 * extraPadding) / 2;
    return Math.max(screenHalfH / halfTanV, screenHalfW / halfTanH);
  }

  private getFittedFocusCameraPos(
    isMobile: boolean,
    fovOverride?: number,
  ): THREE.Vector3 {
    const dist = this.computeAspectFittedCrtDistance(
      isMobile ? 1.1 : 1.24,
      fovOverride,
    );
    return new THREE.Vector3(
      this.rig.crtFocusTarget.x,
      this.rig.crtFocusTarget.y + 0.01,
      this.rig.crtFocusTarget.z + dist,
    );
  }

  private applyMobileCameraImmediate(): void {
    this.controls.enabled = false;
    this.mobileCameraTween = null;

    if (this.mobileCameraState === 'mobile-overview') {
      const pose = computeMobileOverviewPose(
        this.camera.aspect,
        this.mobileCurrentYaw,
      );
      if (this.camera.fov !== pose.fov) {
        this.camera.fov = pose.fov;
        this.camera.updateProjectionMatrix();
      }
      this.camera.position.set(
        pose.position.x,
        pose.position.y,
        pose.position.z,
      );
      this.controls.target.set(pose.target.x, pose.target.y, pose.target.z);
      this.camera.lookAt(this.controls.target);
      this.desiredCameraPos.copy(this.camera.position);
      this.desiredCameraTarget.copy(this.controls.target);
      this.cameraSettling = false;
      return;
    }

    if (this.camera.fov !== MOBILE_CRT_FOCUS_FOV) {
      this.camera.fov = MOBILE_CRT_FOCUS_FOV;
      this.camera.updateProjectionMatrix();
    }
    const mobilePos = this.getFittedFocusCameraPos(true, MOBILE_CRT_FOCUS_FOV);
    this.camera.position.copy(mobilePos);
    this.camera.lookAt(this.rig.crtFocusTarget);
    this.controls.target.copy(this.rig.crtFocusTarget);
    this.desiredCameraPos.copy(mobilePos);
    this.desiredCameraTarget.copy(this.rig.crtFocusTarget);
    this.cameraSettling = false;
  }

  private mountDiskAppAsync(diskId: DiskId): void {
    const seq = ++this.diskLoadSeq;
    const loader =
      this.pendingDiskPromise?.diskId === diskId
        ? this.pendingDiskPromise.promise
        : loadDiskAppInstance(diskId);
    this.pendingDiskPromise = null;

    void loader.then((app) => {
      if (this.disposed || seq !== this.diskLoadSeq || this.activeDiskId !== diskId) {
        return;
      }
      this.screenBridge.mountApp(app);
      this.screenBridge.forceRender();
    });
  }

  public insertDisk(diskId: DiskId): void {
    const meta = getDiskById(diskId);
    const entry = this.rig.diskEntries.get(diskId);
    if (!meta || !entry) return;

    const eff = resolveEffectiveDiskStatus(
      meta.id,
      meta.group,
      this.workbenchConfig,
    );
    if (eff.status !== 'active') {
      this.audio.playAlertBuzz();
      if (this.screenBridge.getActiveApp() === this.idleBios) {
        this.idleBios.pushStatusLine(
          eff.status === 'locked'
            ? `[LOCKED] ${meta.fileName} · ${eff.statusLabel || 'MAINTENANCE'}`
            : `[UNAVAILABLE] ${meta.fileName}`,
        );
        this.screenBridge.forceRender();
      }
      this.wakeInteraction(300);
      return;
    }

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
      if (
        this.mobileCameraState !== 'mobile-crt-focus' ||
        this.mobileCameraTween !== null
      ) {
        this.mobileCameraState = 'mobile-crt-focus';
        this.idleBios.setMobileMenuActive(true);
        this.applyMobileCameraImmediate();
        this.syncMobileFrustumCulling();
        this.callbacks.onMobileCameraStateChange?.('mobile-crt-focus');
      }
      this.activeDiskId = diskId;
      this.mode = 'PLAYING';
      this.audio.playDiskInsert();
      this.idleBios.pushStatusLine(`LOADING ${meta.fileName}...`);
      this.screenBridge.mountApp(this.idleBios);
      this.screenBridge.forceRender();
      this.mountDiskAppAsync(diskId);
      this.crtHandle.setTint(meta.phosphorTint);
      this.crtHandle.setScanlineIntensity(0.085);
      this.crtHandle.setCloseUpMode(true);
      this.rig.driveLedMat.emissiveIntensity = 1.4;
      this.emitCrtViewportRect();
      this.callbacks.onPauseChange(false);
      this.callbacks.onModeChange('PLAYING', diskId);
      this.emitWorkbenchActivity();
      this.forceNextRender = true;
      this.wakeInteraction(350);
      return;
    }

    if (!canInsertDisk(this.mode)) return;

    this.mode = 'INSERTING';
    this.activeDiskId = diskId;
    this.controls.enabled = false;
    this.raycaster.clearHover();
    this.audio.playDiskInsert();
    this.idleBios.pushStatusLine(`LOADING ${meta.fileName}...`);
    // Kick off dynamic module fetch immediately so it resolves during the disk flight arc
    this.pendingDiskPromise = { diskId, promise: loadDiskAppInstance(diskId) };
    this.rig.driveLedMat.emissiveIntensity = 2.0;
    this.wakeInteraction();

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
      duration: this.prefersReducedMotion ? 0.05 : 0.6,
    };

    this.desiredCameraPos.copy(this.getFittedFocusCameraPos(false));
    this.desiredCameraTarget.copy(this.rig.crtFocusTarget);
    this.cameraSettling = true;

    this.callbacks.onModeChange('INSERTING', diskId);
  }

  /**
   * External cross-link entrypoint (e.g., Studio Monitor "[Boot Mini-Disk on CRT ↑]").
   * Cleanly swaps out any active disk or collectible inspection on desktop,
   * focuses mobile-crt-focus on mobile, and boots the requested project mini-disk.
   */
  public bootDiskFromExternal(diskId: DiskId): void {
    if (this.disposed) return;
    const meta = getDiskById(diskId);
    const entry = this.rig.diskEntries.get(diskId);
    if (!meta || !entry) return;
    if (
      resolveEffectiveDiskStatus(meta.id, meta.group, this.workbenchConfig)
        .status !== 'active'
    ) {
      return;
    }

    if (this.mobileMode) {
      this.screenBridge.setPaused(false);
      this.insertDisk(diskId);
      return;
    }

    if (this.mode === 'PLAYING' && this.activeDiskId === diskId) {
      if (this.screenBridge.isPaused()) {
        this.screenBridge.setPaused(false);
        this.callbacks.onPauseChange(false);
      }
      this.desiredCameraPos.copy(this.getFittedFocusCameraPos(false));
      this.desiredCameraTarget.copy(this.rig.crtFocusTarget);
      this.cameraSettling = true;
      this.audio.playTick();
      this.forceNextRender = true;
      this.wakeInteraction(550);
      return;
    }

    if (this.mode === 'INSERTING' && this.activeDiskId === diskId) {
      this.wakeInteraction(650);
      return;
    }

    if (this.mode === 'INSPECTING') {
      this.activeCollectibleId = null;
      this.mode = 'IDLE';
      this.controls.enabled = false;
      this.controls.enableZoom = false;
      this.controls.minAzimuthAngle = -0.44;
      this.controls.maxAzimuthAngle = 0.44;
      this.controls.minPolarAngle = 1.08;
      this.controls.maxPolarAngle = 1.55;
      this.controls.minDistance = 0;
      this.controls.maxDistance = Infinity;
      this.callbacks.onInspectChange(null);
    } else if (this.mode !== 'IDLE') {
      this.diskLoadSeq += 1;
      this.pendingDiskPromise = null;
      this.flight = null;
      if (this.activeDiskId) {
        const prevEntry = this.rig.diskEntries.get(this.activeDiskId);
        if (prevEntry) {
          prevEntry.group.visible = true;
          prevEntry.group.position.copy(prevEntry.restPosition);
          prevEntry.group.quaternion.copy(prevEntry.restQuaternion);
        }
      }
      this.pressedKeys.clear();
      this.activeDiskId = null;
      this.mode = 'IDLE';
      this.screenBridge.setPaused(false);
      this.screenBridge.mountApp(this.idleBios);
      this.crtHandle.setTint(IDLE_PHOSPHOR_TINT);
      this.crtHandle.setScanlineIntensity(0.035);
      this.callbacks.onPauseChange(false);
    }

    this.insertDisk(diskId);
  }

  public ejectDisk(): void {
    if (!canEjectDisk(this.mode) || !this.activeDiskId) return;
    const entry = this.rig.diskEntries.get(this.activeDiskId);
    if (!entry) return;

    this.pressedKeys.clear();
    this.audio.playDiskEject();
    this.screenBridge.mountApp(this.idleBios);
    this.crtHandle.setTint(IDLE_PHOSPHOR_TINT);
    this.crtHandle.setScanlineIntensity(0.035);
    this.callbacks.onPauseChange(false);

    if (this.mobileMode) {
      entry.group.visible = true;
      entry.group.position.copy(entry.restPosition);
      entry.group.quaternion.copy(entry.restQuaternion);
      this.activeDiskId = null;
      this.mode = 'IDLE';
      this.rig.driveLedMat.emissiveIntensity = 0.15;
      this.crtHandle.markDirty();
      this.screenBridge.forceRender();
      this.callbacks.onModeChange('IDLE', null);
      this.emitWorkbenchActivity();
      this.forceNextRender = true;
      this.wakeInteraction(220);
      return;
    }

    this.mode = 'EJECTING';
    this.rig.driveLedMat.emissiveIntensity = 1.0;
    this.wakeInteraction();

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
      duration: this.prefersReducedMotion ? 0.05 : 0.5,
    };

    this.desiredCameraPos.copy(IDLE_CAMERA_POS);
    this.desiredCameraTarget.copy(IDLE_CAMERA_TARGET);
    this.cameraSettling = true;

    this.callbacks.onModeChange('EJECTING', this.activeDiskId);
  }

  public inspectCollectible(collectibleId: CollectibleId): void {
    if (!canInspectCollectible(this.mode) || this.mobileMode) return;
    const item = this.rig.collectibles.get(collectibleId);
    if (!item) return;

    this.audio.playTick();
    this.raycaster.clearHover();
    this.mode = 'INSPECTING';
    this.activeCollectibleId = collectibleId;

    this.desiredCameraPos.copy(item.inspectCameraPos);
    this.desiredCameraTarget.copy(item.focusTarget);
    this.cameraSettling = true;

    // Disable OrbitControls during initial glide; tick() unlocks full orbit + zoom once settled
    this.controls.enabled = false;
    this.callbacks.onInspectChange({
      id: item.id,
      title: item.title,
      subtitle: item.subtitle,
      description: item.description,
    });
    this.callbacks.onModeChange('INSPECTING', null);
    this.wakeInteraction();
  }

  public exitInspect(): void {
    if (this.mode !== 'INSPECTING') return;
    this.audio.playTick();
    this.activeCollectibleId = null;
    this.mode = 'IDLE';

    // Restore clamped desk OrbitControls limits
    this.controls.enabled = false;
    this.controls.enableZoom = false;
    this.controls.minAzimuthAngle = -0.44;
    this.controls.maxAzimuthAngle = 0.44;
    this.controls.minPolarAngle = 1.08;
    this.controls.maxPolarAngle = 1.55;
    this.controls.minDistance = 0;
    this.controls.maxDistance = Infinity;

    this.desiredCameraPos.copy(IDLE_CAMERA_POS);
    this.desiredCameraTarget.copy(IDLE_CAMERA_TARGET);
    this.cameraSettling = true;

    this.callbacks.onInspectChange(null);
    this.callbacks.onModeChange('IDLE', null);
    this.wakeInteraction();
  }

  public togglePause(): void {
    if (this.mode !== 'PLAYING') return;
    const nextPaused = !this.screenBridge.isPaused();
    this.screenBridge.setPaused(nextPaused);
    this.audio.playTick();
    this.wakeInteraction();
    this.callbacks.onPauseChange(nextPaused);
  }

  public sendKey(type: 'down' | 'up', code: string): void {
    if (type === 'down') {
      this.pressedKeys.add(code);
    } else {
      this.pressedKeys.delete(code);
    }
    this.wakeInteraction();
    if (this.mode !== 'PLAYING') return;
    this.screenBridge.onKey(type, code);
  }

  private triggerFigurineEasterEgg(): void {
    this.audio.playBlip(620, 0.07);
    this.figurineHopTimer = 0.48;
    if (this.mode === 'IDLE' && this.screenBridge.getActiveApp() === this.idleBios) {
      this.idleBios.pushStatusLine(
        'FIGURINE // ANTON.RESIN · STUDIO COMPANION ONLINE',
      );
      this.screenBridge.forceRender();
    }
    this.wakeInteraction();
  }

  private triggerUsagiEasterEgg(): void {
    this.audio.playUsagiChirp();
    this.usagiHopTimer = 0.52;
    if (this.mode === 'IDLE' && this.screenBridge.getActiveApp() === this.idleBios) {
      this.idleBios.pushStatusLine(
        "USAGI // UNA! YAHA! · MCDONALD'S CREW ON DUTY",
      );
      this.screenBridge.forceRender();
    }
    this.wakeInteraction();
  }

  private handleWorkbenchAudioCue = (event: Event): void => {
    if (this.disposed) return;
    const cue = (event as CustomEvent<WorkbenchAudioCueDetail>).detail?.cue;
    if (cue === 'printer-feed') {
      this.audio.playPrinterFeed();
    } else if (cue === 'paper-tear') {
      this.audio.playPaperTear();
    } else if (cue === 'pin-snap') {
      this.audio.playPinSnap();
    } else {
      this.audio.playSwitchClick();
    }
  };

  private triggerAquaFlaskSpin(): void {
    // Always preserve the normal 180° rotating sticker-inspect animation
    this.aquaFlaskTargetRotY += Math.PI;
    this.wakeInteraction();

    const trigger = advanceAquaFlaskClickWindow(
      this.aquaFlaskClickTimestamps,
      performance.now(),
    );
    this.aquaFlaskClickTimestamps = [...trigger.nextTimestamps];

    if (trigger.triggered) {
      this.audio.playAdminChime();
      this.callbacks.onAdminTrigger?.();
    } else {
      this.audio.playBlip(860, 0.045);
    }
  }

  private handleControlsStart = (): void => {
    this.isOrbitDragging = true;
    this.wakeInteraction();
  };

  private handleControlsEnd = (): void => {
    this.isOrbitDragging = false;
    this.wakeInteraction(350);
  };

  private wakeInteraction(durationMs = INTERACTION_WAKE_MS): void {
    this.forceNextRender = true;
    const target = performance.now() + durationMs;
    if (target > this.interactionAwakeUntil) {
      this.interactionAwakeUntil = target;
    }
    if (!this.isLoopAllowed()) return;
    if (this.rafId === null) {
      if (this.fenceTimeoutId !== null) {
        clearTimeout(this.fenceTimeoutId);
        this.fenceTimeoutId = null;
      }
      this.lastTickTime = performance.now();
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  public setVisible(isVisible: boolean): void {
    if (this.visible === isVisible) return;
    this.visible = isVisible;
    this.syncLoopActive();
  }

  public setSuspended(isSuspended: boolean): void {
    if (this.suspended === isSuspended) return;
    this.suspended = isSuspended;
    if (isSuspended) {
      this.pressedKeys.clear();
    }
    this.syncLoopActive();
  }

  private isLoopAllowed(): boolean {
    return !this.disposed && !this.contextLost && this.visible && !this.suspended;
  }

  private syncLoopActive(): void {
    if (this.isLoopAllowed()) {
      this.lastTickTime = performance.now();
      if (this.rafId === null && this.fenceTimeoutId === null) {
        this.rafId = requestAnimationFrame(this.tick);
      }
    } else {
      this.cancelScheduledFrame();
    }
  }

  public resize(width: number, height: number): void {
    if (this.disposed || width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.raycaster.invalidateRect();
    if (this.mobileMode) {
      this.applyMobileCameraImmediate();
      this.syncMobileFrustumCulling();
      this.emitCrtViewportRect();
    } else if (this.mode === 'PLAYING' || this.mode === 'INSERTING') {
      this.desiredCameraPos.copy(this.getFittedFocusCameraPos(false));
    }
    this.forceNextRender = true;
    this.wakeInteraction(350);
  }

  private handleChristmasChange = (): void => {
    if (this.disposed || this.contextLost) return;
    if (this.mode === 'IDLE' && this.screenBridge.getActiveApp() === this.idleBios) {
      this.screenBridge.forceRender();
      this.wakeInteraction(120);
    }
  };

  private handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.contextLost = true;
    if (typeof window !== 'undefined') {
      recordWebGLContextLoss(window.sessionStorage);
    }
    this.cancelScheduledFrame();
    this.callbacks.onContextLostChange?.(true);
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    if (typeof window !== 'undefined') {
      clearWebGLSafeTier(window.sessionStorage);
    }
    this.shadowNeedsUpdate = this.qualityProfile.enableShadows;
    this.crtHandle.markDirty();
    this.screenBridge.forceRender();
    this.forceNextRender = true;
    this.callbacks.onContextLostChange?.(false);
    this.wakeInteraction();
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

  private scheduleAfterSoftwareDraw(nextCb: () => void, cooldownMs: number): void {
    const gl = this.renderer.getContext();
    if (
      'fenceSync' in gl &&
      typeof (gl as WebGL2RenderingContext).fenceSync === 'function'
    ) {
      const gl2 = gl as WebGL2RenderingContext;
      const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (sync) {
        gl2.flush();
        const poll = () => {
          if (!this.isLoopAllowed()) {
            gl2.deleteSync(sync);
            return;
          }
          const state = gl2.getSyncParameter(sync, gl2.SYNC_STATUS);
          if (state === gl2.UNSIGNALED) {
            this.fenceTimeoutId = window.setTimeout(poll, 8);
          } else {
            gl2.deleteSync(sync);
            this.fenceTimeoutId = window.setTimeout(nextCb, cooldownMs);
          }
        };
        this.fenceTimeoutId = window.setTimeout(poll, 8);
        return;
      }
    }
    this.fenceTimeoutId = window.setTimeout(nextCb, cooldownMs);
  }

  private scheduleNextFrame(
    hasActiveTransition: boolean,
    crtDirty: boolean,
  ): void {
    if (!this.isLoopAllowed()) return;

    const now = performance.now();
    const pacing = computeWorkbenchFrameDecision({
      mode: this.mode,
      isSoftwareGl: this.isSoftwareGl,
      prefersReducedMotion: this.prefersReducedMotion,
      hasActiveTransition,
      interactionAwake: now < this.interactionAwakeUntil,
      crtDirty,
    });

    if (pacing === 'on-demand') {
      // Zero continuous GPU work when settled on software GL or prefers-reduced-motion:
      // only poll lightweight BIOS text changes every 500ms and render if pixels changed.
      const waitAndCheckBios = () => {
        if (!this.isLoopAllowed()) return;
        const elapsedSec = Math.min(
          Math.max((performance.now() - this.lastTickTime) / 1000, 0.01),
          1,
        );
        this.lastTickTime = performance.now();
        this.elapsedSeconds += elapsedSec;
        const biosChanged = this.screenBridge.step(elapsedSec);
        if (biosChanged) {
          this.crtHandle.setTime(this.elapsedSeconds);
          this.renderer.render(this.scene, this.camera);
        }
        if (this.isSoftwareGl && biosChanged) {
          this.scheduleAfterSoftwareDraw(
            waitAndCheckBios,
            ON_DEMAND_BIOS_POLL_MS,
          );
        } else {
          this.fenceTimeoutId = window.setTimeout(
            waitAndCheckBios,
            ON_DEMAND_BIOS_POLL_MS,
          );
        }
      };

      if (this.isSoftwareGl) {
        this.scheduleAfterSoftwareDraw(
          waitAndCheckBios,
          ON_DEMAND_BIOS_POLL_MS,
        );
      } else {
        this.fenceTimeoutId = window.setTimeout(
          waitAndCheckBios,
          ON_DEMAND_BIOS_POLL_MS,
        );
      }
      return;
    }

    if (pacing === 'idle-ambient') {
      // Low-power ambient pacing (~15-18fps) preserves daisy breeze & lamp dust with ~75% less GPU load
      const intervalMs = Math.round(
        1000 / Math.max(10, this.qualityProfile.idleTargetFps || 15),
      );
      this.fenceTimeoutId = window.setTimeout(() => {
        this.fenceTimeoutId = null;
        if (this.isLoopAllowed()) {
          this.rafId = requestAnimationFrame(this.tick);
        }
      }, intervalMs);
      return;
    }

    // Active mode (PLAYING / INSERTING / INSPECTING / Orbiting / Transitioning)
    if (this.isSoftwareGl) {
      this.scheduleAfterSoftwareDraw(() => {
        this.fenceTimeoutId = null;
        if (this.isLoopAllowed()) {
          this.rafId = requestAnimationFrame(this.tick);
        }
      }, this.qualityProfile.activeSoftwareCooldownMs || 80);
      return;
    }

    this.rafId = requestAnimationFrame(this.tick);
  }

  private updateHardwareActuation(dt: number): boolean {
    let anyMoved = false;
    const damp = 1 - Math.exp(-18 * dt);

    // 1. Mini arcade joystick tilt & push-buttons
    const left = this.pressedKeys.has('ArrowLeft') || this.pressedKeys.has('KeyA');
    const right = this.pressedKeys.has('ArrowRight') || this.pressedKeys.has('KeyD');
    const up = this.pressedKeys.has('ArrowUp') || this.pressedKeys.has('KeyW');
    const down = this.pressedKeys.has('ArrowDown') || this.pressedKeys.has('KeyS');
    const actionA = this.pressedKeys.has('Space');
    const actionB = this.pressedKeys.has('Enter') || this.pressedKeys.has('KeyP');

    const targetZ = (left ? 0.34 : 0) + (right ? -0.34 : 0);
    const targetX = (up ? -0.34 : 0) + (down ? 0.34 : 0);

    if (
      Math.abs(this.stickTiltZ - targetZ) > 0.002 ||
      Math.abs(this.stickTiltX - targetX) > 0.002
    ) {
      this.stickTiltZ += (targetZ - this.stickTiltZ) * damp;
      this.stickTiltX += (targetX - this.stickTiltX) * damp;
      this.rig.joystick.stickPivot.rotation.set(this.stickTiltX, 0, this.stickTiltZ);
      anyMoved = true;
    }

    const targetBtnA = actionA ? 1 : 0;
    const targetBtnB = actionB ? 1 : 0;
    if (Math.abs(this.btnAPress - targetBtnA) > 0.004) {
      this.btnAPress += (targetBtnA - this.btnAPress) * damp;
      this.rig.joystick.actionButtonA.position.y =
        this.rig.joystick.buttonRestY - this.btnAPress * 0.008;
    }
    if (Math.abs(this.btnBPress - targetBtnB) > 0.004) {
      this.btnBPress += (targetBtnB - this.btnBPress) * damp;
      this.rig.joystick.actionButtonB.position.y =
        this.rig.joystick.buttonRestY - this.btnBPress * 0.008;
    }

    // 2. Mechanical keyboard instanced keycap plunge
    let keyMatrixDirty = false;
    for (const [code, entry] of this.rig.keyboard.trackedKeys.entries()) {
      const targetPress = this.pressedKeys.has(code) ? 1 : 0;
      if (Math.abs(entry.press - targetPress) > 0.005) {
        entry.press += (targetPress - entry.press) * damp;
        _keyDummy.position.set(
          entry.basePosition.x,
          entry.basePosition.y - entry.press * 0.011,
          entry.basePosition.z,
        );
        _keyDummy.rotation.set(0, 0, 0);
        _keyDummy.scale.copy(entry.scale);
        _keyDummy.updateMatrix();
        this.rig.keyboard.keycapsMesh.setMatrixAt(entry.index, _keyDummy.matrix);
        keyMatrixDirty = true;
      }
    }
    if (keyMatrixDirty) {
      this.rig.keyboard.keycapsMesh.instanceMatrix.needsUpdate = true;
    }

    return anyMoved;
  }

  private tick = (now: number): void => {
    this.rafId = null;
    if (!this.isLoopAllowed()) return;

    const rawDt = Math.max((now - this.lastTickTime) / 1000, 0.001);
    const dt = Math.min(rawDt, 0.08);
    const animDt = Math.min(rawDt, 0.35);
    this.lastTickTime = now;
    this.elapsedSeconds += dt;

    let hasActiveTransition = false;

    // 1. Update CRT offscreen 2D engine (cadence-gated inside ScreenBridge)
    const crtDirty = this.screenBridge.step(dt);
    this.crtHandle.setTime(this.elapsedSeconds);

    // 2. Smoothly interpolate studio & room-brightening lighting mood (snaps cleanly when settled)
    if (this.lightingSettling) {
      const lightLerp = Math.min(1, dt * 6.5);
      this.bgColorCurrent.lerp(this.bgColorTarget, lightLerp);
      this.scene.background = this.bgColorCurrent;
      this.rig.wallBackdropMat.color.lerp(this.wallColorTarget, lightLerp);
      this.lampSpotLight.color.lerp(this.lampColorTarget, lightLerp);
      this.lampSpotLight.intensity = THREE.MathUtils.lerp(
        this.lampSpotLight.intensity,
        this.lampIntensityTarget,
        lightLerp,
      );
      this.roomFillLight.color.lerp(this.roomFillColorTarget, lightLerp);
      this.roomFillLight.intensity = THREE.MathUtils.lerp(
        this.roomFillLight.intensity,
        this.roomFillIntensityTarget,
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
      if (this.envRT) {
        this.scene.environmentIntensity = THREE.MathUtils.lerp(
          this.scene.environmentIntensity,
          this.envIntensityTarget,
          lightLerp,
        );
      }

      this.rig.lamp.bulbMat.emissiveIntensity = THREE.MathUtils.lerp(
        this.rig.lamp.bulbMat.emissiveIntensity,
        this.bulbEmissiveTarget,
        lightLerp,
      );
      this.rig.lamp.innerShadeMat.emissiveIntensity = THREE.MathUtils.lerp(
        this.rig.lamp.innerShadeMat.emissiveIntensity,
        this.innerShadeEmissiveTarget,
        lightLerp,
      );
      this.rig.lamp.beamMaterial.uniforms.uOpacity.value = THREE.MathUtils.lerp(
        this.rig.lamp.beamMaterial.uniforms.uOpacity.value,
        this.beamOpacityTarget,
        lightLerp,
      );
      this.rig.lamp.dustMaterial.uniforms.uOpacity.value = THREE.MathUtils.lerp(
        this.rig.lamp.dustMaterial.uniforms.uOpacity.value,
        this.dustOpacityTarget,
        lightLerp,
      );

      const lampDelta = Math.abs(
        this.lampSpotLight.intensity - this.lampIntensityTarget,
      );
      const fillDelta = Math.abs(
        this.roomFillLight.intensity - this.roomFillIntensityTarget,
      );
      if (lampDelta < 0.02 && fillDelta < 0.02) {
        this.applyLightingTargets(this.lightingMood, true);
        this.lightingSettling = false;
      } else {
        hasActiveTransition = true;
      }
    }

    if (!this.prefersReducedMotion && !this.mobileMode) {
      this.rig.lamp.dustMaterial.uniforms.uTime.value = this.elapsedSeconds;
    }

    // 3. Hover micro-lift for disks and wall frame edge highlights in IDLE
    if (this.mode === 'IDLE' && !this.mobileMode) {
      for (const [id, entry] of this.rig.diskEntries.entries()) {
        const isHovered = this.hoveredKind === 'disk' && this.hoveredId === id;
        const target = isHovered ? 1 : 0;
        const diff = Math.abs(entry.hoverProgress - target);
        if (diff > 0.004) {
          entry.hoverProgress = THREE.MathUtils.lerp(
            entry.hoverProgress,
            target,
            Math.min(1, dt * 12),
          );
          if (Math.abs(entry.hoverProgress - target) <= 0.004) {
            entry.hoverProgress = target;
          } else {
            hasActiveTransition = true;
          }
          const lift =
            entry.hoverProgress *
            (entry.meta.orientation === 'upright' ? 0.075 : 0.045);
          entry.group.position.set(
            entry.restPosition.x,
            entry.restPosition.y + lift,
            entry.restPosition.z,
          );
        }
      }

      for (const frame of this.rig.wallFrames) {
        const isHovered =
          this.hoveredKind === 'frame' && this.hoveredId === frame.meta.id;
        const target = isHovered ? 1 : 0;
        if (Math.abs(frame.hoverProgress - target) > 0.004) {
          frame.hoverProgress = THREE.MathUtils.lerp(
            frame.hoverProgress,
            target,
            Math.min(1, dt * 10),
          );
          if (Math.abs(frame.hoverProgress - target) <= 0.004) {
            frame.hoverProgress = target;
          } else {
            hasActiveTransition = true;
          }
          const shade = 0.07 + frame.hoverProgress * 0.28;
          frame.borderMat.color.setRGB(shade, shade, shade + 0.01);
        }
      }
    }

    // 4. Figurine hop, Usagi hop, AI Companion idle/wave & AquaFlask 180° spin
    if (this.rig.companionRig && !this.prefersReducedMotion && !this.mobileMode) {
      if (this.companionExcitedTimer > 0) {
        this.companionExcitedTimer = Math.max(0, this.companionExcitedTimer - dt);
        hasActiveTransition = true;
      }
      this.rig.companionRig.update(dt, {
        pointerX: 0,
        pointerY: 0,
        hovered: this.hoveredKind === 'companion',
        mood: 'idle',
        excitedTimer: this.companionExcitedTimer,
      });
    }

    if (this.figurineHopTimer > 0) {
      hasActiveTransition = true;
      this.figurineHopTimer = Math.max(0, this.figurineHopTimer - dt);
      const t = 1 - this.figurineHopTimer / 0.48;
      const bounce = Math.sin(t * Math.PI) * 0.09;
      this.rig.figurineGroup.position.y = this.rig.figurineRestY + bounce;
      this.rig.figurineGroup.rotation.y =
        -0.36 + Math.sin(t * Math.PI * 2) * 0.28;
    } else if (this.rig.figurineGroup.position.y !== this.rig.figurineRestY) {
      this.rig.figurineGroup.position.y = this.rig.figurineRestY;
    }

    if (this.usagiHopTimer > 0) {
      hasActiveTransition = true;
      this.usagiHopTimer = Math.max(0, this.usagiHopTimer - dt);
      const t = 1 - this.usagiHopTimer / 0.52;
      const bounce = Math.sin(t * Math.PI) * 0.085;
      this.rig.usagiGroup.position.y = this.rig.usagiRestY + bounce;
      this.rig.usagiGroup.rotation.y =
        0.2 + Math.sin(t * Math.PI * 2) * 0.24;
    } else if (this.rig.usagiGroup.position.y !== this.rig.usagiRestY) {
      this.rig.usagiGroup.position.y = this.rig.usagiRestY;
      this.rig.usagiGroup.rotation.y = 0.2;
    }

    if (Math.abs(this.aquaFlaskTargetRotY - this.aquaFlaskCurrentRotY) > 0.003) {
      const spinLerp = 1 - Math.exp(-8 * dt);
      this.aquaFlaskCurrentRotY +=
        (this.aquaFlaskTargetRotY - this.aquaFlaskCurrentRotY) * spinLerp;
      if (Math.abs(this.aquaFlaskTargetRotY - this.aquaFlaskCurrentRotY) <= 0.003) {
        this.aquaFlaskCurrentRotY = this.aquaFlaskTargetRotY;
      } else {
        hasActiveTransition = true;
      }
      this.rig.aquaFlask.group.rotation.y = this.aquaFlaskCurrentRotY;
    }

    // Ultra-subtle potted daisy breeze sway (static under prefers-reduced-motion or off-camera mobile)
    if (!this.prefersReducedMotion && !this.mobileMode) {
      this.rig.daisy.stemsGroup.rotation.z =
        Math.sin(this.elapsedSeconds * 0.95) * 0.018;
      this.rig.daisy.stemsGroup.rotation.x =
        Math.cos(this.elapsedSeconds * 0.72) * 0.012;
    }

    // 5. Live mechanical keyboard & mini arcade joystick animation (skip when culled off-camera on mobile)
    if (!this.mobileMode && this.updateHardwareActuation(dt)) {
      hasActiveTransition = true;
    }

    // 6. Disk Bezier flight animation (INSERTING / EJECTING)
    if (this.flight) {
      hasActiveTransition = true;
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
          // Mount lazily-loaded disk app (typically already resolved during flight arc)
          if (this.screenBridge.getActiveApp()?.id !== this.activeDiskId) {
            this.mountDiskAppAsync(this.activeDiskId);
          }
          this.crtHandle.setTint(diskMeta?.phosphorTint ?? IDLE_PHOSPHOR_TINT);
          this.crtHandle.setScanlineIntensity(0.085);
          this.crtHandle.setCloseUpMode(true);
          this.mode = 'PLAYING';
          this.rig.driveLedMat.emissiveIntensity = 1.25;
          this.callbacks.onPauseChange(false);
          this.callbacks.onModeChange('PLAYING', this.activeDiskId);
          this.emitWorkbenchActivity();
        } else if (completed.direction === 'eject') {
          this.diskLoadSeq += 1;
          this.pendingDiskPromise = null;
          completed.entry.group.position.copy(completed.entry.restPosition);
          completed.entry.group.quaternion.copy(completed.entry.restQuaternion);
          this.activeDiskId = null;
          this.mode = 'IDLE';
          this.crtHandle.setCloseUpMode(this.mobileMode);
          this.rig.driveLedMat.emissiveIntensity = 0.15;
          if (!this.mobileMode) {
            this.controls.enabled = true;
          }
          this.callbacks.onModeChange('IDLE', null);
          this.emitWorkbenchActivity();
        }
      }
    }

    // 7. Camera transitions between IDLE orbit, PLAYING CRT focus & INSPECTING collectible orbit
    if (this.mobileMode) {
      if (this.mobileCameraTween) {
        hasActiveTransition = true;
        this.mobileCameraTween.elapsed += animDt;
        const rawT = Math.min(
          1,
          this.mobileCameraTween.elapsed /
            Math.max(0.01, this.mobileCameraTween.duration),
        );
        const eased = easeOutCubic(rawT);

        this.camera.position.lerpVectors(
          this.mobileCameraTween.fromPos,
          this.mobileCameraTween.toPos,
          eased,
        );
        this.controls.target.lerpVectors(
          this.mobileCameraTween.fromTarget,
          this.mobileCameraTween.toTarget,
          eased,
        );
        this.camera.fov = THREE.MathUtils.lerp(
          this.mobileCameraTween.fromFov,
          this.mobileCameraTween.toFov,
          eased,
        );
        this.camera.updateProjectionMatrix();
        this.camera.lookAt(this.controls.target);

        if (rawT >= 1) {
          this.camera.position.copy(this.mobileCameraTween.toPos);
          this.controls.target.copy(this.mobileCameraTween.toTarget);
          this.camera.fov = this.mobileCameraTween.toFov;
          this.camera.updateProjectionMatrix();
          this.camera.lookAt(this.controls.target);
          this.mobileCameraTween = null;
          this.syncMobileFrustumCulling();
          this.emitCrtViewportRect();
        }
      } else if (this.mobileCameraState === 'mobile-overview') {
        const yawDiff = this.mobileTargetYaw - this.mobileCurrentYaw;
        if (Math.abs(yawDiff) > 0.0005) {
          if (this.prefersReducedMotion) {
            this.mobileCurrentYaw = this.mobileTargetYaw;
          } else {
            const yawLerp = 1 - Math.exp(-10 * dt);
            this.mobileCurrentYaw += yawDiff * yawLerp;
            if (Math.abs(this.mobileTargetYaw - this.mobileCurrentYaw) <= 0.0005) {
              this.mobileCurrentYaw = this.mobileTargetYaw;
            } else {
              hasActiveTransition = true;
            }
          }
        }
        const pose = computeMobileOverviewPose(
          this.camera.aspect,
          this.mobileCurrentYaw,
        );
        this.camera.position.set(
          pose.position.x,
          pose.position.y,
          pose.position.z,
        );
        this.controls.target.set(pose.target.x, pose.target.y, pose.target.z);
        this.camera.lookAt(this.controls.target);
      } else {
        const mobilePos = this.getFittedFocusCameraPos(
          true,
          MOBILE_CRT_FOCUS_FOV,
        );
        this.camera.position.copy(mobilePos);
        this.camera.lookAt(this.rig.crtFocusTarget);
      }
    } else if (this.mode === 'INSPECTING') {
      if (this.cameraSettling) {
        hasActiveTransition = true;
        const camLerp = this.prefersReducedMotion ? 1 : Math.min(1, animDt * 6.8);
        this.camera.position.lerp(this.desiredCameraPos, camLerp);
        this.controls.target.lerp(this.desiredCameraTarget, camLerp);
        this.camera.lookAt(this.controls.target);

        if (
          this.camera.position.distanceTo(this.desiredCameraPos) < 0.015 &&
          this.controls.target.distanceTo(this.desiredCameraTarget) < 0.015
        ) {
          this.camera.position.copy(this.desiredCameraPos);
          this.controls.target.copy(this.desiredCameraTarget);
          this.cameraSettling = false;

          // Unlock smooth close-up 360° orbit & zoom around the inspected collectible!
          const inspected = this.activeCollectibleId
            ? this.rig.collectibles.get(this.activeCollectibleId)
            : null;
          this.controls.enableZoom = true;
          this.controls.minAzimuthAngle = -Infinity;
          this.controls.maxAzimuthAngle = Infinity;
          this.controls.minPolarAngle = 0.25;
          this.controls.maxPolarAngle = Math.PI * 0.56;
          this.controls.minDistance = inspected?.minDistance ?? 0.36;
          this.controls.maxDistance = inspected?.maxDistance ?? 1.4;
          this.controls.enabled = true;
          this.controls.update();
        }
      } else {
        this.controls.update();
      }
    } else if (
      this.mode === 'INSERTING' ||
      this.mode === 'PLAYING' ||
      this.cameraSettling
    ) {
      if (this.cameraSettling) {
        hasActiveTransition = true;
      }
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
        this.controls.enabled = true;
        this.controls.update();
      }
    } else {
      this.prevCameraPos.copy(this.camera.position);
      this.controls.update();
      if (
        this.isOrbitDragging ||
        this.camera.position.distanceToSquared(this.prevCameraPos) > 1e-7
      ) {
        hasActiveTransition = true;
      }
    }

    // Static studio shadow map baked once on init or context restore
    const didBakeShadow =
      this.qualityProfile.enableShadows && this.shadowNeedsUpdate;
    if (didBakeShadow) {
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowNeedsUpdate = false;
    }

    // Dirty-frame WebGL gating:
    // - During mobile PLAYING (direct zero-copy 2D CRT stage), skip WebGL rendering completely
    //   unless lighting/resize changed (0 WebGL draws/sec & 0 MB/s texImage2D during gameplay!)
    // - On desktop PLAYING or mobile IDLE, skip redundant WebGL redraws when nothing changed
    const directMobile2d = this.isMobileDirect2dActive();
    const canSkipRedundantDraw = directMobile2d
      ? !hasActiveTransition && !didBakeShadow && !this.forceNextRender
      : !crtDirty &&
        !hasActiveTransition &&
        !didBakeShadow &&
        !this.forceNextRender &&
        (this.mobileMode || this.mode === 'PLAYING');

    if (!canSkipRedundantDraw) {
      this.forceNextRender = false;
      this.renderer.render(this.scene, this.camera);
    }
    this.scheduleNextFrame(hasActiveTransition, crtDirty);
  };

  public dispose(): void {
    this.disposed = true;
    this.emitWorkbenchActivity(true);
    this.cancelScheduledFrame();
    if (this.shadowBakeRafId !== null) {
      cancelAnimationFrame(this.shadowBakeRafId);
      this.shadowBakeRafId = null;
    }
    if (this.deferredEnvTimeoutId !== null) {
      clearTimeout(this.deferredEnvTimeoutId);
      this.deferredEnvTimeoutId = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener(
        CHRISTMAS_CHANGE_EVENT,
        this.handleChristmasChange,
      );
      window.removeEventListener(
        WORKBENCH_AUDIO_CUE_EVENT,
        this.handleWorkbenchAudioCue,
      );
    }
    this.controls.removeEventListener('start', this.handleControlsStart);
    this.controls.removeEventListener('end', this.handleControlsEnd);
    this.raycaster.dispose();
    this.controls.dispose();
    this.screenBridge.dispose();
    this.audio.dispose();
    this.crtHandle.dispose();
    this.rig.dispose();
    this.envRT?.dispose();
    this.envRT = null;

    const dom = this.renderer.domElement;
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
