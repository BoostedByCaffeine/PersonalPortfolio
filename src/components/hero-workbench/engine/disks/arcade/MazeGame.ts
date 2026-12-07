import {
  ARCADE_PLAYFIELD_HEIGHT,
  ARCADE_PLAYFIELD_WIDTH,
  ARCADE_PLAYFIELD_Y,
  ArcadeShell,
} from '../../ArcadeShell';
import type { AudioSynth } from '../../AudioSynth';
import type { DiskApp } from '../../ScreenBridge';

export const MAZE_COLS = 19;
export const MAZE_ROWS = 15;
export const MAZE_TILE = 28;
const MAZE_OFFSET_X = Math.floor((ARCADE_PLAYFIELD_WIDTH - MAZE_COLS * MAZE_TILE) / 2);
const MAZE_OFFSET_Y =
  ARCADE_PLAYFIELD_Y +
  Math.floor((ARCADE_PLAYFIELD_HEIGHT - MAZE_ROWS * MAZE_TILE) / 2);

// '#' = Wall, '.' = Pellet, 'O' = Power Pellet, ' ' = Empty / Ghost House
// All 3 maps include clean loop routes & side wrap tunnels with zero unavoidable dead-end traps.
const MAZE_MAPS: readonly string[][] = [
  // Layout 0: SECTOR 01 — Classic open loop maze with side wrap-around tunnel
  [
    '###################',
    '#O.......#.......O#',
    '#.##.###.#.###.##.#',
    '#.................#',
    '#.##.#.#####.#.##.#',
    '#....#...#...#....#',
    '####.### # ###.####',
    ' ....#       #.... ',
    '####.# ##### #.####',
    '#.................#',
    '#.##.###.#.###.##.#',
    '#........ ........#',
    '#.##.#.#####.#.##.#',
    '#O...#.......#...O#',
    '###################',
  ],
  // Layout 1: SECTOR 02 — Central corridors + side wrap-around tunnel
  [
    '###################',
    '#O...#.......#...O#',
    '#.##.#.#####.#.##.#',
    '#.................#',
    '####.#.##.##.#.####',
    '#....#...#...#....#',
    '####.### # ###.####',
    ' ....#       #.... ',
    '####.# ##### #.####',
    '#....#.......#....#',
    '#.##.###.#.###.##.#',
    '#........ ........#',
    '#.##.###.#.###.##.#',
    '#O.......#.......O#',
    '###################',
  ],
  // Layout 2: SECTOR 03 — Multi-chamber grid with dual side wrap tunnels
  [
    '###################',
    '#O.......#.......O#',
    '#.###.##.#.##.###.#',
    ' .....#.....#..... ',
    '#.###.#.###.#.###.#',
    '#.....#..#..#.....#',
    '####.### # ###.####',
    '#....#       #....#',
    '####.# ##### #.####',
    '#....#.......#....#',
    '#.###.#######.###.#',
    ' ........ ........ ',
    '#.###.##.#.##.###.#',
    '#O.......#.......O#',
    '###################',
  ],
];

type GhostRole = 'chaser' | 'ambusher' | 'flanker' | 'wanderer';

interface GhostEntity {
  role: GhostRole;
  x: number;
  y: number;
  dirX: number;
  dirY: number;
  homeX: number;
  homeY: number;
  scatterX: number;
  scatterY: number;
  /** Seconds remaining before leaving the ghost house (staggered releases & eaten cooldown) */
  releaseTimer: number;
}

export interface MazeSectorConfig {
  level: number;
  name: string;
  layoutIndex: number;
  activeGhosts: number;
  powerDuration: number;
  ghostSpeed: number;
  playerSpeed: number;
  chaseRatio: number;
}

