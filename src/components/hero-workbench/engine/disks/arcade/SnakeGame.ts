import {
  ARCADE_PLAYFIELD_HEIGHT,
  ARCADE_PLAYFIELD_WIDTH,
  ARCADE_PLAYFIELD_Y,
  ArcadeShell,
} from '../../ArcadeShell';
import type { AudioSynth } from '../../AudioSynth';
import type { DiskApp } from '../../ScreenBridge';

export const SNAKE_COLS = 32;
export const SNAKE_ROWS = 22;
export const SNAKE_CELL = 20;
export const SNAKE_APPLES_PER_LEVEL = 10;

export interface GridPoint {
  x: number;
  y: number;
}

export interface SnakeLevelConfig {
  level: number;
  name: string;
  tickMs: number;
  wrapEdges: boolean;
  walls: GridPoint[];
}

const SNAKE_LEVEL_NAMES = [
  'OPEN FIELD',
  'CORNER PILLARS',
  'CENTER CROSS',
  'TWIN CORRIDORS',
  'THE VAULT',
] as const;

const SNAKE_BASE_TICKS = [135, 120, 108, 96, 85] as const;

export function buildSnakeLevelConfig(level: number): SnakeLevelConfig {
  const safeLevel = Math.max(1, Math.floor(level));
  const layoutIdx = (safeLevel - 1) % 5;
  const loopCount = Math.floor((safeLevel - 1) / 5);
  const tickMs = Math.max(60, SNAKE_BASE_TICKS[layoutIdx] - loopCount * 6);
  const walls: GridPoint[] = [];

  const addWall = (x: number, y: number) => {
    if (x >= 0 && x < SNAKE_COLS && y >= 0 && y < SNAKE_ROWS) {
      walls.push({ x, y });
    }
  };

  if (layoutIdx === 1) {
    // CORNER PILLARS: 4 symmetrical corner L-blocks
    for (let i = 0; i < 4; i++) {
      addWall(4 + i, 4);
      addWall(4, 4 + i);
      addWall(SNAKE_COLS - 5 - i, 4);
      addWall(SNAKE_COLS - 5, 4 + i);
      addWall(4 + i, SNAKE_ROWS - 5);
      addWall(4, SNAKE_ROWS - 5 - i);
      addWall(SNAKE_COLS - 5 - i, SNAKE_ROWS - 5);
      addWall(SNAKE_COLS - 5, SNAKE_ROWS - 5 - i);
    }
  } else if (layoutIdx === 2) {
    // CENTER CROSS: solid + barrier in center
    for (let x = 11; x <= 20; x++) {
      addWall(x, 11);
    }
    for (let y = 6; y <= 16; y++) {
      if (y !== 11) addWall(16, y);
    }
  } else if (layoutIdx === 3) {
    // TWIN CORRIDORS: staggered horizontal wall lanes
    for (let x = 5; x <= 22; x++) addWall(x, 6);
    for (let x = 9; x <= 26; x++) addWall(x, 15);
  } else if (layoutIdx === 4) {
    // THE VAULT: boxed central chamber with 4 narrow entryways
    for (let x = 9; x <= 22; x++) {
      if (x !== 15 && x !== 16) {
        addWall(x, 5);
        addWall(x, 16);
      }
    }
    for (let y = 6; y <= 15; y++) {
      if (y !== 10 && y !== 11) {
        addWall(9, y);
        addWall(22, y);
      }
    }
  }

  return {
    level: safeLevel,
    name: SNAKE_LEVEL_NAMES[layoutIdx],
    tickMs,
    wrapEdges: layoutIdx === 0 || layoutIdx === 3,
    walls,
  };
}

export function isOppositeDirection(a: GridPoint, b: GridPoint): boolean {
  return a.x + b.x === 0 && a.y + b.y === 0;
}

export class SnakeGame implements DiskApp {
  public readonly id = 'snake';
  public readonly phosphorTint = '#F4F4F0';

