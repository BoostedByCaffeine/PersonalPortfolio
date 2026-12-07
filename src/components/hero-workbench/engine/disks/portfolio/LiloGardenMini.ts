import { CRT_CANVAS_HEIGHT, CRT_CANVAS_WIDTH } from '../../../data/diskManifest';
import type { AudioSynth } from '../../AudioSynth';
import type { DiskApp } from '../../ScreenBridge';

interface RainDrop {
  x: number;
  y: number;
  speed: number;
}

/**
 * Native 2D pixel sanctuary mini-app for LILO_GARDEN.DSK.
 * Supports WASD/Arrows or click-to-walk, interactive Lilo (blue collar) & Cheeto
 * (heterochromia), cedar gazebo shelter, and clickable Sunny/Rainy weather toggle.
 */
export class LiloGardenMini implements DiskApp {
  public readonly id = 'lilo-garden';
  public readonly phosphorTint = '#B9E8C8';

  private audio!: AudioSynth;
  private weather: 'SUNNY' | 'RAINY' = 'SUNNY';
  private keys = new Set<string>();
  private elapsed = 0;

  private playerX = 320;
  private playerY = 330;
  private targetX: number | null = null;
  private targetY: number | null = null;

  private lilo = { x: 228, y: 245, vx: 18, vy: 8 };
  private cheeto = { x: 406, y: 262, vx: -14, vy: 10 };
  private petCount = 0;
  private whisper = 'CLICK GRASS TO WALK · PET LILO & CHEETO';
  private rainDrops: RainDrop[] = [];

  public init(_ctx: CanvasRenderingContext2D, audio: AudioSynth): void {
    this.audio = audio;
    this.weather = 'SUNNY';
    this.playerX = 320;
    this.playerY = 330;
    this.targetX = null;
    this.targetY = null;
    this.petCount = 0;
    this.whisper = 'CLICK GRASS TO WALK · PET LILO & CHEETO';
    this.rainDrops = Array.from({ length: 42 }, (_, i) => ({
      x: (i * 37) % CRT_CANVAS_WIDTH,
      y: 48 + ((i * 53) % (CRT_CANVAS_HEIGHT - 80)),
      speed: 240 + (i % 4) * 45,
    }));
  }

  private toggleWeather(): void {
    this.weather = this.weather === 'SUNNY' ? 'RAINY' : 'SUNNY';
    this.whisper =
      this.weather === 'RAINY'
        ? 'SOFT RAIN STARTED — LILO & CHEETO SEEK GAZEBO SHELTER'
        : 'SUNNY SKY RETURNED — FORGET-ME-NOTS IN BLOOM';
    this.audio.playBlip(this.weather === 'RAINY' ? 420 : 680, 0.07);
  }

  public onPointer(type: 'down' | 'move' | 'up', x: number, y: number): void {
    if (type !== 'down') return;

    // Top-right Weather Toggle Button (x: 472..622, y: 10..38)
    if (x >= 472 && x <= 622 && y >= 10 && y <= 38) {
      this.toggleWeather();
      return;
    }

    // Check direct tap on Lilo or Cheeto
    if (Math.hypot(x - this.lilo.x, y - this.lilo.y) < 30) {
      this.petCount += 1;
      this.whisper = `LILO PURRS SOFTLY (BLUE COLLAR) · PETS: ${this.petCount}`;
      this.audio.playPowerUp();
      return;
    }
    if (Math.hypot(x - this.cheeto.x, y - this.cheeto.y) < 30) {
      this.petCount += 1;
      this.whisper = `CHEETO BLINKS SLOWLY (HETEROCHROMIA) · PETS: ${this.petCount}`;
      this.audio.playPowerUp();
      return;
    }

    // Walk to clicked grass point
    if (y > 54 && y < 436) {
      this.targetX = Math.max(36, Math.min(CRT_CANVAS_WIDTH - 36, x));
      this.targetY = Math.max(82, Math.min(420, y));
      this.audio.playTick();
    }
  }

  public onKey(type: 'down' | 'up', code: string): void {
    if (type === 'down') {
      this.keys.add(code);
      if (code === 'KeyR' || code === 'Space') {
        this.toggleWeather();
      }
    } else {
      this.keys.delete(code);
    }
  }