const SECTOR_SPECS: readonly Omit<MazeSectorConfig, 'level'>[] = [
  {
    name: 'SECTOR 01',
    layoutIndex: 0,
    activeGhosts: 3,
    powerDuration: 8.5,
    ghostSpeed: 3.1,
    playerSpeed: 6.0,
    chaseRatio: 0.52,
  },
  {
    name: 'SECTOR 02',
    layoutIndex: 1,
    activeGhosts: 3,
    powerDuration: 7.5,
    ghostSpeed: 3.45,
    playerSpeed: 6.1,
    chaseRatio: 0.58,
  },
  {
    name: 'SECTOR 03',
    layoutIndex: 2,
    activeGhosts: 4,
    powerDuration: 6.5,
    ghostSpeed: 3.8,
    playerSpeed: 6.2,
    chaseRatio: 0.64,
  },
  {
    name: 'SECTOR 01 — TURBO',
    layoutIndex: 0,
    activeGhosts: 4,
    powerDuration: 5.5,
    ghostSpeed: 4.2,
    playerSpeed: 6.3,
    chaseRatio: 0.72,
  },
  {
    name: 'SECTOR 03 — OVERDRIVE',
    layoutIndex: 2,
    activeGhosts: 4,
    powerDuration: 4.5,
    ghostSpeed: 4.6,
    playerSpeed: 6.4,
    chaseRatio: 0.78,
  },
];

export function getMazeSectorConfig(level: number): MazeSectorConfig {
  const safe = Math.max(1, Math.floor(level));
  const idx = (safe - 1) % SECTOR_SPECS.length;
  const loop = Math.floor((safe - 1) / SECTOR_SPECS.length);
  const base = SECTOR_SPECS[idx];
  return {
    level: safe,
    ...base,
    ghostSpeed: Math.min(5.6, base.ghostSpeed + loop * 0.35),
    powerDuration: Math.max(3.2, base.powerDuration - loop * 0.4),
  };
}

export class MazeGame implements DiskApp {
  public readonly id = 'maze';
  public readonly phosphorTint = '#33FF66';

  private audio!: AudioSynth;
  private shell = new ArcadeShell({
    gameId: 'maze',
    title: 'MAZE.DSK',
    controlHint: 'WASD / ARROWS · INSTANT REVERSE · EAT ALL PELLETS',
    accent: '#33FF66',
    initialLives: 3,
  });

  private sector: MazeSectorConfig = getMazeSectorConfig(1);
  private grid: string[][] = [];
  private pelletsRemaining = 0;

  // Player in tile coordinates (floats centered on integer tiles)
  private px = 9;
  private py = 11;
  private dirX = 1;
  private dirY = 0;
  private bufferedX = 1;
  private bufferedY = 0;
  private spawnGraceTimer = 0;

  private ghosts: GhostEntity[] = [];
  private powerTimer = 0;
  private eatChain = 0;
  private scatterTimer = 0;
  private blinkPhase = 0;

  public init(_ctx: CanvasRenderingContext2D, audio: AudioSynth): void {
    this.audio = audio;
    this.shell.phase = 'TITLE';
    this.loadSector(1);
  }

  private loadSector(level: number): void {
    this.sector = getMazeSectorConfig(level);
    const template = MAZE_MAPS[this.sector.layoutIndex];
    this.grid = template.map((row) => row.split(''));
    this.pelletsRemaining = 0;
    for (let r = 0; r < MAZE_ROWS; r++) {
      for (let c = 0; c < MAZE_COLS; c++) {
        if (this.grid[r][c] === '.' || this.grid[r][c] === 'O') {
          this.pelletsRemaining += 1;
        }
      }
    }
    this.resetPositions();
  }

