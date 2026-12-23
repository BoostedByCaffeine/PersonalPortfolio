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

export interface PottingBenchCallbacks {
  onHoverChange: (label: string | null) => void;
  onDiskChange: (diskId: DiskId | null) => void;
  onPauseChange: (paused: boolean) => void;
  onAdminTrigger: () => void;
  onReady: () => void;
}

const STAKE_DISKS: readonly { id: DiskId; label: string }[] = [
  { id: 'lilo-garden', label: 'Stake: Lilo Garden' },
  { id: 'bloomhub-pos', label: 'Stake: BloomHub POS' },
  { id: 'kuryentipid', label: 'Stake: KuryenTipid' },
  { id: 'super-tonio', label: 'Stake: Super Tonio' },
];

/**
 * Hero C: Sunlit Conservatory Potting Bench.
 */
export class PottingBenchScene {
  public readonly audio = new AudioSynth();
  public readonly screenBridge: ScreenBridge;
  private readonly idleBios = new IdleBiosApp();

  private readonly container: HTMLElement;
  private readonly callbacks: PottingBenchCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private envRT: THREE.WebGLRenderTarget | null = null;

  private readonly screenTexture: THREE.CanvasTexture;
  private readonly screenMesh: THREE.Mesh;
  private readonly wateringCan: THREE.Group;
  private readonly waterDrops: THREE.Mesh[] = [];
  private readonly sproutGroup: THREE.Group;
  private readonly fireflies: THREE.Mesh[] = [];
  private readonly mercuryBar: THREE.Mesh;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly interactive: THREE.Object3D[] = [];
  private readonly trigger: ReturnType<typeof createSecretTapTrigger>;
  private companionRig: CompanionRigHandle | null = null;

  private activeDiskId: DiskId | null = null;
  private pourTimer = 0;
  private plantGrowth = 0.72;
  private mercuryLevel = 0.35;
  private pointerSunX = 0;
  private scrollScrub = 0;
  private scrollScrubWeight = 0;
  private prefersReducedMotion = false;
  private isDark = false;
  private heroConfig: CmsHeroExperienceConfig;
  private companionConfig: CmsCompanionConfig;
  private rafId: number | null = null;
  private lastTime = performance.now();
  private elapsed = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;
  private themeObserver: MutationObserver | null = null;

  constructor(options: {
    container: HTMLElement;
    heroConfig: CmsHeroExperienceConfig;
    companionConfig?: CmsCompanionConfig;
    scrollScrubWeight: number;
    prefersReducedMotion: boolean;
    callbacks: PottingBenchCallbacks;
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
        if (mode === 'tactile') this.audio.playSwitchClick();
        if (step >= 2) this.mercuryLevel = 0.92;
      },
      onUnlock: () => {
        this.audio.playBrassChime();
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

    this.camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 40);
    this.camera.position.set(0.05, 1.88, 4.75);
    this.camera.lookAt(0, 0.65, 0);

    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const env = new RoomEnvironment();
      this.envRT = pmrem.fromScene(env, 0.04);
      env.dispose();
      pmrem.dispose();
      this.scene.environment = this.envRT.texture;
      this.scene.environmentIntensity = 0.72;
    } catch {
      this.envRT = null;
    }

    const pal = getHeroLightingPreset(
      resolveHeroTimeOfDay(options.heroConfig.timeOfDay),
      this.isDark,
    );
    this.scene.background = new THREE.Color(pal.bgHex);
    this.scene.fog = new THREE.Fog(pal.fogHex, 9, 24);

    this.scene.add(
      new THREE.HemisphereLight(pal.hemiSky, pal.hemiGround, pal.hemiIntensity),
    );
    this.keyLight = new THREE.DirectionalLight(pal.keyColor, pal.keyIntensity);
    this.keyLight.position.set(3.2, 5.4, 3.6);
    this.scene.add(this.keyLight);

