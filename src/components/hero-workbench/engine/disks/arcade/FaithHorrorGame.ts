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

const ARENA_LEFT = 24;
const ARENA_RIGHT = ARCADE_PLAYFIELD_WIDTH - 24;
const ARENA_TOP = ARCADE_PLAYFIELD_Y + 24;
const ARENA_BOTTOM = ARCADE_PLAYFIELD_Y + ARCADE_PLAYFIELD_HEIGHT - 24;

/**
 * FAITH-inspired 1987 8-bit top-down exorcism survival horror disk (`FAITH_87.DSK`).
 * Pitch-black nocturnal arenas, stark primary-color pixel silhouettes, hold-SPACE
 * crucifix channeling that locks & banishes demons, 3 escalating chapters, and
 * signature red-on-black `M O R T I S` defeat screens.
 */
export class FaithHorrorGame implements DiskApp {
  public readonly id = 'faith-87';
  public readonly phosphorTint = '#EFEFEF';

  private audio!: AudioSynth;
  private shell = new ArcadeShell({
    gameId: 'faith-87',
    title: 'FAITH // 1987',
    controlHint: 'WASD / ARROWS MOVE · HOLD SPACE TO RAISE CROSS',
    accent: '#EF4444',
    initialLives: 3,
  });

  private chapter: FaithChapterConfig = getFaithChapterConfig(1);
  private px = 320;
  private py = 365;
  private faceX = 0;
  private faceY = -1;
  private holdingCross = false;
  private pointerHold = false;
  private invulnTimer = 0;
  private exorcismPulseTimer = 0;
  private glitchFlash = 0;
  private blinkPhase = 0;

  // Chapter props & goals
  private obstacles: ObstacleRect[] = [];
  private enemies: HorrorEntity[] = [];
  private orbs: DemonOrb[] = [];
  private sigils: SigilNode[] = [];
  private sparks: StaticSpark[] = [];
  private chapelKey: { x: number; y: number; collected: boolean } | null = null;
  private chapelDoor = { x: 320, y: ARENA_TOP + 12 };

  private keys = new Set<string>();

  public init(_ctx: CanvasRenderingContext2D, audio: AudioSynth): void {
    this.audio = audio;
    this.shell.phase = 'TITLE';
    this.keys.clear();
    this.pointerHold = false;
    this.loadChapter(1);
  }

  private loadChapter(num: number): void {
    this.chapter = getFaithChapterConfig(num);
    this.px = 320;
    this.py = ARENA_BOTTOM - 46;
    this.faceX = 0;
    this.faceY = -1;
    this.holdingCross = false;
    this.invulnTimer = 1.2;
    this.glitchFlash = 0;
    this.orbs = [];
    this.sparks = [];
    this.sigils = [];
    this.chapelKey = null;

    const layoutIdx = (this.chapter.chapter - 1) % 3;

    if (layoutIdx === 0) {
      // Chapter I: Dark Woods — dead pines + golden Chapel Key + Shadow Stalkers
      this.obstacles = [
        { x: 96, y: 112, w: 28, h: 36, kind: 'tree' },
        { x: 516, y: 112, w: 28, h: 36, kind: 'tree' },
        { x: 186, y: 214, w: 28, h: 36, kind: 'tree' },
        { x: 426, y: 214, w: 28, h: 36, kind: 'tree' },
        { x: 114, y: 332, w: 28, h: 36, kind: 'tree' },
        { x: 498, y: 332, w: 28, h: 36, kind: 'tree' },
      ];
      this.chapelKey = { x: 534, y: 204, collected: false };
      this.enemies = Array.from({ length: this.chapter.enemyCount }, (_, i) => ({
        x: 120 + i * 190,
        y: 126 + (i % 2) * 56,
        kind: 'stalker' as const,
        hp: 1.35,
        maxHp: 1.35,
        speed: this.chapter.enemySpeed + (i % 2) * 8,
        staggered: false,
        fireCooldown: 99,
        phase: i * 1.4,
      }));
    } else if (layoutIdx === 1) {
      // Chapter II: The Chapel — pews + 3 corrupted red altar sigils + Crimson Cultists
      this.obstacles = [
        { x: 128, y: 170, w: 92, h: 18, kind: 'pew' },
        { x: 420, y: 170, w: 92, h: 18, kind: 'pew' },
        { x: 128, y: 282, w: 92, h: 18, kind: 'pew' },
        { x: 420, y: 282, w: 92, h: 18, kind: 'pew' },
      ];
      this.sigils = [
        { x: 112, y: 114, progress: 0, purified: false },
        { x: 528, y: 114, progress: 0, purified: false },
        { x: 320, y: 128, progress: 0, purified: false },
      ];
      this.enemies = Array.from({ length: this.chapter.enemyCount }, (_, i) => ({
        x: 92 + (i * 155) % 460,
        y: 108 + (i % 2) * 110,
        kind: 'cultist' as const,
        hp: 1.5,
        maxHp: 1.5,
        speed: this.chapter.enemySpeed + (i % 2) * 6,
        staggered: false,
        fireCooldown: 99,
        phase: i * 1.1,
      }));
    } else {
      // Chapter III: The Unspeakable — 4 stone pillars + Horned Demon boss
      this.obstacles = [
        { x: 144, y: 162, w: 28, h: 28, kind: 'pillar' },
        { x: 468, y: 162, w: 28, h: 28, kind: 'pillar' },
        { x: 144, y: 318, w: 28, h: 28, kind: 'pillar' },
        { x: 468, y: 318, w: 28, h: 28, kind: 'pillar' },
      ];
      this.enemies = [
        {
          x: 320,
          y: 152,
          kind: 'boss',
          hp: 5.5,
          maxHp: 5.5,
          speed: this.chapter.enemySpeed,
          staggered: false,
          fireCooldown: 1.6,
          phase: 0,
        },
      ];
    }
  }

