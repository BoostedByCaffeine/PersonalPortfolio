import {
  CRT_CANVAS_HEIGHT,
  CRT_CANVAS_WIDTH,
  IDLE_PHOSPHOR_TINT,
} from '../../data/diskManifest';
import { formatBiosSessionTag } from '../../../../lib/telemetry';
import type { AudioSynth } from '../AudioSynth';
import type { DiskApp } from '../ScreenBridge';

const BIOS_WINTER_FLAKES: readonly {
  x: number;
  startY: number;
  speed: number;
  glyph: '·' | '*';
}[] = [
  { x: 52, startY: 82, speed: 12, glyph: '·' },
  { x: 98, startY: 164, speed: 15, glyph: '*' },
  { x: 142, startY: 298, speed: 10, glyph: '·' },
  { x: 64, startY: 326, speed: 13, glyph: '·' },
  { x: 168, startY: 96, speed: 11, glyph: '·' },
  { x: 474, startY: 88, speed: 14, glyph: '*' },
  { x: 526, startY: 146, speed: 11, glyph: '·' },
  { x: 572, startY: 222, speed: 16, glyph: '·' },
  { x: 498, startY: 312, speed: 12, glyph: '·' },
  { x: 586, startY: 114, speed: 13, glyph: '*' },
];

/**
 * Default CRT standby screen: AV // BIOS v2.6 with morphing </> -> AV mark,
 * live local clock, optional SESSION # visit counter, latest visitor dispatch,
 * boot instructions, figurine easter-egg status log, and zero-cost winter
 * edition ASCII snow specks during active Christmas Mode.
 */
export class IdleBiosApp implements DiskApp {
  public readonly id = 'idle-bios';
  public readonly phosphorTint = IDLE_PHOSPHOR_TINT;
  public readonly targetFps = 2;

  private elapsed = 0;
  private statusMessage = 'READY · CLICK ANY FLOPPY DISK TO BOOT';
  private statusTimer = 0;
  private christmasOverride: boolean | null = null;
  private sessionVisitCount: number | null = null;
  private latestDispatch: string | null = null;

  public init(_ctx: CanvasRenderingContext2D, _audio: AudioSynth): void {
    this.elapsed = 0;
  }

  public setChristmasOverride(enabled: boolean | null): void {
    this.christmasOverride = enabled;
  }

  public setTelemetry(
    visits: number | null,
    latestDispatch: string | null,
  ): boolean {
    const nextVisits =
      typeof visits === 'number' && Number.isFinite(visits) && visits >= 0
        ? Math.floor(visits)
        : null;
    const nextDispatch =
      typeof latestDispatch === 'string' && latestDispatch.trim().length > 0
        ? latestDispatch.trim()
        : null;

    if (
      this.sessionVisitCount === nextVisits &&
      this.latestDispatch === nextDispatch
    ) {
      return false;
    }

    this.sessionVisitCount = nextVisits;
    this.latestDispatch = nextDispatch;
    return true;
  }

  public isWinterActive(): boolean {
    if (this.christmasOverride !== null) {
      return this.christmasOverride;
    }
    return (
      typeof document !== 'undefined' &&
      document.documentElement.dataset.christmas === 'on'
    );
  }

  public pushStatusLine(message: string): void {
    this.statusMessage = message;
    this.statusTimer = 6.5;
  }

  public update(dt: number): void {
    this.elapsed += dt;
    if (this.statusTimer > 0) {
      this.statusTimer -= dt;
      if (this.statusTimer <= 0) {
        this.statusMessage = 'READY · CLICK ANY FLOPPY DISK TO BOOT';
      }
    }
  }

