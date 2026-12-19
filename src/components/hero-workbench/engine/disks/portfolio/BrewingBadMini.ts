import { CRT_CANVAS_HEIGHT, CRT_CANVAS_WIDTH } from '../../../data/diskManifest';
import {
  ARCADE_PLAYFIELD_HEIGHT,
  ARCADE_PLAYFIELD_Y,
  ArcadeShell,
} from '../../ArcadeShell';
import type { AudioSynth } from '../../AudioSynth';
import type { DiskApp } from '../../ScreenBridge';

export type ReagentChannel = 0 | 1 | 2;

export interface ReactorStepInput {
  heat: number; // 0..100
  pressure: number; // 0..100
  fogDensity: number; // 0..1
  progress: number; // 0..100
  stabilityTicks: number;
  venting: boolean;
  shift: number;
}

export interface ReactorStepResult {
  heat: number;
  pressure: number;
  fogDensity: number;
  progress: number;
  overpressured: boolean;
  batchComplete: boolean;
}

/**
 * Pure reactor thermodynamics step for BREWING_BAD.DSK.
 * Players balance glowing reagents inside the 38..74 optimal thermal band
 * while venting excess pressure to reach 100% synthesis purity.
 */
export function stepReactorBatch(
  state: ReactorStepInput,
  dt: number,
): ReactorStepResult {
  const shiftFactor = 1 + (state.shift - 1) * 0.22;
  const ambientHeatDrift = (5.2 + state.shift * 1.4) * dt;
  const heat = Math.max(
    10,
    Math.min(100, state.heat + (state.venting ? -28 * dt : ambientHeatDrift)),
  );

  const inOptimalZone = heat >= 38 && heat <= 74;
  const pressureDelta = state.venting
    ? -36 * dt
    : inOptimalZone
      ? 2.2 * shiftFactor * dt
      : (heat > 74 ? 19.5 : 8.5) * shiftFactor * dt;

  const pressure = Math.max(0, Math.min(100, state.pressure + pressureDelta));
  const fogDensity = Math.max(
    0.15,
    Math.min(1, state.fogDensity + (state.venting ? -0.55 * dt : 0.08 * dt)),
  );

  const progressRate = inOptimalZone ? 7.8 : heat > 25 && heat < 88 ? 2.4 : 0;
  const progress = Math.min(100, state.progress + progressRate * dt);

  return {
    heat,
    pressure,
    fogDensity,
    progress,
    overpressured: pressure >= 100,
    batchComplete: progress >= 100,
  };
}

/**
 * Pure batch purity score calculator capped realistically at 99.1% ("Blue Grade").
 */
export function computeBatchPurity(
  goodInjections: number,
  missedInjections: number,
  peakPressure: number,
): number {
  const total = Math.max(1, goodInjections + missedInjections);
  const accuracy = goodInjections / total;
  const pressurePenalty = peakPressure > 88 ? (peakPressure - 88) * 0.45 : 0;
  const raw = 68 + accuracy * 31.1 - pressurePenalty;
  return Number(Math.max(55, Math.min(99.1, raw)).toFixed(1));
}

const REAGENT_META: readonly {
  readonly label: string;
  readonly keyHint: string;
  readonly color: string;
  readonly glow: string;
}[] = [
  { label: 'ALPHA', keyHint: '1 / A', color: '#38BDF8', glow: 'rgba(56,189,248,0.38)' },
  { label: 'VERDE', keyHint: '2 / S', color: '#4ADE80', glow: 'rgba(74,222,128,0.42)' },
  { label: 'AMBER', keyHint: '3 / D', color: '#FBBF24', glow: 'rgba(251,191,36,0.38)' },
] as const;

interface HitRect {
  x: number;
  y: number;
  w: number;
  h: number;
  action: () => void;
}

/**
 * Neon retro lab batch-brewing game faithful to the Brewing Bad WIP's emissive
 * glow props and atmospheric lab fog.
 */
export class BrewingBadMini implements DiskApp {
  public readonly id = 'brewing-bad';
  public readonly phosphorTint = '#4ADE80';
  public readonly targetFps = 60;