  public update(dt: number): void {
    this.elapsed += dt;

    // Player movement via keyboard or click-to-walk
    let kx = 0;
    let ky = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) kx -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) kx += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) ky -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) ky += 1;

    const walkSpeed = 135;
    if (kx !== 0 || ky !== 0) {
      this.targetX = null;
      this.targetY = null;
      const mag = Math.hypot(kx, ky) || 1;
      this.playerX = Math.max(
        32,
        Math.min(CRT_CANVAS_WIDTH - 32, this.playerX + (kx / mag) * walkSpeed * dt),
      );
      this.playerY = Math.max(
        82,
        Math.min(422, this.playerY + (ky / mag) * walkSpeed * dt),
      );
    } else if (this.targetX !== null && this.targetY !== null) {
      const dx = this.targetX - this.playerX;
      const dy = this.targetY - this.playerY;
      const dist = Math.hypot(dx, dy);
      if (dist < 4) {
        this.targetX = null;
        this.targetY = null;
      } else {
        this.playerX += (dx / dist) * walkSpeed * dt;
        this.playerY += (dy / dist) * walkSpeed * dt;
      }
    }

    // Update Lilo & Cheeto: shelter inside cedar gazebo (x: 455..575, y: 125..215) during RAINY
    const updateCat = (
      cat: { x: number; y: number; vx: number; vy: number },
      shelterX: number,
      shelterY: number,
    ) => {
      if (this.weather === 'RAINY') {
        cat.x += (shelterX - cat.x) * Math.min(1, dt * 2.1);
        cat.y += (shelterY - cat.y) * Math.min(1, dt * 2.1);
      } else {
        cat.x += cat.vx * dt;
        cat.y += cat.vy * dt;
        if (cat.x < 70 || cat.x > 560) cat.vx *= -1;
        if (cat.y < 140 || cat.y > 390) cat.vy *= -1;
      }
    };

    updateCat(this.lilo, 495, 182);
    updateCat(this.cheeto, 536, 188);

    // Raindrops
    if (this.weather === 'RAINY') {
      for (const drop of this.rainDrops) {
        drop.y += drop.speed * dt;
        drop.x -= drop.speed * 0.16 * dt;
        if (drop.y > 438) {
          drop.y = 52;
          drop.x = (drop.x + CRT_CANVAS_WIDTH + 40) % CRT_CANVAS_WIDTH;
        }
      }
    }
  }

  private drawCat(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    variant: 'lilo' | 'cheeto',
  ): void {
    const bob = Math.sin(this.elapsed * 5 + (variant === 'lilo' ? 0 : 1.7)) * 1.5;
    const cx = Math.floor(x);
    const cy = Math.floor(y + bob);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(cx - 12, cy + 10, 24, 5);

    // Body
    ctx.fillStyle = variant === 'lilo' ? '#18181B' : '#E7A967';
    ctx.fillRect(cx - 10, cy - 6, 20, 16);
    // Ears
    ctx.fillRect(cx - 9, cy - 11, 5, 5);
    ctx.fillRect(cx + 4, cy - 11, 5, 5);

    if (variant === 'lilo') {
      // White tuxedo chest & signature blue collar
      ctx.fillStyle = '#F4F4F0';
      ctx.fillRect(cx - 4, cy + 2, 8, 8);
      ctx.fillStyle = '#60A5FA';
      ctx.fillRect(cx - 9, cy + 1, 18, 3);
      // Eyes
      ctx.fillStyle = '#D9F99D';
      ctx.fillRect(cx - 6, cy - 3, 3, 3);
      ctx.fillRect(cx + 3, cy - 3, 3, 3);
    } else {
      // Cheeto white muzzle + heterochromia eyes (gold & sky blue)
      ctx.fillStyle = '#F4F4F0';
      ctx.fillRect(cx - 5, cy + 2, 10, 7);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(cx - 6, cy - 3, 3, 3);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(cx + 3, cy - 3, 3, 3);
    }

    ctx.fillStyle = '#D1FAE5';
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(variant === 'lilo' ? 'LILO' : 'CHEETO', cx, cy - 16);
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    // Sanctuary meadow background
    ctx.fillStyle = this.weather === 'SUNNY' ? '#132419' : '#0E1917';
    ctx.fillRect(0, 48, CRT_CANVAS_WIDTH, CRT_CANVAS_HEIGHT - 48);

    // Subtle meadow pixel tufts
    ctx.fillStyle =
      this.weather === 'SUNNY'
        ? 'rgba(185, 232, 200, 0.14)'
        : 'rgba(148, 197, 190, 0.12)';
    for (let i = 0; i < 28; i++) {
      const gx = ((i * 89) % 580) + 28;
      const gy = 86 + ((i * 53) % 330);
      ctx.fillRect(gx, gy, 6, 2);
      ctx.fillRect(gx + 2, gy - 2, 2, 2);
    }

    // Memorial Stone & Forget-Me-Not blooms (center-left)
    ctx.fillStyle = '#71717A';
    ctx.fillRect(114, 150, 44, 56);
    ctx.fillStyle = '#A1A1AA';
    ctx.fillRect(118, 154, 36, 48);
    ctx.fillStyle = '#09090B';
    ctx.font = '9px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('LILO', 136, 176);
    ctx.fillText('♥', 136, 190);
    // Forget-Me-Not pixels around stone
    const blooms = [
      [104, 204],
      [120, 212],
      [150, 212],
      [164, 202],
      [108, 182],
      [162, 184],
    ];
    for (const [bx, by] of blooms) {
      ctx.fillStyle = '#93C5FD';
      ctx.fillRect(bx, by, 5, 5);
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(bx + 2, by + 2, 1, 1);
    }

    // Cedar Gazebo shelter (top-right)
    ctx.fillStyle = '#29221C';
    ctx.fillRect(456, 150, 120, 68);
    ctx.strokeStyle = '#B9E8C8';
    ctx.globalAlpha = 0.45;
    ctx.strokeRect(456.5, 150.5, 119, 67);
    ctx.globalAlpha = 1;
    // Roof overhang
    ctx.fillStyle = '#4A3B2D';
    ctx.fillRect(446, 128, 140, 24);
    ctx.fillStyle = '#D4D4D8';
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('CEDAR GAZEBO', 516, 143);

    // Draw Lilo & Cheeto
    this.drawCat(ctx, this.lilo.x, this.lilo.y, 'lilo');
    this.drawCat(ctx, this.cheeto.x, this.cheeto.y, 'cheeto');

    // Draw player avatar
    const px = Math.floor(this.playerX);
    const py = Math.floor(this.playerY);
    ctx.fillStyle = '#F4F4F0';
    ctx.fillRect(px - 7, py - 16, 14, 12);
    ctx.fillStyle = '#B9E8C8';
    ctx.fillRect(px - 8, py - 4, 16, 14);
    ctx.fillStyle = '#18181B';
    ctx.fillRect(px - 4, py - 12, 2, 2);
    ctx.fillRect(px + 2, py - 12, 2, 2);

    // Rain overlay
    if (this.weather === 'RAINY') {
      ctx.strokeStyle = 'rgba(185, 232, 200, 0.45)';
      ctx.lineWidth = 1;
      for (const drop of this.rainDrops) {
        ctx.beginPath();
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x - 3, drop.y + 11);
        ctx.stroke();
      }
    }

    // Top Header Bar
    ctx.fillStyle = '#0B120E';
    ctx.fillRect(0, 0, CRT_CANVAS_WIDTH, 48);
    ctx.fillStyle = 'rgba(185, 232, 200, 0.35)';
    ctx.fillRect(0, 47, CRT_CANVAS_WIDTH, 1);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#B9E8C8';
    ctx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText("LILO'S GARDEN · SANCTUARY", 18, 24);

    // Clickable Weather Toggle
    ctx.fillStyle = '#1A2D22';
    ctx.fillRect(472, 10, 150, 28);
    ctx.strokeStyle = '#B9E8C8';
    ctx.strokeRect(472.5, 10.5, 149, 27);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#F4F4F0';
    ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`WEATHER: ${this.weather} [R]`, 547, 24);

    // Bottom Whisper Footer
    ctx.fillStyle = '#0B120E';
    ctx.fillRect(0, 442, CRT_CANVAS_WIDTH, 38);
    ctx.fillStyle = 'rgba(185, 232, 200, 0.28)';
    ctx.fillRect(0, 442, CRT_CANVAS_WIDTH, 1);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#D1FAE5';
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`> ${this.whisper}`, 18, 462);

    ctx.restore();
  }
}
