import {
  ARCADE_PLAYFIELD_HEIGHT,
  ARCADE_PLAYFIELD_WIDTH,
  ARCADE_PLAYFIELD_Y,
  ArcadeShell,
} from '../../ArcadeShell';
import type { AudioSynth } from '../../AudioSynth';
import type { DiskApp } from '../../ScreenBridge';

export interface SuperTonioStageConfig {
  level: number;
  name: string;
  skyTop: string;
  skyBottom: string;
  groundColor: string;
  groundTop: string;
  brickColor: string;
  enemySpeed: number;
  lengthCols: number;
  map: readonly string[];
}

export const SUPER_TONIO_TILE_SIZE = 32;
export const SUPER_TONIO_JUMP_VELOCITY = 565;
export const SUPER_TONIO_GRAVITY = 1220;
/** Theoretical vertical jump apex in pixels (~130.8px = 4.09 tiles — comfortably clears 2-tile pipes & 3-tile ledges) */
export const SUPER_TONIO_MAX_JUMP_PX =
  (SUPER_TONIO_JUMP_VELOCITY * SUPER_TONIO_JUMP_VELOCITY) /
  (2 * SUPER_TONIO_GRAVITY);

const TILE = SUPER_TONIO_TILE_SIZE;
const PLAY_ROWS = 13; // 13 * 32 = 416px (fits cleanly inside 440px playfield)
const WORLD_TOP_Y = ARCADE_PLAYFIELD_Y + (ARCADE_PLAYFIELD_HEIGHT - PLAY_ROWS * TILE);

// Map legend:
// '.' = empty, '#' = ground, 'B' = brick, '?' = coin block, 'C' = coffee boost block,
// 'o' = floating coin, 'P' = pipe top-left, 'p' = pipe top-right, '[' = pipe body-left, ']' = pipe body-right,
// 'E' = patrolling bug enemy, 'F' = flagpole column, 'S' = spawn
// Reachability invariant: ground is row 11; pipes sit on rows 9..10 (2 tiles = 64px);
// lower brick tiers sit on row 8 (3 tiles above ground = 96px); upper bonus tiers sit on row 5 (3 tiles above row 8 = 96px).
const STAGE_1_MAP: readonly string[] = [
  '....................................................................................',
  '....................................................................................',
  '....................................................................................',
  '....................................................................................',
  '...................o.o.o.........................o.o.o..............................',
  '..................BBBBBB........................BBBBBB..............................',
  '..........................................................................F.........',
  '.......o.o.....................o.o.o.......................o.o.o..........F.........',
  '......?B?B....................B?C?B..........B?B..........BBBBBB..........F.........',
  '........................Pp...........Pp...................................F.........',
  '...............E........[].....E.....[]....E..........E..............E....F.........',
  '########################################..#####################..###################',
  '########################################..#####################..###################',
];

const STAGE_2_MAP: readonly string[] = [
  '............................................................................................',
  '............................................................................................',
  '............................................................................................',
  '............................................................................................',
  '.........................o.o.o........................o.o.o.................................',
  '........................BBBBBB.......................B?B?B..................................',
  '....................................................................................F.......',
  '.....o.o...........o.o...................o.o.o.....................o.o.o............F.......',
  '....BBBB..........B?C?B.................BBBBBB...........B?B......BBBBBB.....B?B....F.......',
  '..............................Pp.................................Pp.................F.......',
  '............E.............E...[]...........E......E..............[]......E..........F.......',
  '########################..###################...#################...########################',
  '########################..###################...#################...########################',
];

const STAGE_3_MAP: readonly string[] = [
  '................................................................................................',
  '................................................................................................',
  '................................................................................................',
  '................................................................................................',
  '.....................o.o.o...........................................o.o.o......................',
  '....................BBBBBB..........................................BBBBBB......................',
  '.........................................................................................F......',
  '....o.o........o.o.o...................o.o......................o.o.............o.o......F......',
  '...BBBB.......B?C?B...................BBBB...........B?C?B.....BBBB............BBBB......F......',
  '..........................Pp...........................................Pp................F......',
  '...........E..............[]....E............E.............E...........[]....E...........F......',
  '###################..###################...####################...##############################',
  '###################..###################...####################...##############################',
];