  private readonly shell = new ArcadeShell({
    gameId: 'brewing-bad',
    title: 'BREWING BAD',
    controlHint: '1/2/3 OR A/S/D: REAGENTS · SPACE: VENT STEAM',
    accent: '#4ADE80',
    initialLives: 3,
  });

  private audio!: AudioSynth;
  private elapsed = 0;
  private heat = 48;
  private pressure = 24;
  private peakPressure = 24;
  private fogDensity = 0.25;
  private progress = 0;
  private activeFlask: ReagentChannel = 1;
  private promptTimer = 1.6;
  private promptDuration = 1.6;
  private goodInjections = 0;
  private missedInjections = 0;
  private combo = 0;
  private venting = false;
  private feedbackText = 'WAIT FOR GLOWING FLASK';
  private feedbackColor = '#4ADE80';
  private feedbackTimer = 0;
  private lastPurity = 99.1;
  private bubbles: { x: number; y: number; r: number; speed: number }[] = [];
  private hitRects: HitRect[] = [];

  public init(_ctx: CanvasRenderingContext2D, audio: AudioSynth): void {
    this.audio = audio;
    this.elapsed = 0;
    this.bubbles = Array.from({ length: 18 }, (_, i) => ({
      x: 100 + ((i * 53) % 440),
      y: ARCADE_PLAYFIELD_Y + 80 + ((i * 37) % 280),
      r: 2 + (i % 4),
      speed: 22 + (i % 5) * 9,
    }));
    this.resetShiftState(1);
  }

  private resetShiftState(level: number): void {
    this.heat = 50;
    this.pressure = 18;
    this.peakPressure = 18;
    this.fogDensity = 0.22;
    this.progress = 0;
    this.goodInjections = 0;
    this.missedInjections = 0;
    this.combo = 0;
    this.venting = false;
    this.promptDuration = Math.max(0.85, 1.75 - (level - 1) * 0.14);
    this.promptTimer = this.promptDuration;
    this.activeFlask = Math.floor(Math.random() * 3) as ReagentChannel;
    this.feedbackText = 'MATCH GLOWING REAGENT';
    this.feedbackColor = '#4ADE80';
    this.feedbackTimer = 0;
  }

  private startRun(): void {
    this.shell.resetRun(3);
    this.resetShiftState(1);
    this.audio.playTick();
  }

  private injectReagent(channel: ReagentChannel): void {
    if (this.shell.phase === 'TITLE' || this.shell.phase === 'GAME_OVER') {
      this.startRun();
      return;
    }
    if (this.shell.phase !== 'PLAYING') return;

    if (channel === this.activeFlask) {
      this.goodInjections += 1;
      this.combo += 1;
      this.heat = Math.max(20, this.heat - 7.5);
      this.pressure = Math.max(5, this.pressure - 9);
      this.progress = Math.min(100, this.progress + 11.5);
      const pts = 120 + Math.min(200, this.combo * 25);
      this.shell.addScore(pts);
      this.feedbackText = `+${pts} SYNTH MATCH x${this.combo}`;
      this.feedbackColor = REAGENT_META[channel].color;
      this.feedbackTimer = 0.7;
      this.audio.playPowerUp();
      this.pickNextFlask();
    } else {
      this.missedInjections += 1;
      this.combo = 0;
      this.heat = Math.min(98, this.heat + 11);
      this.pressure = Math.min(99, this.pressure + 16);
      this.peakPressure = Math.max(this.peakPressure, this.pressure);
      this.fogDensity = Math.min(1, this.fogDensity + 0.18);
      this.feedbackText = 'IMPURITY SPIKE! VENT STEAM';
      this.feedbackColor = '#F87171';
      this.feedbackTimer = 0.8;
      this.audio.playAlertBuzz();
    }
  }

  private pickNextFlask(): void {
    const next = Math.floor(Math.random() * 3) as ReagentChannel;
    this.activeFlask = next;
    this.promptTimer = this.promptDuration;
  }

  public setPaused(paused: boolean): void {
    this.shell.setPaused(paused);
    if (paused) this.venting = false;
  }

