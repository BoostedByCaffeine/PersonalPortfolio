import { CRT_CANVAS_HEIGHT, CRT_CANVAS_WIDTH } from '../data/diskManifest';

export type ArcadePhase = 'TITLE' | 'PLAYING' | 'LEVEL_CLEAR' | 'PAUSED' | 'GAME_OVER';

export const ARCADE_HUD_HEIGHT = 40;
export const ARCADE_PLAYFIELD_Y = ARCADE_HUD_HEIGHT;
export const ARCADE_PLAYFIELD_WIDTH = CRT_CANVAS_WIDTH;
export const ARCADE_PLAYFIELD_HEIGHT = CRT_CANVAS_HEIGHT - ARCADE_HUD_HEIGHT;
export const LEVEL_CLEAR_DURATION = 1.5;

export interface ArcadeHudState {
  score: number;
  best: number;
  level: number;
  lives: number;
  accent: string;
}

export function getHighScoreKey(gameId: string): string {
  return `av_hi_${gameId}`;
}

export function loadHighScore(gameId: string): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(getHighScoreKey(gameId));
    if (!raw) return 0;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveHighScore(gameId: string, score: number): number {
  const safe = Math.max(0, Math.floor(score));
  const current = loadHighScore(gameId);
  const nextBest = Math.max(current, safe);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(getHighScoreKey(gameId), String(nextBest));
    } catch {
      // Ignore storage quota or private-mode exceptions
    }
  }
  return nextBest;
}

/**
 * Shared arcade shell providing consistent 40px top HUD, localStorage hi-scores,
 * and standard TITLE / LEVEL_CLEAR / PAUSED / GAME_OVER overlays across all 4 classics.
 */
export class ArcadeShell {
  public readonly gameId: string;
  public readonly title: string;
  public readonly controlHint: string;
  public readonly accent: string;

  public phase: ArcadePhase = 'TITLE';
  public score = 0;
  public best = 0;
  public level = 1;
  public lives = 3;
  public isNewBest = false;
  public levelBannerTitle = '';
  public levelBannerSubtitle = '';
  public levelTimer = 0;

  constructor(options: {
    gameId: string;
    title: string;
    controlHint: string;
    accent: string;
    initialLives?: number;
  }) {
    this.gameId = options.gameId;
    this.title = options.title;
    this.controlHint = options.controlHint;
    this.accent = options.accent;
    this.lives = options.initialLives ?? 3;
    this.best = loadHighScore(this.gameId);
  }

  public resetRun(initialLives = 3): void {
    this.score = 0;
    this.level = 1;
    this.lives = initialLives;
    this.isNewBest = false;
    this.phase = 'PLAYING';
    this.levelTimer = 0;
  }

  public addScore(points: number): void {
    this.score += Math.max(0, Math.floor(points));
    if (this.score > this.best) {
      this.best = this.score;
      this.isNewBest = true;
      saveHighScore(this.gameId, this.best);
    }
  }

  public triggerLevelClear(
    nextLevel: number,
    stageTitle: string,
    subtitle: string,
  ): void {
    this.level = nextLevel;
    this.levelBannerTitle = stageTitle;
    this.levelBannerSubtitle = subtitle;
    this.levelTimer = LEVEL_CLEAR_DURATION;
    this.phase = 'LEVEL_CLEAR';
  }

  public triggerGameOver(): void {
    if (this.score > this.best) {
      this.best = this.score;
      this.isNewBest = true;
    }
    saveHighScore(this.gameId, this.best);
    this.phase = 'GAME_OVER';
  }

  public setPaused(paused: boolean): void {
    if (paused && this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
    } else if (!paused && this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
    }
  }

  public tickLevelBanner(dt: number, onComplete: () => void): boolean {
    if (this.phase !== 'LEVEL_CLEAR') return false;
    this.levelTimer -= dt;
    if (this.levelTimer <= 0) {
      this.levelTimer = 0;
      this.phase = 'PLAYING';
      onComplete();
    }
    return true;
  }

