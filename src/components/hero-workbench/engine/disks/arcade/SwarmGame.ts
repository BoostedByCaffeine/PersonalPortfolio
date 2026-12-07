import {
  ARCADE_PLAYFIELD_HEIGHT,
  ARCADE_PLAYFIELD_WIDTH,
  ARCADE_PLAYFIELD_Y,
  ArcadeShell,
} from '../../ArcadeShell';
import type { AudioSynth } from '../../AudioSynth';
import type { DiskApp } from '../../ScreenBridge';

type EnemyKind = 'drone' | 'escort' | 'commander';

interface SwarmEnemy {
  id: number;
  kind: EnemyKind;
  hp: number;
  maxHp: number;
  hitFlash: number;
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  alive: boolean;
  diving: boolean;
  diveT: number;
  diveSpeed: number;
  p0x: number;
  p0y: number;
  p1x: number;
  p1y: number;
  p2x: number;
  p2y: number;
  shotFired: boolean;
  challengingIndex?: number;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  fromPlayer: boolean;
}

interface ExplosionSpark {
  x: number;
  y: number;
  timer: number;
}

export interface SwarmWaveConfig {
  level: number;
  name: string;
  isChallenging: boolean;
  maxDivers: number;
  speedMult: number;
  fireInterval: number;
}

const WAVE_NAMES = [
  'SCOUT WAVE',
  'PINCER FLIGHT',
  'COMMANDER SQUAD',
  'CHALLENGING STAGE',
  'SWARM ASSAULT',
] as const;

export function getSwarmWaveConfig(level: number): SwarmWaveConfig {
  const safe = Math.max(1, Math.floor(level));
  const idx = (safe - 1) % 5;
  const loop = Math.floor((safe - 1) / 5);
  const speedMult = Math.pow(1.12, loop);
  const maxDivers = [1, 2, 2, 0, 3][idx];
  const baseFire = [1.85, 1.45, 1.2, 99, 0.95][idx];

  return {
    level: safe,
    name: WAVE_NAMES[idx],
    isChallenging: idx === 3,
    maxDivers,
    speedMult,
    fireInterval: Math.max(0.45, baseFire / speedMult),
  };
}

export class SwarmGame implements DiskApp {
  public readonly id = 'swarm';
  public readonly phosphorTint = '#4DEEEA';

  private audio!: AudioSynth;
  private shell = new ArcadeShell({
    gameId: 'swarm',
    title: 'SWARM.DSK',
    controlHint: 'A / D OR ARROWS TO MOVE · SPACE OR CLICK TO FIRE',
    accent: '#4DEEEA',
    initialLives: 3,
  });

  private waveConfig: SwarmWaveConfig = getSwarmWaveConfig(1);
  private playerX = ARCADE_PLAYFIELD_WIDTH / 2;
  private playerY = ARCADE_PLAYFIELD_Y + ARCADE_PLAYFIELD_HEIGHT - 34;
  private playerInvuln = 0;
  private keys = new Set<string>();
  private enemies: SwarmEnemy[] = [];
  private bullets: Bullet[] = [];
  private explosions: ExplosionSpark[] = [];
  private stars: Array<{ x: number; y: number; speed: number }> = [];

  private swayPhase = 0;
  private diveCooldown = 1.4;
  private challengeElapsed = 0;
  private challengeClearedAll = true;
  private blinkPhase = 0;
  private nextEnemyId = 1;

  public init(_ctx: CanvasRenderingContext2D, audio: AudioSynth): void {
    this.audio = audio;
    this.stars = Array.from({ length: 34 }, (_, i) => ({
      x: ((i * 73) % (ARCADE_PLAYFIELD_WIDTH - 20)) + 10,
      y: ARCADE_PLAYFIELD_Y + ((i * 47) % ARCADE_PLAYFIELD_HEIGHT),
      speed: 22 + (i % 4) * 14,
    }));
    this.shell.phase = 'TITLE';
    this.spawnWave(1);
  }

