import { CRT_CANVAS_HEIGHT, CRT_CANVAS_WIDTH } from '../../../data/diskManifest';
import type { AudioSynth } from '../../AudioSynth';
import type { DiskApp } from '../../ScreenBridge';

type BrewStep = 0 | 1 | 2;
const STEP_LABELS: readonly string[] = ['01. GRIND BEANS', '02. TAMP PUCK', '03. PULL & POUR'];
const STEP_SPEEDS: readonly number[] = [1.15, 1.45, 1.75];

/**
 * 1-bit retro barista timing mini-game for KLASIK_3D.DSK.
 * Hit Space or click in the sweet spot across GRIND -> TAMP -> POUR to serve a cup.
 */
export class KlasikMini implements DiskApp {
  public readonly id = 'klasik-3d';
  public readonly phosphorTint = '#F3C78E';

  private audio!: AudioSynth;
  private step: BrewStep = 0;
  private cursor = 0.15;
  private cursorDir = 1;
  private cupsServed = 0;
  private streak = 0;
  private stepResults: Array<'PERFECT' | 'GOOD' | null> = [null, null, null];
  private feedback = 'HIT SPACE OR CLICK INSIDE THE TARGET ZONE';
  private flashTimer = 0;

  // Sweet-spot bounds (0..1)
  private readonly sweetCenter = 0.5;
  private readonly perfectHalf = 0.085;
  private readonly goodHalf = 0.18;

  public init(_ctx: CanvasRenderingContext2D, audio: AudioSynth): void {
    this.audio = audio;
    this.step = 0;
    this.cursor = 0.12;
    this.cursorDir = 1;
    this.cupsServed = 0;
    this.streak = 0;
    this.stepResults = [null, null, null];
    this.feedback = 'HIT SPACE OR CLICK INSIDE THE TARGET ZONE';
  }

  private triggerTimingHit(): void {
    const dist = Math.abs(this.cursor - this.sweetCenter);
    if (dist <= this.goodHalf) {
      const grade = dist <= this.perfectHalf ? 'PERFECT' : 'GOOD';
      this.stepResults[this.step] = grade;
      this.flashTimer = 0.25;

      if (this.step < 2) {
        this.step = (this.step + 1) as BrewStep;
        this.cursor = 0.1;
        this.cursorDir = 1;
        this.feedback = `${grade}! NOW ${STEP_LABELS[this.step]}`;
        this.audio.playBlip(grade === 'PERFECT' ? 760 : 580, 0.06);
      } else {
        this.cupsServed += 1;
        this.streak += 1;
        this.step = 0;
        this.cursor = 0.1;
        this.cursorDir = 1;
        const allPerfect = this.stepResults.every((r) => r === 'PERFECT');
        this.feedback = allPerfect
          ? `PERFECT POUR! CUP #${this.cupsServed} SERVED`
          : `ESPRESSO SERVED! DAILY COUNTER: ${this.cupsServed}`;
        this.stepResults = [null, null, null];
        this.audio.playLevelClear();
      }
    } else {
      this.streak = 0;
      this.feedback = `MISSED ${STEP_LABELS[this.step]} — TRY AGAIN`;
      this.audio.playExplosion();
    }
  }

  public onPointer(type: 'down' | 'move' | 'up', _x: number, _y: number): void {
    if (type !== 'down') return;
    this.triggerTimingHit();
  }

  public onKey(type: 'down' | 'up', code: string): void {
    if (type !== 'down') return;
    if (code === 'Space' || code === 'Enter') {
      this.triggerTimingHit();
    }
  }

