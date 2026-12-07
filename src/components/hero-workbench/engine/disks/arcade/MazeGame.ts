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
const MAZE_MAPS: readonly string[][] = [
  // Layout 0: SECTOR 01 — Classic open loop maze
  [
    '###################',
    '#O.......#.......O#',
    '#.##.###.#.###.##.#',
    '#.................#',
    '#.##.#.#####.#.##.#',
    '#....#...#...#....#',
    '####.### # ###.####',
    '#....#       #....#',
    '####.# ##### #.####',
    '#.................#',
    '#.##.###.#.###.##.#',
    '#..#..... .....#..#',
    '##.#.#.#####.#.#.##',
    '#O...#...#...#...O#',
    '###################',
  ],
  // Layout 1: SECTOR 02 — Tighter central corridors + side wrap-around tunnel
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
  // Layout 2: SECTOR 03 — Multi-chamber grid with 2 side tunnels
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
  eaten: boolean;
}

export interface MazeSectorConfig {
  level: number;
  name: string;
  layoutIndex: number;
  activeGhosts: number;
  powerDuration: number;
  ghostSpeed: number;
  chaseRatio: number;
}

const SECTOR_SPECS: readonly Omit<MazeSectorConfig, 'level'>[] = [
  {
    name: 'SECTOR 01',
    layoutIndex: 0,
    activeGhosts: 3,
    powerDuration: 6.5,
    ghostSpeed: 3.9,
    chaseRatio: 0.65,
  },
  {
    name: 'SECTOR 02',
    layoutIndex: 1,
    activeGhosts: 4,
    powerDuration: 5.5,
    ghostSpeed: 4.3,
    chaseRatio: 0.72,
  },
  {
    name: 'SECTOR 03',
    layoutIndex: 2,
    activeGhosts: 4,
    powerDuration: 4.5,
    ghostSpeed: 4.7,
    chaseRatio: 0.78,
  },
  {
    name: 'SECTOR 01 — TURBO',
    layoutIndex: 0,
    activeGhosts: 4,
    powerDuration: 3.5,
    ghostSpeed: 5.2,
    chaseRatio: 0.86,
  },
  {
    name: 'SECTOR 03 — OVERDRIVE',
    layoutIndex: 2,
    activeGhosts: 4,
    powerDuration: 2.5,
    ghostSpeed: 5.7,
    chaseRatio: 0.94,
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
    ghostSpeed: Math.min(7.2, base.ghostSpeed + loop * 0.45),
    powerDuration: Math.max(1.8, base.powerDuration - loop * 0.4),
  };
}

export class MazeGame implements DiskApp {
  public readonly id = 'maze';
  public readonly phosphorTint = '#33FF66';

  private audio!: AudioSynth;
  private shell = new ArcadeShell({
    gameId: 'maze',
    title: 'MAZE.DSK',
    controlHint: 'WASD / ARROWS · CORNER TURN BUFFER · EAT ALL PELLETS',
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

    const specs: Array<{
      role: GhostRole;
      x: number;
      y: number;
      sx: number;
      sy: number;
    }> = [
      { role: 'chaser', x: 9, y: 7, sx: 17, sy: 1 },
      { role: 'ambusher', x: 8, y: 7, sx: 1, sy: 1 },
      { role: 'flanker', x: 10, y: 7, sx: 17, sy: 13 },
      { role: 'wanderer', x: 9, y: 6, sx: 1, sy: 13 },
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
      eaten: false,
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
  ): { x: number; y: number; dirX: number; dirY: number } {
    const step = speed * dt;
    const col = Math.round(x);
    const row = Math.round(y);
    const distToCenter = Math.hypot(x - col, y - row);

    let ndx = dirX;
    let ndy = dirY;
    let nx = x;
    let ny = y;

    if (distToCenter <= step + 0.06) {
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

    this.scatterTimer += dt;
    if (this.powerTimer > 0) {
      this.powerTimer = Math.max(0, this.powerTimer - dt);
      if (this.powerTimer === 0) {
        this.eatChain = 0;
      }
    }

    // Move player with corner-turning buffer
    const playerSpeed = 5.4;
    const moved = this.moveAlongGrid(
      this.px,
      this.py,
      this.dirX,
      this.dirY,
      playerSpeed,
      dt,
      (col, row) => {
        if (!this.isWall(col + this.bufferedX, row + this.bufferedY)) {
          return { dx: this.bufferedX, dy: this.bufferedY };
        }
        return { dx: this.dirX, dy: this.dirY };
      },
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

    // Move ghosts
    const isChasePhase =
      (this.scatterTimer % 12) / 12 < this.sector.chaseRatio;

    for (const g of this.ghosts) {
      const speed =
        this.powerTimer > 0 ? this.sector.ghostSpeed * 0.65 : this.sector.ghostSpeed;
      const res = this.moveAlongGrid(
        g.x,
        g.y,
        g.dirX,
        g.dirY,
        speed,
        dt,
        (col, row) => this.pickGhostDirection(g, col, row, isChasePhase),
      );
      g.x = res.x;
      g.y = res.y;
      g.dirX = res.dirX;
      g.dirY = res.dirY;

      // Player-ghost collision
      if (Math.hypot(g.x - this.px, g.y - this.py) < 0.62) {
        if (this.powerTimer > 0) {
          this.eatChain = Math.min(3, this.eatChain + 1);
          const chainPoints = [200, 400, 800, 1600][this.eatChain - 1] ?? 200;
          this.shell.addScore(chainPoints);
          this.audio.playPowerUp();
          g.x = g.homeX;
          g.y = g.homeY;
          g.dirX = 0;
          g.dirY = -1;
        } else {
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

    let targetX = this.px;
    let targetY = this.py;

    if (g.role === 'ambusher') {
      targetX = this.px + this.dirX * 4;
      targetY = this.py + this.dirY * 4;
    } else if (g.role === 'flanker' && !isChasePhase) {
      targetX = g.scatterX;
      targetY = g.scatterY;
    }

    // Run away when vulnerable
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

    // Draw player (classic chomping arc)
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

    // Draw ghosts
    for (const g of this.ghosts) {
      const gx = MAZE_OFFSET_X + (g.x + 0.5) * MAZE_TILE;
      const gy = MAZE_OFFSET_Y + (g.y + 0.5) * MAZE_TILE;
      const vulnerable = this.powerTimer > 0;
      const blinkWire =
        vulnerable &&
        (this.powerTimer > 1.5 || Math.floor(this.blinkPhase * 10) % 2 === 0);

      if (vulnerable) {
        ctx.strokeStyle = blinkWire ? '#F4F4F0' : '#33FF66';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(gx - 9, gy - 9, 18, 18);
        ctx.fillStyle = '#33FF66';
        ctx.fillRect(gx - 4, gy - 3, 2, 2);
        ctx.fillRect(gx + 2, gy - 3, 2, 2);
      } else {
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
      }
    }

    ctx.restore();

    this.shell.renderHud(ctx, this.sector.name);
    this.shell.renderOverlay(ctx, this.blinkPhase);
  }
}
