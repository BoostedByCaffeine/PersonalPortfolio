import {
  ARCADE_PLAYFIELD_HEIGHT,
  ARCADE_PLAYFIELD_WIDTH,
  ARCADE_PLAYFIELD_Y,
  ArcadeShell,
} from '../../ArcadeShell';
import type { AudioSynth } from '../../AudioSynth';
import type { DiskApp } from '../../ScreenBridge';

export const TANK_COLS = 16;
export const TANK_ROWS = 11;
export const TANK_TILE = 40;

// 0 = Empty, 1 = Destructible Brick (2 HP), 2 = Indestructible Steel, 3 = Home Base
export type TankTileType = 0 | 1 | 2 | 3;
type EnemyTankKind = 'basic' | 'scout' | 'armored' | 'heavy';

interface TankShell {
  x: number;
  y: number;
  dx: number;
  dy: number;
  fromPlayer: boolean;
}

interface EnemyTank {
  kind: EnemyTankKind;
  x: number;
  y: number;
  dx: number;
  dy: number;
  hp: number;
  speed: number;
  fireCooldown: number;
  turnCooldown: number;
  hitFlash: number;
}

export interface TankStageConfig {
  level: number;
  name: string;
  quota: number;
  enemyPool: EnemyTankKind[];
  reloadScale: number;
  map: TankTileType[][];
}

const RAW_MAPS: readonly string[][] = [
  // Stage 1: OUTPOST
  [
    '................',
    '..11..1111..11..',
    '..11........11..',
    '....11....11....',
    '..11........11..',
    '....11.11.11....',
    '................',
    '..11........11..',
    '......1111......',
    '......1..1......',
    '......13.1......',
  ],
  // Stage 2: FORTRESS
  [
    '................',
    '.11...1111...11.',
    '.22...1..1...22.',
    '....11....11....',
    '..11..2222..11..',
    '....11....11....',
    '..11........11..',
    '..22..1111..22..',
    '......1..1......',
    '......1..1......',
    '......13.1......',
  ],
  // Stage 3: CROSSFIRE
  [
    '................',
    '..11...22...11..',
    '.......22.......',
    '..11...22...11..',
    '..2222.22.2222..',
    '.......11.......',
    '..11...11...11..',
    '....11....11....',
    '......1111......',
    '......1..1......',
    '......13.1......',
  ],
  // Stage 4: SIEGE
  [
    '................',
    '.1111..11..1111.',
    '....1..11..1....',
    '.22.1......1.22.',
    '....11.22.11....',
    '.11....11....11.',
    '.11.11....11.11.',
    '....11.11.11....',
    '......1111......',
    '......1..1......',
    '......13.1......',
  ],
  // Stage 5: IRON CITADEL
  [
    '................',
    '..22..1111..22..',
    '..11..2..2..11..',
    '....11....11....',
    '.22.11.22.11.22.',
    '.11....11....11.',
    '..22..1111..22..',
    '..11........11..',
    '......1111......',
    '......1..1......',
    '......13.1......',
  ],
];

const STAGE_META: readonly {
  name: string;
  quota: number;
  pool: EnemyTankKind[];
  reloadScale: number;
}[] = [
  { name: 'OUTPOST', quota: 6, pool: ['basic'], reloadScale: 1.0 },
  { name: 'FORTRESS', quota: 8, pool: ['basic', 'scout'], reloadScale: 0.92 },
  {
    name: 'CROSSFIRE',
    quota: 10,
    pool: ['basic', 'scout', 'armored'],
    reloadScale: 0.85,
  },
  {
    name: 'SIEGE',
    quota: 12,
    pool: ['basic', 'scout', 'armored'],
    reloadScale: 0.72,
  },
  {
    name: 'IRON CITADEL',
    quota: 14,
    pool: ['scout', 'armored', 'heavy'],
    reloadScale: 0.65,
  },
];