  private startNewRun(): void {
    this.shell.resetRun(3);
    this.loadChapter(1);
    this.audio.playExorcismPulse();
  }

  public setPaused(paused: boolean): void {
    this.shell.setPaused(paused);
  }

  public onPointer(type: 'down' | 'move' | 'up', x: number, y: number): void {
    if (type === 'up') {
      this.pointerHold = false;
      return;
    }
    if (type === 'down') {
      if (this.shell.phase === 'TITLE' || this.shell.phase === 'GAME_OVER') {
        this.startNewRun();
        return;
      }
      if (this.shell.phase === 'PLAYING') {
        const dx = x - this.px;
        const dy = y - this.py;
        const dist = Math.hypot(dx, dy) || 1;
        this.faceX = dx / dist;
        this.faceY = dy / dist;
        this.pointerHold = true;
      }
    }
  }

  public onKey(type: 'down' | 'up', code: string): void {
    if (type === 'down') {
      this.keys.add(code);
      if (
        (code === 'Space' || code === 'Enter') &&
        (this.shell.phase === 'TITLE' || this.shell.phase === 'GAME_OVER')
      ) {
        this.startNewRun();
      }
    } else {
      this.keys.delete(code);
    }
  }

  private spawnSparks(x: number, y: number, color: string, count = 10): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 45 + Math.random() * 85;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color,
        life: 0.42,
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
    this.glitchFlash = 0.35;
    this.invulnTimer = 1.6;
    this.spawnSparks(this.px, this.py, '#EF4444', 14);
    this.audio.playHorrorStinger();

    if (this.shell.lives <= 0) {
      this.shell.triggerGameOver();
      return true;
    }

    // Push nearest threat back slightly so player can recover
    for (const e of this.enemies) {
      const dx = e.x - this.px;
      const dy = e.y - this.py;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 95) {
        e.x = Math.max(ARENA_LEFT + 18, Math.min(ARENA_RIGHT - 18, e.x + (dx / d) * 68));
        e.y = Math.max(ARENA_TOP + 18, Math.min(ARENA_BOTTOM - 18, e.y + (dy / d) * 68));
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

    // 1. Priest movement + crucifix channeling (slowed when channeling for survival tension)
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

      const moveSpeed = this.holdingCross ? 62 : 148;
      const nextX = Math.max(
        ARENA_LEFT + 12,
        Math.min(ARENA_RIGHT - 12, this.px + nxDir * moveSpeed * dt),
      );
      if (!this.collidesObstacle(nextX, this.py, 10)) {
        this.px = nextX;
      }
      const nextY = Math.max(
        ARENA_TOP + 12,
        Math.min(ARENA_BOTTOM - 12, this.py + nyDir * moveSpeed * dt),
      );
      if (!this.collidesObstacle(this.px, nextY, 10)) {
        this.py = nextY;
      }
    }

