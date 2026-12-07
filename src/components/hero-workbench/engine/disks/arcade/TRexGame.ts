import {
  ARCADE_PLAYFIELD_HEIGHT,
  ARCADE_PLAYFIELD_WIDTH,
  ARCADE_PLAYFIELD_Y,
  ArcadeShell,
} from '../../ArcadeShell';
import type { AudioSynth } from '../../AudioSynth';
import type { DiskApp } from '../../ScreenBridge';

export interface TRexDifficulty {
  speed: number;
  spawnMinGap: number;
  allowPterodactyl: boolean;
  isNight: boolean;
}

export function getTRexDifficulty(score: number): TRexDifficulty {
  const safeScore = Math.max(0, Math.floor(score));
  const speed = Math.min(680, 320 + safeScore * 0.28);
  const spawnMinGap = Math.max(210, 340 - safeScore * 0.08);
  const allowPterodactyl = safeScore >= 250;
  // Classic Chromium day/night cycle: night kicks in every 700 points for 250 points
  const cyclePos = safeScore % 700;
  const isNight = safeScore >= 700 && cyclePos < 250;
  return { speed, spawnMinGap, allowPterodactyl, isNight };
}

type ObstacleKind = 'cactus-sm' | 'cactus-lg' | 'cactus-cluster' | 'ptero';

interface Obstacle {
  kind: ObstacleKind;
  x: number;
  y: number;
  w: number;
  h: number;
  wingPhase: number;
}

interface Cloud {
  x: number;
  y: number;
  speed: number;
}

const GROUND_Y = ARCADE_PLAYFIELD_Y + ARCADE_PLAYFIELD_HEIGHT - 68;
const DINO_X = 76;
const DINO_STAND_W = 36;
const DINO_STAND_H = 44;
const DINO_DUCK_W = 50;
const DINO_DUCK_H = 26;

export class TRexGame implements DiskApp {
  public readonly id = 't-rex';
  public readonly phosphorTint = '#F2F2EE';

  private audio!: AudioSynth;
  private shell = new ArcadeShell({
    gameId: 't-rex',
    title: 'T-REX RUNNER',
    controlHint: 'SPACE / UP TO JUMP · DOWN TO DUCK',
    accent: '#E4E4E7',
    initialLives: 1,
  });

  private dinoY = 0; // height above ground (0 = grounded, positive = in air)
  private dinoVy = 0;
  private ducking = false;
  private distanceScore = 0;
  private lastMilestone = 0;
  private milestoneFlash = 0;
  private runTimer = 0;
  private groundScroll = 0;
  private blinkPhase = 0;
  private nextSpawnDist = 340;
  private obstacles: Obstacle[] = [];
  private clouds: Cloud[] = [];
  private keys = new Set<string>();

  public init(_ctx: CanvasRenderingContext2D, audio: AudioSynth): void {
    this.audio = audio;
    this.shell.phase = 'TITLE';
    this.keys.clear();
    this.resetWorld();
  }

  private resetWorld(): void {
    this.dinoY = 0;
    this.dinoVy = 0;
    this.ducking = false;
    this.distanceScore = 0;
    this.lastMilestone = 0;
    this.milestoneFlash = 0;
    this.runTimer = 0;
    this.groundScroll = 0;
    this.nextSpawnDist = 300;
    this.obstacles = [];
    this.clouds = [
      { x: 140, y: ARCADE_PLAYFIELD_Y + 78, speed: 34 },
      { x: 380, y: ARCADE_PLAYFIELD_Y + 54, speed: 26 },
      { x: 560, y: ARCADE_PLAYFIELD_Y + 96, speed: 40 },
    ];
  }

  private startNewRun(): void {
    this.shell.resetRun(1);
    this.resetWorld();
    this.triggerJump();
  }

  private triggerJump(): void {
    if (this.dinoY <= 1) {
      this.dinoVy = 610;
      this.dinoY = 1;
      this.audio.playBlip(640, 0.065);
    }
  }

  public setPaused(paused: boolean): void {
    this.shell.setPaused(paused);
  }

  public onPointer(type: 'down' | 'move' | 'up', _x: number, y: number): void {
    if (type === 'down') {
      if (this.shell.phase === 'TITLE' || this.shell.phase === 'GAME_OVER') {
        this.startNewRun();
        return;
      }
      if (this.shell.phase === 'PLAYING') {
        if (y > GROUND_Y - 12) {
          this.ducking = true;
        } else {
          this.triggerJump();
        }
      }
    } else if (type === 'up') {
      this.ducking = false;
    }
  }