  public onKey(type: 'down' | 'up', code: string): void {
    if (code === 'Space') {
      if (
        type === 'down' &&
        (this.shell.phase === 'TITLE' || this.shell.phase === 'GAME_OVER')
      ) {
        this.startRun();
        return;
      }
      this.venting = type === 'down' && this.shell.phase === 'PLAYING';
      if (this.venting) this.audio.playTick();
      return;
    }

    if (type !== 'down') return;

    if (code === 'Digit1' || code === 'KeyA' || code === 'ArrowLeft') {
      this.injectReagent(0);
    } else if (code === 'Digit2' || code === 'KeyS' || code === 'ArrowDown' || code === 'ArrowUp') {
      this.injectReagent(1);
    } else if (code === 'Digit3' || code === 'KeyD' || code === 'ArrowRight') {
      this.injectReagent(2);
    }
  }

  public onPointer(type: 'down' | 'move' | 'up', x: number, y: number): void {
    if (type === 'up') {
      this.venting = false;
      return;
    }
    if (type !== 'down') return;

    if (this.shell.phase === 'TITLE' || this.shell.phase === 'GAME_OVER') {
      this.startRun();
      return;
    }

    for (const hit of this.hitRects) {
      if (x >= hit.x && x <= hit.x + hit.w && y >= hit.y && y <= hit.y + hit.h) {
        hit.action();
        return;
      }
    }
  }

