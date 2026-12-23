import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  COMPANION_OPEN_CHAT_EVENT,
  DEFAULT_COMPANION_CONFIG,
  type CmsCompanionConfig,
} from '../../lib/companionConfig';
import { createSecretTapTrigger } from '../../lib/secretTapTrigger';
import type { CmsHeroExperienceConfig } from '../../lib/siteExperience';
import {
  buildCompanionRobot,
  type CompanionRigHandle,
} from '../companion/RobotModelFactory';
import {
  mapUvToCanvas,
  type DiskId,
} from '../hero-workbench/data/diskManifest';
import { AudioSynth } from '../hero-workbench/engine/AudioSynth';
import { loadDiskAppInstance } from '../hero-workbench/engine/diskAppLoader';
import { IdleBiosApp } from '../hero-workbench/engine/disks/IdleBiosApp';
import { ScreenBridge } from '../hero-workbench/engine/ScreenBridge';
import { getHeroLightingPreset, resolveHeroTimeOfDay } from './heroLighting';

export interface GachaponCallbacks {
  onHoverChange: (label: string | null) => void;
  onDiskChange: (diskId: DiskId | null) => void;
  onPauseChange: (paused: boolean) => void;
  onAdminTrigger: () => void;
  onReady: () => void;
}

const CAPSULE_DISKS: readonly { id: DiskId; color: string }[] = [
  { id: 'bloomhub-pos', color: '#F59E0B' },
  { id: 'kuryentipid', color: '#10B981' },
  { id: 'klasik-3d', color: '#3B82F6' },
  { id: 'super-tonio', color: '#EF4444' },
  { id: 'snake', color: '#8B5CF6' },
  { id: 'maze', color: '#EC4899' },
];

/**
 * Hero B: Studio Gachapon & Diorama Turntable.
 */
export class GachaponScene {
  public readonly audio = new AudioSynth();
  public readonly screenBridge: ScreenBridge;
  private readonly idleBios = new IdleBiosApp();

  private readonly container: HTMLElement;
  private readonly callbacks: GachaponCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private envRT: THREE.WebGLRenderTarget | null = null;

  private readonly screenTexture: THREE.CanvasTexture;
  private readonly screenMesh: THREE.Mesh;
  private readonly turntable: THREE.Group;
  private readonly crankPivot: THREE.Group;
  private readonly domeMat: THREE.MeshPhysicalMaterial;
  private readonly coinFlap: THREE.Mesh;
  private readonly dispensedCapsules: Array<{
    group: THREE.Group;
    diskId: DiskId;
    dropProgress: number;
    targetPos: THREE.Vector3;
  }> = [];
  private readonly interactive: THREE.Object3D[] = [];
  private readonly trigger: ReturnType<typeof createSecretTapTrigger>;
  private companionRig: CompanionRigHandle | null = null;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly keyLight: THREE.DirectionalLight;

  private activeDiskId: DiskId | null = null;
  private capsuleCursor = 0;
  private turntableVel = 0;
  private draggingTurntable = false;
  private dragLastX = 0;
  private crankSpin = 0;
  private wireframeFlashTimer = 0;
  private flapBounce = 0;
  private scrollScrub = 0;
  private scrollScrubWeight = 0;
  private prefersReducedMotion = false;
  private isDark = false;
  private heroConfig: CmsHeroExperienceConfig;
  private companionConfig: CmsCompanionConfig;
  private rafId: number | null = null;
  private lastTime = performance.now();
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;
  private themeObserver: MutationObserver | null = null;