    // Periodic exorcism hum when cross is actively channeling
    if (this.holdingCross) {
      this.exorcismPulseTimer -= dt;
      if (this.exorcismPulseTimer <= 0) {
        this.exorcismPulseTimer = 0.22;
        this.audio.playExorcismPulse();
      }
    } else {
      this.exorcismPulseTimer = 0;
    }

    // 2. Chapter I: Collect golden Chapel Key & reach northern gate
    if (this.chapelKey && !this.chapelKey.collected) {
      if (Math.hypot(this.px - this.chapelKey.x, this.py - this.chapelKey.y) < 26) {
        this.chapelKey.collected = true;
        this.shell.addScore(250);
        this.spawnSparks(this.chapelKey.x, this.chapelKey.y, '#FDE047', 12);
        this.audio.playPowerUp();
      }
    }
    if (
      this.chapelKey?.collected &&
      Math.hypot(this.px - this.chapelDoor.x, this.py - this.chapelDoor.y) < 34
    ) {
      this.advanceChapter();
      return;
    }

    // 3. Chapter II: Purify corrupted red sigils by holding the Cross nearby
    if (this.sigils.length > 0) {
      let purifiedCount = 0;
      for (const s of this.sigils) {
        if (s.purified) {
          purifiedCount += 1;
          continue;
        }
        const dist = Math.hypot(this.px - s.x, this.py - s.y);
        if (this.holdingCross && dist < 84) {
          s.progress = Math.min(1, s.progress + dt * 0.92);
          if (s.progress >= 1) {
            s.purified = true;
            purifiedCount += 1;
            this.shell.addScore(200);
            this.spawnSparks(s.x, s.y, '#FDE047', 14);
            this.audio.playPowerUp();
          }
        }
      }
      if (purifiedCount === this.sigils.length) {
        this.advanceChapter();
        return;
      }
    }

    // 4. Update demons, cultists & boss + exorcism ward beam lock
    const crossRange = 132;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.phase += dt * 4.5;
      e.staggered = false;

      const dxToEnemy = e.x - this.px;
      const dyToEnemy = e.y - this.py;
      const dist = Math.hypot(dxToEnemy, dyToEnemy) || 1;

      // Check if caught inside priest's raised crucifix cone (generous 62° half-angle or close halo)
      if (this.holdingCross && dist <= crossRange) {
        const dot = (dxToEnemy / dist) * this.faceX + (dyToEnemy / dist) * this.faceY;
        if (dot > 0.45 || dist < 44) {
          e.staggered = true;
          e.hp -= dt;
          // Push back slightly while channeling
          e.x = Math.max(
            ARENA_LEFT + 14,
            Math.min(ARENA_RIGHT - 14, e.x + (dxToEnemy / dist) * 28 * dt),
          );
          e.y = Math.max(
            ARENA_TOP + 14,
            Math.min(ARENA_BOTTOM - 14, e.y + (dyToEnemy / dist) * 28 * dt),
          );
          if (Math.random() < 0.35) {
            this.sparks.push({
              x: e.x + (Math.random() - 0.5) * 16,
              y: e.y + (Math.random() - 0.5) * 16,
              vx: (Math.random() - 0.5) * 55,
              vy: (Math.random() - 0.5) * 55,
              color: '#FDE047',
              life: 0.22,
            });
          }

          if (e.hp <= 0) {
            this.spawnSparks(e.x, e.y, '#FFFFFF', 18);
            this.glitchFlash = 0.16;
            this.shell.addScore(e.kind === 'boss' ? 1000 : 150);
            this.audio.playExplosion();
            this.enemies.splice(i, 1);
            if (e.kind === 'boss') {
              this.advanceChapter();
              return;
            }
            continue;
          }
        }
      }

