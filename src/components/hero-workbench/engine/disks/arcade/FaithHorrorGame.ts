import {
  ARCADE_PLAYFIELD_HEIGHT,
  ARCADE_PLAYFIELD_WIDTH,
  ARCADE_PLAYFIELD_Y,
  ArcadeShell,
} from '../../ArcadeShell';
import type { AudioSynth } from '../../AudioSynth';
import type { DiskApp } from '../../ScreenBridge';

export interface FaithChapterConfig {
  chapter: number;
  name: string;
  subtitle: string;
  objectiveLabel: string;
  enemyCount: number;
  enemySpeed: number;
  isBoss: boolean;
}

const CHAPTER_SPECS: readonly Omit<FaithChapterConfig, 'chapter'>[] = [
  {
    name: 'CH. I — DARK WOODS',
    subtitle: 'CLAIM THE CHAPEL KEY & BANISH SHADOWS',
    objectiveLabel: 'FIND CHAPEL KEY',
    enemyCount: 3,
    enemySpeed: 64,
    isBoss: false,
  },
  {
    name: 'CH. II — THE CHAPEL',
    subtitle: 'PURIFY 3 CORRUPTED SIGILS WITH THE CROSS',
    objectiveLabel: 'PURIFY 3 SIGILS',
    enemyCount: 4,
    enemySpeed: 76,
    isBoss: false,
  },
  {
    name: 'CH. III — THE UNSPEAKABLE',
    subtitle: 'DODGE PENTAGRAM ORBS & EXORCISE THE DEMON',
    objectiveLabel: 'BANISH THE DEMON',
    enemyCount: 1,
    enemySpeed: 68,
    isBoss: true,
  },
];

export function getFaithChapterConfig(chapter: number): FaithChapterConfig {
  const safe = Math.max(1, Math.floor(chapter));
  const idx = (safe - 1) % CHAPTER_SPECS.length;
  const loop = Math.floor((safe - 1) / CHAPTER_SPECS.length);
  const base = CHAPTER_SPECS[idx];
  return {
    chapter: safe,
    name: loop > 0 ? `${base.name} +${loop}` : base.name,
    subtitle: base.subtitle,
    objectiveLabel: base.objectiveLabel,
    enemyCount: base.isBoss ? 1 : Math.min(6, base.enemyCount + loop),
    enemySpeed: Math.min(115, base.enemySpeed + loop * 10),
    isBoss: base.isBoss,
  };
}

interface ObstacleRect {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'tree' | 'pew' | 'pillar';
  variant: number;
}

interface HorrorEntity {
  x: number;
  y: number;
  kind: 'stalker' | 'cultist' | 'boss';
  hp: number;
  maxHp: number;
  speed: number;
  staggered: boolean;
  fireCooldown: number;
  phase: number;
}

interface DemonOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  spin: number;
}

interface SigilNode {
  x: number;
  y: number;
  progress: number; // 0..1
  purified: boolean;
}

interface StaticSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
}

const ARENA_LEFT = 28;
const ARENA_TOP = ARCADE_PLAYFIELD_Y + 18;
const ARENA_RIGHT = ARCADE_PLAYFIELD_WIDTH - 28;
const ARENA_BOTTOM = ARCADE_PLAYFIELD_Y + ARCADE_PLAYFIELD_HEIGHT - 24;

// Crisp 2x2 chunky Atari/Apple II pixel grid helper
function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  ctx.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, w * 2, h * 2);
}

/**
 * FAITH_87.DSK — Authentic 1987 Atari/Apple II 8-bit top-down exorcism survival horror.
 * Features chunky multi-frame pixel sprites, gnarled dark woods, candlelit chapel,
 * ritual boss sanctum, dynamic horror lantern darkness, and iconic red-on-black MORTIS card.
 */
export class FaithHorrorGame implements DiskApp {
  public readonly id = 'faith-87';
  public readonly phosphorTint = '#EFEFEF';

  private audio!: AudioSynth;
  private readonly shell = new ArcadeShell({
    gameId: 'faith-87',
    title: "FAITH '87",
    controlHint: 'ARROWS/WASD MOVE · HOLD SPACE RAISE CROSS',
    accent: '#E11D48',
    initialLives: 3,
  });

  private chapter: FaithChapterConfig = getFaithChapterConfig(1);
  private readonly keys = new Set<string>();
  private pointerHold = false;

  // Priest state
  private px = 320;
  private py = 392;
  private faceX = 0;
  private faceY = -1;
  private walkDist = 0;
  private holdingCross = false;
  private invulnTimer = 0;
  private pulseTimer = 0;
  private glitchFlash = 0;
  private lightningFlash = 0;

  // Arena entities
  private obstacles: ObstacleRect[] = [];
  private enemies: HorrorEntity[] = [];
  private orbs: DemonOrb[] = [];
  private sigils: SigilNode[] = [];
  private sparks: StaticSpark[] = [];
  private motes: AmbientMote[] = [];
  private chapelKey: { x: number; y: number; collected: boolean } | null = null;
  private chapelDoor = { x: 320, y: ARENA_TOP + 6 };
  private blinkPhase = 0;
  private cachedBeamCtx: CanvasRenderingContext2D | null = null;
  private cachedBeamGrad: CanvasGradient | null = null;
  private darknessSpriteNormal: HTMLCanvasElement | null = null;
  private darknessSpriteCross: HTMLCanvasElement | null = null;

  private getDarknessSprite(radius: number): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const isCross = radius > 190;
    const existing = isCross
      ? this.darknessSpriteCross
      : this.darknessSpriteNormal;
    if (existing) return existing;

    const size = Math.ceil(radius * 2);
    const offscreen = document.createElement('canvas');
    offscreen.width = size;
    offscreen.height = size;
    const octx = offscreen.getContext('2d');
    if (!octx) return null;