  constructor(options: {
    container: HTMLElement;
    heroConfig: CmsHeroExperienceConfig;
    companionConfig?: CmsCompanionConfig;
    scrollScrubWeight: number;
    prefersReducedMotion: boolean;
    callbacks: GachaponCallbacks;
  }) {
    this.container = options.container;
    this.heroConfig = options.heroConfig;
    this.companionConfig = options.companionConfig ?? DEFAULT_COMPANION_CONFIG;
    this.scrollScrubWeight = options.scrollScrubWeight;
    this.prefersReducedMotion = options.prefersReducedMotion;
    this.callbacks = options.callbacks;
    this.isDark = document.documentElement.classList.contains('dark');

    this.trigger = createSecretTapTrigger({
      requiredTaps: options.heroConfig.secretTrigger.requiredTaps,
      windowMs: options.heroConfig.secretTrigger.windowMs,
      feedbackMode: options.heroConfig.secretTrigger.feedbackMode,
      onStep: (step, mode) => {
        if (mode === 'tactile') this.audio.playCoinClink();
        this.flapBounce = 1;
        if (step === 2) {
          this.wireframeFlashTimer = 0.65;
        }
      },
      onUnlock: () => {
        this.audio.playAdminChime();
        this.callbacks.onAdminTrigger();
      },
    });

    this.audio.setAmbientBed(options.heroConfig.ambientAudioBed);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'default',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 260);
    this.renderer.setSize(w, h);
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(35, w / h, 0.1, 40);
    this.camera.position.set(0.1, 1.82, 4.75);
    this.camera.lookAt(0, 0.68, 0);

    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const env = new RoomEnvironment();
      this.envRT = pmrem.fromScene(env, 0.04);
      env.dispose();
      pmrem.dispose();
      this.scene.environment = this.envRT.texture;
      this.scene.environmentIntensity = 0.8;
    } catch {
      this.envRT = null;
    }

    const pal = getHeroLightingPreset(
      resolveHeroTimeOfDay(options.heroConfig.timeOfDay),
      this.isDark,
    );
    this.scene.background = new THREE.Color(pal.bgHex);
    this.scene.fog = new THREE.Fog(pal.fogHex, 9, 24);

    this.hemiLight = new THREE.HemisphereLight(
      pal.hemiSky,
      pal.hemiGround,
      pal.hemiIntensity,
    );
    this.scene.add(this.hemiLight);
    this.keyLight = new THREE.DirectionalLight(pal.keyColor, pal.keyIntensity);
    this.keyLight.position.set(3.8, 5.2, 4.2);
    this.scene.add(this.keyLight);

    // Gallery surface
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 12),
      new THREE.MeshStandardMaterial({
        color: this.isDark ? '#141418' : '#E7E4DD',
        roughness: 0.85,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    // ScreenBridge
    this.screenBridge = new ScreenBridge(
      this.audio,
      () => {
        if (this.screenTexture) this.screenTexture.needsUpdate = true;
      },
      1.25,
    );
    this.screenTexture = new THREE.CanvasTexture(this.screenBridge.canvas);
    this.screenTexture.colorSpace = THREE.SRGBColorSpace;
    this.screenBridge.mountApp(this.idleBios);

    // Weighted Museum Turntable (Right side)
    this.turntable = new THREE.Group();
    this.turntable.position.set(0.72, 0, 0);
    this.scene.add(this.turntable);

    const platter = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.24, 0.22, 40),
      new THREE.MeshStandardMaterial({
        color: this.isDark ? '#26262C' : '#D4D2CC',
        metalness: 0.58,
        roughness: 0.3,
      }),
    );
    platter.position.y = 0.11;
    platter.userData = { kind: 'turntable', label: 'Drag to spin museum turntable' };
    this.turntable.add(platter);
    this.interactive.push(platter);

    // Backlit Frosted Glass Display Plinth on Turntable
    const plinthFrame = new THREE.Mesh(
      new RoundedBoxGeometry(1.72, 1.22, 0.14, 4, 0.04),
      new THREE.MeshStandardMaterial({
        color: '#F4F4F5',
        metalness: 0.2,
        roughness: 0.22,
        transparent: true,
        opacity: 0.82,
      }),
    );
    plinthFrame.position.set(0, 0.92, -0.05);
    this.turntable.add(plinthFrame);

    this.screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.54, 1.06),
      new THREE.MeshBasicMaterial({ map: this.screenTexture }),
    );
    this.screenMesh.position.set(0, 0.92, 0.025);
    this.turntable.add(this.screenMesh);

    // Vintage Acrylic Gachapon Dispenser (Left side)
    const dispenser = new THREE.Group();
    dispenser.position.set(-1.38, 0, 0.05);
    this.scene.add(dispenser);

    const baseMat = new THREE.MeshStandardMaterial({
      color: this.isDark ? '#2B2523' : '#C84B31',
      roughness: 0.42,
      metalness: 0.22,
    });
    const baseBox = new THREE.Mesh(new RoundedBoxGeometry(1.04, 1.05, 0.94, 4, 0.06), baseMat);
    baseBox.position.y = 0.525;
    dispenser.add(baseBox);

    this.domeMat = new THREE.MeshPhysicalMaterial({
      color: '#F8FAFC',
      transmission: 0.65,
      transparent: true,
      opacity: 0.55,
      roughness: 0.08,
      metalness: 0.05,
    });
    const dome = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.92, 28),
      this.domeMat,
    );
    dome.position.y = 1.48;
    dispenser.add(dome);

    // Capsules stacked visibly inside acrylic dome
    CAPSULE_DISKS.forEach((cap, idx) => {
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.15, 14, 12),
        new THREE.MeshStandardMaterial({ color: cap.color, roughness: 0.28 }),
      );
      const angle = (idx / CAPSULE_DISKS.length) * Math.PI * 2;
      ball.position.set(
        Math.cos(angle) * 0.22,
        1.18 + (idx % 3) * 0.2,
        Math.sin(angle) * 0.22,
      );
      dispenser.add(ball);
    });

    // Dispenser top cap
    const capTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.49, 0.49, 0.14, 28),
      baseMat,
    );
    capTop.position.y = 1.98;
    dispenser.add(capTop);

    // Interactive Crank Handle
    this.crankPivot = new THREE.Group();
    this.crankPivot.position.set(0, 0.72, 0.49);
    dispenser.add(this.crankPivot);
    const crankArm = new THREE.Mesh(
      new RoundedBoxGeometry(0.42, 0.1, 0.1, 2, 0.02),
      new THREE.MeshStandardMaterial({
        color: '#E5E7EB',
        metalness: 0.8,
        roughness: 0.2,
      }),
    );
    crankArm.userData = { kind: 'crank', label: 'Click Crank: Dispense Capsule Cartridge' };
    this.crankPivot.add(crankArm);
    this.interactive.push(crankArm);

    // Catch Tray
    const tray = new THREE.Mesh(
      new RoundedBoxGeometry(0.95, 0.08, 0.56, 3, 0.02),
      new THREE.MeshStandardMaterial({ color: '#18181B', roughness: 0.5 }),
    );
    tray.position.set(-1.38, 0.04, 0.82);
    this.scene.add(tray);

    // 3-Tap Secret: Brass Coin Return Flap
    this.coinFlap = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.2, 0.05),
      new THREE.MeshStandardMaterial({
        color: '#D4AF37',
        metalness: 0.88,
        roughness: 0.24,
      }),
    );
    this.coinFlap.position.set(-0.98, 0.28, 0.5);
    this.coinFlap.userData = { kind: 'coin-return', label: 'COIN RETURN // BRASS' };
    this.scene.add(this.coinFlap);
    this.interactive.push(this.coinFlap);

    // Optional Companion Cameo
    if (options.heroConfig.companionCameo && this.companionConfig.enabled) {
      const bot = buildCompanionRobot(
        this.companionConfig.modelId,
        this.companionConfig.colors,
        { customGlbUrl: this.companionConfig.customGlbUrl },
      );
      bot.group.scale.setScalar(0.5);
      bot.group.position.set(2.05, 0.28, -0.2);
      bot.group.rotation.y = -0.55;
      bot.group.traverse((obj: THREE.Object3D) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.userData = { kind: 'companion', label: `Talk to ${this.companionConfig.botName}` };
          this.interactive.push(obj);
        }
      });
      this.companionRig = bot;
      this.scene.add(bot.group);
    }

    this.bindEvents();
    this.startLoop();
    this.callbacks.onReady();
  }

  private spawnCapsule(): void {
    const info = CAPSULE_DISKS[this.capsuleCursor % CAPSULE_DISKS.length];
    const slot = this.dispensedCapsules.length;
    this.capsuleCursor += 1;

    if (slot >= 4) {
      const old = this.dispensedCapsules.shift();
      if (old) this.scene.remove(old.group);
    }

    const group = new THREE.Group();
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 16, 12),
      new THREE.MeshPhysicalMaterial({
        color: info.color,
        transparent: true,
        opacity: 0.78,
        roughness: 0.14,
      }),
    );
    shell.userData = {
      kind: 'capsule',
      diskId: info.id,
      label: `Click Capsule: Boot ${info.id.toUpperCase()}`,
    };
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.065),
      new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.2 }),
    );
    group.add(shell, core);
    group.position.set(-1.38, 0.55, 0.76);
    this.scene.add(group);
    this.interactive.push(shell);

    const xSlot = -1.66 + (this.dispensedCapsules.length % 4) * 0.22;
    this.dispensedCapsules.push({
      group,
      diskId: info.id,
      dropProgress: 0,
      targetPos: new THREE.Vector3(xSlot, 0.22, 0.85),
    });
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.themeObserver = new MutationObserver(() => {
      this.isDark = document.documentElement.classList.contains('dark');
      const pal = getHeroLightingPreset(
        resolveHeroTimeOfDay(this.heroConfig.timeOfDay),
        this.isDark,
      );
      this.scene.background = new THREE.Color(pal.bgHex);
      this.scene.fog = new THREE.Fog(pal.fogHex, 9, 24);
    });
    this.themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
  }

  private setNdc(event: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private onPointerMove = (event: PointerEvent): void => {
    if (this.draggingTurntable) {
      const dx = event.clientX - this.dragLastX;
      this.dragLastX = event.clientX;
      this.turntable.rotation.y += dx * 0.01;
      this.turntableVel = dx * 0.012;
      return;
    }

    this.setNdc(event);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const screenHit = this.raycaster.intersectObject(this.screenMesh, false)[0];
    if (screenHit?.uv) {
      const pt = mapUvToCanvas(screenHit.uv.x, screenHit.uv.y);
      this.screenBridge.onPointer('move', pt.x, pt.y);
    }

    const hit = this.raycaster.intersectObjects(this.interactive, false)[0];
    this.renderer.domElement.style.cursor = hit ? 'pointer' : 'default';
    this.callbacks.onHoverChange((hit?.object.userData?.label as string) ?? null);
  };

  private onPointerDown = (event: PointerEvent): void => {
    this.setNdc(event);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hit = this.raycaster.intersectObjects(this.interactive, false)[0];
    if (hit) {
      const d = hit.object.userData;
      if (d.kind === 'turntable') {
        this.draggingTurntable = true;
        this.dragLastX = event.clientX;
        return;
      }
      if (d.kind === 'crank') {
        this.crankSpin = Math.PI * 2;
        this.audio.playSwitchClick();
        this.spawnCapsule();
        return;
      }
      if (d.kind === 'capsule') {
        void this.bootDisk(d.diskId as DiskId);
        return;
      }
      if (d.kind === 'coin-return') {
        this.trigger.tap();
        return;
      }
      if (d.kind === 'companion') {
        this.audio.playCompanionChirp();
        window.dispatchEvent(new CustomEvent(COMPANION_OPEN_CHAT_EVENT));
        return;
      }
    }
    const screenHit = this.raycaster.intersectObject(this.screenMesh, false)[0];
    if (screenHit?.uv) {
      const pt = mapUvToCanvas(screenHit.uv.x, screenHit.uv.y);
      this.screenBridge.onPointer('down', pt.x, pt.y);
    }
  };

  private onPointerUp = (): void => {
    this.draggingTurntable = false;
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (!this.activeDiskId) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    this.screenBridge.onKey('down', e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    if (!this.activeDiskId) return;
    this.screenBridge.onKey('up', e.code);
  };

  public async bootDisk(diskId: DiskId): Promise<void> {
    this.activeDiskId = diskId;
    this.audio.playDiskInsert();
    const app = await loadDiskAppInstance(diskId);
    if (this.disposed) return;
    this.screenBridge.mountApp(app);
    this.screenTexture.needsUpdate = true;
    this.callbacks.onDiskChange(diskId);
    this.callbacks.onPauseChange(false);
  }

  public ejectDisk(): void {
    this.activeDiskId = null;
    this.audio.playDiskEject();
    this.screenBridge.mountApp(this.idleBios);
    this.screenTexture.needsUpdate = true;
    this.callbacks.onDiskChange(null);
    this.callbacks.onPauseChange(false);
  }

  public togglePause(): void {
    const next = !this.screenBridge.isPaused();
    this.screenBridge.setPaused(next);
    this.callbacks.onPauseChange(next);
  }

  public toggleMute(): boolean {
    const next = this.audio.toggleMute();
    if (!next) this.audio.setAmbientBed(this.heroConfig.ambientAudioBed);
    return next;
  }

  public sendKey(type: 'down' | 'up', code: string): void {
    this.screenBridge.onKey(type, code);
  }

  public setScrollScrub(progress: number): void {
    this.scrollScrub = progress;
  }

  private handleResize(): void {
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 260);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private startLoop(): void {
    const tick = (now: number) => {
      if (this.disposed) return;
      this.rafId = window.requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;

      this.screenBridge.step(dt);
      this.companionRig?.update(dt, { pointerX: 0, pointerY: 0, hovered: false, mood: 'idle' });

      if (!this.draggingTurntable && Math.abs(this.turntableVel) > 0.0002) {
        this.turntable.rotation.y += this.turntableVel;
        this.turntableVel *= 0.94;
      }

      if (this.crankSpin > 0.01) {
        const step = Math.min(this.crankSpin, dt * 11);
        this.crankPivot.rotation.z -= step;
        this.crankSpin -= step;
      }

      if (this.flapBounce > 0.01) {
        this.flapBounce = Math.max(0, this.flapBounce - dt * 5);
        this.coinFlap.rotation.x = this.flapBounce * 0.45;
      }

      if (this.wireframeFlashTimer > 0) {
        this.wireframeFlashTimer = Math.max(0, this.wireframeFlashTimer - dt);
        this.domeMat.wireframe = this.wireframeFlashTimer > 0;
      }

      for (const cap of this.dispensedCapsules) {
        if (cap.dropProgress < 1) {
          cap.dropProgress = Math.min(1, cap.dropProgress + dt * 2.4);
          cap.group.position.lerp(cap.targetPos, cap.dropProgress);
        }
        cap.group.rotation.y += dt * 0.6;
      }

      if (!this.prefersReducedMotion && this.scrollScrubWeight > 0) {
        const off = (this.scrollScrub - 0.5) * this.scrollScrubWeight * 1.2;
        this.camera.position.x = 0.1 + off;
        this.camera.lookAt(0, 0.68, 0);
      }

      this.renderer.render(this.scene, this.camera);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.resizeObserver?.disconnect();
    this.themeObserver?.disconnect();
    this.companionRig?.dispose();
    this.audio.dispose();
    this.screenTexture.dispose();
    this.envRT?.dispose();
    this.renderer.dispose();
  }
}