      if (!e.staggered) {
        if (e.kind === 'boss') {
          // Boss glides menacingly across upper sanctum & fires crimson pentagram orbs
          const targetX = this.px + Math.sin(e.phase * 0.45) * 110;
          const targetY = 148 + Math.sin(e.phase * 0.35) * 44;
          const bdx = targetX - e.x;
          const bdy = targetY - e.y;
          const bDist = Math.hypot(bdx, bdy) || 1;
          e.x = Math.max(
            ARENA_LEFT + 28,
            Math.min(ARENA_RIGHT - 28, e.x + (bdx / bDist) * e.speed * dt),
          );
          e.y = Math.max(
            ARENA_TOP + 28,
            Math.min(ARENA_BOTTOM - 90, e.y + (bdy / bDist) * e.speed * dt),
          );

          e.fireCooldown -= dt;
          if (e.fireCooldown <= 0) {
            e.fireCooldown = 1.65;
            const aimAngle = Math.atan2(this.py - e.y, this.px - e.x);
            for (const spread of [-0.26, 0, 0.26]) {
              this.orbs.push({
                x: e.x,
                y: e.y + 8,
                vx: Math.cos(aimAngle + spread) * 138,
                vy: Math.sin(aimAngle + spread) * 138,
                life: 3.4,
              });
            }
            this.audio.playLaser();
          }
        } else {
          // Stalker / Cultist relentlessly pursues priest around obstacles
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

      const hitRadius = e.kind === 'boss' ? 26 : 16;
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

  private drawPriest(ctx: CanvasRenderingContext2D): void {
    const blinkHide =
      this.invulnTimer > 0 && Math.floor(this.blinkPhase * 14) % 2 === 0;
    if (blinkHide) return;

    const x = Math.floor(this.px);
    const y = Math.floor(this.py);

    // Radiant 8-bit exorcism ward cone when holding Space
    if (this.holdingCross) {
      const angle = Math.atan2(this.faceY, this.faceX);
      ctx.save();
      ctx.fillStyle =
        Math.floor(this.blinkPhase * 18) % 2 === 0
          ? 'rgba(253, 224, 71, 0.22)'
          : 'rgba(255, 255, 255, 0.16)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, 130, angle - 0.52, angle + 0.52);
      ctx.closePath();
      ctx.fill();

      // Crisp 8-bit ward arc rim
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 130, angle - 0.52, angle + 0.52);
      ctx.stroke();
      ctx.restore();
    }

    // Stark 1987 Atari cobalt-blue priest silhouette
    ctx.fillStyle = '#2563EB';
    ctx.fillRect(x - 8, y - 4, 16, 18); // cassock robe
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(x - 10, y + 10, 20, 5); // robe hem
    // Head
    ctx.fillStyle = '#F5CBA7';
    ctx.fillRect(x - 5, y - 14, 10, 9);
    ctx.fillStyle = '#1E3A8A';
    ctx.fillRect(x - 6, y - 16, 12, 4);
    // Iconic crisp white clerical collar
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x - 4, y - 5, 8, 3);

    // Raised glowing 8-bit Crucifix
    const crossX = Math.floor(x + this.faceX * 15);
    const crossY = Math.floor(y - 2 + this.faceY * 15);
    ctx.fillStyle = this.holdingCross ? '#FEF08A' : '#E4E4E7';
    ctx.fillRect(crossX - 2, crossY - 8, 4, 15);
    ctx.fillRect(crossX - 6, crossY - 4, 12, 4);
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: HorrorEntity): void {
    const jitterX = e.staggered ? Math.round((Math.random() - 0.5) * 5) : 0;
    const jitterY = e.staggered ? Math.round((Math.random() - 0.5) * 5) : 0;
    const x = Math.floor(e.x) + jitterX;
    const y = Math.floor(e.y) + jitterY;

    if (e.kind === 'boss') {
      // Towering 8-bit Horned Demon (The Unspeakable)
      const bodyColor = e.staggered ? '#FFFFFF' : '#DC2626';
      ctx.fillStyle = bodyColor;
      // Curved pixel horns
      ctx.fillRect(x - 24, y - 34, 8, 12);
      ctx.fillRect(x + 16, y - 34, 8, 12);
      ctx.fillRect(x - 18, y - 24, 8, 8);
      ctx.fillRect(x + 10, y - 24, 8, 8);
      // Torso & skull-like head
      ctx.fillRect(x - 16, y - 20, 32, 20);
      ctx.fillRect(x - 22, y, 44, 24);
      // Hollow glaring eyes & maw
      ctx.fillStyle = '#040406';
      ctx.fillRect(x - 10, y - 14, 6, 6);
      ctx.fillRect(x + 4, y - 14, 6, 6);
      ctx.fillRect(x - 8, y - 4, 16, 5);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(x - 8, y - 12, 2, 2);
      ctx.fillRect(x + 6, y - 12, 2, 2);

      // Boss corruption bar
      const pct = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = '#27272A';
      ctx.fillRect(x - 26, y - 44, 52, 5);
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(x - 26, y - 44, Math.round(52 * pct), 5);
      return;
    }

    if (e.kind === 'cultist') {
      // Hooded Crimson Cultist
      ctx.fillStyle = e.staggered ? '#FFFFFF' : '#B91C1C';
      ctx.fillRect(x - 8, y - 14, 16, 26);
      ctx.fillRect(x - 5, y - 18, 10, 5);
      ctx.fillStyle = '#040406';
      ctx.fillRect(x - 5, y - 11, 10, 7);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(x - 3, y - 9, 2, 2);
      ctx.fillRect(x + 1, y - 9, 2, 2);
    } else {
      // Gaunt Pale/Ghostly Shadow Stalker (FAITH woodland apparition)
      const sway = Math.round(Math.sin(e.phase) * 2);
      ctx.fillStyle = e.staggered ? '#FEF08A' : '#E4E4E7';
      ctx.fillRect(x - 6, y - 14, 12, 10);
      ctx.fillRect(x - 4, y - 4, 8, 16);
      // Spindly outstretched arms
      ctx.fillRect(x - 12, y - 2 + sway, 24, 3);
      // Crimson eyes
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(x - 3, y - 11, 2, 2);
      ctx.fillRect(x + 1, y - 11, 2, 2);
    }

    // Mini exorcism progress bar when being banished
    if (e.hp < e.maxHp) {
      const pct = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = '#27272A';
      ctx.fillRect(x - 12, y - 22, 24, 3);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(x - 12, y - 22, Math.round(24 * pct), 3);
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();

    // Pitch-black 1987 horror void backdrop
    ctx.fillStyle = this.glitchFlash > 0 && Math.floor(this.blinkPhase * 32) % 2 === 0
      ? '#1E0608'
      : '#040406';
    ctx.fillRect(
      0,
      ARCADE_PLAYFIELD_Y,
      ARCADE_PLAYFIELD_WIDTH,
      ARCADE_PLAYFIELD_HEIGHT,
    );

    // Subtle 8-bit boundary hairline frame
    ctx.strokeStyle = '#3F3F46';
    ctx.lineWidth = 2;
    ctx.strokeRect(
      ARENA_LEFT - 4,
      ARENA_TOP - 4,
      ARENA_RIGHT - ARENA_LEFT + 8,
      ARENA_BOTTOM - ARENA_TOP + 8,
    );

    // Chapter I northern Chapel Gate
    if (this.chapelKey) {
      const unlocked = this.chapelKey.collected;
      ctx.fillStyle = unlocked ? '#FEF08A' : '#52525B';
      ctx.fillRect(this.chapelDoor.x - 24, ARENA_TOP - 6, 48, 10);
      ctx.fillStyle = unlocked ? '#FEF08A' : '#A1A1AA';
      ctx.font = 'bold 9px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        unlocked ? 'ENTER CHAPEL ▲' : 'LOCKED GATE',
        this.chapelDoor.x,
        ARENA_TOP + 16,
      );

      if (!unlocked) {
        // Gleaming golden 8-bit key
        const kx = Math.floor(this.chapelKey.x);
        const ky = Math.floor(this.chapelKey.y + Math.sin(this.blinkPhase * 5) * 2);
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(kx - 7, ky - 4, 8, 8);
        ctx.fillStyle = '#040406';
        ctx.fillRect(kx - 5, ky - 2, 4, 4);
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(kx + 1, ky - 1, 10, 3);
        ctx.fillRect(kx + 7, ky + 2, 3, 4);
        ctx.fillStyle = '#FEF08A';
        ctx.font = '9px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText('KEY', kx + 2, ky - 10);
      }
    }

    // Chapter II corrupted red altar sigils
    for (const s of this.sigils) {
      ctx.strokeStyle = s.purified ? '#38BDF8' : '#DC2626';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 18, 0, Math.PI * 2);
      ctx.stroke();

      // Inner star/cross motif
      ctx.fillStyle = s.purified ? '#38BDF8' : '#EF4444';
      ctx.fillRect(s.x - 2, s.y - 10, 4, 20);
      ctx.fillRect(s.x - 10, s.y - 2, 20, 4);

      if (!s.purified && s.progress > 0) {
        ctx.fillStyle = '#27272A';
        ctx.fillRect(s.x - 16, s.y + 22, 32, 4);
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(s.x - 16, s.y + 22, Math.round(32 * s.progress), 4);
      }
    }