  private resetPositions(): void {
    this.px = 9;
    this.py = 11;
    this.dirX = 1;
    this.dirY = 0;
    this.bufferedX = 1;
    this.bufferedY = 0;
    this.powerTimer = 0;
    this.eatChain = 0;
    this.scatterTimer = 0;
    this.spawnGraceTimer = 1.25;

    const specs: Array<{
      role: GhostRole;
      x: number;
      y: number;
      sx: number;
      sy: number;
      delay: number;
    }> = [
      { role: 'chaser', x: 9, y: 6, sx: 17, sy: 1, delay: 0.4 },
      { role: 'ambusher', x: 8, y: 7, sx: 1, sy: 1, delay: 2.8 },
      { role: 'flanker', x: 10, y: 7, sx: 17, sy: 13, delay: 5.5 },
      { role: 'wanderer', x: 9, y: 7, sx: 1, sy: 13, delay: 8.2 },
    ];

    this.ghosts = specs.slice(0, this.sector.activeGhosts).map((s) => ({
      role: s.role,
      x: s.x,
      y: s.y,
      dirX: 0,
      dirY: -1,
      homeX: 9,
      homeY: 7,
      scatterX: s.sx,
      scatterY: s.sy,
      releaseTimer: s.delay,
    }));
  }

  private isWall(col: number, row: number): boolean {
    if (row < 0 || row >= MAZE_ROWS) return true;
    const wrappedCol = ((col % MAZE_COLS) + MAZE_COLS) % MAZE_COLS;
    return this.grid[row][wrappedCol] === '#';
  }

  private startNewRun(): void {
    this.shell.resetRun(3);
    this.loadSector(1);
    this.audio.playBlip(640, 0.06);
  }

  public setPaused(paused: boolean): void {
    this.shell.setPaused(paused);
  }

  public onPointer(type: 'down' | 'move' | 'up', x: number, y: number): void {
    if (type !== 'down') return;
    if (this.shell.phase === 'TITLE' || this.shell.phase === 'GAME_OVER') {
      this.startNewRun();
      return;
    }
    if (this.shell.phase === 'PLAYING') {
      const worldX = MAZE_OFFSET_X + (this.px + 0.5) * MAZE_TILE;
      const worldY = MAZE_OFFSET_Y + (this.py + 0.5) * MAZE_TILE;
      const dx = x - worldX;
      const dy = y - worldY;
      if (Math.abs(dx) > Math.abs(dy)) {
        this.bufferedX = dx > 0 ? 1 : -1;
        this.bufferedY = 0;
      } else {
        this.bufferedX = 0;
        this.bufferedY = dy > 0 ? 1 : -1;
      }
    }
  }

  public onKey(type: 'down' | 'up', code: string): void {
    if (type !== 'down') return;
    if (code === 'Space' || code === 'Enter') {
      if (this.shell.phase === 'TITLE' || this.shell.phase === 'GAME_OVER') {
        this.startNewRun();
        return;
      }
    }
    if (this.shell.phase !== 'PLAYING') return;

    if (code === 'ArrowUp' || code === 'KeyW') {
      this.bufferedX = 0;
      this.bufferedY = -1;
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      this.bufferedX = 0;
      this.bufferedY = 1;
    } else if (code === 'ArrowLeft' || code === 'KeyA') {
      this.bufferedX = -1;
      this.bufferedY = 0;
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      this.bufferedX = 1;
      this.bufferedY = 0;
    }
  }

  private moveAlongGrid(
    x: number,
    y: number,
    dirX: number,
    dirY: number,
    speed: number,
    dt: number,
    chooseNextDir: (col: number, row: number) => { dx: number; dy: number },
    allowInstantReverse = false,
  ): { x: number; y: number; dirX: number; dirY: number } {
    const step = speed * dt;
    const col = Math.round(x);
    const row = Math.round(y);
    const distToCenter = Math.hypot(x - col, y - row);

    let ndx = dirX;
    let ndy = dirY;
    let nx = x;
    let ny = y;

    // Authentic Pac-Man feel: player can immediately 180-degree reverse mid-corridor!
    if (allowInstantReverse) {
      if (
        (this.bufferedX === -ndx && this.bufferedX !== 0 && ndy === 0) ||
        (this.bufferedY === -ndy && this.bufferedY !== 0 && ndx === 0)
      ) {
        ndx = this.bufferedX;
        ndy = this.bufferedY;
      }
    }

    const turnSnapWindow = allowInstantReverse ? step + 0.14 : step + 0.08;
    if (distToCenter <= turnSnapWindow) {
      const next = chooseNextDir(col, row);
      if (next.dx !== ndx || next.dy !== ndy) {
        nx = col;
        ny = row;
        ndx = next.dx;
        ndy = next.dy;
      }
      if (this.isWall(col + ndx, row + ndy)) {
        return { x: col, y: row, dirX: ndx, dirY: ndy };
      }
    }

    nx += ndx * step;
    ny += ndy * step;

    // Horizontal wrap-around tunnel
    if (nx < -0.45) nx = MAZE_COLS - 0.55;
    if (nx > MAZE_COLS - 0.55) nx = -0.45;

    return { x: nx, y: ny, dirX: ndx, dirY: ndy };
  }