  private spawnWave(level: number): void {
    this.waveConfig = getSwarmWaveConfig(level);
    this.enemies = [];
    this.bullets = [];
    this.explosions = [];
    this.swayPhase = 0;
    this.diveCooldown = 1.1;
    this.challengeElapsed = 0;
    this.challengeClearedAll = true;

    const idx = (level - 1) % 5;

    if (this.waveConfig.isChallenging) {
      // 12 choreographed figure-8 targets, no enemy firing
      for (let i = 0; i < 12; i++) {
        this.enemies.push({
          id: this.nextEnemyId++,
          kind: i % 3 === 0 ? 'escort' : 'drone',
          hp: 1,
          maxHp: 1,
          hitFlash: 0,
          homeX: ARCADE_PLAYFIELD_WIDTH / 2,
          homeY: ARCADE_PLAYFIELD_Y + 140,
          x: -40,
          y: ARCADE_PLAYFIELD_Y + 120,
          alive: true,
          diving: false,
          diveT: 0,
          diveSpeed: 0.45 * this.waveConfig.speedMult,
          p0x: 0,
          p0y: 0,
          p1x: 0,
          p1y: 0,
          p2x: 0,
          p2y: 0,
          shotFired: true,
          challengingIndex: i,
        });
      }
      return;
    }

    const rowSpecs: Array<{ kind: EnemyKind; cols: number }> =
      idx === 0
        ? [
            { kind: 'drone', cols: 6 },
            { kind: 'drone', cols: 6 },
            { kind: 'drone', cols: 6 },
          ]
        : idx === 1
          ? [
              { kind: 'escort', cols: 7 },
              { kind: 'drone', cols: 7 },
              { kind: 'drone', cols: 7 },
            ]
          : idx === 2
            ? [
                { kind: 'commander', cols: 5 },
                { kind: 'escort', cols: 7 },
                { kind: 'drone', cols: 7 },
              ]
            : [
                { kind: 'commander', cols: 6 },
                { kind: 'escort', cols: 8 },
                { kind: 'drone', cols: 8 },
                { kind: 'drone', cols: 8 },
              ];

    rowSpecs.forEach((spec, rowIdx) => {
      const spacingX = 56;
      const totalWidth = (spec.cols - 1) * spacingX;
      const startX = (ARCADE_PLAYFIELD_WIDTH - totalWidth) / 2;
      const y = ARCADE_PLAYFIELD_Y + 62 + rowIdx * 40;
      const hp = spec.kind === 'commander' ? 2 : 1;

      for (let c = 0; c < spec.cols; c++) {
        const homeX = startX + c * spacingX;
        this.enemies.push({
          id: this.nextEnemyId++,
          kind: spec.kind,
          hp,
          maxHp: hp,
          hitFlash: 0,
          homeX,
          homeY: y,
          x: homeX,
          y,
          alive: true,
          diving: false,
          diveT: 0,
          diveSpeed: 0.48 * this.waveConfig.speedMult,
          p0x: homeX,
          p0y: y,
          p1x: homeX,
          p1y: y,
          p2x: homeX,
          p2y: y,
          shotFired: false,
        });
      }
    });
  }

  private startNewRun(): void {
    this.playerX = ARCADE_PLAYFIELD_WIDTH / 2;
    this.playerInvuln = 0;
    this.keys.clear();
    this.shell.resetRun(3);
    this.spawnWave(1);
    this.audio.playBlip(680, 0.06);
  }

  private firePlayerBolt(): void {
    const activePlayerBolts = this.bullets.filter((b) => b.fromPlayer).length;
    if (activePlayerBolts >= 2) return;
    this.bullets.push({
      x: this.playerX,
      y: this.playerY - 14,
      vx: 0,
      vy: -430,
      fromPlayer: true,
    });
    this.audio.playLaser();
  }

  public setPaused(paused: boolean): void {
    this.shell.setPaused(paused);
  }

  public onPointer(type: 'down' | 'move' | 'up', x: number, _y: number): void {
    if (type === 'down') {
      if (this.shell.phase === 'TITLE' || this.shell.phase === 'GAME_OVER') {
        this.startNewRun();
        return;
      }
      if (this.shell.phase === 'PLAYING') {
        this.playerX = Math.max(28, Math.min(ARCADE_PLAYFIELD_WIDTH - 28, x));
        this.firePlayerBolt();
      }
    } else if (type === 'move' && this.shell.phase === 'PLAYING') {
      this.playerX = Math.max(28, Math.min(ARCADE_PLAYFIELD_WIDTH - 28, x));
    }
  }