    // Arena obstacles (dead pine silhouettes, chapel pews, stone pillars)
    for (const o of this.obstacles) {
      if (o.kind === 'tree') {
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(o.x + 10, o.y + 18, 8, 18);
        ctx.fillStyle = '#14532D';
        ctx.fillRect(o.x + 2, o.y + 8, 24, 12);
        ctx.fillRect(o.x + 6, o.y, 16, 10);
      } else if (o.kind === 'pew') {
        ctx.fillStyle = '#451A03';
        ctx.fillRect(o.x, o.y, o.w, o.h);
        ctx.strokeStyle = '#78350F';
        ctx.strokeRect(o.x + 1, o.y + 1, o.w - 2, o.h - 2);
      } else {
        ctx.fillStyle = '#27272A';
        ctx.fillRect(o.x, o.y, o.w, o.h);
        ctx.strokeStyle = '#52525B';
        ctx.strokeRect(o.x + 1, o.y + 1, o.w - 2, o.h - 2);
      }
    }

    // Crimson boss orbs
    for (const orb of this.orbs) {
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(Math.floor(orb.x) - 5, Math.floor(orb.y) - 5, 10, 10);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(Math.floor(orb.x) - 2, Math.floor(orb.y) - 2, 4, 4);
    }

    // Demons, cultists, boss & priest
    for (const e of this.enemies) {
      this.drawEnemy(ctx, e);
    }
    this.drawPriest(ctx);