  public getRenderSignature(): string {
    const clockText = new Date().toTimeString().slice(0, 8);
    const cycle = (this.elapsed % 4.6) / 4.6;
    const isMonogram = cycle > 0.45 && cycle < 0.92 ? 1 : 0;
    const showCursor = Math.floor(this.elapsed * 2.4) % 2 === 0 ? 1 : 0;
    const winterToken = this.isWinterActive()
      ? `|winter:${Math.floor(this.elapsed * 2)}`
      : '|std';
    const sessionToken =
      this.sessionVisitCount !== null ? `|s:${this.sessionVisitCount}` : '|s:-';
    const dispatchToken = this.latestDispatch ? `|d:${this.latestDispatch}` : '';
    return `${clockText}|${isMonogram}|${showCursor}|${this.statusMessage}${winterToken}${sessionToken}${dispatchToken}`;
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.fillStyle = '#0A0B0D';
    ctx.fillRect(0, 0, CRT_CANVAS_WIDTH, CRT_CANVAS_HEIGHT);

    const winterActive = this.isWinterActive();

    // Subtle calibration perimeter frame
    ctx.strokeStyle = 'rgba(228, 228, 231, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(18, 18, CRT_CANVAS_WIDTH - 36, CRT_CANVAS_HEIGHT - 36);

    // Zero-cost monochrome ASCII winter snowfall in the side margins (2 FPS cadence)
    if (winterActive) {
      ctx.fillStyle = 'rgba(228, 228, 231, 0.34)';
      ctx.font = 'bold 16px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const spanY = 278;
      const topY = 78;
      for (let i = 0; i < BIOS_WINTER_FLAKES.length; i++) {
        const flake = BIOS_WINTER_FLAKES[i];
        const y =
          topY +
          ((((flake.startY - topY + this.elapsed * flake.speed) % spanY) +
            spanY) %
            spanY);
        const swayX = flake.x + Math.sin(this.elapsed * 0.9 + i * 1.3) * 6;
        ctx.fillText(flake.glyph, Math.round(swayX), Math.round(y));
      }
    }

    // Top BIOS header bar (sized for crisp desk-overview legibility)
    ctx.fillStyle = '#F4F4F5';
    ctx.font = 'bold 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText('AV // BIOS v2.6', 32, 32);

    if (winterActive) {
      ctx.fillStyle = '#D4D4D8';
      ctx.font = 'bold 15px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('· WINTER', 214, 34);
    }

    // Live clock top-right
    const now = new Date();
    const clockText = now.toTimeString().slice(0, 8);
    ctx.textAlign = 'right';
    ctx.font = 'bold 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#D4D4D8';
    ctx.fillText(clockText, CRT_CANVAS_WIDTH - 32, 32);

    // Divider line
    ctx.fillStyle = 'rgba(228, 228, 231, 0.28)';
    ctx.fillRect(32, 62, CRT_CANVAS_WIDTH - 64, 1.5);

    const cx = CRT_CANVAS_WIDTH / 2;

    // Optional live session counter tag (centered cleanly above emblem box)
    const sessionTag = formatBiosSessionTag(this.sessionVisitCount);
    if (sessionTag) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#A1A1AA';
      ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(sessionTag, cx, 92);
    }

    // Animated </> -> AV monogram centerpiece
    const cycle = (this.elapsed % 4.6) / 4.6;
    const isMonogram = cycle > 0.45 && cycle < 0.92;
    const cy = 190;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Crisp registration corners around emblem
    const boxW = 248;
    const boxH = 122;
    const bx = cx - boxW / 2;
    const by = cy - boxH / 2;
    ctx.strokeStyle = 'rgba(244, 244, 240, 0.42)';
    ctx.lineWidth = 2;
    const tick = 16;
    ctx.beginPath();
    // Top-left
    ctx.moveTo(bx, by + tick);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx + tick, by);
    // Top-right
    ctx.moveTo(bx + boxW - tick, by);
    ctx.lineTo(bx + boxW, by);
    ctx.lineTo(bx + boxW, by + tick);
    // Bottom-left
    ctx.moveTo(bx, by + boxH - tick);
    ctx.lineTo(bx, by + boxH);
    ctx.lineTo(bx + tick, by + boxH);
    // Bottom-right
    ctx.moveTo(bx + boxW - tick, by + boxH);
    ctx.lineTo(bx + boxW, by + boxH);
    ctx.lineTo(bx + boxW, by + boxH - tick);
    ctx.stroke();

    if (isMonogram) {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 74px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('AV', cx, cy + 2);
    } else {
      ctx.fillStyle = '#F4F4F5';
      ctx.font = 'bold 64px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('</>', cx, cy + 2);
    }

    ctx.fillStyle = '#D4D4D8';
    ctx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('ANTON VALOIS · STUDIO WORKBENCH', cx, 282);

    // Boot prompt with crisp blinking cursor block (readable from overview camera)
    const showCursor = Math.floor(this.elapsed * 2.4) % 2 === 0;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 21px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      `SELECT A DISK TO BOOT${showCursor ? ' _' : '  '}`,
      cx,
      326,
    );

    // Left / Right desk legend summary
    ctx.fillStyle = 'rgba(228, 228, 231, 0.24)';
    ctx.fillRect(32, 366, CRT_CANVAS_WIDTH - 64, 1.5);

    ctx.font = 'bold 15px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#D4D4D8';
    ctx.fillText('LEFT: 07 ARCADE', 32, 392);

    ctx.textAlign = 'right';
    ctx.fillText('RIGHT: 04 WORK', CRT_CANVAS_WIDTH - 32, 392);

    // Bottom status / latest dispatch line (clipped neatly inside perimeter frame)
    ctx.textAlign = 'left';
    const activeLine =
      this.statusTimer > 0
        ? this.statusMessage
        : this.latestDispatch
          ? `LATEST DISPATCH · ${this.latestDispatch}`
          : this.statusMessage;
    ctx.fillStyle = this.statusTimer > 0 ? '#FFFFFF' : '#C4C4CC';
    ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`> ${activeLine}`, 32, 430, CRT_CANVAS_WIDTH - 64);

    ctx.restore();
  }
}