export function getTankStageConfig(level: number): TankStageConfig {
  const safe = Math.max(1, Math.floor(level));
  const idx = (safe - 1) % RAW_MAPS.length;
  const loop = Math.floor((safe - 1) / RAW_MAPS.length);
  const meta = STAGE_META[idx];
  const map: TankTileType[][] = RAW_MAPS[idx].map((row) =>
    row.split('').map((ch) => {
      if (ch === '1') return 1;
      if (ch === '2') return 2;
      if (ch === '3') return 3;
      return 0;
    }),
  );

  return {
    level: safe,
    name: meta.name,
    quota: meta.quota + loop * 2,
    enemyPool: meta.pool,
    reloadScale: Math.max(0.42, meta.reloadScale - loop * 0.08),
    map,
  };
}

export class TankGame implements DiskApp {
  public readonly id = 'tank90';
  public readonly phosphorTint = '#FFB000';

  private audio!: AudioSynth;
  private shell = new ArcadeShell({
    gameId: 'tank90',
    title: 'TANK90.DSK',
    controlHint: 'WASD / ARROWS TO DRIVE · SPACE TO FIRE · DEFEND BASE',
    accent: '#FFB000',
    initialLives: 3,
  });

  private stage: TankStageConfig = getTankStageConfig(1);
  private tiles: TankTileType[][] = [];
  private brickHp: number[][] = [];

  private playerX = 5 * TANK_TILE + 20;
  private playerY = 10 * TANK_TILE + 20;
  private playerDx = 0;
  private playerDy = -1;
  private playerCooldown = 0;

  private keys = new Set<string>();
  private enemies: EnemyTank[] = [];
  private shells: TankShell[] = [];
  private remainingToSpawn = 0;
  private destroyedCount = 0;
  private spawnTimer = 0.6;
  private spawnSlot = 0;
  private blinkPhase = 0;

  public init(_ctx: CanvasRenderingContext2D, audio: AudioSynth): void {
    this.audio = audio;
    this.shell.phase = 'TITLE';
    this.loadStage(1);
  }

  private loadStage(level: number): void {
    this.stage = getTankStageConfig(level);
    this.tiles = this.stage.map.map((row) => [...row]);
    this.brickHp = this.tiles.map((row) => row.map((t) => (t === 1 ? 2 : 0)));
    this.enemies = [];
    this.shells = [];
    this.remainingToSpawn = this.stage.quota;
    this.destroyedCount = 0;
    this.spawnTimer = 0.4;
    this.spawnSlot = 0;
    this.resetPlayer();
  }

  private resetPlayer(): void {
    this.playerX = 4 * TANK_TILE + 20;
    this.playerY = 10 * TANK_TILE + 20;
    this.playerDx = 0;
    this.playerDy = -1;
    this.playerCooldown = 0;
  }

  private startNewRun(): void {
    this.keys.clear();
    this.shell.resetRun(3);
    this.loadStage(1);
    this.audio.playBlip(540, 0.06);
  }

  public setPaused(paused: boolean): void {
    this.shell.setPaused(paused);
  }