const STAGE_DEFS: readonly Omit<SuperTonioStageConfig, 'level' | 'lengthCols'>[] = [
  {
    name: '1-1 STUDIO HILLS',
    skyTop: '#162436',
    skyBottom: '#2A4460',
    groundColor: '#4A3628',
    groundTop: '#3A8B56',
    brickColor: '#A85834',
    enemySpeed: 64,
    map: STAGE_1_MAP,
  },
  {
    name: '1-2 ROOFTOP RUN',
    skyTop: '#1C1B2E',
    skyBottom: '#353152',
    groundColor: '#3B3B45',
    groundTop: '#64748B',
    brickColor: '#8B5A3C',
    enemySpeed: 82,
    map: STAGE_2_MAP,
  },
  {
    name: '1-3 CAFFEINE CASTLE',
    skyTop: '#111218',
    skyBottom: '#24222D',
    groundColor: '#2E2B36',
    groundTop: '#D97706',
    brickColor: '#7C3E2A',
    enemySpeed: 98,
    map: STAGE_3_MAP,
  },
];

export function getSuperTonioStageConfig(level: number): SuperTonioStageConfig {
  const safeLevel = Math.max(1, Math.floor(level));
  const idx = (safeLevel - 1) % STAGE_DEFS.length;
  const loop = Math.floor((safeLevel - 1) / STAGE_DEFS.length);
  const base = STAGE_DEFS[idx];
  return {
    level: safeLevel,
    name: loop > 0 ? `${base.name} +${loop}` : base.name,
    skyTop: base.skyTop,
    skyBottom: base.skyBottom,
    groundColor: base.groundColor,
    groundTop: base.groundTop,
    brickColor: base.brickColor,
    enemySpeed: base.enemySpeed + loop * 18,
    lengthCols: base.map[0].length,
    map: base.map,
  };
}

interface EnemyEntity {
  x: number;
  y: number;
  vx: number;
  w: number;
  h: number;
  alive: boolean;
  squishTimer: number;
}

interface FloatingPop {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
}

interface CoffeePickup {
  x: number;
  y: number;
  vx: number;
  vy: number;
  active: boolean;
}

export class SuperTonioGame implements DiskApp {
  public readonly id = 'super-tonio';
  public readonly phosphorTint = '#FFE4B8';

  private audio!: AudioSynth;
  private shell = new ArcadeShell({
    gameId: 'super-tonio',
    title: 'SUPER TONIO',
    controlHint: 'ARROWS / WASD MOVE · SPACE JUMP · STOMP BUGS',
    accent: '#F5B041',
    initialLives: 3,
  });

  private stage: SuperTonioStageConfig = getSuperTonioStageConfig(1);
  private grid: string[][] = [];
  private enemies: EnemyEntity[] = [];
  private pops: FloatingPop[] = [];
  private pickups: CoffeePickup[] = [];
  private flagCol = 74;

  // Player (Tonio) state
  private px = 72;
  private py = 260;
  private vx = 0;
  private vy = 0;
  private facing: 1 | -1 = 1;
  private onGround = false;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private boosted = false;
  private invulnTimer = 0;
  private runFrame = 0;
  private coins = 0;

  // Camera & input state
  private cameraX = 0;
  private blinkPhase = 0;
  private keys = new Set<string>();
  private cachedSkyCtx: CanvasRenderingContext2D | null = null;
  private cachedSkyKey = '';
  private cachedSkyGrad: CanvasGradient | null = null;

  public init(_ctx: CanvasRenderingContext2D, audio: AudioSynth): void {
    this.audio = audio;
    this.shell.phase = 'TITLE';
    this.keys.clear();
    this.loadStage(1);
  }

  private loadStage(level: number): void {
    this.stage = getSuperTonioStageConfig(level);
    this.grid = this.stage.map.map((row) => row.split(''));
    this.enemies = [];
    this.pops = [];
    this.pickups = [];
    this.flagCol = this.stage.lengthCols - 8;

    for (let r = 0; r < this.grid.length; r++) {
      for (let c = 0; c < this.grid[r].length; c++) {
        const ch = this.grid[r][c];
        if (ch === 'E') {
          this.enemies.push({
            x: c * TILE + 3,
            y: r * TILE + 6,
            vx: -this.stage.enemySpeed,
            w: 26,
            h: 26,
            alive: true,
            squishTimer: 0,
          });
          this.grid[r][c] = '.';
        } else if (ch === 'F') {
          this.flagCol = c;
        }
      }
    }

    this.resetPlayerPosition();
  }

  private resetPlayerPosition(): void {
    this.px = TILE * 2;
    this.py = TILE * 8;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.onGround = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.invulnTimer = 1.0;
    this.cameraX = 0;
  }

  private startNewRun(): void {
    this.coins = 0;
    this.boosted = false;
    this.shell.resetRun(3);
    this.loadStage(1);
    this.audio.playPowerUp();
  }

