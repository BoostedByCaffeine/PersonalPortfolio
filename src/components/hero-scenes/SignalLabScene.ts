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
  CRT_CANVAS_HEIGHT,
  CRT_CANVAS_WIDTH,
  mapUvToCanvas,
  type DiskId,
} from '../hero-workbench/data/diskManifest';
import { AudioSynth } from '../hero-workbench/engine/AudioSynth';
import { loadDiskAppInstance } from '../hero-workbench/engine/diskAppLoader';
import { IdleBiosApp } from '../hero-workbench/engine/disks/IdleBiosApp';
import { ScreenBridge } from '../hero-workbench/engine/ScreenBridge';
import {
  getHeroLightingPreset,
  resolveHeroTimeOfDay,
} from './heroLighting';

export interface SignalLabCallbacks {
  onHoverChange: (label: string | null) => void;
  onDiskChange: (diskId: DiskId | null) => void;
  onPauseChange: (paused: boolean) => void;
  onAdminTrigger: () => void;
  onReady: () => void;
}

const KEYCAP_DISKS: readonly DiskId[] = [
  'bloomhub-pos',
  'kuryentipid',
  'klasik-3d',
  'super-tonio',
  'snake',
  'swarm',
];

function createCuttingMatTexture(isDark: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = isDark ? '#1A2422' : '#26423A';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = isDark ? 'rgba(200,235,220,0.14)' : 'rgba(235,248,242,0.18)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 512; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(235,248,242,0.34)';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, 476, 476);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

/**
 * Hero A: Modular Signal Lab (Dieter Rams / Teenage Engineering hardware deck).
 */
export class SignalLabScene {
  public readonly audio = new AudioSynth();
  public readonly screenBridge: ScreenBridge;
  private readonly idleBios = new IdleBiosApp();

  private readonly container: HTMLElement;
  private readonly callbacks: SignalLabCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private envRT: THREE.WebGLRenderTarget | null = null;

  private readonly screenTexture: THREE.CanvasTexture;
  private readonly scopeCanvas: HTMLCanvasElement;
  private readonly scopeCtx: CanvasRenderingContext2D | null;
  private readonly scopeTexture: THREE.CanvasTexture;
  private readonly screenMesh: THREE.Mesh;
  private readonly knobs: THREE.Mesh[] = [];
  private readonly keycaps: Array<{ mesh: THREE.Mesh; diskId: DiskId; baseY: number; press: number }> = [];
  private readonly ledMeshes: THREE.Mesh[] = [];
  private readonly calibratePort: THREE.Mesh;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly interactive: THREE.Object3D[] = [];
  private readonly trigger: ReturnType<typeof createSecretTapTrigger>;
  private companionRig: CompanionRigHandle | null = null;

  private activeDiskId: DiskId | null = null;
  private draggingKnobIdx: number | null = null;
  private dragStartX = 0;
  private knobValues = [0.5, 0.5];
  private heartbeatTimer = 0;
  private ledSweepTimer = 0;
  private scrollScrub = 0;
  private scrollScrubWeight = 0;
  private prefersReducedMotion = false;
  private rafId: number | null = null;
  private lastTime = performance.now();
  private elapsed = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;
  private themeObserver: MutationObserver | null = null;
  private heroConfig: CmsHeroExperienceConfig;
  private companionConfig: CmsCompanionConfig;
  private isDark = false;
  private baseCameraPos = new THREE.Vector3(0, 1.95, 4.35);

  constructor(options: {
    container: HTMLElement;
    heroConfig: CmsHeroExperienceConfig;
    companionConfig?: CmsCompanionConfig;
    scrollScrubWeight: number;
    prefersReducedMotion: boolean;
    callbacks: SignalLabCallbacks;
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
        if (mode === 'tactile') {
          this.audio.playRelayClick();
        }
        if (step === 2) {
          this.heartbeatTimer = 1.6;
        }
      },
      onUnlock: () => {
        this.ledSweepTimer = 1.2;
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
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 260);
    this.renderer.setSize(w, h);
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 40);
    this.camera.position.copy(this.baseCameraPos);
    this.camera.lookAt(0, 0.42, 0);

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
    this.scene.fog = new THREE.Fog(pal.fogHex, 8, 22);