  public onKey(type: 'down' | 'up', code: string): void {
    if (type === 'down') {
      this.keys.add(code);
      if (code === 'Space' || code === 'Enter') {
        if (this.shell.phase === 'TITLE' || this.shell.phase === 'GAME_OVER') {
          this.startNewRun();
          return;
        }
        if (this.shell.phase === 'PLAYING') {
          this.firePlayerBolt();
        }
      }
    } else {
      this.keys.delete(code);
    }
  }

  private launchDiver(): void {
    const activeDivers = this.enemies.filter((e) => e.alive && e.diving).length;
    if (activeDivers >= this.waveConfig.maxDivers) return;
    const candidates = this.enemies.filter((e) => e.alive && !e.diving);
    if (candidates.length === 0) return;

    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    chosen.diving = true;
    chosen.diveT = 0;
    chosen.shotFired = false;
    chosen.p0x = chosen.x;
    chosen.p0y = chosen.y;
    const sideOffset = chosen.x < ARCADE_PLAYFIELD_WIDTH / 2 ? 150 : -150;
    chosen.p1x = Math.max(
      40,
      Math.min(ARCADE_PLAYFIELD_WIDTH - 40, chosen.x + sideOffset),
    );
    chosen.p1y = ARCADE_PLAYFIELD_Y + 260;
    chosen.p2x = Math.max(
      40,
      Math.min(ARCADE_PLAYFIELD_WIDTH - 40, this.playerX),
    );
    chosen.p2y = ARCADE_PLAYFIELD_Y + ARCADE_PLAYFIELD_HEIGHT + 28;
  }

  private hitPlayer(): void {
    if (this.playerInvuln > 0) return;
    this.audio.playExplosion();
    this.explosions.push({ x: this.playerX, y: this.playerY, timer: 0.35 });
    this.shell.lives -= 1;
    if (this.shell.lives <= 0) {
      this.audio.playGameOver();
      this.shell.triggerGameOver();
    } else {
      this.playerInvuln = 1.6;
      this.playerX = ARCADE_PLAYFIELD_WIDTH / 2;
      this.bullets = this.bullets.filter((b) => b.fromPlayer);
    }
  }