  public update(dt: number): void {
    this.blinkPhase += dt;

    if (
      this.shell.tickLevelBanner(dt, () => {
        this.loadSector(this.shell.level);
      })
    ) {
      return;
    }

    if (this.shell.phase !== 'PLAYING') return;

    if (this.spawnGraceTimer > 0) {
      this.spawnGraceTimer = Math.max(0, this.spawnGraceTimer - dt);
    }

    this.scatterTimer += dt;
    if (this.powerTimer > 0) {
      this.powerTimer = Math.max(0, this.powerTimer - dt);
      if (this.powerTimer === 0) {
        this.eatChain = 0;
      }
    }

    // Move player with generous corner-turning buffer + instant mid-corridor reverse
    const moved = this.moveAlongGrid(
      this.px,
      this.py,
      this.dirX,
      this.dirY,
      this.sector.playerSpeed,
      dt,
      (col, row) => {
        if (!this.isWall(col + this.bufferedX, row + this.bufferedY)) {
          return { dx: this.bufferedX, dy: this.bufferedY };
        }
        return { dx: this.dirX, dy: this.dirY };
      },
      true,
    );
    this.px = moved.x;
    this.py = moved.y;
    this.dirX = moved.dirX;
    this.dirY = moved.dirY;

    // Eat pellet at player tile
    const pCol = ((Math.round(this.px) % MAZE_COLS) + MAZE_COLS) % MAZE_COLS;
    const pRow = Math.max(0, Math.min(MAZE_ROWS - 1, Math.round(this.py)));
    const tile = this.grid[pRow][pCol];
    if (tile === '.') {
      this.grid[pRow][pCol] = ' ';
      this.pelletsRemaining -= 1;
      this.shell.addScore(10);
      this.audio.playTick();
    } else if (tile === 'O') {
      this.grid[pRow][pCol] = ' ';
      this.pelletsRemaining -= 1;
      this.shell.addScore(50);
      this.powerTimer = this.sector.powerDuration;
      this.eatChain = 0;
      // Reverse active ghosts on power pellet pickup (classic arcade cue!)
      for (const g of this.ghosts) {
        if (g.releaseTimer <= 0) {
          g.dirX = -g.dirX;
          g.dirY = -g.dirY;
        }
      }
      this.audio.playPowerUp();
    }

    if (this.pelletsRemaining <= 0) {
      const nextLevel = this.shell.level + 1;
      const nextSector = getMazeSectorConfig(nextLevel);
      this.audio.playLevelClear();
      this.shell.triggerLevelClear(
        nextLevel,
        `STAGE ${String(nextLevel).padStart(2, '0')} — ${nextSector.name}`,
        `${nextSector.activeGhosts} GHOSTS · POWER ${nextSector.powerDuration.toFixed(1)}S`,
      );
      return;
    }

    // True alternating Scatter (first part of 14s cycle) & Chase waves for ALL ghosts
    const cycleNorm = (this.scatterTimer % 14) / 14;
    const isChasePhase = cycleNorm >= 1 - this.sector.chaseRatio;

    for (const g of this.ghosts) {
      // Staggered exit / eaten respawn hold inside the ghost pen
      if (g.releaseTimer > 0) {
        g.releaseTimer = Math.max(0, g.releaseTimer - dt);
        continue;
      }

      const speed =
        this.powerTimer > 0
          ? this.sector.ghostSpeed * 0.56
          : this.sector.ghostSpeed;
      const res = this.moveAlongGrid(
        g.x,
        g.y,
        g.dirX,
        g.dirY,
        speed,
        dt,
        (col, row) => this.pickGhostDirection(g, col, row, isChasePhase),
        false,
      );
      g.x = res.x;
      g.y = res.y;
      g.dirX = res.dirX;
      g.dirY = res.dirY;

      // Fair player-ghost collision radius (0.48 tile)
      if (Math.hypot(g.x - this.px, g.y - this.py) < 0.48) {
        if (this.powerTimer > 0) {
          this.eatChain = Math.min(3, this.eatChain + 1);
          const chainPoints = [200, 400, 800, 1600][this.eatChain - 1] ?? 200;
          this.shell.addScore(chainPoints);
          this.audio.playPowerUp();
          g.x = g.homeX;
          g.y = g.homeY;
          g.dirX = 0;
          g.dirY = -1;
          // Hold eaten ghost in pen for 2.8s so it doesn't instantly re-ambush
          g.releaseTimer = 2.8;
        } else if (this.spawnGraceTimer <= 0) {
          this.audio.playExplosion();
          this.shell.lives -= 1;
          if (this.shell.lives <= 0) {
            this.audio.playGameOver();
            this.shell.triggerGameOver();
          } else {
            this.resetPositions();
          }
          return;
        }
      }
    }
  }

