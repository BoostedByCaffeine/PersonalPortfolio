import {
  CRT_CANVAS_HEIGHT,
  CRT_CANVAS_WIDTH,
  IDLE_PHOSPHOR_TINT,
} from '../data/diskManifest';
import { AudioSynth } from './AudioSynth';

export interface DiskApp {
  id: string;
  phosphorTint: string;
  /** Optional update cadence in Hz (defaults to 30fps for interactive games). */
  targetFps?: number;
  init(ctx: CanvasRenderingContext2D, audio: AudioSynth): void;
  update(dt: number): void;
  render(ctx: CanvasRenderingContext2D): void;
  /** Optional lightweight frame key; when unchanged, ScreenBridge skips 2D redraw and GPU texture upload. */
  getRenderSignature?(): string;
  onPointer?(type: 'down' | 'move' | 'up', x: number, y: number): void;
  onKey?(type: 'down' | 'up', code: string): void;
  setPaused?(paused: boolean): void;
  destroy?(): void;
}

const DEFAULT_TARGET_FPS = 60;

/**
 * Manages the fixed 640×480 offscreen 2D canvas streamed into the 3D CRT shader.
 * Updates active DiskApp at its calibrated cadence (60fps for interactive games/apps,
 * 2fps for Idle BIOS) and flags dirty frames only when pixels actually change.
 */
export class ScreenBridge {
  public readonly canvas: HTMLCanvasElement;
  public readonly ctx: CanvasRenderingContext2D;
  public readonly audio: AudioSynth;
  public readonly backingScale: number;

  private activeApp: DiskApp | null = null;
  private accumulator = 0;
  private paused = false;
  private pendingInputRender = false;
  private lastRenderSignature: string | null = null;
  private onFrameRendered?: () => void;

  constructor(
    audio: AudioSynth,
    onFrameRendered?: () => void,
    backingScale = 1.6,
  ) {
    this.audio = audio;
    this.onFrameRendered = onFrameRendered;
    this.backingScale = Math.max(1, backingScale);
    this.canvas = document.createElement('canvas');
    this.canvas.width = Math.round(CRT_CANVAS_WIDTH * this.backingScale);
    this.canvas.height = Math.round(CRT_CANVAS_HEIGHT * this.backingScale);

    const ctx = this.canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('2D canvas context unavailable for CRT ScreenBridge');
    }
    ctx.setTransform(
      this.canvas.width / CRT_CANVAS_WIDTH,
      0,
      0,
      this.canvas.height / CRT_CANVAS_HEIGHT,
      0,
      0,
    );
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;
  }

  public getActiveApp(): DiskApp | null {
    return this.activeApp;
  }

  public getPhosphorTint(): string {
    return this.activeApp?.phosphorTint ?? IDLE_PHOSPHOR_TINT;
  }

  private getStepIntervalSeconds(): number {
    const fps = this.activeApp?.targetFps ?? DEFAULT_TARGET_FPS;
    return 1 / Math.max(1, Math.min(60, fps));
  }

  private commitRender(force: boolean): boolean {
    if (!this.activeApp) return false;
    if (!force && this.activeApp.getRenderSignature) {
      const nextSig = this.activeApp.getRenderSignature();
      if (nextSig === this.lastRenderSignature) {
        return false;
      }
      this.lastRenderSignature = nextSig;
    } else {
      this.lastRenderSignature = this.activeApp.getRenderSignature
        ? this.activeApp.getRenderSignature()
        : null;
    }
    // Always enforce logical 640×480 coordinate space over the 1024×768 HD backing buffer
    this.ctx.setTransform(
      this.canvas.width / CRT_CANVAS_WIDTH,
      0,
      0,
      this.canvas.height / CRT_CANVAS_HEIGHT,
      0,
      0,
    );
    this.ctx.imageSmoothingEnabled = this.activeApp.id === 'idle-bios';
    this.activeApp.render(this.ctx);
    this.onFrameRendered?.();
    return true;
  }

  public mountApp(app: DiskApp): void {
    if (this.activeApp) {
      this.activeApp.destroy?.();
    }
    this.activeApp = app;
    this.paused = false;
    this.accumulator = 0;
    this.pendingInputRender = false;
    this.lastRenderSignature = null;
    this.ctx.setTransform(
      this.canvas.width / CRT_CANVAS_WIDTH,
      0,
      0,
      this.canvas.height / CRT_CANVAS_HEIGHT,
      0,
      0,
    );
    this.ctx.imageSmoothingEnabled = app.id === 'idle-bios';
    app.init(this.ctx, this.audio);
    this.commitRender(true);
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.activeApp?.setPaused?.(paused);
    if (this.activeApp) {
      this.commitRender(true);
    }
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public step(dtSeconds: number): boolean {
    if (!this.activeApp || this.paused) return false;
    const targetFps = Math.max(
      1,
      Math.min(60, this.activeApp.targetFps ?? DEFAULT_TARGET_FPS),
    );
    const stepInterval = 1 / targetFps;
    // Allow slight jitter tolerance at 60fps so 59.94Hz/60Hz panels never beat-stutter
    // while 90Hz/120Hz mobile displays still lock cleanly at 60fps and skip redundant draws
    const stepThreshold = targetFps >= 60 ? 0.0145 : stepInterval;
    const clampedDt = Math.min(Math.max(dtSeconds, 0), 1);
    this.accumulator += clampedDt;

    const hadPendingInput = this.pendingInputRender;
    if (this.accumulator < stepThreshold) {
      if (!hadPendingInput) {
        return false;
      }
      this.pendingInputRender = false;
      return this.commitRender(true);
    }

    this.pendingInputRender = false;
    const frameDt = Math.min(this.accumulator, Math.max(stepInterval * 2, 0.05));
    if (targetFps >= 60) {
      this.accumulator =
        this.accumulator > stepInterval * 1.15
          ? Math.min(this.accumulator - stepInterval, stepInterval)
          : 0;
    } else {
      this.accumulator = this.accumulator % stepInterval;
    }

    this.activeApp.update(frameDt);
    return this.commitRender(hadPendingInput);
  }

  public forceRender(): void {
    this.pendingInputRender = false;
    this.commitRender(true);
  }

  public onPointer(type: 'down' | 'move' | 'up', x: number, y: number): void {
    if (!this.activeApp) return;
    this.activeApp.onPointer?.(type, x, y);
    if (type === 'move') {
      this.pendingInputRender = true;
    } else {
      this.commitRender(true);
    }
  }

  public onKey(type: 'down' | 'up', code: string): void {
    if (!this.activeApp) return;
    this.activeApp.onKey?.(type, code);
    // Coalesce rapid keyboard/touch D-pad presses into the next rAF tick instead of
    // synchronously redrawing 1024×768 Canvas2D on the pointer event thread
    this.pendingInputRender = true;
  }

  public dispose(): void {
    this.activeApp?.destroy?.();
    this.activeApp = null;
    this.lastRenderSignature = null;
  }
}