    const grad = octx.createRadialGradient(
      radius,
      radius,
      26,
      radius,
      radius,
      radius,
    );
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.0)');
    grad.addColorStop(0.58, 'rgba(3, 3, 6, 0.34)');
    grad.addColorStop(1, 'rgba(2, 2, 4, 0.78)');
    octx.fillStyle = grad;
    octx.fillRect(0, 0, size, size);

    if (isCross) {
      this.darknessSpriteCross = offscreen;
    } else {
      this.darknessSpriteNormal = offscreen;
    }
    return offscreen;
  }

  public init(_ctx: CanvasRenderingContext2D, audio: AudioSynth): void {
    this.audio = audio;
    this.shell.phase = 'TITLE';
    this.shell.score = 0;
    this.shell.level = 1;
    this.shell.lives = 3;
    this.initAmbientMotes();
    this.loadChapter(1);
  }

  public setPaused(paused: boolean): void {
    this.shell.setPaused(paused);
  }

  public dispose(): void {
    this.keys.clear();
    this.pointerHold = false;
  }

  private initAmbientMotes(): void {
    this.motes = [];
    for (let i = 0; i < 24; i++) {
      this.motes.push({
        x: ARENA_LEFT + ((i * 83) % (ARENA_RIGHT - ARENA_LEFT)),
        y: ARENA_TOP + ((i * 59) % (ARENA_BOTTOM - ARENA_TOP)),
        vx: (i % 2 === 0 ? 1 : -1) * (5 + (i % 7)),
        vy: -4 - (i % 5),
        size: i % 3 === 0 ? 2 : 1,
      });
    }
  }

  private startNewRun(): void {
    this.shell.resetRun(3);
    this.audio.playBlip(220, 0.14);
    this.loadChapter(1);
  }

  private loadChapter(chapterNum: number): void {
    this.chapter = getFaithChapterConfig(chapterNum);
    this.px = 320;
    this.py = ARENA_BOTTOM - 34;
    this.faceX = 0;
    this.faceY = -1;
    this.walkDist = 0;
    this.invulnTimer = 1.1;
    this.glitchFlash = 0;
    this.lightningFlash = 0;
    this.orbs = [];
    this.sparks = [];
    this.sigils = [];
    this.chapelKey = null;
    this.obstacles = [];
    this.enemies = [];

    const modeIdx = (chapterNum - 1) % 3;

    if (modeIdx === 0) {
      // Chapter I: Dark Woods — gnarled dead trees, chapel key, northern wrought-iron gate
      this.obstacles = [
        { x: 96, y: 120, w: 32, h: 38, kind: 'tree', variant: 0 },
        { x: 204, y: 180, w: 32, h: 38, kind: 'tree', variant: 1 },
        { x: 406, y: 158, w: 32, h: 38, kind: 'tree', variant: 2 },
        { x: 504, y: 112, w: 32, h: 38, kind: 'tree', variant: 0 },
        { x: 124, y: 292, w: 32, h: 38, kind: 'tree', variant: 2 },
        { x: 472, y: 288, w: 32, h: 38, kind: 'tree', variant: 1 },
        { x: 256, y: 298, w: 32, h: 38, kind: 'tree', variant: 0 },
        { x: 364, y: 254, w: 32, h: 38, kind: 'tree', variant: 2 },
      ];
      this.chapelKey = { x: 108, y: 214, collected: false };

      const spawns: Array<[number, number]> = [
        [152, 134],
        [496, 204],
        [324, 152],
        [528, 336],
        [90, 344],
        [290, 212],
      ];
      for (let i = 0; i < this.chapter.enemyCount; i++) {
        const [sx, sy] = spawns[i % spawns.length];
        this.enemies.push({
          x: sx,
          y: sy,
          kind: 'stalker',
          hp: 1.55,
          maxHp: 1.55,
          speed: this.chapter.enemySpeed + (i % 2) * 8,
          staggered: false,
          fireCooldown: 0,
          phase: i * 1.4,
        });
      }
    } else if (modeIdx === 1) {
      // Chapter II: The Chapel — pews & 3 corrupted blood-chalk sigils
      this.obstacles = [
        { x: 120, y: 168, w: 120, h: 20, kind: 'pew', variant: 0 },
        { x: 400, y: 168, w: 120, h: 20, kind: 'pew', variant: 1 },
        { x: 120, y: 266, w: 120, h: 20, kind: 'pew', variant: 1 },
        { x: 400, y: 266, w: 120, h: 20, kind: 'pew', variant: 0 },
      ];
      this.sigils = [
        { x: 112, y: 116, progress: 0, purified: false },
        { x: 528, y: 116, progress: 0, purified: false },
        { x: 320, y: 218, progress: 0, purified: false },
      ];

      const spawns: Array<[number, number]> = [
        [180, 120],
        [462, 120],
        [92, 232],
        [548, 232],
        [320, 114],
        [194, 340],
      ];
      for (let i = 0; i < this.chapter.enemyCount; i++) {
        const [sx, sy] = spawns[i % spawns.length];
        this.enemies.push({
          x: sx,
          y: sy,
          kind: i % 2 === 0 ? 'cultist' : 'stalker',
          hp: 1.85,
          maxHp: 1.85,
          speed: this.chapter.enemySpeed + (i % 3) * 6,
          staggered: false,
          fireCooldown: 0,
          phase: i * 1.1,
        });
      }
    } else {
      // Chapter III: The Unspeakable — cracked gothic pillars & towering horned demon
      this.obstacles = [
        { x: 136, y: 186, w: 30, h: 30, kind: 'pillar', variant: 0 },
        { x: 474, y: 186, w: 30, h: 30, kind: 'pillar', variant: 1 },
        { x: 136, y: 318, w: 30, h: 30, kind: 'pillar', variant: 1 },
        { x: 474, y: 318, w: 30, h: 30, kind: 'pillar', variant: 0 },
      ];
      this.enemies.push({
        x: 320,
        y: 146,
        kind: 'boss',
        hp: 7.2,
        maxHp: 7.2,
        speed: this.chapter.enemySpeed,
        staggered: false,
        fireCooldown: 1.4,
        phase: 0,
      });
    }
  }

  public onKey(type: 'down' | 'up', code: string): void {
    if (type === 'down') {
      this.keys.add(code);
      if (
        (this.shell.phase === 'TITLE' || this.shell.phase === 'GAME_OVER') &&
        (code === 'Space' || code === 'Enter')
      ) {
        this.startNewRun();
      }
    } else {
      this.keys.delete(code);
    }
  }

  public onPointer(type: 'down' | 'move' | 'up', x: number, y: number): void {
    if (type === 'down') {
      if (this.shell.phase === 'TITLE' || this.shell.phase === 'GAME_OVER') {
        this.startNewRun();
        return;
      }
      this.pointerHold = true;
      this.aimToward(x, y);
    } else if (type === 'move' && this.pointerHold) {
      this.aimToward(x, y);
    } else if (type === 'up') {
      this.pointerHold = false;
    }
  }

  private aimToward(x: number, y: number): void {
    const dx = x - this.px;
    const dy = y - this.py;
    const len = Math.hypot(dx, dy);
    if (len > 4) {
      this.faceX = dx / len;
      this.faceY = dy / len;
    }
  }

  private spawnSparks(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const spd = 42 + Math.random() * 90;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color,
        life: 0.24 + Math.random() * 0.24,
      });
    }
  }

  private collidesObstacle(x: number, y: number, r: number): boolean {
    for (const o of this.obstacles) {
      if (
        x + r > o.x &&
        x - r < o.x + o.w &&
        y + r > o.y &&
        y - r < o.y + o.h
      ) {
        return true;
      }
    }
    return false;
  }

  private damagePriest(): boolean {
    if (this.invulnTimer > 0) return false;
    this.shell.lives -= 1;
    this.glitchFlash = 0.42;
    this.invulnTimer = 1.6;
    this.spawnSparks(this.px, this.py, '#EF4444', 18);
    this.audio.playHorrorStinger();

    if (this.shell.lives <= 0) {
      this.shell.triggerGameOver();
      return true;
    }

    for (const e of this.enemies) {
      const dx = e.x - this.px;
      const dy = e.y - this.py;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 105) {
        e.x = Math.max(
          ARENA_LEFT + 20,
          Math.min(ARENA_RIGHT - 20, e.x + (dx / d) * 74),
        );
        e.y = Math.max(
          ARENA_TOP + 20,
          Math.min(ARENA_BOTTOM - 20, e.y + (dy / d) * 74),
        );
      }
    }
    return false;
  }

  private advanceChapter(): void {
    const nextChapter = this.shell.level + 1;
    const nextCfg = getFaithChapterConfig(nextChapter);
    this.shell.addScore(500);
    this.audio.playLevelClear();
    this.shell.triggerLevelClear(nextChapter, nextCfg.name, nextCfg.subtitle);
  }

  public update(dt: number): void {
    this.blinkPhase += dt;

    // Gentle drifting ambient ash/fog particles even on title screen
    for (const m of this.motes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.x < ARENA_LEFT) m.x = ARENA_RIGHT;
      if (m.x > ARENA_RIGHT) m.x = ARENA_LEFT;
      if (m.y < ARENA_TOP) m.y = ARENA_BOTTOM;
      if (m.y > ARENA_BOTTOM) m.y = ARENA_TOP;
    }

    if (
      this.shell.tickLevelBanner(dt, () => {
        this.loadChapter(this.shell.level);
      })
    ) {
      return;
    }

    if (this.shell.phase !== 'PLAYING') return;

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.glitchFlash > 0) this.glitchFlash = Math.max(0, this.glitchFlash - dt);
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt);
    }

    // 1. Priest movement + crucifix channeling
    this.holdingCross = this.keys.has('Space') || this.pointerHold;

    let kx = 0;
    let ky = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) kx -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) kx += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) ky -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) ky += 1;

    if (kx !== 0 || ky !== 0) {
      const mag = Math.hypot(kx, ky) || 1;
      const nxDir = kx / mag;
      const nyDir = ky / mag;
      this.faceX = nxDir;
      this.faceY = nyDir;

      const moveSpeed = this.holdingCross ? 64 : 150;
      const stepDist = moveSpeed * dt;
      this.walkDist += stepDist;

      const nextX = Math.max(
        ARENA_LEFT + 14,
        Math.min(ARENA_RIGHT - 14, this.px + nxDir * stepDist),
      );
      const nextY = Math.max(
        ARENA_TOP + 16,
        Math.min(ARENA_BOTTOM - 14, this.py + nyDir * stepDist),
      );

      if (!this.collidesObstacle(nextX, this.py, 11)) {
        this.px = nextX;
      }
      if (!this.collidesObstacle(this.px, nextY, 11)) {
        this.py = nextY;
      }
    }

    if (this.holdingCross) {
      this.pulseTimer -= dt;
      if (this.pulseTimer <= 0) {
        this.pulseTimer = 0.24;
        this.audio.playExorcismPulse();
      }
    } else {
      this.pulseTimer = 0;
    }

    // 2. Chapter I Key & Chapel Gate logic
    if (this.chapelKey) {
      if (
        !this.chapelKey.collected &&
        Math.hypot(this.px - this.chapelKey.x, this.py - this.chapelKey.y) < 24
      ) {
        this.chapelKey.collected = true;
        this.shell.addScore(150);
        this.spawnSparks(this.chapelKey.x, this.chapelKey.y, '#FDE047', 16);
        this.audio.playPowerUp();
      }

      if (
        this.chapelKey.collected &&
        Math.hypot(this.px - this.chapelDoor.x, this.py - this.chapelDoor.y) < 30
      ) {
        this.advanceChapter();
        return;
      }
    }

    // 3. Chapter II Sigil purification
    if (this.sigils.length > 0) {
      let purifiedCount = 0;
      for (const sigil of this.sigils) {
        if (sigil.purified) {
          purifiedCount += 1;
          continue;
        }
        const dx = sigil.x - this.px;
        const dy = sigil.y - this.py;
        const dist = Math.hypot(dx, dy);
        const dot = dist > 0.1 ? (dx / dist) * this.faceX + (dy / dist) * this.faceY : 1;
        if (this.holdingCross && dist < 138 && dot > 0.45) {
          sigil.progress = Math.min(1, sigil.progress + dt * 0.72);
          if (Math.random() < 0.38) {
            this.spawnSparks(sigil.x, sigil.y, '#38BDF8', 2);
          }
          if (sigil.progress >= 1) {
            sigil.purified = true;
            purifiedCount += 1;
            this.shell.addScore(250);
            this.spawnSparks(sigil.x, sigil.y, '#FDE047', 20);
            this.audio.playPowerUp();
          }
        }
      }
      if (purifiedCount === this.sigils.length) {
        this.advanceChapter();
        return;
      }
    }

    // 4. Update enemies & crucifix exorcism lock
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.phase += dt * 4.2;
      e.staggered = false;

      const dxToEnemy = e.x - this.px;
      const dyToEnemy = e.y - this.py;
      const dist = Math.hypot(dxToEnemy, dyToEnemy) || 1;
      const dot = (dxToEnemy / dist) * this.faceX + (dyToEnemy / dist) * this.faceY;

      // Check if trapped inside priest's raised crucifix ward cone
      const wardRange = 142;
      if (this.holdingCross && dist < wardRange && dot > 0.44) {
        e.staggered = true;
        e.hp -= dt * 1.18;
        const pushSpeed = e.kind === 'boss' ? 18 : 66;
        const pushX = e.x + (dxToEnemy / dist) * pushSpeed * dt;
        const pushY = e.y + (dyToEnemy / dist) * pushSpeed * dt;
        if (!this.collidesObstacle(pushX, e.y, 12)) {
          e.x = Math.max(ARENA_LEFT + 18, Math.min(ARENA_RIGHT - 18, pushX));
        }
        if (!this.collidesObstacle(e.x, pushY, 12)) {
          e.y = Math.max(ARENA_TOP + 18, Math.min(ARENA_BOTTOM - 18, pushY));
        }

        if (Math.random() < 0.45) {
          this.spawnSparks(e.x, e.y, '#FEF08A', 2);
        }

        if (e.hp <= 0) {
          const isBoss = e.kind === 'boss';
          this.shell.addScore(isBoss ? 1000 : 200);
          this.spawnSparks(e.x, e.y, '#FFFFFF', isBoss ? 32 : 16);
          this.spawnSparks(e.x, e.y, '#EF4444', isBoss ? 22 : 10);
          this.audio.playExplosion();
          this.enemies.splice(i, 1);
          if (isBoss) {
            this.advanceChapter();
            return;
          }
          continue;
        }
      }

      if (!e.staggered) {
        if (e.kind === 'boss') {
          const targetX = this.px + Math.sin(e.phase * 0.45) * 116;
          const targetY = 148 + Math.sin(e.phase * 0.35) * 44;
          const bdx = targetX - e.x;
          const bdy = targetY - e.y;
          const bDist = Math.hypot(bdx, bdy) || 1;
          e.x = Math.max(
            ARENA_LEFT + 34,
            Math.min(ARENA_RIGHT - 34, e.x + (bdx / bDist) * e.speed * dt),
          );
          e.y = Math.max(
            ARENA_TOP + 34,
            Math.min(ARENA_BOTTOM - 94, e.y + (bdy / bDist) * e.speed * dt),
          );

          e.fireCooldown -= dt;
          if (e.fireCooldown <= 0) {
            e.fireCooldown = 1.65;
            this.lightningFlash = 0.16;
            const aimAngle = Math.atan2(this.py - e.y, this.px - e.x);
            for (const spread of [-0.28, 0, 0.28]) {
              this.orbs.push({
                x: e.x,
                y: e.y + 8,
                vx: Math.cos(aimAngle + spread) * 136,
                vy: Math.sin(aimAngle + spread) * 136,
                life: 3.4,
                spin: 0,
              });
            }
            this.audio.playLaser();
          }
        } else {
          const dirX = -dxToEnemy / dist;
          const dirY = -dyToEnemy / dist;
          const wobble = Math.sin(e.phase) * 0.28;
          const mx = dirX - dirY * wobble;
          const my = dirY + dirX * wobble;
          const mLen = Math.hypot(mx, my) || 1;

          const nx = e.x + (mx / mLen) * e.speed * dt;
          const ny = e.y + (my / mLen) * e.speed * dt;
          if (!this.collidesObstacle(nx, e.y, 11)) e.x = nx;
          if (!this.collidesObstacle(e.x, ny, 11)) e.y = ny;
        }
      }

      const hitRadius = e.kind === 'boss' ? 28 : 16;
      if (Math.hypot(e.x - this.px, e.y - this.py) < hitRadius) {
        if (this.damagePriest()) return;
      }
    }

    // 5. Update crimson boss orbs
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const orb = this.orbs[i];
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
      orb.life -= dt;
      orb.spin += dt * 9;
      if (
        orb.life <= 0 ||
        orb.x < ARENA_LEFT ||
        orb.x > ARENA_RIGHT ||
        orb.y < ARENA_TOP ||
        orb.y > ARENA_BOTTOM ||
        this.collidesObstacle(orb.x, orb.y, 5)
      ) {
        this.orbs.splice(i, 1);
        continue;
      }
      if (Math.hypot(orb.x - this.px, orb.y - this.py) < 13) {
        this.orbs.splice(i, 1);
        if (this.damagePriest()) return;
      }
    }

    // 6. Update static sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.life -= dt;
      if (sp.life <= 0) this.sparks.splice(i, 1);
    }
  }

  // =========================================================================
  // AUTHENTIC 1987 FAITH PIXEL ART ENVIRONMENT & SPRITE RENDERERS
  // =========================================================================

  private renderEnvironmentBackdrop(ctx: CanvasRenderingContext2D): void {
    const modeIdx = (this.chapter.chapter - 1) % 3;

    // Base nocturnal floor fill
    if (this.glitchFlash > 0 && Math.floor(this.blinkPhase * 30) % 2 === 0) {
      ctx.fillStyle = '#2A0508';
    } else if (this.lightningFlash > 0) {
      ctx.fillStyle = '#180B12';
    } else {
      ctx.fillStyle = '#030306';
    }
    ctx.fillRect(0, ARCADE_PLAYFIELD_Y, ARCADE_PLAYFIELD_WIDTH, ARCADE_PLAYFIELD_HEIGHT);

    if (modeIdx === 0) {
      // CHAPTER I — DARK WOODS: moonlit dirt trail + scattered pine needles + wrought-iron fence border
      ctx.fillStyle = '#070E0D';
      ctx.fillRect(
        ARENA_LEFT,
        ARENA_TOP,
        ARENA_RIGHT - ARENA_LEFT,
        ARENA_BOTTOM - ARENA_TOP,
      );

      // Winding moonlit dirt path leading from start up to the Chapel Gate
      ctx.fillStyle = '#14171A';
      px(ctx, 296, ARENA_TOP + 8, 24, 174);
      px(ctx, 114, 206, 98, 14);
      ctx.fillStyle = '#1E2328';
      for (let i = 0; i < 18; i++) {
        const sy = ARENA_TOP + 16 + i * 20;
        const sx = 304 + ((i * 19) % 28);
        px(ctx, sx, sy, 3, 1);
      }

      // Scattered cold-indigo pine tufts across forest floor
      ctx.fillStyle = '#0F2522';
      for (let i = 0; i < 36; i++) {
        const tx = ARENA_LEFT + 12 + ((i * 71) % (ARENA_RIGHT - ARENA_LEFT - 24));
        const ty = ARENA_TOP + 16 + ((i * 53) % (ARENA_BOTTOM - ARENA_TOP - 32));
        px(ctx, tx, ty, 2, 1);
        px(ctx, tx + 2, ty - 2, 1, 2);
      }
    } else if (modeIdx === 1) {
      // CHAPTER II — THE CHAPEL: cracked checkered cathedral flagstones + crimson aisle carpet + altar
      for (let gx = ARENA_LEFT; gx < ARENA_RIGHT; gx += 32) {
        for (let gy = ARENA_TOP; gy < ARENA_BOTTOM; gy += 32) {
          const isAlt = ((gx + gy) / 32) % 2 === 0;
          ctx.fillStyle = isAlt ? '#090A10' : '#0E1019';
          ctx.fillRect(gx, gy, 32, 32);
        }
      }

      // Crimson sanctuary carpet runner down the center aisle
      ctx.fillStyle = '#3B0A10';
      ctx.fillRect(284, ARENA_TOP + 14, 72, ARENA_BOTTOM - ARENA_TOP - 20);
      ctx.fillStyle = '#7F1D1D';
      ctx.fillRect(288, ARENA_TOP + 14, 4, ARENA_BOTTOM - ARENA_TOP - 20);
      ctx.fillRect(348, ARENA_TOP + 14, 4, ARENA_BOTTOM - ARENA_TOP - 20);

      // Faint blue stained-glass moonlight beams spilling from side lancet windows
      ctx.fillStyle = 'rgba(56, 189, 248, 0.06)';
      ctx.beginPath();
      ctx.moveTo(ARENA_LEFT, 130);
      ctx.lineTo(ARENA_LEFT + 120, 174);
      ctx.lineTo(ARENA_LEFT + 120, 212);
      ctx.lineTo(ARENA_LEFT, 168);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(ARENA_RIGHT, 130);
      ctx.lineTo(ARENA_RIGHT - 120, 174);
      ctx.lineTo(ARENA_RIGHT - 120, 212);
      ctx.lineTo(ARENA_RIGHT, 168);
      ctx.closePath();
      ctx.fill();

      // Northern Altar & flickering pixel candles
      ctx.fillStyle = '#1E1B24';
      px(ctx, 272, ARENA_TOP + 6, 48, 12);
      ctx.fillStyle = '#7F1D1D';
      px(ctx, 276, ARENA_TOP + 14, 40, 4);
      // Altar candles
      const candleFlicker = Math.floor(this.blinkPhase * 12) % 2;
      for (const cx of [282, 354]) {
        ctx.fillStyle = '#E4E4E7';
        px(ctx, cx, ARENA_TOP + 2, 2, 5);
        ctx.fillStyle = candleFlicker === 0 ? '#FDE047' : '#FB923C';
        px(ctx, cx, ARENA_TOP - 2, 2, 2);
      }
    } else {
      // CHAPTER III — THE UNSPEAKABLE: obsidian ritual sanctum with giant blood-chalk pentagram & braziers
      ctx.fillStyle = '#070408';
      ctx.fillRect(
        ARENA_LEFT,
        ARENA_TOP,
        ARENA_RIGHT - ARENA_LEFT,
        ARENA_BOTTOM - ARENA_TOP,
      );

      // Giant glowing ritual pentagram etched into the sanctum floor
      const cx = 320;
      const cy = 248;
      const rad = 112;
      const pulse = 0.28 + Math.sin(this.blinkPhase * 3.5) * 0.1;
      ctx.save();
      ctx.strokeStyle = `rgba(220, 38, 38, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, rad - 8, 0, Math.PI * 2);
      ctx.stroke();

      // 5-pointed inverted star lines
      const pts: Array<[number, number]> = [];
      for (let i = 0; i < 5; i++) {
        const a = Math.PI / 2 + (i * Math.PI * 2) / 5;
        pts.push([cx + Math.cos(a) * (rad - 10), cy + Math.sin(a) * (rad - 10)]);
      }
      ctx.beginPath();
      for (let i = 0; i <= 5; i++) {
        const [sx, sy] = pts[(i * 2) % 5];
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.restore();

      // 4 Corner flaming ritual braziers
      const f = Math.floor(this.blinkPhase * 10) % 2;
      for (const [bx, by] of [
        [ARENA_LEFT + 22, ARENA_TOP + 22],
        [ARENA_RIGHT - 28, ARENA_TOP + 22],
        [ARENA_LEFT + 22, ARENA_BOTTOM - 28],
        [ARENA_RIGHT - 28, ARENA_BOTTOM - 28],
      ]) {
        ctx.fillStyle = '#27272A';
        px(ctx, bx, by, 6, 5);
        ctx.fillStyle = '#DC2626';
        px(ctx, bx + 2, by - 4 - f * 2, 4, 3);
        ctx.fillStyle = '#FDE047';
        px(ctx, bx + 4, by - 2 - f * 2, 2, 2);
      }
    }

    // Crisp outer wrought-iron / gothic border frame
    ctx.strokeStyle = modeIdx === 2 ? '#7F1D1D' : '#27272A';
    ctx.lineWidth = 2;
    ctx.strokeRect(
      ARENA_LEFT - 4,
      ARENA_TOP - 4,
      ARENA_RIGHT - ARENA_LEFT + 8,
      ARENA_BOTTOM - ARENA_TOP + 8,
    );
  }

  private drawObstacle(ctx: CanvasRenderingContext2D, o: ObstacleRect): void {
    if (o.kind === 'tree') {
      // Haunting gnarled dead FAITH forest tree with spreading roots & jagged skeletal limbs
      const x = o.x;
      const y = o.y;
      // Ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      px(ctx, x - 2, y + 32, 18, 4);
      // Gnarled trunk & crooked roots
      ctx.fillStyle = '#1E1B18';
      px(ctx, x + 10, y + 12, 6, 12);
      px(ctx, x + 6, y + 32, 3, 2);
      px(ctx, x + 20, y + 32, 4, 2);
      // Cold moonlight bark highlight
      ctx.fillStyle = '#334155';
      px(ctx, x + 10, y + 14, 2, 9);
      // Skeletal dark-indigo pine/dead branches
      ctx.fillStyle = '#132A2E';
      px(ctx, x + 2, y + 10, 14, 5);
      px(ctx, x + 6, y + 4, 10, 4);
      px(ctx, x + 10, y - 2, 6, 4);
      // Jagged dead twig silhouettes reaching outward
      ctx.fillStyle = '#1E3A40';
      if (o.variant % 2 === 0) {
        px(ctx, x - 4, y + 8, 4, 1);
        px(ctx, x + 26, y + 12, 4, 1);
        px(ctx, x + 4, y + 2, 3, 1);
      } else {
        px(ctx, x - 2, y + 14, 4, 1);
        px(ctx, x + 24, y + 6, 5, 1);
      }
    } else if (o.kind === 'pew') {
      // Carved dark-mahogany church pew with backrest highlight
      ctx.fillStyle = '#2B1408';
      ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.fillStyle = '#5C2B10';
      ctx.fillRect(o.x + 2, o.y + 2, o.w - 4, 5);
      ctx.fillStyle = '#3F1D0B';
      ctx.fillRect(o.x + 2, o.y + 9, o.w - 4, 7);
      // Brass end-caps
      ctx.fillStyle = '#78350F';
      ctx.fillRect(o.x, o.y, 6, o.h);
      ctx.fillRect(o.x + o.w - 6, o.y, 6, o.h);
    } else {
      // Cracked gothic sanctum stone pillar with chiseled bevel
      ctx.fillStyle = '#18181F';
      ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.fillStyle = '#2E2E3B';
      ctx.fillRect(o.x + 2, o.y + 2, o.w - 4, 4);
      ctx.fillRect(o.x + 2, o.y + 2, 4, o.h - 4);
      ctx.fillStyle = '#09090D';
      px(ctx, o.x + 10, o.y + 10, 2, 5);
      px(ctx, o.x + 14, o.y + 18, 4, 1);
    }
  }

  private drawPriest(ctx: CanvasRenderingContext2D): void {
    const blinkHide =
      this.invulnTimer > 0 && Math.floor(this.blinkPhase * 14) % 2 === 0;
    if (blinkHide) return;

    const x = Math.round(this.px / 2) * 2;
    const y = Math.round(this.py / 2) * 2;
    const walkStep = Math.floor(this.walkDist / 16) % 2;

    // 1. Dithered holy exorcism light cone + crackling pixel ward arcs
    if (this.holdingCross) {
      const angle = Math.atan2(this.faceY, this.faceX);
      ctx.save();
      const grad = ctx.createRadialGradient(x, y, 8, x, y, 142);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0.44)');
      grad.addColorStop(0.55, 'rgba(254, 240, 138, 0.16)');
      grad.addColorStop(1, 'rgba(254, 240, 138, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, 142, angle - 0.54, angle + 0.54);
      ctx.closePath();
      ctx.fill();

      // Flickering retro 8-bit ward perimeter arcs
      const pulseR = 68 + ((Math.floor(this.blinkPhase * 22) * 14) % 70);
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, pulseR, angle - 0.48, angle + 0.48);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.arc(x, y, 138, angle - 0.52, angle + 0.52);
      ctx.stroke();
      ctx.restore();
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    px(ctx, x - 8, y + 14, 8, 2);

    // 2. Iconic tall lanky FAITH cobalt-blue priest (John Ward)
    // Dark boots stepping
    ctx.fillStyle = '#0F172A';
    px(ctx, x - 6, y + 12 + (walkStep === 0 ? 0 : 2), 2, 2);
    px(ctx, x + 2, y + 12 + (walkStep === 1 ? 0 : 2), 2, 2);

    // Cobalt cassock robe & billowing hem
    ctx.fillStyle = '#1D4ED8';
    px(ctx, x - 8, y - 4, 8, 9);
    px(ctx, x - 10, y + 8, 10, 3);
    // Bright cobalt highlight fold down chest & shoulders
    ctx.fillStyle = '#3B82F6';
    px(ctx, x - 6, y - 4, 4, 8);
    px(ctx, x - 8, y - 4, 8, 2);
    // Outstretched sleeve toward facing direction
    ctx.fillStyle = '#2563EB';
    px(ctx, x + this.faceX * 8 - 2, y - 2 + this.faceY * 6, 3, 2);

    // Crisp iconic white clerical collar
    ctx.fillStyle = '#FFFFFF';
    px(ctx, x - 4, y - 6, 4, 2);

    // Pale pixel face + neat dark hair
    ctx.fillStyle = '#F5CBA7';
    px(ctx, x - 4, y - 14, 4, 4);
    ctx.fillStyle = '#1E293B';
    px(ctx, x - 6, y - 18, 6, 2);
    px(ctx, x - 6, y - 14, 1, 2);
    px(ctx, x + 4, y - 14, 1, 2);
    // Tiny stark eyes
    ctx.fillStyle = '#09090B';
    px(ctx, x - 2, y - 12, 1, 1);
    px(ctx, x + 2, y - 12, 1, 1);

    // 3. Raised glowing Crucifix with radiant pixel aura when channeling
    const crossX = Math.round((x + this.faceX * 16) / 2) * 2;
    const crossY = Math.round((y - 2 + this.faceY * 16) / 2) * 2;
    if (this.holdingCross) {
      ctx.fillStyle = 'rgba(254, 240, 138, 0.32)';
      px(ctx, crossX - 8, crossY - 12, 9, 12);
    }
    ctx.fillStyle = this.holdingCross ? '#FEF08A' : '#E4E4E7';
    px(ctx, crossX - 2, crossY - 10, 2, 9);
    px(ctx, crossX - 6, crossY - 6, 6, 2);
    if (this.holdingCross) {
      ctx.fillStyle = '#FFFFFF';
      px(ctx, crossX, crossY - 6, 1, 3);
    }
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: HorrorEntity): void {
    const jitterX = e.staggered ? Math.round((Math.random() - 0.5) * 6) : 0;
    const jitterY = e.staggered ? Math.round((Math.random() - 0.5) * 6) : 0;
    const x = Math.round((e.x + jitterX) / 2) * 2;
    const y = Math.round((e.y + jitterY) / 2) * 2;
    const twitch = Math.floor(e.phase * 2.2) % 2;

    if (e.kind === 'boss') {
      // TOWERING HORNED DEMON — THE UNSPEAKABLE
      const flap = Math.round(Math.sin(e.phase * 1.4) * 6);
      const primary = e.staggered ? '#FFFFFF' : '#B91C1C';
      const bright = e.staggered ? '#FEF08A' : '#EF4444';
      const dark = '#450A0A';

      // Pulsing dark crimson aura
      ctx.fillStyle = 'rgba(220, 38, 38, 0.16)';
      ctx.beginPath();
      ctx.arc(x, y, 42 + Math.sin(e.phase) * 4, 0, Math.PI * 2);
      ctx.fill();

      // Jagged flapping bat wings
      ctx.fillStyle = dark;
      px(ctx, x - 44, y - 16 + flap, 12, 10);
      px(ctx, x + 20, y - 16 + flap, 12, 10);
      ctx.fillStyle = primary;
      px(ctx, x - 38, y - 22 + flap, 9, 4);
      px(ctx, x + 20, y - 22 + flap, 9, 4);

      // Massive curved ivory-tipped horns
      ctx.fillStyle = '#E4E4E7';
      px(ctx, x - 26, y - 40, 3, 5);
      px(ctx, x + 20, y - 40, 3, 5);
      ctx.fillStyle = primary;
      px(ctx, x - 22, y - 32, 4, 5);
      px(ctx, x + 14, y - 32, 4, 5);

      // Skull-like demon head & hulking torso
      ctx.fillStyle = primary;
      px(ctx, x - 16, y - 24, 16, 11);
      px(ctx, x - 22, y - 2, 22, 14);
      // Glowing molten ribcage fissures
      ctx.fillStyle = bright;
      px(ctx, x - 12, y + 2, 12, 2);
      px(ctx, x - 10, y + 8, 10, 2);
      px(ctx, x - 6, y + 14, 6, 2);

      // Abyssal eye sockets & glaring yellow pupils
      ctx.fillStyle = '#030306';
      px(ctx, x - 12, y - 18, 4, 3);
      px(ctx, x + 4, y - 18, 4, 3);
      px(ctx, x - 8, y - 8, 8, 3);
      ctx.fillStyle = '#FEF08A';
      px(ctx, x - 10, y - 16, 2, 1);
      px(ctx, x + 6, y - 16, 2, 1);

      // Boss health bar
      const pct = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = '#18181B';
      ctx.fillRect(x - 32, y - 50, 64, 6);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(x - 31, y - 49, Math.round(62 * pct), 4);
      return;
    }

    if (e.kind === 'cultist') {
      // CRIMSON HOODED CULTIST
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      px(ctx, x - 8, y + 14, 8, 2);

      // Pointed crimson cowl & sweeping robes
      ctx.fillStyle = e.staggered ? '#FFFFFF' : '#991B1B';
      px(ctx, x - 10, y - 8, 10, 12);
      px(ctx, x - 6, y - 16, 6, 4);
      px(ctx, x - 4, y - 22, 4, 3);
      ctx.fillStyle = e.staggered ? '#FEF08A' : '#DC2626';
      px(ctx, x - 8, y - 6, 3, 10);
      // Abyssal face void inside hood
      ctx.fillStyle = '#030306';
      px(ctx, x - 4, y - 12, 4, 4);
      ctx.fillStyle = '#FDE047';
      px(ctx, x - 4, y - 10, 1, 1);
      px(ctx, x + 2, y - 10, 1, 1);
      // Flickering occult red lantern in hand
      ctx.fillStyle = twitch === 0 ? '#EF4444' : '#FDE047';
      px(ctx, x + 10, y - 2, 2, 3);
    } else {
      // GAUNT TWITCHING WOODLAND APPARITION (Amy-inspired FAITH stalker)
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      px(ctx, x - 8, y + 14, 8, 2);

      const bone = e.staggered ? '#FEF08A' : '#E4E4E7';
      const shade = e.staggered ? '#FFFFFF' : '#71717A';

      // Tangled dark hair crown + pale elongated skull
      ctx.fillStyle = '#09090B';
      px(ctx, x - 8, y - 18, 8, 5);
      ctx.fillStyle = bone;
      px(ctx, x - 6, y - 16, 6, 5);
      // Hollow screaming mouth & crimson pinpoint eyes
      ctx.fillStyle = '#030306';
      px(ctx, x - 4, y - 10, 4, 2);
      ctx.fillStyle = '#EF4444';
      px(ctx, x - 4, y - 14, 1, 1);
      px(ctx, x + 2, y - 14, 1, 1);

      // Hunched ragged tunic & creepy twitching spider-arms
      ctx.fillStyle = shade;
      px(ctx, x - 4, y - 6, 4, 9);
      ctx.fillStyle = bone;
      // Left crooked claw arm
      px(ctx, x - 14, y - 4 + twitch * 4, 5, 1);
      px(ctx, x - 16, y - 2 + twitch * 4, 1, 3);
      // Right crooked claw arm
      px(ctx, x + 4, y - 2 - twitch * 4, 5, 1);
      px(ctx, x + 14, y - twitch * 4, 1, 3);
      // Skittering legs
      px(ctx, x - 6, y + 10 + twitch * 2, 2, 3);
      px(ctx, x + 2, y + 12 - twitch * 2, 2, 3);
    }

    // Mini exorcism banishment bar when hurt
    if (e.hp < e.maxHp) {
      const pct = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = '#18181B';
      ctx.fillRect(x - 14, y - 26, 28, 4);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(x - 13, y - 25, Math.round(26 * pct), 2);
    }
  }

  private renderHorrorDarknessMask(ctx: CanvasRenderingContext2D): void {
    // Dynamic nocturnal vignette centered on priest using pre-baked radial sprite + 4 margin fills
    // (eliminates expensive per-frame full-arena createRadialGradient rasterization on mobile)
    ctx.save();
    const aLeft = ARENA_LEFT - 4;
    const aTop = ARENA_TOP - 4;
    const aRight = ARENA_RIGHT + 4;
    const aBottom = ARENA_BOTTOM + 4;
    const aWidth = aRight - aLeft;
    const aHeight = aBottom - aTop;

    const radius = this.holdingCross ? 225 : 158;
    const sprite = this.getDarknessSprite(radius);
    if (sprite) {
      ctx.beginPath();
      ctx.rect(aLeft, aTop, aWidth, aHeight);
      ctx.clip();

      const sx = Math.round(this.px - radius);
      const sy = Math.round(this.py - radius);
      const sSize = sprite.width;
      ctx.drawImage(sprite, sx, sy);

      ctx.fillStyle = 'rgba(2, 2, 4, 0.78)';
      if (sy > aTop) {
        ctx.fillRect(aLeft, aTop, aWidth, sy - aTop);
      }
      if (sy + sSize < aBottom) {
        ctx.fillRect(aLeft, sy + sSize, aWidth, aBottom - (sy + sSize));
      }
      const midTop = Math.max(aTop, sy);
      const midBottom = Math.min(aBottom, sy + sSize);
      const midH = Math.max(0, midBottom - midTop);
      if (midH > 0) {
        if (sx > aLeft) {
          ctx.fillRect(aLeft, midTop, sx - aLeft, midH);
        }
        if (sx + sSize < aRight) {
          ctx.fillRect(sx + sSize, midTop, aRight - (sx + sSize), midH);
        }
      }
    } else {
      const grad = ctx.createRadialGradient(
        this.px,
        this.py,
        26,
        this.px,
        this.py,
        radius,
      );
      grad.addColorStop(0, 'rgba(0, 0, 0, 0.0)');
      grad.addColorStop(0.58, 'rgba(3, 3, 6, 0.34)');
      grad.addColorStop(1, 'rgba(2, 2, 4, 0.78)');
      ctx.fillStyle = grad;
      ctx.fillRect(aLeft, aTop, aWidth, aHeight);
    }

    // Subtle periodic VHS tracking tear line across CRT
    const tearY =
      ARENA_TOP + ((Math.floor(this.blinkPhase * 42) * 3) % (ARENA_BOTTOM - ARENA_TOP));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.fillRect(ARENA_LEFT, tearY, ARENA_RIGHT - ARENA_LEFT, 2);
    ctx.restore();
  }

  private renderTitleScreen(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.fillStyle = '#030306';
    ctx.fillRect(0, ARCADE_PLAYFIELD_Y, ARCADE_PLAYFIELD_WIDTH, ARCADE_PLAYFIELD_HEIGHT);

    // Eerie crimson moon behind gnarled dead forest horizon
    ctx.fillStyle = '#450A0A';
    ctx.beginPath();
    ctx.arc(468, 134, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7F1D1D';
    ctx.beginPath();
    ctx.arc(468, 134, 34, 0, Math.PI * 2);
    ctx.fill();

    // Jagged dead forest silhouettes across horizon
    ctx.fillStyle = '#0B1318';
    for (let i = 0; i < 16; i++) {
      const tx = 16 + i * 40;
      const th = 48 + ((i * 29) % 44);
      ctx.fillRect(tx, 290 - th, 10, th);
      ctx.fillRect(tx - 12, 290 - th + 16, 34, 6);
      ctx.fillRect(tx - 6, 290 - th + 4, 22, 6);
    }
    ctx.fillStyle = '#06080C';
    ctx.fillRect(0, 290, ARCADE_PLAYFIELD_WIDTH, 190);

    // Looming crimson horned demon silhouette on right
    const bob = Math.round(Math.sin(this.blinkPhase * 2.6) * 4);
    ctx.fillStyle = '#991B1B';
    px(ctx, 412, 136 + bob, 8, 16); // left horn
    px(ctx, 510, 136 + bob, 8, 16); // right horn
    px(ctx, 424, 164 + bob, 44, 34); // skull
    px(ctx, 392, 224 + bob, 76, 40); // shoulders
    ctx.fillStyle = '#030306';
    px(ctx, 438, 180 + bob, 10, 8);
    px(ctx, 482, 180 + bob, 10, 8);
    ctx.fillStyle = '#FEF08A';
    px(ctx, 444, 184 + bob, 4, 2);
    px(ctx, 488, 184 + bob, 4, 2);

    // Radiant golden crucifix light beam cutting from left priest toward the demon (cached)
    if (!this.cachedBeamGrad || this.cachedBeamCtx !== ctx) {
      const beamGrad = ctx.createLinearGradient(168, 252, 420, 200);
      beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
      beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0.0)');
      this.cachedBeamCtx = ctx;
      this.cachedBeamGrad = beamGrad;
    }
    ctx.fillStyle = this.cachedBeamGrad;
    ctx.beginPath();
    ctx.moveTo(168, 252);
    ctx.lineTo(430, 140);
    ctx.lineTo(430, 310);
    ctx.closePath();
    ctx.fill();

    // Large iconic cobalt priest silhouette on left holding up glowing cross
    ctx.fillStyle = '#1D4ED8';
    px(ctx, 98, 244, 22, 36); // cassock
    ctx.fillStyle = '#3B82F6';
    px(ctx, 104, 244, 10, 32);
    ctx.fillStyle = '#FFFFFF';
    px(ctx, 112, 238, 8, 4); // white collar
    ctx.fillStyle = '#F5CBA7';
    px(ctx, 108, 218, 12, 10); // head
    ctx.fillStyle = '#1E293B';
    px(ctx, 104, 210, 16, 5); // hair
    // Outstretched arm & glowing cross
    ctx.fillStyle = '#2563EB';
    px(ctx, 140, 248, 14, 5);
    ctx.fillStyle = '#FEF08A';
    px(ctx, 166, 224, 4, 24);
    px(ctx, 156, 234, 14, 4);
    ctx.fillStyle = '#FFFFFF';
    px(ctx, 168, 230, 2, 10);

    // High-contrast gothic 8-bit title typography
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const glitchShift = Math.sin(this.blinkPhase * 17) > 0.94 ? 3 : 0;
    ctx.fillStyle = '#7F1D1D';
    ctx.font = 'bold 54px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText("F A I T H  ' 8 7", 320 + glitchShift + 2, 108 + 2);
    ctx.fillStyle = '#EF4444';
    ctx.fillText("F A I T H  ' 8 7", 320 + glitchShift, 108);

    ctx.fillStyle = '#D4D4D8';
    ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('CHAPTER I–III · AN UNHOLY EXORCISM', 320, 152);

    // Controls footer box
    ctx.fillStyle = 'rgba(9, 9, 12, 0.86)';
    ctx.fillRect(108, 344, 424, 78);
    ctx.strokeStyle = '#7F1D1D';
    ctx.lineWidth = 2;
    ctx.strokeRect(108, 344, 424, 78);

    ctx.fillStyle = '#A1A1AA';
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('WASD / ARROWS TO MOVE · HOLD SPACE TO RAISE CROSS', 320, 368);

    if (Math.floor(this.blinkPhase * 2.5) % 2 === 0) {
      ctx.fillStyle = '#FEF08A';
      ctx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('PRESS SPACE OR CLICK TO ENTER THE WOODS', 320, 400);
    }
    ctx.restore();
  }

  private renderMortisScreen(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.fillStyle = '#020204';
    ctx.fillRect(0, ARCADE_PLAYFIELD_Y, ARCADE_PLAYFIELD_WIDTH, ARCADE_PLAYFIELD_HEIGHT);

    // Stark 8-bit blood-red skull & inverted cross emblem
    ctx.fillStyle = '#7F1D1D';
    px(ctx, 316, 98, 4, 28);
    px(ctx, 304, 134, 16, 4);
    ctx.fillStyle = '#DC2626';
    px(ctx, 304, 108, 16, 12);
    ctx.fillStyle = '#020204';
    px(ctx, 308, 114, 3, 3);
    px(ctx, 322, 114, 3, 3);

    // Iconic trembling red-on-black M O R T I S typography
    const tear = Math.sin(this.blinkPhase * 24) > 0.92 ? 4 : 0;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#7F1D1D';
    ctx.font = 'bold 64px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('M O R T I S', 322, 238);
    ctx.fillStyle = '#DC2626';
    ctx.fillText('M O R T I S', 320 + tear, 236);

    // VHS glitch slice bar across letters
    if (tear !== 0) {
      ctx.fillStyle = '#020204';
      ctx.fillRect(80, 232, 480, 4);
    }

    ctx.fillStyle = '#A1A1AA';
    ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      `SCORE ${String(this.shell.score).padStart(5, '0')}  ·  ${this.chapter.name}`,
      320,
      304,
    );

    if (Math.floor(this.blinkPhase * 2.4) % 2 === 0) {
      ctx.fillStyle = '#EF4444';
      ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('PRESS SPACE OR CLICK TO TRY AGAIN', 320, 356);
    }
    ctx.restore();
  }

  public render(ctx: CanvasRenderingContext2D): void {
    if (this.shell.phase === 'TITLE') {
      this.renderTitleScreen(ctx);
      this.shell.renderHud(ctx, "FAITH '87");
      return;
    }

    if (this.shell.phase === 'GAME_OVER') {
      this.renderMortisScreen(ctx);
      this.shell.renderHud(ctx, 'MORTIS');
      return;
    }

    ctx.save();
    this.renderEnvironmentBackdrop(ctx);

    // Chapter I northern wrought-iron Chapel Gate & glowing Skeleton Key
    if (this.chapelKey) {
      const unlocked = this.chapelKey.collected;
      // Stone gateposts + iron bars
      ctx.fillStyle = '#3F3F46';
      px(ctx, this.chapelDoor.x - 36, ARENA_TOP - 6, 5, 8);
      px(ctx, this.chapelDoor.x + 26, ARENA_TOP - 6, 5, 8);
      ctx.fillStyle = unlocked ? '#FEF08A' : '#71717A';
      if (unlocked) {
        ctx.fillStyle = 'rgba(254, 240, 138, 0.32)';
        ctx.fillRect(this.chapelDoor.x - 26, ARENA_TOP - 4, 52, 16);
      } else {
        for (let bx = -22; bx <= 22; bx += 8) {
          ctx.fillRect(this.chapelDoor.x + bx, ARENA_TOP - 6, 2, 12);
        }
      }
      ctx.fillStyle = unlocked ? '#FEF08A' : '#A1A1AA';
      ctx.font = 'bold 9px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        unlocked ? 'ENTER CHAPEL ▲' : 'LOCKED CHAPEL GATE',
        this.chapelDoor.x,
        ARENA_TOP + 22,
      );

      if (!unlocked) {
        const kx = Math.round(this.chapelKey.x / 2) * 2;
        const ky =
          Math.round((this.chapelKey.y + Math.sin(this.blinkPhase * 5) * 3) / 2) * 2;
        // Golden key halo
        ctx.fillStyle = 'rgba(250, 204, 21, 0.2)';
        ctx.beginPath();
        ctx.arc(kx + 2, ky, 14 + Math.sin(this.blinkPhase * 6) * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FACC15';
        px(ctx, kx - 8, ky - 4, 4, 4);
        ctx.fillStyle = '#070E0D';
        px(ctx, kx - 6, ky - 2, 2, 2);
        ctx.fillStyle = '#FACC15';
        px(ctx, kx, ky - 2, 6, 2);
        px(ctx, kx + 8, ky + 2, 2, 2);
        ctx.fillStyle = '#FEF08A';
        ctx.font = 'bold 9px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText('KEY', kx + 2, ky - 12);
      }
    }

    // Chapter II blood-chalk corrupted sigils
    for (const s of this.sigils) {
      const purified = s.purified;
      ctx.strokeStyle = purified ? '#38BDF8' : '#DC2626';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 20, 0, Math.PI * 2);
      ctx.stroke();

      if (purified) {
        // Purified holy cyan cross
        ctx.fillStyle = '#38BDF8';
        px(ctx, s.x - 2, s.y - 12, 2, 12);
        px(ctx, s.x - 8, s.y - 4, 8, 2);
      } else {
        // Corrupted inverted pentagram star
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let k = 0; k <= 5; k++) {
          const a = Math.PI / 2 + ((k * 2) % 5) * ((Math.PI * 2) / 5);
          const sx = s.x + Math.cos(a) * 14;
          const sy = s.y + Math.sin(a) * 14;
          if (k === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }

      if (!purified && s.progress > 0) {
        ctx.fillStyle = '#18181B';
        ctx.fillRect(s.x - 18, s.y + 24, 36, 5);
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(s.x - 17, s.y + 25, Math.round(34 * s.progress), 3);
      }
    }

    // Environment obstacles
    for (const o of this.obstacles) {
      this.drawObstacle(ctx, o);
    }

    // Rotating flaming crimson boss orbs
    for (const orb of this.orbs) {
      const ox = Math.round(orb.x / 2) * 2;
      const oy = Math.round(orb.y / 2) * 2;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
      px(ctx, ox - 8, oy - 8, 8, 8);
      ctx.fillStyle = '#EF4444';
      px(ctx, ox - 6, oy - 6, 6, 6);
      ctx.fillStyle = '#FEF08A';
      px(ctx, ox - 2, oy - 2, 2, 2);
    }

    // Entities & priest
    for (const e of this.enemies) {
      this.drawEnemy(ctx, e);
    }
    this.drawPriest(ctx);

    // Static exorcism sparks
    for (const sp of this.sparks) {
      ctx.fillStyle = sp.color;
      px(ctx, sp.x, sp.y, 2, 2);
    }

    // Drifting ash/fog motes
    ctx.fillStyle = 'rgba(212, 212, 216, 0.25)';
    for (const m of this.motes) {
      px(ctx, m.x, m.y, m.size, m.size);
    }

    // Nocturnal lantern darkness vignette + subtle VHS tear
    this.renderHorrorDarknessMask(ctx);

    // Bottom objective bar
    ctx.fillStyle = '#D4D4D8';
    ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    const objectiveText = this.chapelKey
      ? this.chapelKey.collected
        ? 'OBJECTIVE: REACH THE NORTHERN CHAPEL GATE'
        : 'OBJECTIVE: FIND THE CHAPEL KEY · HOLD SPACE TO EXORCISE'
      : this.sigils.length > 0
        ? `OBJECTIVE: PURIFY SIGILS (${this.sigils.filter((s) => s.purified).length}/${this.sigils.length}) WITH SPACE`
        : 'OBJECTIVE: BANISH THE UNSPEAKABLE WITH YOUR CROSS';
    ctx.fillText(objectiveText, ARCADE_PLAYFIELD_WIDTH / 2, ARENA_BOTTOM + 14);
    ctx.restore();

    this.shell.renderHud(ctx, this.chapter.name);
    this.shell.renderOverlay(ctx, this.blinkPhase);
  }
}