  public setPaused(paused: boolean): void {
    this.shell.setPaused(paused);
  }

  public onPointer(type: 'down' | 'move' | 'up', x: number, _y: number): void {
    if (type !== 'down') return;
    if (this.shell.phase === 'TITLE' || this.shell.phase === 'GAME_OVER') {
      this.startNewRun();
      return;
    }
    if (this.shell.phase === 'PLAYING') {
      // Quick click jump on CRT
      this.jumpBufferTimer = 0.14;
      if (x < ARCADE_PLAYFIELD_WIDTH * 0.3) {
        this.vx = -150;
        this.facing = -1;
      } else if (x > ARCADE_PLAYFIELD_WIDTH * 0.7) {
        this.vx = 180;
        this.facing = 1;
      }
    }
  }

  public onKey(type: 'down' | 'up', code: string): void {
    if (type === 'down') {
      const wasDown = this.keys.has(code);
      this.keys.add(code);

      if (
        (code === 'Space' || code === 'Enter' || code === 'ArrowUp' || code === 'KeyW') &&
        (this.shell.phase === 'TITLE' || this.shell.phase === 'GAME_OVER')
      ) {
        this.startNewRun();
        return;
      }

      if (
        !wasDown &&
        this.shell.phase === 'PLAYING' &&
        (code === 'Space' || code === 'ArrowUp' || code === 'KeyW')
      ) {
        this.jumpBufferTimer = 0.16;
      }
    } else {
      this.keys.delete(code);
      // Gentle variable jump height cut when player releases jump key early
      if (
        (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') &&
        this.vy < -250
      ) {
        this.vy *= 0.68;
      }
    }
  }

  private isSolidTile(col: number, row: number): boolean {
    if (col < 0) return true;
    if (row < 0) return false;
    if (row >= PLAY_ROWS) return false;
    if (col >= this.stage.lengthCols) return true;
    const ch = this.grid[row][col];
    return (
      ch === '#' ||
      ch === 'B' ||
      ch === '?' ||
      ch === 'C' ||
      ch === 'U' ||
      ch === 'P' ||
      ch === 'p' ||
      ch === '[' ||
      ch === ']'
    );
  }

  private spawnPop(x: number, y: number, text: string, color = '#FDE047'): void {
    this.pops.push({ x, y, vy: -52, text, color, life: 0.75 });
  }

  private hitBlockFromBelow(col: number, row: number): void {
    if (row < 0 || row >= PLAY_ROWS || col < 0 || col >= this.stage.lengthCols) {
      return;
    }
    const ch = this.grid[row][col];
    const bx = col * TILE + TILE / 2;
    const by = row * TILE;

    if (ch === '?') {
      this.grid[row][col] = 'U';
      this.coins += 1;
      this.shell.addScore(100);
      this.audio.playBlip(880, 0.07);
      this.spawnPop(bx, by - 6, '+100', '#FDE047');
    } else if (ch === 'C') {
      this.grid[row][col] = 'U';
      this.audio.playPowerUp();
      this.pickups.push({
        x: col * TILE + 6,
        y: (row - 1) * TILE + 4,
        vx: 78,
        vy: -130,
        active: true,
      });
      this.spawnPop(bx, by - 8, 'BREW!', '#F5B041');
    } else if (ch === 'B') {
      if (this.boosted) {
        this.grid[row][col] = '.';
        this.shell.addScore(50);
        this.audio.playExplosion();
        this.spawnPop(bx, by, '+50', '#E4E4E7');
      } else {
        this.audio.playTick();
      }
    }
  }

  private damagePlayer(): void {
    if (this.invulnTimer > 0) return;
    if (this.boosted) {
      this.boosted = false;
      this.invulnTimer = 1.6;
      this.vy = -240;
      this.audio.playLaser();
      this.spawnPop(this.px + 12, this.py - 8, 'OUCH!', '#FCA5A5');
      return;
    }
    this.loseLife();
  }

  private loseLife(): void {
    this.audio.playExplosion();
    this.shell.lives -= 1;
    this.boosted = false;
    if (this.shell.lives <= 0) {
      this.audio.playGameOver();
      this.shell.triggerGameOver();
    } else {
      this.resetPlayerPosition();
    }
  }

  public update(dt: number): void {
    this.blinkPhase += dt;

    // Gentle camera pan on TITLE so CRT looks alive immediately on page load
    if (this.shell.phase === 'TITLE') {
      this.runFrame += dt * 4;
      return;
    }

    if (
      this.shell.tickLevelBanner(dt, () => {
        this.loadStage(this.shell.level);
      })
    ) {
      return;
    }

    if (this.shell.phase !== 'PLAYING') return;

    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    }

    const pw = 22;
    const ph = this.boosted ? 36 : 30;
    const maxSpeed = this.boosted ? 246 : 220;
    const accel = this.onGround ? 1420 : 980;
    const friction = this.onGround ? 1280 : 220;

    const moveLeft = this.keys.has('ArrowLeft') || this.keys.has('KeyA');
    const moveRight = this.keys.has('ArrowRight') || this.keys.has('KeyD');

    if (moveLeft && !moveRight) {
      this.vx = Math.max(-maxSpeed, this.vx - accel * dt);
      this.facing = -1;
    } else if (moveRight && !moveLeft) {
      this.vx = Math.min(maxSpeed, this.vx + accel * dt);
      this.facing = 1;
    } else {
      if (Math.abs(this.vx) <= friction * dt) {
        this.vx = 0;
      } else {
        this.vx -= Math.sign(this.vx) * friction * dt;
      }
    }

    if (this.onGround) {
      this.coyoteTimer = 0.13;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.vy = this.boosted
        ? -(SUPER_TONIO_JUMP_VELOCITY + 25)
        : -SUPER_TONIO_JUMP_VELOCITY;
      this.onGround = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.audio.playBlip(540, 0.08);
    }

    // Gravity calibrated for a responsive 4.1-tile Mario-style arc
    this.vy = Math.min(640, this.vy + SUPER_TONIO_GRAVITY * dt);

    // Horizontal move + tile collision
    this.px += this.vx * dt;
    if (this.px < 0) {
      this.px = 0;
      this.vx = 0;
    }
    const maxWorldX = this.stage.lengthCols * TILE - pw;
    if (this.px > maxWorldX) {
      this.px = maxWorldX;
      this.vx = 0;
    }

    const topRowH = Math.floor((this.py + 2) / TILE);
    const botRowH = Math.floor((this.py + ph - 2) / TILE);
    if (this.vx > 0) {
      const rightCol = Math.floor((this.px + pw) / TILE);
      for (let r = topRowH; r <= botRowH; r++) {
        if (this.isSolidTile(rightCol, r)) {
          this.px = rightCol * TILE - pw - 0.01;
          this.vx = 0;
          break;
        }
      }
    } else if (this.vx < 0) {
      const leftCol = Math.floor(this.px / TILE);
      for (let r = topRowH; r <= botRowH; r++) {
        if (this.isSolidTile(leftCol, r)) {
          this.px = (leftCol + 1) * TILE + 0.01;
          this.vx = 0;
          break;
        }
      }
    }

    // Vertical move + tile collision
    this.py += this.vy * dt;
    this.onGround = false;
    const leftColV = Math.floor((this.px + 2) / TILE);
    const rightColV = Math.floor((this.px + pw - 2) / TILE);

    if (this.vy >= 0) {
      const botRow = Math.floor((this.py + ph) / TILE);
      for (let c = leftColV; c <= rightColV; c++) {
        if (this.isSolidTile(c, botRow)) {
          this.py = botRow * TILE - ph;
          this.vy = 0;
          this.onGround = true;
          break;
        }
      }
    } else {
      const topRow = Math.floor(this.py / TILE);
      for (let c = leftColV; c <= rightColV; c++) {
        if (this.isSolidTile(c, topRow)) {
          this.py = (topRow + 1) * TILE + 0.01;
          this.vy = 0;
          this.hitBlockFromBelow(c, topRow);
          break;
        }
      }
    }

    // Walk animation cadence
    if (this.onGround && Math.abs(this.vx) > 16) {
      this.runFrame += dt * (Math.abs(this.vx) / 22);
    }

    // Collect floating coins
    const centerCol = Math.floor((this.px + pw / 2) / TILE);
    const centerRow = Math.floor((this.py + ph / 2) / TILE);
    for (let r = Math.max(0, centerRow - 1); r <= Math.min(PLAY_ROWS - 1, centerRow + 1); r++) {
      for (
        let c = Math.max(0, centerCol - 1);
        c <= Math.min(this.stage.lengthCols - 1, centerCol + 1);
        c++
      ) {
        if (this.grid[r][c] === 'o') {
          const cx = c * TILE + TILE / 2;
          const cy = r * TILE + TILE / 2;
          if (
            cx >= this.px - 4 &&
            cx <= this.px + pw + 4 &&
            cy >= this.py - 4 &&
            cy <= this.py + ph + 4
          ) {
            this.grid[r][c] = '.';
            this.coins += 1;
            this.shell.addScore(50);
            this.audio.playBlip(940, 0.05);
          }
        }
      }
    }

    // Coffee boost pickups
    for (const item of this.pickups) {
      if (!item.active) continue;
      item.vy = Math.min(480, item.vy + 900 * dt);
      item.x += item.vx * dt;
      const sideCol = Math.floor((item.vx > 0 ? item.x + 20 : item.x) / TILE);
      const midRow = Math.floor((item.y + 10) / TILE);
      if (this.isSolidTile(sideCol, midRow)) {
        item.vx = -item.vx;
      }
      item.y += item.vy * dt;
      const footRow = Math.floor((item.y + 20) / TILE);
      const midCol = Math.floor((item.x + 10) / TILE);
      if (item.vy >= 0 && this.isSolidTile(midCol, footRow)) {
        item.y = footRow * TILE - 20;
        item.vy = 0;
      }
      if (
        this.px < item.x + 20 &&
        this.px + pw > item.x &&
        this.py < item.y + 20 &&
        this.py + ph > item.y
      ) {
        item.active = false;
        this.boosted = true;
        this.shell.addScore(250);
        this.audio.playPowerUp();
        this.spawnPop(this.px + 10, this.py - 10, 'CAFFEINATED!', '#F5B041');
      }
    }

    // Enemies update & stomp/damage check
    for (const enemy of this.enemies) {
      if (!enemy.alive) {
        if (enemy.squishTimer > 0) enemy.squishTimer -= dt;
        continue;
      }
      // Only activate enemies near camera viewport
      if (enemy.x > this.cameraX + ARCADE_PLAYFIELD_WIDTH + 96) continue;

      enemy.x += enemy.vx * dt;
      const leadCol = Math.floor((enemy.vx > 0 ? enemy.x + enemy.w : enemy.x) / TILE);
      const bodyRow = Math.floor((enemy.y + enemy.h * 0.5) / TILE);
      const belowRow = Math.floor((enemy.y + enemy.h + 2) / TILE);
      if (this.isSolidTile(leadCol, bodyRow) || !this.isSolidTile(leadCol, belowRow)) {
        enemy.vx = -enemy.vx;
        enemy.x += enemy.vx * dt * 2;
      }

      // AABB collision with Tonio
      if (
        this.px + 2 < enemy.x + enemy.w &&
        this.px + pw - 2 > enemy.x &&
        this.py + 2 < enemy.y + enemy.h &&
        this.py + ph > enemy.y
      ) {
        const isStomp = this.vy > 30 && this.py + ph - this.vy * dt <= enemy.y + 12;
        if (isStomp) {
          enemy.alive = false;
          enemy.squishTimer = 0.45;
          this.vy = -340;
          this.shell.addScore(150);
          this.audio.playBlip(740, 0.08);
          this.spawnPop(enemy.x + 12, enemy.y - 6, '+150', '#86EFAC');
        } else {
          this.damagePlayer();
          return;
        }
      }
    }

    // Pit fall check
    if (this.py > PLAY_ROWS * TILE + 40) {
      this.loseLife();
      return;
    }

    // Flagpole stage clear check
    if (this.px + pw >= this.flagCol * TILE + 8) {
      const nextLevel = this.shell.level + 1;
      const nextCfg = getSuperTonioStageConfig(nextLevel);
      this.shell.addScore(500);
      this.audio.playLevelClear();
      this.shell.triggerLevelClear(
        nextLevel,
        `STAGE ${nextCfg.name}`,
        `COINS ${this.coins} · SPEED UP`,
      );
      return;
    }

    // Floating popups
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const pop = this.pops[i];
      pop.y += pop.vy * dt;
      pop.life -= dt;
      if (pop.life <= 0) this.pops.splice(i, 1);
    }