  public update(dt: number): void {
    if (this.flashTimer > 0) this.flashTimer = Math.max(0, this.flashTimer - dt);
    const speed = STEP_SPEEDS[this.step] + Math.min(0.45, this.cupsServed * 0.04);
    this.cursor += this.cursorDir * speed * dt;
    if (this.cursor >= 1) {
      this.cursor = 1;
      this.cursorDir = -1;
    } else if (this.cursor <= 0) {
      this.cursor = 0;
      this.cursorDir = 1;
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.fillStyle = '#0D0A08';
    ctx.fillRect(0, 0, CRT_CANVAS_WIDTH, CRT_CANVAS_HEIGHT);

    // Header bar
    ctx.fillStyle = '#17120E';
    ctx.fillRect(0, 0, CRT_CANVAS_WIDTH, 48);
    ctx.fillStyle = 'rgba(243, 199, 142, 0.35)';
    ctx.fillRect(0, 47, CRT_CANVAS_WIDTH, 1);

    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#F3C78E';
    ctx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('KLASIK 3D · 1-BIT BARISTA TIMING', 20, 24);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#F4F4F0';
    ctx.fillText(
      `CUPS: ${String(this.cupsServed).padStart(2, '0')} · STREAK: ${this.streak}`,
      CRT_CANVAS_WIDTH - 20,
      24,
    );
    ctx.textAlign = 'left';

    // Step progression indicators (GRIND -> TAMP -> POUR)
    const pills = ['GRIND', 'TAMP', 'POUR'];
    pills.forEach((label, idx) => {
      const bx = 76 + idx * 170;
      const active = idx === this.step;
      const done = idx < this.step;
      ctx.fillStyle = active ? '#F3C78E' : done ? '#2A2118' : '#14100D';
      ctx.fillRect(bx, 74, 148, 34);
      ctx.strokeStyle = active || done ? '#F3C78E' : 'rgba(243, 199, 142, 0.25)';
      ctx.strokeRect(bx + 0.5, 74.5, 147, 33);

      ctx.textAlign = 'center';
      ctx.fillStyle = active ? '#0D0A08' : '#F3C78E';
      ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(`${idx + 1}. ${label}`, bx + 74, 91);
    });

    // 1-bit pixel espresso machine + cup illustration
    const cx = CRT_CANVAS_WIDTH / 2;
    ctx.strokeStyle = '#F3C78E';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 86, 134, 172, 128);
    // Group head
    ctx.fillStyle = '#F3C78E';
    ctx.fillRect(cx - 26, 136, 52, 22);
    ctx.fillRect(cx - 10, 158, 20, 12);
    // Pour stream on step 2
    if (this.step === 2) {
      ctx.fillStyle = '#F4F4F0';
      ctx.fillRect(cx - 2, 170, 4, 34);
    }
    // Ceramic mug
    ctx.strokeStyle = this.flashTimer > 0 ? '#FFFFFF' : '#F4F4F0';
    ctx.strokeRect(cx - 24, 204, 48, 42);
    ctx.strokeRect(cx + 24, 212, 12, 22);
    // Coffee fill level by step
    const fillH = this.step === 0 ? 6 : this.step === 1 ? 18 : 32;
    ctx.fillStyle = '#F3C78E';
    ctx.fillRect(cx - 20, 244 - fillH, 40, fillH);

    // Timing Meter Track
    const barX = 76;
    const barY = 304;
    const barW = 488;
    const barH = 44;

    ctx.fillStyle = '#14100D';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.strokeStyle = 'rgba(243, 199, 142, 0.48)';
    ctx.strokeRect(barX + 0.5, barY + 0.5, barW - 1, barH - 1);

    // Good Zone
    const goodX = barX + (this.sweetCenter - this.goodHalf) * barW;
    const goodW = this.goodHalf * 2 * barW;
    ctx.fillStyle = 'rgba(243, 199, 142, 0.22)';
    ctx.fillRect(goodX, barY + 2, goodW, barH - 4);

    // Perfect Sweet Spot
    const perfX = barX + (this.sweetCenter - this.perfectHalf) * barW;
    const perfW = this.perfectHalf * 2 * barW;
    ctx.fillStyle = 'rgba(243, 199, 142, 0.48)';
    ctx.fillRect(perfX, barY + 2, perfW, barH - 4);

    // Moving Marker Needle
    const needleX = barX + this.cursor * barW;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(needleX - 4, barY - 6, 8, barH + 12);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#F4F4F0';
    ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(STEP_LABELS[this.step], cx, 384);

    ctx.fillStyle = '#A1A1AA';
    ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(this.feedback, cx, 414);

    ctx.fillStyle = '#71717A';
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('PRESS SPACE OR CLICK CRT TO LOCK STEP', cx, 452);

    ctx.restore();
  }
}