  public onPointer(type: 'down' | 'move' | 'up', _x: number, _y: number): void {
    if (type !== 'down') return;
    if (this.shell.phase === 'TITLE' || this.shell.phase === 'GAME_OVER') {
      this.startNewRun();
      return;
    }
    if (this.shell.phase === 'PLAYING') {
      this.firePlayerShell();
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
          this.firePlayerShell();
        }
      }
    } else {
      this.keys.delete(code);
    }
  }

  private firePlayerShell(): void {
    if (this.playerCooldown > 0) return;
    const activePlayerShells = this.shells.filter((s) => s.fromPlayer).length;
    if (activePlayerShells >= 2) return;
    this.shells.push({
      x: this.playerX + this.playerDx * 18,
      y: this.playerY + this.playerDy * 18,
      dx: this.playerDx,
      dy: this.playerDy,
      fromPlayer: true,
    });
    this.playerCooldown = 0.28;
    this.audio.playLaser();
  }

  private collidesWithWalls(x: number, y: number, radius = 14): boolean {
    if (
      x - radius < 0 ||
      x + radius > ARCADE_PLAYFIELD_WIDTH ||
      y - radius < 0 ||
      y + radius > ARCADE_PLAYFIELD_HEIGHT
    ) {
      return true;
    }

    const minCol = Math.max(0, Math.floor((x - radius) / TANK_TILE));
    const maxCol = Math.min(TANK_COLS - 1, Math.floor((x + radius) / TANK_TILE));
    const minRow = Math.max(0, Math.floor((y - radius) / TANK_TILE));
    const maxRow = Math.min(TANK_ROWS - 1, Math.floor((y + radius) / TANK_TILE));

    for (let r = minRow; r <= maxRow; r++) {
      for (let c = minCol; c <= maxCol; c++) {
        if (this.tiles[r][c] !== 0) return true;
      }
    }
    return false;
  }

  private spawnEnemy(): void {
    if (this.remainingToSpawn <= 0 || this.enemies.length >= 4) return;
    const spawnCols = [0, 7, 15];
    const col = spawnCols[this.spawnSlot % spawnCols.length];
    this.spawnSlot += 1;
    const sx = col * TANK_TILE + 20;
    const sy = 20;

    if (this.enemies.some((e) => Math.hypot(e.x - sx, e.y - sy) < 34)) {
      return;
    }

    const pool = this.stage.enemyPool;
    const kind = pool[Math.floor(Math.random() * pool.length)];
    const hp = kind === 'heavy' ? 3 : kind === 'armored' ? 2 : 1;
    const speed =
      kind === 'scout'
        ? 112
        : kind === 'heavy'
          ? 64
          : kind === 'armored'
            ? 78
            : 74;

    this.enemies.push({
      kind,
      x: sx,
      y: sy,
      dx: 0,
      dy: 1,
      hp,
      speed,
      fireCooldown: (1.0 + Math.random() * 1.1) * this.stage.reloadScale,
      turnCooldown: 1.2 + Math.random() * 1.4,
      hitFlash: 0,
    });
    this.remainingToSpawn -= 1;
  }

  public update(dt: number): void {
    this.blinkPhase += dt;

    if (
      this.shell.tickLevelBanner(dt, () => {
        this.loadStage(this.shell.level);
      })
    ) {
      return;
    }

    if (this.shell.phase !== 'PLAYING') return;

    if (this.playerCooldown > 0) {
      this.playerCooldown = Math.max(0, this.playerCooldown - dt);
    }

    // Player 4-way driving
    let moveX = 0;
    let moveY = 0;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) {
      moveY = -1;
    } else if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) {
      moveY = 1;
    } else if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) {
      moveX = -1;
    } else if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) {
      moveX = 1;
    }

    if (moveX !== 0 || moveY !== 0) {
      this.playerDx = moveX;
      this.playerDy = moveY;
      const nx = this.playerX + moveX * 124 * dt;
      const ny = this.playerY + moveY * 124 * dt;
      if (!this.collidesWithWalls(nx, ny, 14)) {
        this.playerX = nx;
        this.playerY = ny;
      }
    }

    // Spawn enemies up to quota
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnEnemy();
      this.spawnTimer = 2.0 * this.stage.reloadScale;
    }

    // Update enemy AI
    const dirs = [
      { dx: 0, dy: 1 },
      { dx: -1, dy: 0 },
      { dx: 1, dy: 0 },
      { dx: 0, dy: -1 },
    ];
    for (const e of this.enemies) {
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.turnCooldown -= dt;
      const nx = e.x + e.dx * e.speed * dt;
      const ny = e.y + e.dy * e.speed * dt;
      const blocked = this.collidesWithWalls(nx, ny, 14);
      if (!blocked) {
        e.x = nx;
        e.y = ny;
      }
      if (blocked || e.turnCooldown <= 0) {
        const pick = dirs[Math.floor(Math.random() * dirs.length)];
        e.dx = pick.dx;
        e.dy = pick.dy;
        e.turnCooldown = 0.9 + Math.random() * 1.4;
      }

      e.fireCooldown -= dt;
      if (e.fireCooldown <= 0) {
        this.shells.push({
          x: e.x + e.dx * 18,
          y: e.y + e.dy * 18,
          dx: e.dx,
          dy: e.dy,
          fromPlayer: false,
        });
        e.fireCooldown = (1.35 + Math.random() * 1.1) * this.stage.reloadScale;
      }
    }

    // Shell-vs-shell cancellation
    const cancelled = new Set<number>();
    for (let i = 0; i < this.shells.length; i++) {
      for (let j = i + 1; j < this.shells.length; j++) {
        if (this.shells[i].fromPlayer === this.shells[j].fromPlayer) continue;
        if (
          Math.hypot(
            this.shells[i].x - this.shells[j].x,
            this.shells[i].y - this.shells[j].y,
          ) < 12
        ) {
          cancelled.add(i);
          cancelled.add(j);
        }
      }
    }

    // Update shells
    const nextShells: TankShell[] = [];
    for (let i = 0; i < this.shells.length; i++) {
      if (cancelled.has(i)) continue;
      const s = this.shells[i];
      s.x += s.dx * 320 * dt;
      s.y += s.dy * 320 * dt;

      if (
        s.x < 0 ||
        s.x >= ARCADE_PLAYFIELD_WIDTH ||
        s.y < 0 ||
        s.y >= ARCADE_PLAYFIELD_HEIGHT
      ) {
        continue;
      }

      const col = Math.floor(s.x / TANK_TILE);
      const row = Math.floor(s.y / TANK_TILE);
      const tile = this.tiles[row]?.[col] ?? 0;

      if (tile === 1) {
        this.brickHp[row][col] -= 1;
        if (this.brickHp[row][col] <= 0) {
          this.tiles[row][col] = 0;
        }
        this.audio.playTick();
        continue;
      } else if (tile === 2) {
        this.audio.playTick();
        continue;
      } else if (tile === 3) {
        // Home Base destroyed -> immediate Game Over
        this.tiles[row][col] = 0;
        this.audio.playExplosion();
        this.audio.playGameOver();
        this.shell.triggerGameOver();
        return;
      }

      if (s.fromPlayer) {
        let hitEnemy = false;
        for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
          const e = this.enemies[ei];
          if (Math.hypot(s.x - e.x, s.y - e.y) < 18) {
            hitEnemy = true;
            e.hp -= 1;
            if (e.hp <= 0) {
              const pts =
                e.kind === 'heavy'
                  ? 300
                  : e.kind === 'armored'
                    ? 200
                    : e.kind === 'scout'
                      ? 150
                      : 100;
              this.shell.addScore(pts);
              this.enemies.splice(ei, 1);
              this.destroyedCount += 1;
              this.audio.playExplosion();
            } else {
              e.hitFlash = 0.2;
              this.audio.playBlip(760, 0.05);
            }
            break;
          }
        }
        if (!hitEnemy) nextShells.push(s);
      } else {
        if (Math.hypot(s.x - this.playerX, s.y - this.playerY) < 16) {
          this.audio.playExplosion();
          this.shell.lives -= 1;
          if (this.shell.lives <= 0) {
            this.audio.playGameOver();
            this.shell.triggerGameOver();
            return;
          }
          this.resetPlayer();
          continue;
        }
        nextShells.push(s);
      }
    }
    this.shells = nextShells;

    // Stage cleared when quota reached
    if (this.destroyedCount >= this.stage.quota) {
      const nextLevel = this.shell.level + 1;
      const nextStage = getTankStageConfig(nextLevel);
      this.audio.playLevelClear();
      this.shell.triggerLevelClear(
        nextLevel,
        `STAGE ${String(nextLevel).padStart(2, '0')} — ${nextStage.name}`,
        `QUOTA ${nextStage.quota} TANKS · DEFEND BASE`,
      );
    }
  }

  private drawTank(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    dx: number,
    dy: number,
    bodyColor: string,
    accentColor: string,
  ): void {
    const wy = ARCADE_PLAYFIELD_Y + y;
    ctx.save();
    ctx.translate(x, wy);
    ctx.fillStyle = bodyColor;
    ctx.fillRect(-13, -13, 26, 26);
    ctx.fillStyle = accentColor;
    ctx.fillRect(-8, -8, 16, 16);
    // Turret barrel
    ctx.fillStyle = '#F4F4F0';
    if (dx === 0 && dy < 0) ctx.fillRect(-2, -18, 4, 14);
    else if (dx === 0 && dy > 0) ctx.fillRect(-2, 4, 4, 14);
    else if (dx < 0 && dy === 0) ctx.fillRect(-18, -2, 14, 4);
    else ctx.fillRect(4, -2, 14, 4);
    ctx.restore();
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.fillStyle = '#0A0907';
    ctx.fillRect(
      0,
      ARCADE_PLAYFIELD_Y,
      ARCADE_PLAYFIELD_WIDTH,
      ARCADE_PLAYFIELD_HEIGHT,
    );

    // Draw arena tiles
    for (let r = 0; r < TANK_ROWS; r++) {
      for (let c = 0; c < TANK_COLS; c++) {
        const t = this.tiles[r][c];
        if (t === 0) continue;
        const tx = c * TANK_TILE;
        const ty = ARCADE_PLAYFIELD_Y + r * TANK_TILE;
        if (t === 1) {
          // Destructible Brick
          const cracked = this.brickHp[r][c] === 1;
          ctx.fillStyle = cracked ? '#784A12' : '#B46914';
          ctx.fillRect(tx + 2, ty + 2, TANK_TILE - 4, TANK_TILE - 4);
          ctx.strokeStyle = '#0A0907';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(tx + 2, ty + 20);
          ctx.lineTo(tx + TANK_TILE - 2, ty + 20);
          ctx.moveTo(tx + 20, ty + 2);
          ctx.lineTo(tx + 20, ty + 20);
          ctx.moveTo(tx + 10, ty + 20);
          ctx.lineTo(tx + 10, ty + TANK_TILE - 2);
          ctx.stroke();
        } else if (t === 2) {
          // Indestructible Steel
          ctx.fillStyle = '#71717A';
          ctx.fillRect(tx + 2, ty + 2, TANK_TILE - 4, TANK_TILE - 4);
          ctx.strokeStyle = '#E4E4E7';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(tx + 6, ty + 6, TANK_TILE - 12, TANK_TILE - 12);
        } else if (t === 3) {
          // Home Base Emblem
          ctx.strokeStyle = '#FFB000';
          ctx.lineWidth = 2;
          ctx.strokeRect(tx + 4, ty + 4, TANK_TILE - 8, TANK_TILE - 8);
          ctx.fillStyle = '#FFB000';
          ctx.beginPath();
          ctx.moveTo(tx + 20, ty + 8);
          ctx.lineTo(tx + 32, ty + 20);
          ctx.lineTo(tx + 20, ty + 32);
          ctx.lineTo(tx + 8, ty + 20);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // Draw player tank
    this.drawTank(
      ctx,
      this.playerX,
      this.playerY,
      this.playerDx,
      this.playerDy,
      '#FFB000',
      '#FDE68A',
    );

    // Draw enemy tanks
    for (const e of this.enemies) {
      const body =
        e.hitFlash > 0
          ? '#FFFFFF'
          : e.kind === 'heavy'
            ? '#F4F4F0'
            : e.kind === 'armored'
              ? '#D4D4D8'
              : e.kind === 'scout'
                ? '#FCD34D'
                : '#A1A1AA';
      const inner = e.kind === 'heavy' ? '#FFB000' : '#27272A';
      this.drawTank(ctx, e.x, e.y, e.dx, e.dy, body, inner);
    }

    // Draw shells
    for (const s of this.shells) {
      ctx.fillStyle = s.fromPlayer ? '#FFB000' : '#FFFFFF';
      ctx.fillRect(s.x - 3, ARCADE_PLAYFIELD_Y + s.y - 3, 6, 6);
    }

    ctx.restore();

    const left = Math.max(0, this.stage.quota - this.destroyedCount);
    this.shell.renderHud(ctx, `LEFT ${String(left).padStart(2, '0')} · ${this.stage.name}`);
    this.shell.renderOverlay(ctx, this.blinkPhase);
  }
}