  private audio!: AudioSynth;
  private shell = new ArcadeShell({
    gameId: 'snake',
    title: 'SNAKE.DSK',
    controlHint: 'WASD / ARROWS TO STEER · 10 APPLES PER STAGE',
    accent: '#F4F4F0',
    initialLives: 3,
  });

  private levelConfig: SnakeLevelConfig = buildSnakeLevelConfig(1);
  private wallSet = new Set<string>();
  private snake: GridPoint[] = [];
  private dir: GridPoint = { x: 1, y: 0 };
  private dirQueue: GridPoint[] = [];
  private food: GridPoint = { x: 20, y: 11 };
  private bonusFood: { pos: GridPoint; timer: number } | null = null;
  private applesThisLevel = 0;
  private totalApples = 0;
  private stepAccum = 0;
  private blinkPhase = 0;

  public init(_ctx: CanvasRenderingContext2D, audio: AudioSynth): void {
    this.audio = audio;
    this.shell.phase = 'TITLE';
    this.setupStage(1);
  }

  private keyFor(p: GridPoint): string {
    return `${p.x},${p.y}`;
  }

  private setupStage(level: number): void {
    this.levelConfig = buildSnakeLevelConfig(level);
    this.wallSet.clear();
    for (const w of this.levelConfig.walls) {
      this.wallSet.add(this.keyFor(w));
    }

    // Safe spawn row along y = 2 so no level geometry blocks initial path
    this.snake = [
      { x: 6, y: 2 },
      { x: 5, y: 2 },
      { x: 4, y: 2 },
      { x: 3, y: 2 },
    ];
    this.dir = { x: 1, y: 0 };
    this.dirQueue = [];
    this.applesThisLevel = 0;
    this.bonusFood = null;
    this.stepAccum = 0;
    this.food = this.spawnFreeCell();
  }

  private spawnFreeCell(extraOccupied?: GridPoint): GridPoint {
    const occupied = new Set(this.wallSet);
    for (const seg of this.snake) occupied.add(this.keyFor(seg));
    if (extraOccupied) occupied.add(this.keyFor(extraOccupied));

    const free: GridPoint[] = [];
    for (let y = 0; y < SNAKE_ROWS; y++) {
      for (let x = 0; x < SNAKE_COLS; x++) {
        if (!occupied.has(`${x},${y}`)) {
          free.push({ x, y });
        }
      }
    }
    if (free.length === 0) return { x: 1, y: 1 };
    return free[Math.floor(Math.random() * free.length)];
  }

  private startNewRun(): void {
    this.totalApples = 0;
    this.shell.resetRun(3);
    this.setupStage(1);
    this.audio.playBlip(620, 0.06);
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
    if (this.shell.phase === 'PLAYING' && this.snake.length > 0) {
      // Allow tapping relative to snake head for quick mouse/touch steer
      const head = this.snake[0];
      const hx = head.x * SNAKE_CELL + SNAKE_CELL / 2;
      const hy = ARCADE_PLAYFIELD_Y + head.y * SNAKE_CELL + SNAKE_CELL / 2;
      const dx = x - hx;
      const dy = y - hy;
      if (Math.abs(dx) > Math.abs(dy)) {
        this.queueDirection({ x: dx > 0 ? 1 : -1, y: 0 });
      } else {
        this.queueDirection({ x: 0, y: dy > 0 ? 1 : -1 });
      }
    }
  }

  private queueDirection(next: GridPoint): void {
    const reference =
      this.dirQueue.length > 0
        ? this.dirQueue[this.dirQueue.length - 1]
        : this.dir;
    if (
      (next.x === reference.x && next.y === reference.y) ||
      isOppositeDirection(next, reference)
    ) {
      return;
    }
    if (this.dirQueue.length < 2) {
      this.dirQueue.push(next);
    } else {
      this.dirQueue[1] = next;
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
      this.queueDirection({ x: 0, y: -1 });
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      this.queueDirection({ x: 0, y: 1 });
    } else if (code === 'ArrowLeft' || code === 'KeyA') {
      this.queueDirection({ x: -1, y: 0 });
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      this.queueDirection({ x: 1, y: 0 });
    }
  }

