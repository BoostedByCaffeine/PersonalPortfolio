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

const DEFAULT_TARGET_FPS = 30;

/**
 * Manages the fixed 640×480 offscreen 2D canvas streamed into the 3D CRT shader.
 * Updates active DiskApp at its calibrated cadence (30fps for games, 2fps for Idle BIOS)
 * and flags dirty frames only when pixels actually change.
 */
export class ScreenBridge {
  public readonly canvas: HTMLCanvasElement;
  public readonly ctx: CanvasRenderingContext2D;
  public readonly audio: AudioSynth;
  public readonly backingScale: number;

  private activeApp: DiskApp | null = null;
  private accumulator = 0;
  private paused = false;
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
    const stepInterval = this.getStepIntervalSeconds();
    const clampedDt = Math.min(Math.max(dtSeconds, 0), 1);
    this.accumulator += clampedDt;
    if (this.accumulator < stepInterval) {
      return false;
    }

    const frameDt = Math.min(this.accumulator, Math.max(stepInterval * 2, 0.1));
    this.accumulator = this.accumulator % stepInterval;

    this.activeApp.update(frameDt);
    return this.commitRender(false);
  }

  public forceRender(): void {
    this.commitRender(true);
  }

  public onPointer(type: 'down' | 'move' | 'up', x: number, y: number): void {
    if (!this.activeApp) return;
    this.activeApp.onPointer?.(type, x, y);
    this.commitRender(true);
  }

  public onKey(type: 'down' | 'up', code: string): void {
    if (!this.activeApp) return;
    this.activeApp.onKey?.(type, code);
    this.commitRender(true);
  }

  public dispose(): void {
    this.activeApp?.destroy?.();
    this.activeApp = null;
    this.lastRenderSignature = null;
  }
}