  public renderHud(ctx: CanvasRenderingContext2D, extraLabel?: string): void {
    ctx.save();
    ctx.fillStyle = '#090A0B';
    ctx.fillRect(0, 0, CRT_CANVAS_WIDTH, ARCADE_HUD_HEIGHT);

    // Crisp 1px separator hairline
    ctx.fillStyle = this.accent;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(0, ARCADE_HUD_HEIGHT - 1, CRT_CANVAS_WIDTH, 1);
    ctx.globalAlpha = 1;

    ctx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textBaseline = 'middle';

    // SCORE
    ctx.fillStyle = '#8E939B';
    ctx.fillText('SCORE', 16, 20);
    ctx.fillStyle = '#F4F4F0';
    ctx.fillText(String(this.score).padStart(6, '0'), 72, 20);

    // BEST
    ctx.fillStyle = '#8E939B';
    ctx.fillText('BEST', 166, 20);
    ctx.fillStyle = this.accent;
    ctx.fillText(String(this.best).padStart(6, '0'), 214, 20);

    // LVL
    ctx.fillStyle = '#8E939B';
    ctx.fillText('LVL', 312, 20);
    ctx.fillStyle = '#F4F4F0';
    ctx.fillText(String(this.level).padStart(2, '0'), 348, 20);

    if (extraLabel) {
      ctx.fillStyle = '#A1A1AA';
      ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(extraLabel, 388, 20);
    }

    // LIVES icons (crisp pixel squares/diamonds on right)
    const maxIcons = Math.min(5, Math.max(0, this.lives));
    ctx.fillStyle = '#8E939B';
    ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('LIVES', 514, 20);
    for (let i = 0; i < maxIcons; i++) {
      const lx = 566 + i * 14;
      ctx.fillStyle = this.accent;
      ctx.fillRect(lx, 14, 9, 11);
      ctx.fillStyle = '#090A0B';
      ctx.fillRect(lx + 3, 17, 3, 5);
    }

    ctx.restore();
  }

  public renderOverlay(ctx: CanvasRenderingContext2D, blinkPhase: number): void {
    if (this.phase === 'PLAYING') return;

    ctx.save();
    ctx.fillStyle = 'rgba(7, 8, 9, 0.82)';
    ctx.fillRect(
      0,
      ARCADE_PLAYFIELD_Y,
      ARCADE_PLAYFIELD_WIDTH,
      ARCADE_PLAYFIELD_HEIGHT,
    );

    const cx = CRT_CANVAS_WIDTH / 2;
    const cy = ARCADE_PLAYFIELD_Y + ARCADE_PLAYFIELD_HEIGHT / 2;

    // Inner editorial frame
    ctx.strokeStyle = this.accent;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - 216, cy - 102, 432, 204);
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (this.phase === 'TITLE') {
      ctx.fillStyle = this.accent;
      ctx.font = 'bold 34px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(this.title, cx, cy - 42);

      ctx.fillStyle = '#D4D4D8';
      ctx.font = '13px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(this.controlHint, cx, cy + 4);

      if (Math.floor(blinkPhase * 2.2) % 2 === 0) {
        ctx.fillStyle = '#F4F4F0';
        ctx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText('PRESS SPACE OR CLICK TO START', cx, cy + 56);
      }
    } else if (this.phase === 'LEVEL_CLEAR') {
      ctx.fillStyle = '#A1A1AA';
      ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('STAGE CLEARED', cx, cy - 46);

      ctx.fillStyle = this.accent;
      ctx.font = 'bold 26px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(this.levelBannerTitle, cx, cy - 4);

      ctx.fillStyle = '#F4F4F0';
      ctx.font = '14px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(this.levelBannerSubtitle, cx, cy + 36);
    } else if (this.phase === 'PAUSED') {
      ctx.fillStyle = this.accent;
      ctx.font = 'bold 28px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('PAUSED', cx, cy - 18);

      ctx.fillStyle = '#E4E4E7';
      ctx.font = '14px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('PRESS P TO RESUME · ESC TO EJECT', cx, cy + 28);
    } else if (this.phase === 'GAME_OVER') {
      ctx.fillStyle = '#F4F4F0';
      ctx.font = 'bold 30px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('GAME OVER', cx, cy - 52);

      ctx.fillStyle = '#D4D4D8';
      ctx.font = '16px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(
        `FINAL SCORE ${String(this.score).padStart(6, '0')}`,
        cx,
        cy - 10,
      );

      if (this.isNewBest && this.score > 0) {
        ctx.fillStyle = this.accent;
        ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText('NEW HIGH SCORE', cx, cy + 20);
      }

      if (Math.floor(blinkPhase * 2.2) % 2 === 0) {
        ctx.fillStyle = '#F4F4F0';
        ctx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText('PRESS SPACE OR CLICK TO RETRY', cx, cy + 62);
      }
    }

    ctx.restore();
  }
}