    // Smooth camera follow clamped to stage bounds
    const maxCamX = Math.max(0, this.stage.lengthCols * TILE - ARCADE_PLAYFIELD_WIDTH);
    const desiredCam = Math.max(0, Math.min(maxCamX, this.px - ARCADE_PLAYFIELD_WIDTH * 0.36));
    this.cameraX += (desiredCam - this.cameraX) * Math.min(1, dt * 8);
  }

  private drawTonioSprite(
    ctx: CanvasRenderingContext2D,
    screenX: number,
    screenY: number,
  ): void {
    // Blink during invulnerability
    if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 16) % 2 === 0) {
      return;
    }

    const scale = this.boosted ? 1.16 : 1.0;
    const w = 22;
    const h = this.boosted ? 36 : 30;
    const stride = !this.onGround ? 2 : Math.abs(this.vx) > 15 ? Math.floor(this.runFrame) % 2 : 0;

    ctx.save();
    ctx.translate(Math.round(screenX + w / 2), Math.round(screenY + h));
    ctx.scale(this.facing * scale, scale);

    // Subtle golden caffeine aura when boosted
    if (this.boosted) {
      ctx.fillStyle = 'rgba(245, 176, 65, 0.24)';
      ctx.fillRect(-13, -33, 26, 33);
    }

    // Legs & white sneakers (dark charcoal jeans + crisp shoes)
    ctx.fillStyle = '#1E1E24';
    if (stride === 2) {
      // Mid-air jump stance
      ctx.fillRect(-7, -8, 5, 5);
      ctx.fillRect(2, -10, 5, 6);
      ctx.fillStyle = '#F4F4F0';
      ctx.fillRect(-8, -4, 6, 3);
      ctx.fillRect(2, -5, 6, 3);
    } else if (stride === 1) {
      ctx.fillRect(-7, -7, 5, 5);
      ctx.fillRect(2, -8, 5, 6);
      ctx.fillStyle = '#F4F4F0';
      ctx.fillRect(-8, -3, 6, 3);
      ctx.fillRect(2, -3, 7, 3);
    } else {
      ctx.fillRect(-6, -8, 5, 6);
      ctx.fillRect(1, -8, 5, 6);
      ctx.fillStyle = '#F4F4F0';
      ctx.fillRect(-6, -3, 6, 3);
      ctx.fillRect(1, -3, 6, 3);
    }

    // Gray t-shirt torso (inspired by Anton's bio avatar!)
    ctx.fillStyle = '#6D7076';
    ctx.fillRect(-7, -17, 14, 10);
    // Cyan shirt print accent
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(1, -14, 4, 2);
    // Sleeves & tan arms
    ctx.fillStyle = '#D88B57';
    ctx.fillRect(-9, -15, 2, 6);
    ctx.fillRect(7, -15, 2, 6);

    // Signature black/white school lanyard & hanging green/white ID card
    ctx.fillStyle = '#141418';
    ctx.fillRect(-3, -17, 2, 5);
    ctx.fillRect(1, -17, 2, 5);
    ctx.fillStyle = '#FAFAFA';
    ctx.fillRect(-2, -16, 1, 3);
    ctx.fillRect(2, -16, 1, 3);
    const idSway = stride === 1 ? -1 : stride === 2 ? -2 : 0;
    ctx.fillStyle = '#18181B';
    ctx.fillRect(-2 + idSway, -12, 4, 5);
    ctx.fillStyle = '#BEF264';
    ctx.fillRect(-1 + idSway, -11, 2, 3);

    // Head — warm tan face
    ctx.fillStyle = '#D88B57';
    ctx.fillRect(-7, -27, 14, 11);
    // Ear + tiny silver cross stud sparkle
    ctx.fillStyle = '#C07444';
    ctx.fillRect(-8, -23, 2, 3);
    ctx.fillStyle = '#F4F4F5';
    ctx.fillRect(-8, -21, 1, 1);

    // Expressive eyes, thick eyebrows & signature under-eye reddish accents
    ctx.fillStyle = '#111114';
    ctx.fillRect(-3, -25, 4, 1); // left brow
    ctx.fillRect(2, -25, 4, 1); // right brow
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-2, -23, 3, 2);
    ctx.fillRect(3, -23, 3, 2);
    ctx.fillStyle = '#0B0B0E';
    ctx.fillRect(-1, -23, 2, 2);
    ctx.fillRect(4, -23, 2, 2);
    // Under-eye reddish blush marks from avatar
    ctx.fillStyle = '#B84A42';
    ctx.fillRect(-2, -21, 2, 1);
    ctx.fillRect(3, -21, 2, 1);
    // Nose & cool deadpan mouth
    ctx.fillStyle = '#18181B';
    ctx.fillRect(1, -19, 3, 1);

    // Spiky jet-black low-poly hair with pointed bangs
    ctx.fillStyle = '#101014';
    ctx.fillRect(-8, -31, 16, 5);
    ctx.fillRect(-9, -29, 2, 6); // back hair side
    ctx.fillRect(-6, -33, 4, 2); // spike 1
    ctx.fillRect(-1, -34, 4, 3); // top spike
    ctx.fillRect(4, -32, 3, 2); // front spike
    // Pointed bangs over forehead
    ctx.fillRect(-5, -26, 3, 2);
    ctx.fillRect(0, -26, 2, 2);
    ctx.fillRect(4, -26, 3, 2);

    ctx.restore();
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();

    // Sky backdrop gradient (cached per stage/context to avoid 60fps gradient allocations)
    const skyKey = `${this.stage.skyTop}|${this.stage.skyBottom}`;
    if (
      !this.cachedSkyGrad ||
      this.cachedSkyCtx !== ctx ||
      this.cachedSkyKey !== skyKey
    ) {
      const grad = ctx.createLinearGradient(
        0,
        ARCADE_PLAYFIELD_Y,
        0,
        ARCADE_PLAYFIELD_Y + ARCADE_PLAYFIELD_HEIGHT,
      );
      grad.addColorStop(0, this.stage.skyTop);
      grad.addColorStop(1, this.stage.skyBottom);
      this.cachedSkyCtx = ctx;
      this.cachedSkyKey = skyKey;
      this.cachedSkyGrad = grad;
    }
    ctx.fillStyle = this.cachedSkyGrad;
    ctx.fillRect(
      0,
      ARCADE_PLAYFIELD_Y,
      ARCADE_PLAYFIELD_WIDTH,
      ARCADE_PLAYFIELD_HEIGHT,
    );

    // Parallax retro clouds & distant pixel hills
    ctx.fillStyle = 'rgba(244, 244, 240, 0.14)';
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 190 - this.cameraX * 0.25) % (ARCADE_PLAYFIELD_WIDTH + 140) + (ARCADE_PLAYFIELD_WIDTH + 140)) % (ARCADE_PLAYFIELD_WIDTH + 140) - 70;
      const cy = ARCADE_PLAYFIELD_Y + 42 + (i % 3) * 32;
      ctx.fillRect(cx, cy, 44, 12);
      ctx.fillRect(cx + 10, cy - 8, 24, 10);
    }

    ctx.fillStyle = 'rgba(15, 23, 34, 0.35)';
    for (let i = 0; i < 5; i++) {
      const hx = ((i * 220 - this.cameraX * 0.4) % (ARCADE_PLAYFIELD_WIDTH + 220) + (ARCADE_PLAYFIELD_WIDTH + 220)) % (ARCADE_PLAYFIELD_WIDTH + 220) - 110;
      const hy = WORLD_TOP_Y + 11 * TILE;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + 65, hy - 58 - (i % 2) * 20);
      ctx.lineTo(hx + 130, hy);
      ctx.closePath();
      ctx.fill();
    }

    // Visible tile window
    const startCol = Math.max(0, Math.floor(this.cameraX / TILE) - 1);
    const endCol = Math.min(
      this.stage.lengthCols - 1,
      Math.ceil((this.cameraX + ARCADE_PLAYFIELD_WIDTH) / TILE) + 1,
    );

    for (let r = 0; r < PLAY_ROWS; r++) {
      for (let c = startCol; c <= endCol; c++) {
        const ch = this.grid[r][c];
        if (ch === '.') continue;
        const sx = Math.round(c * TILE - this.cameraX);
        const sy = Math.round(WORLD_TOP_Y + r * TILE);

        if (ch === '#') {
          ctx.fillStyle = this.stage.groundColor;
          ctx.fillRect(sx, sy, TILE, TILE);
          if (r === 11) {
            ctx.fillStyle = this.stage.groundTop;
            ctx.fillRect(sx, sy, TILE, 7);
          }
          ctx.strokeStyle = 'rgba(0,0,0,0.22)';
          ctx.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
        } else if (ch === 'B') {
          ctx.fillStyle = this.stage.brickColor;
          ctx.fillRect(sx, sy, TILE, TILE);
          ctx.fillStyle = 'rgba(255,255,255,0.16)';
          ctx.fillRect(sx + 2, sy + 2, TILE - 4, 3);
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.fillRect(sx, sy + 15, TILE, 2);
          ctx.fillRect(sx + 15, sy, 2, 15);
          ctx.fillRect(sx + 7, sy + 17, 2, 15);
          ctx.fillRect(sx + 23, sy + 17, 2, 15);
        } else if (ch === '?' || ch === 'C') {
          const pulse = Math.floor(this.blinkPhase * 4) % 2 === 0;
          ctx.fillStyle = ch === 'C' ? '#D97706' : pulse ? '#F5B041' : '#E59A2B';
          ctx.fillRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
          ctx.strokeStyle = '#451A03';
          ctx.lineWidth = 2;
          ctx.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
          ctx.fillStyle = '#FFFBEB';
          ctx.font = 'bold 18px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ch === 'C' ? '★' : '?', sx + TILE / 2, sy + TILE / 2 + 1);
        } else if (ch === 'U') {
          ctx.fillStyle = '#52525B';
          ctx.fillRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
          ctx.strokeStyle = '#27272A';
          ctx.strokeRect(sx + 1.5, sy + 1.5, TILE - 3, TILE - 3);
        } else if (ch === 'P' || ch === 'p' || ch === '[' || ch === ']') {
          const isTop = ch === 'P' || ch === 'p';
          const isLeft = ch === 'P' || ch === '[';
          ctx.fillStyle = '#2E9E5B';
          ctx.fillRect(
            isTop ? sx - (isLeft ? 3 : 0) : sx,
            sy,
            isTop ? TILE + 3 : TILE,
            TILE,
          );
          ctx.fillStyle = isLeft ? '#5AD387' : '#1E6E3E';
          ctx.fillRect(sx + (isLeft ? 5 : 18), sy, 8, TILE);
          ctx.strokeStyle = '#113A22';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
        } else if (ch === 'o') {
          const coinW = Math.floor(this.blinkPhase * 5) % 2 === 0 ? 12 : 6;
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(sx + (TILE - coinW) / 2, sy + 8, coinW, 16);
          ctx.fillStyle = '#FEF08A';
          ctx.fillRect(sx + (TILE - coinW) / 2 + 2, sy + 10, Math.max(2, coinW - 4), 12);
        } else if (ch === 'F') {
          ctx.fillStyle = '#E4E4E7';
          ctx.fillRect(sx + 14, sy, 4, TILE);
          if (r === 6) {
            // Top finial + studio flag banner
            ctx.fillStyle = '#F5B041';
            ctx.fillRect(sx + 11, sy - 4, 10, 8);
            ctx.fillStyle = '#F4F4F0';
            ctx.fillRect(sx - 18, sy + 4, 32, 18);
            ctx.fillStyle = '#09090B';
            ctx.font = 'bold 10px ui-monospace, monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('AV', sx - 2, sy + 13);
          }
        }
      }
    }

    // Coffee boost pickups
    for (const item of this.pickups) {
      if (!item.active) continue;
      const sx = Math.round(item.x - this.cameraX);
      const sy = Math.round(WORLD_TOP_Y + item.y);
      ctx.fillStyle = '#F4F4F0';
      ctx.fillRect(sx + 2, sy + 4, 16, 15);
      ctx.fillStyle = '#78350F';
      ctx.fillRect(sx + 4, sy + 8, 12, 6);
      ctx.fillStyle = '#D97706';
      ctx.fillRect(sx + 1, sy + 2, 18, 3);
    }

    // Patrolling Bug Enemies
    for (const enemy of this.enemies) {
      const sx = Math.round(enemy.x - this.cameraX);
      const sy = Math.round(WORLD_TOP_Y + enemy.y);
      if (sx < -40 || sx > ARCADE_PLAYFIELD_WIDTH + 40) continue;

      if (!enemy.alive) {
        if (enemy.squishTimer > 0) {
          ctx.fillStyle = '#92400E';
          ctx.fillRect(sx, sy + 18, enemy.w, 8);
        }
        continue;
      }

      const step = Math.floor(this.blinkPhase * 6) % 2;
      // Mushroom/bug dome
      ctx.fillStyle = '#9A3412';
      ctx.fillRect(sx + 2, sy + 2, 22, 14);
      ctx.fillRect(sx + 5, sy, 16, 4);
      // Eyes
      ctx.fillStyle = '#FAFAFA';
      ctx.fillRect(sx + 6, sy + 7, 4, 5);
      ctx.fillRect(sx + 16, sy + 7, 4, 5);
      ctx.fillStyle = '#09090B';
      ctx.fillRect(sx + 7, sy + 9, 2, 3);
      ctx.fillRect(sx + 17, sy + 9, 2, 3);
      // Feet
      ctx.fillStyle = '#27272A';
      ctx.fillRect(sx + (step ? 2 : 5), sy + 18, 8, 8);
      ctx.fillRect(sx + (step ? 15 : 13), sy + 18, 8, 8);
    }

    // Draw Tonio
    this.drawTonioSprite(
      ctx,
      this.px - this.cameraX,
      WORLD_TOP_Y + this.py,
    );

    // Floating score popups
    ctx.font = 'bold 11px ui-monospace, monospace';
    ctx.textAlign = 'center';
    for (const pop of this.pops) {
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x - this.cameraX, WORLD_TOP_Y + pop.y);
    }

    ctx.restore();

    this.shell.renderHud(
      ctx,
      `${this.stage.name.slice(0, 12)} · ${this.coins}C`,
    );
    this.shell.renderOverlay(ctx, this.blinkPhase);
  }
}