  public update(dt: number): void {
    this.blinkPhase += dt;

    for (const s of this.stars) {
      s.y += s.speed * dt;
      if (s.y > ARCADE_PLAYFIELD_Y + ARCADE_PLAYFIELD_HEIGHT) {
        s.y = ARCADE_PLAYFIELD_Y;
      }
    }

    if (
      this.shell.tickLevelBanner(dt, () => {
        this.spawnWave(this.shell.level);
      })
    ) {
      return;
    }

    if (this.shell.phase !== 'PLAYING') return;

    if (this.playerInvuln > 0) this.playerInvuln = Math.max(0, this.playerInvuln - dt);

    // Move ship
    const moveSpeed = 290;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) {
      this.playerX -= moveSpeed * dt;
    }
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) {
      this.playerX += moveSpeed * dt;
    }
    this.playerX = Math.max(
      28,
      Math.min(ARCADE_PLAYFIELD_WIDTH - 28, this.playerX),
    );

    // Update explosions
    this.explosions = this.explosions
      .map((e) => ({ ...e, timer: e.timer - dt }))
      .filter((e) => e.timer > 0);

    // Update enemies
    this.swayPhase += dt * 1.45 * this.waveConfig.speedMult;
    const swayOffset = Math.sin(this.swayPhase) * 34;

    if (this.waveConfig.isChallenging) {
      this.challengeElapsed += dt;
      let anyRemaining = false;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const idx = e.challengingIndex ?? 0;
        const localT = this.challengeElapsed - idx * 0.34;
        if (localT < 0) {
          e.x = -60;
          e.y = ARCADE_PLAYFIELD_Y + 90;
          anyRemaining = true;
          continue;
        }
        if (localT > 5.4) {
          e.alive = false;
          this.challengeClearedAll = false;
          continue;
        }
        anyRemaining = true;
        const angle = localT * 1.75;
        e.x = ARCADE_PLAYFIELD_WIDTH / 2 + Math.sin(angle) * 230;
        e.y = ARCADE_PLAYFIELD_Y + 175 + Math.sin(angle * 2) * 86;
      }

      if (!anyRemaining) {
        if (this.challengeClearedAll) {
          this.shell.addScore(500);
        }
        this.advanceWave(
          this.challengeClearedAll
            ? 'PERFECT +500 BONUS'
            : 'BONUS WAVE COMPLETE',
        );
        return;
      }
    } else {
      this.diveCooldown -= dt;
      if (this.diveCooldown <= 0) {
        this.launchDiver();
        this.diveCooldown = this.waveConfig.fireInterval;
      }

      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

        if (e.diving) {
          e.diveT += dt * e.diveSpeed;
          const t = Math.min(1, e.diveT);
          const u = 1 - t;
          // Quadratic Bezier path
          e.x = u * u * e.p0x + 2 * u * t * e.p1x + t * t * e.p2x;
          e.y = u * u * e.p0y + 2 * u * t * e.p1y + t * t * e.p2y;

          if (!e.shotFired && t > 0.38) {
            e.shotFired = true;
            const aimDx = this.playerX - e.x;
            const aimDy = this.playerY - e.y;
            const mag = Math.hypot(aimDx, aimDy) || 1;
            const boltSpeed = 210 * this.waveConfig.speedMult;
            this.bullets.push({
              x: e.x,
              y: e.y + 10,
              vx: (aimDx / mag) * boltSpeed,
              vy: Math.max(130, (aimDy / mag) * boltSpeed),
              fromPlayer: false,
            });
            if (e.kind === 'commander' && (this.shell.level - 1) % 5 === 4) {
              this.bullets.push({
                x: e.x + 12,
                y: e.y + 10,
                vx: (aimDx / mag) * boltSpeed + 55,
                vy: Math.max(130, (aimDy / mag) * boltSpeed),
                fromPlayer: false,
              });
            }
          }

          if (Math.hypot(e.x - this.playerX, e.y - this.playerY) < 22) {
            e.alive = false;
            this.hitPlayer();
          } else if (e.diveT >= 1) {
            e.diving = false;
            e.x = e.homeX + swayOffset;
            e.y = ARCADE_PLAYFIELD_Y + 20;
          }
        } else {
          const targetX = e.homeX + swayOffset;
          const targetY = e.homeY;
          e.x += (targetX - e.x) * Math.min(1, dt * 8);
          e.y += (targetY - e.y) * Math.min(1, dt * 8);
        }
      }
    }

    // Update bullets & collisions
    const survivingBullets: Bullet[] = [];
    for (const b of this.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (
        b.y < ARCADE_PLAYFIELD_Y ||
        b.y > ARCADE_PLAYFIELD_Y + ARCADE_PLAYFIELD_HEIGHT ||
        b.x < 0 ||
        b.x > ARCADE_PLAYFIELD_WIDTH
      ) {
        continue;
      }

      if (b.fromPlayer) {
        let hit = false;
        for (const e of this.enemies) {
          if (!e.alive) continue;
          if (Math.abs(b.x - e.x) < 18 && Math.abs(b.y - e.y) < 15) {
            hit = true;
            e.hp -= 1;
            if (e.hp <= 0) {
              e.alive = false;
              const pts =
                e.kind === 'commander' ? 150 : e.kind === 'escort' ? 80 : 50;
              this.shell.addScore(e.diving ? pts * 2 : pts);
              this.explosions.push({ x: e.x, y: e.y, timer: 0.25 });
              this.audio.playExplosion();
            } else {
              e.hitFlash = 0.2;
              this.audio.playBlip(840, 0.05);
            }
            break;
          }
        }
        if (!hit) survivingBullets.push(b);
      } else {
        if (
          Math.abs(b.x - this.playerX) < 15 &&
          Math.abs(b.y - this.playerY) < 13
        ) {
          this.hitPlayer();
        } else {
          survivingBullets.push(b);
        }
      }
    }
    this.bullets = survivingBullets;

    // Check wave clear
    if (!this.waveConfig.isChallenging) {
      const remaining = this.enemies.some((e) => e.alive);
      if (!remaining) {
        this.advanceWave('PREPARE FOR NEXT FORMATION');
      }
    }
  }

  private advanceWave(subtitle: string): void {
    const nextLevel = this.shell.level + 1;
    const nextWave = getSwarmWaveConfig(nextLevel);
    this.audio.playLevelClear();
    this.shell.triggerLevelClear(
      nextLevel,
      `STAGE ${String(nextLevel).padStart(2, '0')} — ${nextWave.name}`,
      subtitle,
    );
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.fillStyle = '#070A0C';
    ctx.fillRect(
      0,
      ARCADE_PLAYFIELD_Y,
      ARCADE_PLAYFIELD_WIDTH,
      ARCADE_PLAYFIELD_HEIGHT,
    );

    // Subtle monochrome starfield
    ctx.fillStyle = 'rgba(77, 238, 234, 0.26)';
    for (const s of this.stars) {
      ctx.fillRect(Math.floor(s.x), Math.floor(s.y), 2, 2);
    }

    // Draw enemies
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const ex = Math.floor(e.x);
      const ey = Math.floor(e.y);
      if (e.hitFlash > 0) {
        ctx.fillStyle = '#FFFFFF';
      } else if (e.kind === 'commander') {
        ctx.fillStyle = '#F4F4F0';
      } else if (e.kind === 'escort') {
        ctx.fillStyle = '#4DEEEA';
      } else {
        ctx.fillStyle = '#99F6F4';
      }

      // Crisp pixel-art wing silhouettes
      if (e.kind === 'commander') {
        ctx.fillRect(ex - 14, ey - 8, 28, 6);
        ctx.fillRect(ex - 10, ey - 2, 20, 8);
        ctx.fillRect(ex - 16, ey + 2, 6, 6);
        ctx.fillRect(ex + 10, ey + 2, 6, 6);
        ctx.fillStyle = '#070A0C';
        ctx.fillRect(ex - 6, ey, 4, 3);
        ctx.fillRect(ex + 2, ey, 4, 3);
      } else if (e.kind === 'escort') {
        ctx.fillRect(ex - 12, ey - 6, 24, 5);
        ctx.fillRect(ex - 8, ey - 1, 16, 7);
        ctx.fillRect(ex - 12, ey + 4, 4, 4);
        ctx.fillRect(ex + 8, ey + 4, 4, 4);
      } else {
        ctx.fillRect(ex - 10, ey - 5, 20, 6);
        ctx.fillRect(ex - 6, ey + 1, 12, 6);
        ctx.fillRect(ex - 12, ey, 4, 4);
        ctx.fillRect(ex + 8, ey, 4, 4);
      }
    }

    // Draw player fighter
    if (
      this.playerInvuln <= 0 ||
      Math.floor(this.blinkPhase * 14) % 2 === 0
    ) {
      const px = Math.floor(this.playerX);
      const py = Math.floor(this.playerY);
      ctx.fillStyle = '#F4F4F0';
      ctx.fillRect(px - 2, py - 14, 4, 10);
      ctx.fillRect(px - 8, py - 4, 16, 8);
      ctx.fillRect(px - 15, py + 2, 30, 6);
      ctx.fillStyle = '#4DEEEA';
      ctx.fillRect(px - 3, py - 4, 6, 5);
    }

    // Draw bullets
    for (const b of this.bullets) {
      ctx.fillStyle = b.fromPlayer ? '#4DEEEA' : '#F4F4F0';
      ctx.fillRect(Math.floor(b.x) - 2, Math.floor(b.y) - 6, 4, 12);
    }

    // Draw pixel explosions
    for (const ex of this.explosions) {
      const r = (0.35 - ex.timer) * 48 + 4;
      ctx.strokeStyle = '#4DEEEA';
      ctx.lineWidth = 2;
      ctx.strokeRect(ex.x - r, ex.y - r, r * 2, r * 2);
    }

    ctx.restore();

    this.shell.renderHud(ctx, this.waveConfig.name);
    this.shell.renderOverlay(ctx, this.blinkPhase);
  }
}