  public onKey(type: 'down' | 'up', code: string): void {
    if (type === 'down') {
      this.keys.add(code);
      if (
        (code === 'Space' || code === 'ArrowUp' || code === 'KeyW' || code === 'Enter') &&
        (this.shell.phase === 'TITLE' || this.shell.phase === 'GAME_OVER')
      ) {
        this.startNewRun();
        return;
      }
      if (this.shell.phase === 'PLAYING') {
        if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
          this.triggerJump();
        } else if (code === 'ArrowDown' || code === 'KeyS') {
          this.ducking = true;
        }
      }
    } else {
      this.keys.delete(code);
      if (code === 'ArrowDown' || code === 'KeyS') {
        this.ducking = this.keys.has('ArrowDown') || this.keys.has('KeyS');
      }
    }
  }

  private spawnObstacle(diff: TRexDifficulty): void {
    const roll = Math.random();
    if (diff.allowPterodactyl && roll < 0.28) {
      // 3 altitudes: ground jumpable, mid duckable, high run-under
      const heights = [16, 40, 68];
      const altitude = heights[Math.floor(Math.random() * heights.length)];
      this.obstacles.push({
        kind: 'ptero',
        x: ARCADE_PLAYFIELD_WIDTH + 30,
        y: GROUND_Y - altitude - 24,
        w: 40,
        h: 24,
        wingPhase: 0,
      });
    } else if (roll < 0.56) {
      this.obstacles.push({
        kind: 'cactus-sm',
        x: ARCADE_PLAYFIELD_WIDTH + 24,
        y: GROUND_Y - 34,
        w: 18,
        h: 34,
        wingPhase: 0,
      });
    } else if (roll < 0.82) {
      this.obstacles.push({
        kind: 'cactus-lg',
        x: ARCADE_PLAYFIELD_WIDTH + 24,
        y: GROUND_Y - 48,
        w: 24,
        h: 48,
        wingPhase: 0,
      });
    } else {
      this.obstacles.push({
        kind: 'cactus-cluster',
        x: ARCADE_PLAYFIELD_WIDTH + 24,
        y: GROUND_Y - 38,
        w: 44,
        h: 38,
        wingPhase: 0,
      });
    }
  }

  public update(dt: number): void {
    this.blinkPhase += dt;
    if (this.shell.phase !== 'PLAYING') return;

    const diff = getTRexDifficulty(this.shell.score);
    const moveDist = diff.speed * dt;
    this.groundScroll = (this.groundScroll + moveDist) % 48;
    this.runTimer += dt * (diff.speed / 36);

    // Distance scoring (~14 pts/sec ramping with speed)
    this.distanceScore += dt * (diff.speed / 24);
    const nextIntScore = Math.floor(this.distanceScore);
    if (nextIntScore > this.shell.score) {
      this.shell.addScore(nextIntScore - this.shell.score);
    }

    // 100-point milestone chime + level indicator
    const milestone = Math.floor(this.shell.score / 100);
    if (milestone > this.lastMilestone && this.shell.score >= 100) {
      this.lastMilestone = milestone;
      this.milestoneFlash = 0.9;
      this.shell.level = Math.min(99, milestone + 1);
      this.audio.playPowerUp();
    }
    if (this.milestoneFlash > 0) {
      this.milestoneFlash = Math.max(0, this.milestoneFlash - dt);
    }

    // Dino vertical physics (fast-fall when pressing down in mid-air)
    const gravity = this.ducking && this.dinoY > 0 ? 2950 : 1780;
    if (this.dinoY > 0 || this.dinoVy > 0) {
      this.dinoY += this.dinoVy * dt;
      this.dinoVy -= gravity * dt;
      if (this.dinoY <= 0) {
        this.dinoY = 0;
        this.dinoVy = 0;
      }
    }

    // Clouds parallax
    for (const c of this.clouds) {
      c.x -= c.speed * dt;
      if (c.x < -70) {
        c.x = ARCADE_PLAYFIELD_WIDTH + 40 + Math.random() * 80;
        c.y = ARCADE_PLAYFIELD_Y + 48 + Math.random() * 72;
      }
    }

    // Spawn & advance obstacles
    this.nextSpawnDist -= moveDist;
    if (this.nextSpawnDist <= 0) {
      this.spawnObstacle(diff);
      this.nextSpawnDist = diff.spawnMinGap + Math.random() * 210;
    }

    const isDuckOnGround = this.ducking && this.dinoY <= 2;
    const dw = isDuckOnGround ? DINO_DUCK_W : DINO_STAND_W;
    const dh = isDuckOnGround ? DINO_DUCK_H : DINO_STAND_H;
    const dLeft = DINO_X + 6;
    const dRight = DINO_X + dw - 7;
    const dBottom = GROUND_Y - this.dinoY - 4;
    const dTop = GROUND_Y - this.dinoY - dh + 5;

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      obs.x -= (obs.kind === 'ptero' ? diff.speed * 1.12 : diff.speed) * dt;
      obs.wingPhase += dt * 7;

      // Forgiving pixel-accurate hitbox check
      const oLeft = obs.x + 4;
      const oRight = obs.x + obs.w - 4;
      const oTop = obs.y + 4;
      const oBottom = obs.y + obs.h - 2;

      if (dRight > oLeft && dLeft < oRight && dBottom > oTop && dTop < oBottom) {
        this.audio.playGameOver();
        this.shell.lives = 0;
        this.shell.triggerGameOver();
        return;
      }

      if (obs.x + obs.w < -40) {
        this.obstacles.splice(i, 1);
      }
    }
  }

  private drawDino(
    ctx: CanvasRenderingContext2D,
    ink: string,
    bg: string,
  ): void {
    const isDuckOnGround = this.ducking && this.dinoY <= 2 && this.shell.phase === 'PLAYING';
    const x = Math.round(DINO_X);
    const footY = Math.round(GROUND_Y - this.dinoY);
    const legStep = this.dinoY > 2 ? 0 : Math.floor(this.runTimer) % 2;
    const isDead = this.shell.phase === 'GAME_OVER';

    ctx.fillStyle = ink;

    if (isDuckOnGround) {
      // Sleek crouched T-Rex profile
      ctx.fillRect(x, footY - 18, 12, 8); // tail
      ctx.fillRect(x + 10, footY - 22, 22, 14); // horizontal torso
      ctx.fillRect(x + 30, footY - 24, 20, 13); // extended snout/head
      ctx.fillRect(x + 34, footY - 11, 12, 3); // jaw
      // Eye
      ctx.fillStyle = bg;
      ctx.fillRect(x + 36, footY - 21, 3, 3);
      // Legs
      ctx.fillStyle = ink;
      ctx.fillRect(x + 14, footY - 8, 5, legStep === 0 ? 8 : 4);
      ctx.fillRect(x + 23, footY - 8, 5, legStep === 1 ? 8 : 4);
      return;
    }

    // Classic upright Chromium T-Rex silhouette
    // Head + snout
    ctx.fillRect(x + 16, footY - 44, 18, 14);
    ctx.fillRect(x + 18, footY - 46, 14, 2);
    ctx.fillRect(x + 24, footY - 30, 10, 3); // lower jaw
    // Eye
    ctx.fillStyle = bg;
    if (isDead) {
      ctx.fillRect(x + 20, footY - 42, 6, 6);
      ctx.fillStyle = ink;
      ctx.fillRect(x + 22, footY - 40, 2, 2);
    } else {
      ctx.fillRect(x + 21, footY - 41, 3, 3);
    }

    ctx.fillStyle = ink;
    // Neck & torso
    ctx.fillRect(x + 12, footY - 31, 12, 18);
    ctx.fillRect(x + 7, footY - 25, 16, 13);
    // Tiny arm
    ctx.fillRect(x + 24, footY - 24, 6, 3);
    ctx.fillRect(x + 28, footY - 21, 2, 3);
    // Tail
    ctx.fillRect(x + 1, footY - 26, 7, 10);
    ctx.fillRect(x - 2, footY - 29, 4, 7);

    // Running legs
    if (this.dinoY > 2 || this.shell.phase === 'TITLE' || isDead) {
      ctx.fillRect(x + 10, footY - 12, 5, 12);
      ctx.fillRect(x + 18, footY - 12, 5, 12);
      ctx.fillRect(x + 10, footY - 2, 8, 2);
      ctx.fillRect(x + 18, footY - 2, 8, 2);
    } else if (legStep === 0) {
      ctx.fillRect(x + 10, footY - 12, 5, 12);
      ctx.fillRect(x + 10, footY - 2, 8, 2);
      ctx.fillRect(x + 18, footY - 12, 5, 6);
    } else {
      ctx.fillRect(x + 10, footY - 12, 5, 6);
      ctx.fillRect(x + 18, footY - 12, 5, 12);
      ctx.fillRect(x + 18, footY - 2, 8, 2);
    }
  }

  private drawObstacle(ctx: CanvasRenderingContext2D, obs: Obstacle, ink: string): void {
    const x = Math.round(obs.x);
    const y = Math.round(obs.y);
    ctx.fillStyle = ink;

    if (obs.kind === 'ptero') {
      const flapUp = Math.floor(obs.wingPhase) % 2 === 0;
      ctx.fillRect(x, y + 8, 12, 5); // beak
      ctx.fillRect(x + 10, y + 6, 14, 9); // head/body
      ctx.fillRect(x + 24, y + 9, 14, 5); // tail
      if (flapUp) {
        ctx.fillRect(x + 14, y - 4, 8, 11);
        ctx.fillRect(x + 16, y - 8, 4, 5);
      } else {
        ctx.fillRect(x + 14, y + 14, 8, 10);
      }
      return;
    }

    const drawSingleCactus = (cx: number, bottomY: number, stemH: number) => {
      // Main trunk
      ctx.fillRect(cx + 6, bottomY - stemH, 6, stemH);
      ctx.fillRect(cx + 7, bottomY - stemH - 2, 4, 2);
      // Left arm
      ctx.fillRect(cx, bottomY - Math.round(stemH * 0.65), 4, Math.round(stemH * 0.32));
      ctx.fillRect(cx, bottomY - Math.round(stemH * 0.36), 7, 4);
      // Right arm
      ctx.fillRect(cx + 14, bottomY - Math.round(stemH * 0.78), 4, Math.round(stemH * 0.32));
      ctx.fillRect(cx + 11, bottomY - Math.round(stemH * 0.48), 7, 4);
    };

    if (obs.kind === 'cactus-sm') {
      drawSingleCactus(x, y + obs.h, 32);
    } else if (obs.kind === 'cactus-lg') {
      drawSingleCactus(x + 2, y + obs.h, 46);
    } else {
      drawSingleCactus(x, y + obs.h, 30);
      drawSingleCactus(x + 14, y + obs.h, 38);
      drawSingleCactus(x + 27, y + obs.h, 26);
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const diff = getTRexDifficulty(this.shell.score);
    const bg = diff.isNight ? '#111214' : '#ECECE8';
    const ink = diff.isNight ? '#E4E4E7' : '#3F3F46';
    const muted = diff.isNight ? 'rgba(228,228,231,0.22)' : 'rgba(63,63,70,0.22)';

    ctx.save();
    ctx.fillStyle = bg;
    ctx.fillRect(
      0,
      ARCADE_PLAYFIELD_Y,
      ARCADE_PLAYFIELD_WIDTH,
      ARCADE_PLAYFIELD_HEIGHT,
    );

    // Night moon + stars when inverted
    if (diff.isNight) {
      ctx.fillStyle = '#E4E4E7';
      ctx.beginPath();
      ctx.arc(520, ARCADE_PLAYFIELD_Y + 66, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(526, ARCADE_PLAYFIELD_Y + 62, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(244,244,240,0.55)';
      ctx.fillRect(110, ARCADE_PLAYFIELD_Y + 62, 3, 3);
      ctx.fillRect(265, ARCADE_PLAYFIELD_Y + 46, 2, 2);
      ctx.fillRect(420, ARCADE_PLAYFIELD_Y + 84, 3, 3);
    }

    // Pixel clouds
    ctx.fillStyle = muted;
    for (const c of this.clouds) {
      const cx = Math.round(c.x);
      const cy = Math.round(c.y);
      ctx.fillRect(cx, cy, 46, 8);
      ctx.fillRect(cx + 10, cy - 6, 22, 6);
      ctx.fillRect(cx + 18, cy - 10, 10, 4);
    }

    // Classic Chromium horizon line + desert pebbles
    ctx.fillStyle = ink;
    ctx.fillRect(0, GROUND_Y, ARCADE_PLAYFIELD_WIDTH, 2);
    for (let x = -Math.round(this.groundScroll); x < ARCADE_PLAYFIELD_WIDTH; x += 48) {
      ctx.fillRect(x + 6, GROUND_Y + 6, 8, 2);
      ctx.fillRect(x + 22, GROUND_Y + 11, 4, 2);
      ctx.fillRect(x + 34, GROUND_Y + 7, 10, 2);
      // Tiny bump on horizon
      ctx.fillRect(x + 14, GROUND_Y - 2, 6, 2);
    }

    // Obstacles
    for (const obs of this.obstacles) {
      this.drawObstacle(ctx, obs, ink);
    }

    // T-Rex sprite
    this.drawDino(ctx, ink, bg);

    // Classic "NO INTERNET // PLAYABLE" subtle editorial footer inside desert sand
    ctx.fillStyle = muted;
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(
      diff.isNight ? 'MODE // NIGHT DESERT' : 'MODE // OFFLINE RUNNER',
      20,
      GROUND_Y + 38,
    );
    ctx.textAlign = 'right';
    ctx.fillText(
      `SPD ${Math.round(diff.speed)}PX/S`,
      ARCADE_PLAYFIELD_WIDTH - 20,
      GROUND_Y + 38,
    );

    if (this.milestoneFlash > 0 && Math.floor(this.milestoneFlash * 10) % 2 === 0) {
      ctx.fillStyle = ink;
      ctx.font = 'bold 14px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        `${this.lastMilestone * 100} PTS!`,
        ARCADE_PLAYFIELD_WIDTH / 2,
        ARCADE_PLAYFIELD_Y + 34,
      );
    }

    ctx.restore();

    this.shell.renderHud(ctx, diff.isNight ? 'NIGHT' : 'DAY');
    this.shell.renderOverlay(ctx, this.blinkPhase);
  }
}