    this.hemiLight = new THREE.HemisphereLight(
      pal.hemiSky,
      pal.hemiGround,
      pal.hemiIntensity,
    );
    this.scene.add(this.hemiLight);
    this.keyLight = new THREE.DirectionalLight(pal.keyColor, pal.keyIntensity);
    this.keyLight.position.set(3.5, 5.2, 3.8);
    this.scene.add(this.keyLight);
    this.rimLight = new THREE.DirectionalLight(pal.rimColor, pal.rimIntensity);
    this.rimLight.position.set(-4.0, 2.5, -2.5);
    this.scene.add(this.rimLight);

    // ScreenBridge + OLED texture
    this.screenBridge = new ScreenBridge(
      this.audio,
      () => {
        if (this.screenTexture) this.screenTexture.needsUpdate = true;
      },
      1.25,
    );
    this.screenTexture = new THREE.CanvasTexture(this.screenBridge.canvas);
    this.screenTexture.colorSpace = THREE.SRGBColorSpace;
    this.screenTexture.minFilter = THREE.LinearFilter;
    this.screenTexture.magFilter = THREE.LinearFilter;
    this.screenBridge.mountApp(this.idleBios);

    // Cutting mat desk floor
    const matTex = createCuttingMatTexture(this.isDark);
    const desk = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 10),
      new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.9, metalness: 0.02 }),
    );
    desk.rotation.x = -Math.PI / 2;
    this.scene.add(desk);

    // Anodized aluminum sloped deck
    const deckGroup = new THREE.Group();
    this.scene.add(deckGroup);

    const chassisMat = new THREE.MeshStandardMaterial({
      color: this.isDark ? '#27272E' : '#DEDBD4',
      metalness: 0.48,
      roughness: 0.34,
    });
    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: '#17171B',
      metalness: 0.32,
      roughness: 0.52,
    });

    const body = new THREE.Mesh(new RoundedBoxGeometry(3.4, 0.42, 2.05, 4, 0.06), chassisMat);
    body.position.set(0, 0.21, 0);
    deckGroup.add(body);

    const screenBezel = new THREE.Mesh(
      new RoundedBoxGeometry(2.15, 1.32, 0.16, 4, 0.04),
      darkTrimMat,
    );
    screenBezel.position.set(-0.38, 0.98, -0.35);
    screenBezel.rotation.x = -0.22;
    deckGroup.add(screenBezel);

    this.screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.92, 1.18),
      new THREE.MeshBasicMaterial({ map: this.screenTexture }),
    );
    this.screenMesh.position.set(-0.38, 0.98, -0.265);
    this.screenMesh.rotation.x = -0.22;
    this.screenMesh.userData = { kind: 'screen' };
    deckGroup.add(this.screenMesh);

    // Secondary OLED Oscilloscope bar above screen
    this.scopeCanvas = document.createElement('canvas');
    this.scopeCanvas.width = 256;
    this.scopeCanvas.height = 48;
    this.scopeCtx = this.scopeCanvas.getContext('2d');
    this.scopeTexture = new THREE.CanvasTexture(this.scopeCanvas);
    const scopeBar = new THREE.Mesh(
      new THREE.PlaneGeometry(1.88, 0.22),
      new THREE.MeshBasicMaterial({ map: this.scopeTexture }),
    );
    scopeBar.position.set(-0.38, 1.72, -0.52);
    scopeBar.rotation.x = -0.18;
    deckGroup.add(scopeBar);

    // Two rotary encoder knobs on the right deck
    const knobMat = new THREE.MeshStandardMaterial({
      color: '#D4D4D8',
      metalness: 0.78,
      roughness: 0.24,
    });
    const markerMat = new THREE.MeshStandardMaterial({ color: '#EA580C' });
    for (let i = 0; i < 2; i++) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.16, 24), knobMat);
      knob.position.set(1.18, 0.49, -0.35 + i * 0.56);
      knob.userData = {
        kind: 'knob',
        knobIdx: i,
        label: i === 0 ? 'Drag Knob: Light Temperature' : 'Drag Knob: Scope Frequency',
      };
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.12), markerMat);
      tick.position.set(0, 0.085, -0.07);
      knob.add(tick);
      deckGroup.add(knob);
      this.knobs.push(knob);
      this.interactive.push(knob);
    }

    // 6 Tactile mechanical keycaps switching ScreenBridge disks
    const keyColors = ['#F4F4F5', '#E4E4E7', '#FDE68A', '#FED7AA', '#BFDBFE', '#D9F99D'];
    KEYCAP_DISKS.forEach((diskId, idx) => {
      const mat = new THREE.MeshStandardMaterial({
        color: keyColors[idx % keyColors.length],
        roughness: 0.45,
        metalness: 0.08,
      });
      const cap = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.13, 0.32, 3, 0.03), mat);
      const x = -1.2 + idx * 0.39;
      cap.position.set(x, 0.46, 0.52);
      cap.userData = {
        kind: 'keycap',
        diskId,
        label: `Key ${idx + 1}: Boot ${diskId.toUpperCase()}`,
      };
      deckGroup.add(cap);
      this.keycaps.push({ mesh: cap, diskId, baseY: 0.46, press: 0 });
      this.interactive.push(cap);
    });

    // Status LED row
    for (let i = 0; i < 6; i++) {
      const led = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 12, 10),
        new THREE.MeshBasicMaterial({ color: '#F59E0B' }),
      );
      led.position.set(-1.2 + i * 0.39, 0.43, 0.18);
      deckGroup.add(led);
      this.ledMeshes.push(led);
    }

    // Curved magnetic patch cables
    const cableColors = ['#EA580C', '#0EA5E9', '#10B981'];
    cableColors.forEach((hex, idx) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.88, 0.42, -0.78 + idx * 0.16),
        new THREE.Vector3(1.55 + idx * 0.12, 0.85, -0.6 + idx * 0.32),
        new THREE.Vector3(1.42, 0.42, 0.72 - idx * 0.18),
      ]);
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 24, 0.022, 8, false),
        new THREE.MeshStandardMaterial({ color: hex, roughness: 0.55 }),
      );
      deckGroup.add(tube);
    });

    // 3-Tap Secret: Recessed red calibration port
    this.calibratePort = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.05, 18),
      new THREE.MeshStandardMaterial({
        color: '#DC2626',
        metalness: 0.4,
        roughness: 0.3,
        emissive: '#7F1D1D',
        emissiveIntensity: 0.4,
      }),
    );
    this.calibratePort.position.set(1.45, 0.43, 0.78);
    this.calibratePort.userData = {
      kind: 'calibrate',
      label: 'CAL PORT // 0x7F',
    };
    deckGroup.add(this.calibratePort);
    this.interactive.push(this.calibratePort);

    // Optional Companion Cameo Robot
    if (options.heroConfig.companionCameo && this.companionConfig.enabled) {
      const bot = buildCompanionRobot(
        this.companionConfig.modelId,
        this.companionConfig.colors,
        { customGlbUrl: this.companionConfig.customGlbUrl },
      );
      bot.group.scale.setScalar(0.55);
      bot.group.position.set(2.15, 0.34, -0.15);
      bot.group.rotation.y = -0.5;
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
    this.drawScope();
    this.startLoop();
    this.callbacks.onReady();
  }

  private drawScope(): void {
    const ctx = this.scopeCtx;
    if (!ctx) return;
    const W = 256;
    const H = 48;
    ctx.fillStyle = '#09090B';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, H / 2);
    ctx.lineTo(W, H / 2);
    ctx.stroke();

    const isHeartbeat = this.heartbeatTimer > 0;
    ctx.strokeStyle = isHeartbeat ? '#EF4444' : '#F59E0B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const freq = 2.5 + this.knobValues[1] * 8;
    for (let x = 0; x < W; x += 2) {
      const u = x / W;
      let y = H / 2;
      if (isHeartbeat) {
        const p = (u * 3 + this.elapsed * 1.4) % 1;
        if (p > 0.42 && p < 0.46) y -= 14;
        else if (p >= 0.46 && p < 0.5) y += 16;
        else if (p >= 0.5 && p < 0.54) y -= 8;
      } else {
        y += Math.sin(u * Math.PI * 2 * freq + this.elapsed * 5) * 12 * Math.sin(u * Math.PI);
      }
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    this.scopeTexture.needsUpdate = true;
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
      this.applyLighting();
    });
    this.themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
  }

  private applyLighting(): void {
    const pal = getHeroLightingPreset(
      resolveHeroTimeOfDay(this.heroConfig.timeOfDay),
      this.isDark,
    );
    this.scene.background = new THREE.Color(pal.bgHex);
    this.scene.fog = new THREE.Fog(pal.fogHex, 8, 22);
    this.hemiLight.color.set(pal.hemiSky);
    this.hemiLight.groundColor.set(pal.hemiGround);
    this.keyLight.color.set(pal.keyColor).offsetHSL((this.knobValues[0] - 0.5) * 0.12, 0, 0);
    this.keyLight.intensity = pal.keyIntensity;
    this.rimLight.color.set(pal.rimColor);
  }

  private setNdc(event: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private onPointerMove = (event: PointerEvent): void => {
    if (this.draggingKnobIdx !== null) {
      const dx = event.clientX - this.dragStartX;
      this.dragStartX = event.clientX;
      const idx = this.draggingKnobIdx;
      this.knobValues[idx] = Math.max(0, Math.min(1, this.knobValues[idx] + dx * 0.008));
      this.knobs[idx].rotation.y = (this.knobValues[idx] - 0.5) * 3.8;
      if (idx === 0) this.applyLighting();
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
      const data = hit.object.userData;
      if (data.kind === 'knob') {
        this.draggingKnobIdx = data.knobIdx as number;
        this.dragStartX = event.clientX;
        return;
      }
      if (data.kind === 'keycap') {
        const entry = this.keycaps.find((k) => k.mesh === hit.object);
        if (entry) entry.press = 1;
        this.audio.playSwitchClick();
        void this.bootDisk(data.diskId as DiskId);
        return;
      }
      if (data.kind === 'calibrate') {
        this.trigger.tap();
        return;
      }
      if (data.kind === 'companion') {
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

  private onPointerUp = (event: PointerEvent): void => {
    this.draggingKnobIdx = null;
    this.setNdc(event);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const screenHit = this.raycaster.intersectObject(this.screenMesh, false)[0];
    if (screenHit?.uv) {
      const pt = mapUvToCanvas(screenHit.uv.x, screenHit.uv.y);
      this.screenBridge.onPointer('up', pt.x, pt.y);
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
    if (!next) {
      this.audio.setAmbientBed(this.heroConfig.ambientAudioBed);
    }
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

      if (this.heartbeatTimer > 0) this.heartbeatTimer = Math.max(0, this.heartbeatTimer - dt);
      if (this.ledSweepTimer > 0) this.ledSweepTimer = Math.max(0, this.ledSweepTimer - dt);

      this.screenBridge.step(dt);
      this.drawScope();
      this.companionRig?.update(dt, { pointerX: 0, pointerY: 0, hovered: false, mood: 'idle' });

      // Keycap rebound animation
      for (const k of this.keycaps) {
        if (k.press > 0.001) {
          k.press = Math.max(0, k.press - dt * 5);
          k.mesh.position.y = k.baseY - k.press * 0.055;
        }
      }

      // LED status / unlock sweep
      this.ledMeshes.forEach((led, idx) => {
        const mat = led.material as THREE.MeshBasicMaterial;
        if (this.ledSweepTimer > 0) {
          const activeIdx = Math.floor(((1.2 - this.ledSweepTimer) * 14) % 6);
          mat.color.set(idx === activeIdx ? '#34D399' : '#1E293B');
        } else {
          mat.color.set(
            this.activeDiskId && idx === KEYCAP_DISKS.indexOf(this.activeDiskId)
              ? '#34D399'
              : '#F59E0B',
          );
        }
      });

      // Scroll-linked subtle camera scrub
      if (!this.prefersReducedMotion && this.scrollScrubWeight > 0) {
        const offset = (this.scrollScrub - 0.5) * this.scrollScrubWeight * 1.4;
        this.camera.position.set(
          this.baseCameraPos.x + offset * 0.9,
          this.baseCameraPos.y - offset * 0.25,
          this.baseCameraPos.z,
        );
        this.camera.lookAt(0, 0.42, 0);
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
    this.scopeTexture.dispose();
    this.envRT?.dispose();
    this.renderer.dispose();
  }
}

export { CRT_CANVAS_WIDTH, CRT_CANVAS_HEIGHT };