    // Timber Potting Table
    const woodMat = new THREE.MeshStandardMaterial({
      color: this.isDark ? '#5C402B' : '#9C724E',
      roughness: 0.78,
    });
    const bench = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.22, 2.8), woodMat);
    bench.position.set(0, -0.11, 0);
    this.scene.add(bench);

    // Back Conservatory Beam
    const beam = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.2, 0.18), woodMat);
    beam.position.set(0, 2.25, -1.25);
    this.scene.add(beam);
    const rightPost = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.5, 0.18), woodMat);
    rightPost.position.set(2.35, 1.12, -1.15);
    this.scene.add(rightPost);

    // ScreenBridge Field Tablet on Wooden Easel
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

    const easelFrame = new THREE.Mesh(
      new RoundedBoxGeometry(1.92, 1.38, 0.12, 4, 0.04),
      new THREE.MeshStandardMaterial({ color: '#6F4E37', roughness: 0.7 }),
    );
    easelFrame.position.set(0.05, 0.96, -0.35);
    easelFrame.rotation.x = -0.16;
    this.scene.add(easelFrame);

    this.screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.72, 1.18),
      new THREE.MeshBasicMaterial({ map: this.screenTexture }),
    );
    this.screenMesh.position.set(0.05, 0.96, -0.28);
    this.screenMesh.rotation.x = -0.16;
    this.scene.add(this.screenMesh);

    // Hero Terracotta Pot + Sprouting Botanical Fronds (Left)
    const terraMat = new THREE.MeshStandardMaterial({
      color: '#C06B47',
      roughness: 0.82,
    });
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.25, 0.48, 20), terraMat);
    pot.position.set(-1.38, 0.24, 0.15);
    this.scene.add(pot);

    this.sproutGroup = new THREE.Group();
    this.sproutGroup.position.set(-1.38, 0.48, 0.15);
    this.scene.add(this.sproutGroup);
    const leafMat = new THREE.MeshStandardMaterial({
      color: '#3F7D4C',
      roughness: 0.62,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 6; i++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.44, 6), leafMat);
      const a = (i / 6) * Math.PI * 2;
      leaf.position.set(Math.cos(a) * 0.1, 0.18, Math.sin(a) * 0.1);
      leaf.rotation.z = -Math.cos(a) * 0.55;
      leaf.rotation.x = Math.sin(a) * 0.55;
      this.sproutGroup.add(leaf);
    }

    // Wooden Plant-Marker Stakes switching ScreenBridge disks
    STAKE_DISKS.forEach((stake, idx) => {
      const marker = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.34, 0.025),
        new THREE.MeshStandardMaterial({ color: '#E2C9A2', roughness: 0.8 }),
      );
      marker.position.set(-1.62 + idx * 0.16, 0.58, 0.24 + (idx % 2) * 0.1);
      marker.rotation.z = (idx - 1.5) * 0.08;
      marker.userData = { kind: 'stake', diskId: stake.id, label: stake.label };
      this.scene.add(marker);
      this.interactive.push(marker);
    });

    // Clickable Copper Watering Can
    this.wateringCan = new THREE.Group();
    this.wateringCan.position.set(-2.05, 0.26, 0.52);
    const copperMat = new THREE.MeshStandardMaterial({
      color: '#C87544',
      metalness: 0.78,
      roughness: 0.28,
    });
    const canBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.2, 0.38, 18),
      copperMat,
    );
    const spout = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.055, 0.38, 10),
      copperMat,
    );
    spout.position.set(0.24, 0.06, 0);
    spout.rotation.z = -0.92;
    canBody.userData = { kind: 'can', label: 'Click Watering Can: Water & Bloom' };
    spout.userData = { kind: 'can', label: 'Click Watering Can: Water & Bloom' };
    this.wateringCan.add(canBody, spout);
    this.scene.add(this.wateringCan);
    this.interactive.push(canBody, spout);

    // Stylized water beads
    const dropMat = new THREE.MeshBasicMaterial({ color: '#7DD3FC' });
    for (let i = 0; i < 8; i++) {
      const drop = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), dropMat);
      drop.visible = false;
      this.scene.add(drop);
      this.waterDrops.push(drop);
    }

    // Glass Terrarium Dome + Golden Fireflies (Right)
    const terrBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.48, 0.12, 24),
      terraMat,
    );
    terrBase.position.set(1.52, 0.06, 0.16);
    this.scene.add(terrBase);
    const terrDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.44, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshPhysicalMaterial({
        color: '#E0F2FE',
        transparent: true,
        opacity: 0.34,
        roughness: 0.06,
      }),
    );
    terrDome.position.set(1.52, 0.12, 0.16);
    this.scene.add(terrDome);

    for (let i = 0; i < 6; i++) {
      const mote = new THREE.Mesh(
        new THREE.SphereGeometry(0.024, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#FDE68A' }),
      );
      mote.position.set(1.52, 0.25 + i * 0.04, 0.16);
      this.scene.add(mote);
      this.fireflies.push(mote);
    }

    // 3-Tap Secret: Brass Thermometer mounted on right conservatory beam
    const thermoBack = new THREE.Mesh(
      new RoundedBoxGeometry(0.16, 0.56, 0.05, 2, 0.02),
      new THREE.MeshStandardMaterial({
        color: '#C9A227',
        metalness: 0.82,
        roughness: 0.28,
      }),
    );
    thermoBack.position.set(2.35, 1.38, -1.04);
    thermoBack.userData = { kind: 'thermometer', label: 'BRASS THERMOMETER' };
    this.scene.add(thermoBack);
    this.interactive.push(thermoBack);

    this.mercuryBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.34, 0.03),
      new THREE.MeshBasicMaterial({ color: '#DC2626' }),
    );
    this.mercuryBar.position.set(2.35, 1.24, -1.01);
    this.scene.add(this.mercuryBar);

    // Optional Companion Cameo
    if (options.heroConfig.companionCameo && this.companionConfig.enabled) {
      const bot = buildCompanionRobot(
        this.companionConfig.modelId,
        this.companionConfig.colors,
        { customGlbUrl: this.companionConfig.customGlbUrl },
      );
      bot.group.scale.setScalar(0.48);
      bot.group.position.set(1.55, 0.72, -0.58);
      bot.group.rotation.y = -0.35;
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

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerdown', this.onPointerDown);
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
    this.setNdc(event);
    this.pointerSunX = this.ndc.x * 0.9;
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
      if (d.kind === 'can') {
        this.pourTimer = 1.1;
        this.plantGrowth = Math.min(1.45, this.plantGrowth + 0.16);
        this.audio.playWaterPour();
        return;
      }
      if (d.kind === 'stake') {
        this.audio.playSwitchClick();
        void this.bootDisk(d.diskId as DiskId);
        return;
      }
      if (d.kind === 'thermometer') {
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
      this.elapsed += dt;

      this.screenBridge.step(dt);
      this.companionRig?.update(dt, { pointerX: 0, pointerY: 0, hovered: false, mood: 'idle' });

      // Gentle sunbeam sway
      this.keyLight.position.x = 3.2 + this.pointerSunX * 1.4;

      // Watering can pour animation
      if (this.pourTimer > 0) {
        this.pourTimer = Math.max(0, this.pourTimer - dt);
        this.wateringCan.rotation.z = -0.62;
        this.wateringCan.position.set(-1.82, 0.72, 0.34);
        this.waterDrops.forEach((drop, idx) => {
          drop.visible = true;
          const phase = ((this.elapsed * 3.5 + idx * 0.14) % 1);
          drop.position.set(
            -1.45 + Math.sin(idx) * 0.04,
            0.78 - phase * 0.42,
            0.22 + Math.cos(idx) * 0.04,
          );
        });
      } else {
        this.wateringCan.rotation.z *= 0.85;
        this.wateringCan.position.lerp(new THREE.Vector3(-2.05, 0.26, 0.52), 0.12);
        this.waterDrops.forEach((d) => {
          d.visible = false;
        });
      }

      // Sprout bloom growth smoothing
      const curScale = this.sproutGroup.scale.x;
      const nextScale = curScale + (this.plantGrowth - curScale) * 0.06;
      this.sproutGroup.scale.setScalar(nextScale);

      // Terrarium fireflies
      this.fireflies.forEach((mote, i) => {
        mote.position.x = 1.52 + Math.sin(this.elapsed * 0.9 + i * 1.4) * 0.22;
        mote.position.z = 0.16 + Math.cos(this.elapsed * 0.7 + i * 1.1) * 0.22;
        mote.position.y = 0.22 + Math.abs(Math.sin(this.elapsed * 0.6 + i)) * 0.24;
      });

      // Thermometer mercury bar
      this.mercuryBar.scale.y = this.mercuryBar.scale.y + (this.mercuryLevel - this.mercuryBar.scale.y) * 0.08;

      if (!this.prefersReducedMotion && this.scrollScrubWeight > 0) {
        const off = (this.scrollScrub - 0.5) * this.scrollScrubWeight * 1.1;
        this.camera.position.x = 0.05 + off;
        this.camera.lookAt(0, 0.65, 0);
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