  public update(dt: number): void {
    this.elapsed += dt;

    for (const b of this.bubbles) {
      b.y -= b.speed * dt * (0.7 + this.heat / 90);
      if (b.y < ARCADE_PLAYFIELD_Y + 24) {
        b.y = CRT_CANVAS_HEIGHT - 60;
        b.x = 60 + Math.random() * 520;
      }
    }

    if (
      this.shell.tickLevelBanner(dt, () => {
        this.resetShiftState(this.shell.level);
      })
    ) {
      return;
    }

    if (this.shell.phase !== 'PLAYING') return;

    if (this.feedbackTimer > 0) {
      this.feedbackTimer -= dt;
    }

    // Countdown prompt window for active reagent
    this.promptTimer -= dt;
    if (this.promptTimer <= 0) {
      this.missedInjections += 1;
      this.combo = 0;
      this.pressure = Math.min(100, this.pressure + 10);
      this.feedbackText = 'MISSED REAGENT PULSE';
      this.feedbackColor = '#FBBF24';
      this.feedbackTimer = 0.65;
      this.pickNextFlask();
    }

    const step = stepReactorBatch(
      {
        heat: this.heat,
        pressure: this.pressure,
        fogDensity: this.fogDensity,
        progress: this.progress,
        stabilityTicks: this.goodInjections,
        venting: this.venting,
        shift: this.shell.level,
      },
      dt,
    );

    this.heat = step.heat;
    this.pressure = step.pressure;
    this.peakPressure = Math.max(this.peakPressure, step.pressure);
    this.fogDensity = step.fogDensity;
    this.progress = step.progress;

    if (step.overpressured) {
      this.shell.lives -= 1;
      this.audio.playExplosion();
      if (this.shell.lives <= 0) {
        this.audio.playGameOver();
        this.shell.triggerGameOver();
      } else {
        this.pressure = 35;
        this.heat = 52;
        this.fogDensity = 0.55;
        this.combo = 0;
        this.feedbackText = 'PRESSURE RUPTURE! LIFE LOST';
        this.feedbackColor = '#F87171';
        this.feedbackTimer = 1.1;
      }
      return;
    }

    if (step.batchComplete) {
      this.lastPurity = computeBatchPurity(
        this.goodInjections,
        this.missedInjections,
        this.peakPressure,
      );
      const bonus = Math.round(this.lastPurity * 10);
      this.shell.addScore(bonus);
      this.shell.triggerLevelClear(
        this.shell.level + 1,
        `BATCH PURITY ${this.lastPurity}%`,
        `SHIFT ${this.shell.level + 1} · BONUS +${bonus}`,
      );
      this.audio.playLevelClear();
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    this.hitRects = [];

    ctx.save();
    // Deep emissive lab backdrop
    ctx.fillStyle = '#060D09';
    ctx.fillRect(0, 0, CRT_CANVAS_WIDTH, CRT_CANVAS_HEIGHT);

    // Subtle oscilloscope grid
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < CRT_CANVAS_WIDTH; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, ARCADE_PLAYFIELD_Y);
      ctx.lineTo(x, CRT_CANVAS_HEIGHT);
      ctx.stroke();
    }
    for (let y = ARCADE_PLAYFIELD_Y; y < CRT_CANVAS_HEIGHT; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CRT_CANVAS_WIDTH, y);
      ctx.stroke();
    }

    // Floating emissive bubbles
    for (const b of this.bubbles) {
      ctx.fillStyle = `rgba(74, 222, 128, ${(0.08 + this.fogDensity * 0.14).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Top Arcade HUD
    this.shell.renderHud(ctx, `PUR:${this.lastPurity}%`);

    // Heat & Pressure Gauges Row
    const gaugeY = ARCADE_PLAYFIELD_Y + 26;
    const drawGauge = (
      x: number,
      w: number,
      label: string,
      value: number,
      safeStart: number,
      safeEnd: number,
      dangerColor: string,
    ) => {
      ctx.fillStyle = '#A7F3D0';
      ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`${label} ${Math.round(value)}%`, x, gaugeY);

      const by = gaugeY + 10;
      const bh = 16;
      ctx.fillStyle = '#111F16';
      ctx.fillRect(x, by, w, bh);
      // Optimal zone marker band
      ctx.fillStyle = 'rgba(74, 222, 128, 0.22)';
      ctx.fillRect(
        x + (w * safeStart) / 100,
        by,
        (w * (safeEnd - safeStart)) / 100,
        bh,
      );
      const inDanger = value > safeEnd;
      ctx.fillStyle = inDanger ? dangerColor : '#4ADE80';
      ctx.fillRect(x, by, Math.round((w * value) / 100), bh);
      ctx.strokeStyle = 'rgba(167, 243, 208, 0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, by, w, bh);
    };

    drawGauge(28, 272, 'TEMP', this.heat, 38, 74, '#F59E0B');
    drawGauge(340, 272, 'PRESSURE', this.pressure, 0, 75, '#EF4444');

    // Synthesis Batch Progress Bar
    const progX = 28;
    const progY = gaugeY + 46;
    const progW = 584;
    ctx.fillStyle = '#0F1B13';
    ctx.fillRect(progX, progY, progW, 14);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(progX, progY, Math.round((progW * this.progress) / 100), 14);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(progX, progY, progW, 14);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#E0F2FE';
    ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      `BATCH SYNTHESIS ${Math.round(this.progress)}%  ·  WIP LAB PREVIEW`,
      CRT_CANVAS_WIDTH / 2,
      progY + 10,
    );

    // 3 Glowing Beaker / Reagent Flasks
    const flaskTop = ARCADE_PLAYFIELD_Y + 118;
    const flaskW = 148;
    const flaskH = 178;
    const flaskGap = 40;
    const startX = (CRT_CANVAS_WIDTH - (flaskW * 3 + flaskGap * 2)) / 2;

    for (let i = 0; i < 3; i++) {
      const ch = i as ReagentChannel;
      const meta = REAGENT_META[ch];
      const fx = startX + i * (flaskW + flaskGap);
      const isTarget = this.shell.phase === 'PLAYING' && ch === this.activeFlask;
      const pulse = 0.5 + Math.sin(this.elapsed * 12) * 0.5;

      // Ambient halo when targeted
      if (isTarget) {
        ctx.fillStyle = meta.glow;
        ctx.fillRect(fx - 6, flaskTop - 6, flaskW + 12, flaskH + 12);
      }

      ctx.fillStyle = isTarget ? '#0F221A' : '#0B1410';
      ctx.fillRect(fx, flaskTop, flaskW, flaskH);
      ctx.strokeStyle = isTarget ? meta.color : 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = isTarget ? 2.5 : 1.25;
      ctx.strokeRect(fx, flaskTop, flaskW, flaskH);

      // Stylized Erlenmeyer flask silhouette
      const fcx = fx + flaskW / 2;
      ctx.fillStyle = isTarget ? meta.color : 'rgba(148, 163, 184, 0.25)';
      ctx.globalAlpha = isTarget ? 0.45 + pulse * 0.45 : 0.35;
      ctx.beginPath();
      ctx.moveTo(fcx - 16, flaskTop + 48);
      ctx.lineTo(fcx + 16, flaskTop + 48);
      ctx.lineTo(fcx + 48, flaskTop + 128);
      ctx.lineTo(fcx - 48, flaskTop + 128);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.strokeStyle = isTarget ? meta.color : '#64748B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fcx - 16, flaskTop + 26);
      ctx.lineTo(fcx - 16, flaskTop + 56);
      ctx.lineTo(fcx - 50, flaskTop + 128);
      ctx.lineTo(fcx + 50, flaskTop + 128);
      ctx.lineTo(fcx + 16, flaskTop + 56);
      ctx.lineTo(fcx + 16, flaskTop + 26);
      ctx.stroke();

      // Countdown ring bar inside targeted flask
      if (isTarget) {
        const ratio = Math.max(0, this.promptTimer / Math.max(0.1, this.promptDuration));
        ctx.fillStyle = meta.color;
        ctx.fillRect(fx + 10, flaskTop + flaskH - 42, Math.round((flaskW - 20) * ratio), 6);
      }

      ctx.fillStyle = isTarget ? '#FFFFFF' : '#94A3B8';
      ctx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(meta.label, fcx, flaskTop + flaskH - 24);
      ctx.fillStyle = isTarget ? meta.color : '#64748B';
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(`[${meta.keyHint}]`, fcx, flaskTop + flaskH - 9);

      this.hitRects.push({
        x: fx,
        y: flaskTop,
        w: flaskW,
        h: flaskH,
        action: () => this.injectReagent(ch),
      });
    }

    // Bottom Steam Vent Button + Status Banner
    const ventRect = { x: 468, y: CRT_CANVAS_HEIGHT - 54, w: 144, h: 36 };
    ctx.fillStyle = this.venting ? '#4ADE80' : '#13241A';
    ctx.fillRect(ventRect.x, ventRect.y, ventRect.w, ventRect.h);
    ctx.strokeStyle = '#4ADE80';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(ventRect.x, ventRect.y, ventRect.w, ventRect.h);
    ctx.fillStyle = this.venting ? '#060D09' : '#DCFCE7';
    ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      this.venting ? 'VENTING...' : '[SPACE] VENT',
      ventRect.x + ventRect.w / 2,
      ventRect.y + ventRect.h / 2 + 1,
    );
    this.hitRects.push({
      ...ventRect,
      action: () => {
        this.venting = true;
        this.audio.playTick();
      },
    });

    ctx.textAlign = 'left';
    ctx.fillStyle = this.feedbackTimer > 0 ? this.feedbackColor : '#86EFAC';
    ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`> ${this.feedbackText}`, 28, CRT_CANVAS_HEIGHT - 36);

    // Atmospheric emissive lab fog wash
    const fogGrad = ctx.createLinearGradient(0, ARCADE_PLAYFIELD_Y, 0, CRT_CANVAS_HEIGHT);
    fogGrad.addColorStop(0, `rgba(16, 185, 129, ${(this.fogDensity * 0.08).toFixed(3)})`);
    fogGrad.addColorStop(1, `rgba(6, 78, 59, ${(this.fogDensity * 0.24).toFixed(3)})`);
    ctx.fillStyle = fogGrad;
    ctx.fillRect(0, ARCADE_PLAYFIELD_Y, CRT_CANVAS_WIDTH, ARCADE_PLAYFIELD_HEIGHT);

    // Shared ArcadeShell Title / Level Clear / Pause / Game Over overlays
    this.shell.renderOverlay(ctx, this.elapsed);
    ctx.restore();
  }
}
