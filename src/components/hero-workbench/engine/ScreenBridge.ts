import {
  CRT_CANVAS_HEIGHT,
  CRT_CANVAS_WIDTH,
  IDLE_PHOSPHOR_TINT,
} from '../data/diskManifest';
import { AudioSynth } from './AudioSynth';

export interface DiskApp {
  id: string;
  phosphorTint: string;
  init(ctx: CanvasRenderingContext2D, audio: AudioSynth): void;
  update(dt: number): void;
  render(ctx: CanvasRenderingContext2D): void;
  onPointer?(type: 'down' | 'move' | 'up', x: number, y: number): void;
  onKey?(type: 'down' | 'up', code: string): void;
  setPaused?(paused: boolean): void;
  destroy?(): void;
}

const TARGET_STEP_SECONDS = 1 / 30;

/**
 * Manages the fixed 640×480 offscreen 2D canvas streamed into the 3D CRT shader.
 * Updates active DiskApp at a stable 30fps cadence and flags dirty frames so
 * Three.js CanvasTexture uploads only occur when new pixels are drawn.
 */
export class ScreenBridge {
  public readonly canvas: HTMLCanvasElement;
  public readonly ctx: CanvasRenderingContext2D;
  public readonly audio: AudioSynth;

  private activeApp: DiskApp | null = null;
  private accumulator = 0;
  private paused = false;
  private onFrameRendered?: () => void;

  constructor(audio: AudioSynth, onFrameRendered?: () => void) {
    this.audio = audio;
    this.onFrameRendered = onFrameRendered;
    this.canvas = document.createElement('canvas');
    this.canvas.width = CRT_CANVAS_WIDTH;
    this.canvas.height = CRT_CANVAS_HEIGHT;

    const ctx = this.canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('2D canvas context unavailable for CRT ScreenBridge');
    }
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;
  }

  public getActiveApp(): DiskApp | null {
    return this.activeApp;
  }

  public getPhosphorTint(): string {
    return this.activeApp?.phosphorTint ?? IDLE_PHOSPHOR_TINT;
  }

  public mountApp(app: DiskApp): void {
    if (this.activeApp) {
      this.activeApp.destroy?.();
    }
    this.activeApp = app;
    this.paused = false;
    this.accumulator = 0;
    this.ctx.imageSmoothingEnabled = false;
    app.init(this.ctx, this.audio);
    app.render(this.ctx);
    this.onFrameRendered?.();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.activeApp?.setPaused?.(paused);
    if (this.activeApp) {
      this.activeApp.render(this.ctx);
      this.onFrameRendered?.();
    }
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public step(dtSeconds: number): boolean {
    if (!this.activeApp) return false;
    const clampedDt = Math.min(Math.max(dtSeconds, 0), 0.1);
    this.accumulator += clampedDt;
    if (this.accumulator < TARGET_STEP_SECONDS) {
      return false;
    }

    const frameDt = Math.min(this.accumulator, 0.1);
    this.accumulator = this.accumulator % TARGET_STEP_SECONDS;

    if (!this.paused) {
      this.activeApp.update(frameDt);
    }
    this.activeApp.render(this.ctx);
    this.onFrameRendered?.();
    return true;
  }

  public forceRender(): void {
    if (!this.activeApp) return;
    this.activeApp.render(this.ctx);
    this.onFrameRendered?.();
  }

  public onPointer(type: 'down' | 'move' | 'up', x: number, y: number): void {
    if (!this.activeApp) return;
    this.activeApp.onPointer?.(type, x, y);
    this.activeApp.render(this.ctx);
    this.onFrameRendered?.();
  }

  public onKey(type: 'down' | 'up', code: string): void {
    if (!this.activeApp) return;
    this.activeApp.onKey?.(type, code);
    this.activeApp.render(this.ctx);
    this.onFrameRendered?.();
  }

  public dispose(): void {
    this.activeApp?.destroy?.();
    this.activeApp = null;
  }
}