  private pickGhostDirection(
    g: GhostEntity,
    col: number,
    row: number,
    isChasePhase: boolean,
  ): { dx: number; dy: number } {
    const dirs = [
      { dx: 0, dy: -1 },
      { dx: 0, dy: 1 },
      { dx: -1, dy: 0 },
      { dx: 1, dy: 0 },
    ];

    // If inside ghost house (row 7, col 6..12), steer cleanly up & out the exit (col 9, row 5)
    if (row === 7 && col >= 6 && col <= 12) {
      if (col < 9) return { dx: 1, dy: 0 };
      if (col > 9) return { dx: -1, dy: 0 };
      return { dx: 0, dy: -1 };
    }

    const valid = dirs.filter(
      (d) =>
        !this.isWall(col + d.dx, row + d.dy) &&
        !(d.dx === -g.dirX && d.dy === -g.dirY),
    );
    const pool =
      valid.length > 0
        ? valid
        : dirs.filter((d) => !this.isWall(col + d.dx, row + d.dy));
    if (pool.length === 0) return { dx: 0, dy: 0 };

    if (g.role === 'wanderer') {
      return pool[Math.floor(Math.random() * pool.length)];
    }

    // All ghosts respect Scatter mode so corridors open up naturally
    let targetX = g.scatterX;
    let targetY = g.scatterY;

    if (isChasePhase) {
      if (g.role === 'chaser') {
        targetX = this.px;
        targetY = this.py;
      } else if (g.role === 'ambusher') {
        targetX = this.px + this.dirX * 3;
        targetY = this.py + this.dirY * 3;
      } else {
        targetX = this.px - this.dirX * 2;
        targetY = this.py - this.dirY * 2;
      }
    }

    const flee = this.powerTimer > 0;
    let best = pool[0];
    let bestMetric = flee ? -Infinity : Infinity;
    for (const candidate of pool) {
      const dist = Math.hypot(col + candidate.dx - targetX, row + candidate.dy - targetY);
      if (flee ? dist > bestMetric : dist < bestMetric) {
        bestMetric = dist;
        best = candidate;
      }
    }
    return best;
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.fillStyle = '#070B08';
    ctx.fillRect(
      0,
      ARCADE_PLAYFIELD_Y,
      ARCADE_PLAYFIELD_WIDTH,
      ARCADE_PLAYFIELD_HEIGHT,
    );

    // Draw maze walls & pellets
    for (let r = 0; r < MAZE_ROWS; r++) {
      for (let c = 0; c < MAZE_COLS; c++) {
        const ch = this.grid[r][c];
        const tx = MAZE_OFFSET_X + c * MAZE_TILE;
        const ty = MAZE_OFFSET_Y + r * MAZE_TILE;
        if (ch === '#') {
          ctx.fillStyle = '#122417';
          ctx.fillRect(tx + 1, ty + 1, MAZE_TILE - 2, MAZE_TILE - 2);
          ctx.strokeStyle = '#33FF66';
          ctx.globalAlpha = 0.52;
          ctx.lineWidth = 1;
          ctx.strokeRect(tx + 2.5, ty + 2.5, MAZE_TILE - 5, MAZE_TILE - 5);
          ctx.globalAlpha = 1;
        } else if (ch === '.') {
          ctx.fillStyle = '#D1FAE5';
          ctx.fillRect(tx + MAZE_TILE / 2 - 2, ty + MAZE_TILE / 2 - 2, 4, 4);
        } else if (ch === 'O') {
          if (Math.floor(this.blinkPhase * 5) % 2 === 0) {
            ctx.fillStyle = '#33FF66';
            ctx.beginPath();
            ctx.arc(
              tx + MAZE_TILE / 2,
              ty + MAZE_TILE / 2,
              6,
              0,
              Math.PI * 2,
            );
            ctx.fill();
          }
        }
      }
    }

    // Draw player (classic chomping arc, subtly blinks during spawn grace)
    const hideGrace =
      this.spawnGraceTimer > 0 && Math.floor(this.blinkPhase * 14) % 2 === 0;
    if (!hideGrace) {
      const pWorldX = MAZE_OFFSET_X + (this.px + 0.5) * MAZE_TILE;
      const pWorldY = MAZE_OFFSET_Y + (this.py + 0.5) * MAZE_TILE;
      const facing = Math.atan2(this.dirY, this.dirX);
      const mouth = 0.22 + Math.abs(Math.sin(this.blinkPhase * 12)) * 0.42;
      ctx.fillStyle = '#F4F4F0';
      ctx.beginPath();
      ctx.moveTo(pWorldX, pWorldY);
      ctx.arc(
        pWorldX,
        pWorldY,
        10,
        facing + mouth,
        facing + Math.PI * 2 - mouth,
      );
      ctx.closePath();
      ctx.fill();
    }

    // Draw ghosts
    for (const g of this.ghosts) {
      const gx = MAZE_OFFSET_X + (g.x + 0.5) * MAZE_TILE;
      const gy = MAZE_OFFSET_Y + (g.y + 0.5) * MAZE_TILE;
      const vulnerable = this.powerTimer > 0 && g.releaseTimer <= 0;
      const blinkWire =
        vulnerable &&
        (this.powerTimer > 2.0 || Math.floor(this.blinkPhase * 10) % 2 === 0);

      if (vulnerable) {
        ctx.strokeStyle = blinkWire ? '#F4F4F0' : '#33FF66';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(gx - 9, gy - 9, 18, 18);
        ctx.fillStyle = '#33FF66';
        ctx.fillRect(gx - 4, gy - 3, 2, 2);
        ctx.fillRect(gx + 2, gy - 3, 2, 2);
      } else {
        ctx.globalAlpha = g.releaseTimer > 0 ? 0.55 : 1;
        ctx.fillStyle =
          g.role === 'chaser'
            ? '#33FF66'
            : g.role === 'ambusher'
              ? '#A7F3D0'
              : g.role === 'flanker'
                ? '#6EE7B7'
                : '#D4D4D8';
        ctx.beginPath();
        ctx.arc(gx, gy - 2, 9, Math.PI, 0);
        ctx.lineTo(gx + 9, gy + 9);
        ctx.lineTo(gx - 9, gy + 9);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#070B08';
        ctx.fillRect(gx - 4, gy - 4, 3, 3);
        ctx.fillRect(gx + 1, gy - 4, 3, 3);
        ctx.globalAlpha = 1;
      }
    }

    ctx.restore();

    this.shell.renderHud(ctx, this.sector.name);
    this.shell.renderOverlay(ctx, this.blinkPhase);
  }
}