    // Static exorcism sparks
    for (const sp of this.sparks) {
      ctx.fillStyle = sp.color;
      ctx.fillRect(Math.floor(sp.x), Math.floor(sp.y), 3, 3);
    }

    // Subtle bottom objective caption
    ctx.fillStyle = '#A1A1AA';
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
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

    // Iconic red-on-black M O R T I S defeat card when GAME_OVER
    if (this.shell.phase === 'GAME_OVER') {
      ctx.save();
      ctx.fillStyle = '#040406';
      ctx.fillRect(
        0,
        ARCADE_PLAYFIELD_Y,
        ARCADE_PLAYFIELD_WIDTH,
        ARCADE_PLAYFIELD_HEIGHT,
      );
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#DC2626';
      ctx.font = 'bold 56px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('M O R T I S', ARCADE_PLAYFIELD_WIDTH / 2, 232);

      ctx.fillStyle = '#E4E4E7';
      ctx.font = '13px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(
        `SCORE ${String(this.shell.score).padStart(5, '0')} · CHAPTER ${this.chapter.chapter}`,
        ARCADE_PLAYFIELD_WIDTH / 2,
        292,
      );

      if (Math.floor(this.blinkPhase * 2.4) % 2 === 0) {
        ctx.fillStyle = '#EF4444';
        ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(
          'PRESS SPACE OR CLICK TO TRY AGAIN',
          ARCADE_PLAYFIELD_WIDTH / 2,
          342,
        );
      }
      ctx.restore();
      return;
    }

    this.shell.renderOverlay(ctx, this.blinkPhase);
  }
}