  private handleCrash(): void {
    this.audio.playExplosion();
    this.shell.lives -= 1;
    if (this.shell.lives <= 0) {
      this.audio.playGameOver();
      this.shell.triggerGameOver();
    } else {
      this.setupStage(this.shell.level);
    }
  }

  public update(dt: number): void {
    this.blinkPhase += dt;

    if (
      this.shell.tickLevelBanner(dt, () => {
        this.setupStage(this.shell.level);
      })
    ) {
      return;
    }

    if (this.shell.phase !== 'PLAYING') return;

    if (this.bonusFood) {
      this.bonusFood.timer -= dt;
      if (this.bonusFood.timer <= 0) {
        this.bonusFood = null;
      }
    }

    this.stepAccum += dt * 1000;
    const tickMs = this.levelConfig.tickMs;
    while (this.stepAccum >= tickMs) {
      this.stepAccum -= tickMs;
      this.advanceSnake();
      if (this.shell.phase !== 'PLAYING') break;
    }
  }

  private advanceSnake(): void {
    if (this.dirQueue.length > 0) {
      const next = this.dirQueue.shift()!;
      if (!isOppositeDirection(next, this.dir)) {
        this.dir = next;
      }
    }

    const head = this.snake[0];
    let nx = head.x + this.dir.x;
    let ny = head.y + this.dir.y;

    if (this.levelConfig.wrapEdges) {
      nx = (nx + SNAKE_COLS) % SNAKE_COLS;
      ny = (ny + SNAKE_ROWS) % SNAKE_ROWS;
    } else if (nx < 0 || nx >= SNAKE_COLS || ny < 0 || ny >= SNAKE_ROWS) {
      this.handleCrash();
      return;
    }

    const nextKey = `${nx},${ny}`;
    if (this.wallSet.has(nextKey)) {
      this.handleCrash();
      return;
    }

    const willEatFood = nx === this.food.x && ny === this.food.y;
    const willEatBonus =
      this.bonusFood !== null &&
      nx === this.bonusFood.pos.x &&
      ny === this.bonusFood.pos.y;

    // Tail vacates unless growing
    const checkLength =
      willEatFood || willEatBonus ? this.snake.length : this.snake.length - 1;
    for (let i = 0; i < checkLength; i++) {
      if (this.snake[i].x === nx && this.snake[i].y === ny) {
        this.handleCrash();
        return;
      }
    }

    this.snake.unshift({ x: nx, y: ny });

    if (willEatFood) {
      this.shell.addScore(10);
      this.applesThisLevel += 1;
      this.totalApples += 1;
      this.audio.playBlip(580, 0.06);

      if (this.applesThisLevel >= SNAKE_APPLES_PER_LEVEL) {
        const nextLevel = this.shell.level + 1;
        const nextCfg = buildSnakeLevelConfig(nextLevel);
        this.audio.playLevelClear();
        this.shell.triggerLevelClear(
          nextLevel,
          `STAGE ${String(nextLevel).padStart(2, '0')} — ${nextCfg.name}`,
          nextCfg.wrapEdges
            ? `SPEED ${nextCfg.tickMs}MS · PORTAL EDGES`
            : `SPEED ${nextCfg.tickMs}MS · SOLID WALLS`,
        );
        return;
      }

      this.food = this.spawnFreeCell(this.bonusFood?.pos);
      if (this.totalApples % 5 === 0) {
        this.bonusFood = {
          pos: this.spawnFreeCell(this.food),
          timer: 6.0,
        };
      }
    } else if (willEatBonus) {
      this.shell.addScore(50);
      this.bonusFood = null;
      this.audio.playPowerUp();
    } else {
      this.snake.pop();
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.fillStyle = '#090A0B';
    ctx.fillRect(
      0,
      ARCADE_PLAYFIELD_Y,
      ARCADE_PLAYFIELD_WIDTH,
      ARCADE_PLAYFIELD_HEIGHT,
    );

    // Subtle monochrome grid lines
    ctx.strokeStyle = 'rgba(244, 244, 240, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= SNAKE_COLS; x++) {
      const px = x * SNAKE_CELL;
      ctx.beginPath();
      ctx.moveTo(px, ARCADE_PLAYFIELD_Y);
      ctx.lineTo(px, ARCADE_PLAYFIELD_Y + ARCADE_PLAYFIELD_HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y <= SNAKE_ROWS; y++) {
      const py = ARCADE_PLAYFIELD_Y + y * SNAKE_CELL;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(ARCADE_PLAYFIELD_WIDTH, py);
      ctx.stroke();
    }

    // Perimeter indicator (dashed for portal edges, solid for walled levels)
    ctx.strokeStyle = this.levelConfig.wrapEdges
      ? 'rgba(244, 244, 240, 0.28)'
      : 'rgba(244, 244, 240, 0.72)';
    ctx.lineWidth = 2;
    ctx.setLineDash(this.levelConfig.wrapEdges ? [6, 6] : []);
    ctx.strokeRect(
      1,
      ARCADE_PLAYFIELD_Y + 1,
      ARCADE_PLAYFIELD_WIDTH - 2,
      ARCADE_PLAYFIELD_HEIGHT - 2,
    );
    ctx.setLineDash([]);

    // Interior walls
    for (const wall of this.levelConfig.walls) {
      const wx = wall.x * SNAKE_CELL;
      const wy = ARCADE_PLAYFIELD_Y + wall.y * SNAKE_CELL;
      ctx.fillStyle = '#3F3F46';
      ctx.fillRect(wx + 1, wy + 1, SNAKE_CELL - 2, SNAKE_CELL - 2);
      ctx.strokeStyle = '#A1A1AA';
      ctx.lineWidth = 1;
      ctx.strokeRect(wx + 2.5, wy + 2.5, SNAKE_CELL - 5, SNAKE_CELL - 5);
    }

    // Standard food
    const fx = this.food.x * SNAKE_CELL;
    const fy = ARCADE_PLAYFIELD_Y + this.food.y * SNAKE_CELL;
    ctx.fillStyle = '#F4F4F0';
    ctx.fillRect(fx + 5, fy + 5, SNAKE_CELL - 10, SNAKE_CELL - 10);
    ctx.strokeStyle = 'rgba(244, 244, 240, 0.5)';
    ctx.strokeRect(fx + 2.5, fy + 2.5, SNAKE_CELL - 5, SNAKE_CELL - 5);

    // Timed blinking bonus fruit (+50)
    if (this.bonusFood && Math.floor(this.blinkPhase * 7) % 2 === 0) {
      const bx = this.bonusFood.pos.x * SNAKE_CELL + SNAKE_CELL / 2;
      const by =
        ARCADE_PLAYFIELD_Y + this.bonusFood.pos.y * SNAKE_CELL + SNAKE_CELL / 2;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(bx, by - 7);
      ctx.lineTo(bx + 7, by);
      ctx.lineTo(bx, by + 7);
      ctx.lineTo(bx - 7, by);
      ctx.closePath();
      ctx.fill();
    }

    // Snake segments
    for (let i = this.snake.length - 1; i >= 0; i--) {
      const seg = this.snake[i];
      const sx = seg.x * SNAKE_CELL;
      const sy = ARCADE_PLAYFIELD_Y + seg.y * SNAKE_CELL;
      const isHead = i === 0;
      ctx.fillStyle = isHead ? '#FFFFFF' : i % 2 === 0 ? '#E4E4E7' : '#C4C4CC';
      ctx.fillRect(sx + 2, sy + 2, SNAKE_CELL - 4, SNAKE_CELL - 4);
      if (isHead) {
        ctx.fillStyle = '#090A0B';
        ctx.fillRect(sx + 6, sy + 6, 3, 3);
        ctx.fillRect(sx + 11, sy + 6, 3, 3);
      }
    }

    ctx.restore();

    this.shell.renderHud(
      ctx,
      `${this.applesThisLevel}/${SNAKE_APPLES_PER_LEVEL} APPLES`,
    );
    this.shell.renderOverlay(ctx, this.blinkPhase);
  }
}
