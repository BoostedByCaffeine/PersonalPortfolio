import { CRT_CANVAS_HEIGHT, CRT_CANVAS_WIDTH } from '../../../data/diskManifest';
import type { AudioSynth } from '../../AudioSynth';
import type { DiskApp } from '../../ScreenBridge';

interface RainDrop {
  x: number;
  y: number;
  speed: number;
}

interface PurrHeart {
  x: number;
  y: number;
  vy: number;
  life: number;
}

interface FallingPetal {
  x: number;
  y: number;
  phase: number;
  speed: number;
}

/**
 * Native 2D sunlit pixel sanctuary mini-app for LILO_GARDEN.DSK.
 * Features a bright pastel meadow, stepping-stone path, white picket fence,
 * a lush shade tree beside Lilo's memorial stone, Forget-Me-Nots, warm cedar
 * gazebo, and BOTH Lilo (blue collar) & Cheeto (heterochromia eyes) rendered
 * faithfully as white cats.
 */
export class LiloGardenMini implements DiskApp {
  public readonly id = 'lilo-garden';
  public readonly phosphorTint = '#F2FAEE';

  private audio!: AudioSynth;
  private weather: 'SUNNY' | 'RAINY' = 'SUNNY';
  private keys = new Set<string>();
  private elapsed = 0;

  private playerX = 320;
  private playerY = 342;
  private targetX: number | null = null;
  private targetY: number | null = null;

  private lilo = { x: 242, y: 278, vx: 18, vy: 9, facing: 1 as 1 | -1 };
  private cheeto = { x: 396, y: 294, vx: -15, vy: 11, facing: -1 as 1 | -1 };
  private petCount = 0;
  private whisper = 'CLICK GRASS TO WALK · PET WHITE CATS LILO & CHEETO';
  private rainDrops: RainDrop[] = [];
  private hearts: PurrHeart[] = [];
  private petals: FallingPetal[] = [];

  public init(_ctx: CanvasRenderingContext2D, audio: AudioSynth): void {
    this.audio = audio;
    this.weather = 'SUNNY';
    this.playerX = 320;
    this.playerY = 342;
    this.targetX = null;
    this.targetY = null;
    this.petCount = 0;
    this.hearts = [];
    this.whisper = 'CLICK GRASS TO WALK · PET WHITE CATS LILO & CHEETO';
    this.rainDrops = Array.from({ length: 46 }, (_, i) => ({
      x: (i * 37) % CRT_CANVAS_WIDTH,
      y: 48 + ((i * 53) % (CRT_CANVAS_HEIGHT - 84)),
      speed: 240 + (i % 4) * 45,
    }));
    this.petals = Array.from({ length: 9 }, (_, i) => ({
      x: 54 + (i * 23) % 130,
      y: 120 + (i * 19) % 100,
      phase: i * 0.9,
      speed: 14 + (i % 3) * 5,
    }));
  }

  private toggleWeather(): void {
    this.weather = this.weather === 'SUNNY' ? 'RAINY' : 'SUNNY';
    this.whisper =
      this.weather === 'RAINY'
        ? 'SOFT RAIN STARTED — LILO & CHEETO SHELTER UNDER THE GAZEBO'
        : 'SUNNY MEADOW RETURNED — FORGET-ME-NOTS IN BLOOM';
    this.audio.playBlip(this.weather === 'RAINY' ? 420 : 680, 0.07);
  }

  private spawnHearts(x: number, y: number): void {
    for (let i = 0; i < 3; i++) {
      this.hearts.push({
        x: x + (i - 1) * 10,
        y: y - 16 - i * 4,
        vy: -24 - i * 4,
        life: 1.0,
      });
    }
  }

  public onPointer(type: 'down' | 'move' | 'up', x: number, y: number): void {
    if (type !== 'down') return;

    // Top-right Weather Toggle Button (x: 470..622, y: 10..38)
    if (x >= 470 && x <= 622 && y >= 10 && y <= 38) {
      this.toggleWeather();
      return;
    }

    // Direct tap on Lilo or Cheeto
    if (Math.hypot(x - this.lilo.x, y - this.lilo.y) < 34) {
      this.petCount += 1;
      this.spawnHearts(this.lilo.x, this.lilo.y);
      this.whisper = `LILO PURRS SOFTLY (BLUE COLLAR) · PETS: ${this.petCount}`;
      this.audio.playPowerUp();
      return;
    }
    if (Math.hypot(x - this.cheeto.x, y - this.cheeto.y) < 34) {
      this.petCount += 1;
      this.spawnHearts(this.cheeto.x, this.cheeto.y);
      this.whisper = `CHEETO BLINKS SLOWLY (GOLD & BLUE EYES) · PETS: ${this.petCount}`;
      this.audio.playPowerUp();
      return;
    }

    // Tap memorial stone / tree
    if (x >= 60 && x <= 216 && y >= 120 && y <= 240) {
      this.whisper = 'IN LOVING MEMORY OF LILO · SHADED BY THE GARDEN TREE';
      this.audio.playBlip(540, 0.07);
      return;
    }

    // Walk to clicked meadow spot
    if (y > 106 && y < 436) {
      this.targetX = Math.max(38, Math.min(CRT_CANVAS_WIDTH - 38, x));
      this.targetY = Math.max(124, Math.min(418, y));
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

    const walkSpeed = 140;
    if (kx !== 0 || ky !== 0) {
      this.targetX = null;
      this.targetY = null;
      const mag = Math.hypot(kx, ky) || 1;
      this.playerX = Math.max(
        34,
        Math.min(CRT_CANVAS_WIDTH - 34, this.playerX + (kx / mag) * walkSpeed * dt),
      );
      this.playerY = Math.max(
        124,
        Math.min(420, this.playerY + (ky / mag) * walkSpeed * dt),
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

    // Update Lilo & Cheeto (shelter inside warm cedar gazebo during RAINY)
    const updateCat = (
      cat: { x: number; y: number; vx: number; vy: number; facing: 1 | -1 },
      shelterX: number,
      shelterY: number,
    ) => {
      if (this.weather === 'RAINY') {
        const dx = shelterX - cat.x;
        if (Math.abs(dx) > 2) cat.facing = dx >= 0 ? 1 : -1;
        cat.x += dx * Math.min(1, dt * 2.2);
        cat.y += (shelterY - cat.y) * Math.min(1, dt * 2.2);
      } else {
        cat.x += cat.vx * dt;
        cat.y += cat.vy * dt;
        if (cat.x < 195 || cat.x > 555) {
          cat.vx *= -1;
          cat.x = Math.max(195, Math.min(555, cat.x));
        }
        if (cat.y < 232 || cat.y > 392) {
          cat.vy *= -1;
          cat.y = Math.max(232, Math.min(392, cat.y));
        }
        cat.facing = cat.vx >= 0 ? 1 : -1;
      }
    };

    updateCat(this.lilo, 492, 206);
    updateCat(this.cheeto, 538, 210);

    // Floating hearts
    for (const h of this.hearts) {
      h.y += h.vy * dt;
      h.life -= dt;
    }
    this.hearts = this.hearts.filter((h) => h.life > 0);

    // Gently drifting tree leaves/petals in SUNNY weather
    for (const p of this.petals) {
      p.y += p.speed * dt;
      p.x += Math.sin(this.elapsed * 2 + p.phase) * 10 * dt;
      if (p.y > 246) {
        p.y = 114;
        p.x = 52 + ((p.x * 17) % 108);
      }
    }

    // Raindrops
    if (this.weather === 'RAINY') {
      for (const drop of this.rainDrops) {
        drop.y += drop.speed * dt;
        drop.x -= drop.speed * 0.16 * dt;
        if (drop.y > 438) {
          drop.y = 50;
          drop.x = (drop.x + CRT_CANVAS_WIDTH + 40) % CRT_CANVAS_WIDTH;
        }
      }
    }
  }

  private drawGardenTree(ctx: CanvasRenderingContext2D, sunny: boolean): void {
    // Ground dappled shade beneath the tree beside Lilo's grave
    ctx.fillStyle = sunny ? 'rgba(34, 72, 34, 0.28)' : 'rgba(18, 36, 32, 0.36)';
    ctx.beginPath();
    ctx.ellipse(98, 226, 62, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sturdy textured pixel tree trunk + roots (directly left of Lilo's grave)
    ctx.fillStyle = sunny ? '#6B442A' : '#4E3525';
    ctx.fillRect(84, 152, 24, 74);
    ctx.fillStyle = sunny ? '#875736' : '#63432F';
    ctx.fillRect(88, 156, 8, 66);
    // Root flare
    ctx.fillStyle = sunny ? '#5C3A23' : '#422C1F';
    ctx.fillRect(76, 218, 10, 8);
    ctx.fillRect(106, 218, 10, 8);
    // Small branch extending toward the memorial stone
    ctx.fillRect(104, 162, 18, 6);

    // Layered lush pixel-art foliage canopy (back shadow, mid green, sunlit highlights)
    const leafDark = sunny ? '#2D6B3B' : '#214A3B';
    const leafMid = sunny ? '#3F8E4C' : '#2E624D';
    const leafLight = sunny ? '#68B866' : '#477D65';
    const sway = Math.round(Math.sin(this.elapsed * 1.8) * 1.5);

    ctx.fillStyle = leafDark;
    ctx.fillRect(40 + sway, 98, 114, 58);
    ctx.fillRect(54 + sway, 82, 86, 22);
    ctx.fillRect(32 + sway, 112, 130, 36);

    ctx.fillStyle = leafMid;
    ctx.fillRect(46 + sway, 92, 102, 48);
    ctx.fillRect(62 + sway, 78, 70, 20);
    ctx.fillRect(114 + sway, 120, 44, 28);

    ctx.fillStyle = leafLight;
    ctx.fillRect(54 + sway, 86, 36, 16);
    ctx.fillRect(96 + sway, 96, 40, 18);
    ctx.fillRect(64 + sway, 110, 32, 14);
    ctx.fillRect(120 + sway, 124, 26, 10);

    // Tiny white blossom flecks in the canopy
    ctx.fillStyle = sunny ? '#FEF9C3' : '#CBD5E1';
    ctx.fillRect(62 + sway, 94, 4, 4);
    ctx.fillRect(114 + sway, 102, 4, 4);
    ctx.fillRect(84 + sway, 118, 4, 4);
    ctx.fillRect(136 + sway, 130, 4, 4);
  }

  private drawMemorialGrave(ctx: CanvasRenderingContext2D, sunny: boolean): void {
    // Soft stone base shadow
    ctx.fillStyle = 'rgba(28, 52, 30, 0.30)';
    ctx.fillRect(160, 218, 60, 10);

    // Pedestal base
    ctx.fillStyle = sunny ? '#9CA3AF' : '#6B7280';
    ctx.fillRect(162, 212, 54, 10);

    // Rounded-top stone marker beside the tree
    ctx.fillStyle = sunny ? '#D1D5DB' : '#9CA3AF';
    ctx.fillRect(168, 166, 42, 48);
    ctx.fillRect(172, 160, 34, 8);
    // Crisp inner stone highlight & bevel
    ctx.fillStyle = sunny ? '#E5E7EB' : '#B4BCC6';
    ctx.fillRect(172, 168, 34, 42);
    ctx.fillStyle = '#4B5563';
    ctx.fillRect(174, 174, 30, 1);

    ctx.fillStyle = '#1F2937';
    ctx.font = 'bold 9px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LILO', 189, 188);
    ctx.fillStyle = '#3B82F6';
    ctx.fillText('♥', 189, 200);

    // Forget-Me-Not flowers framing Lilo's grave & tree roots
    const blooms = [
      [148, 220],
      [160, 226],
      [182, 228],
      [204, 226],
      [220, 218],
      [224, 204],
      [152, 206],
    ];
    for (const [bx, by] of blooms) {
      ctx.fillStyle = sunny ? '#3F8E4C' : '#2D604A';
      ctx.fillRect(bx + 1, by + 5, 3, 4);
      ctx.fillStyle = '#60A5FA';
      ctx.fillRect(bx, by, 6, 6);
      ctx.fillStyle = '#BFDBFE';
      ctx.fillRect(bx + 1, by, 4, 2);
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(bx + 2, by + 2, 2, 2);
    }
  }

  private drawCedarGazebo(ctx: CanvasRenderingContext2D, sunny: boolean): void {
    // Warm wooden deck floor
    ctx.fillStyle = sunny ? '#8B5E3C' : '#63442E';
    ctx.fillRect(450, 202, 134, 26);
    ctx.fillStyle = sunny ? '#A8754C' : '#775338';
    ctx.fillRect(454, 204, 126, 18);

    // Recessed warm interior wall backdrop
    ctx.fillStyle = sunny ? '#3F5E3C' : '#263B35';
    ctx.fillRect(458, 150, 118, 54);

    // Cedar support pillars
    ctx.fillStyle = sunny ? '#7A4B2A' : '#583822';
    ctx.fillRect(456, 148, 10, 74);
    ctx.fillRect(568, 148, 10, 74);
    // Low railing between posts
    ctx.fillStyle = sunny ? '#9C663F' : '#6E4B31';
    ctx.fillRect(456, 192, 122, 5);
    ctx.fillRect(456, 204, 122, 4);

    // Pitched warm cedar shingle roof
    ctx.fillStyle = sunny ? '#6D3E23' : '#4E2E1C';
    ctx.fillRect(440, 134, 154, 18);
    ctx.fillStyle = sunny ? '#8A4F2D' : '#633B24';
    ctx.fillRect(454, 120, 126, 16);
    ctx.fillStyle = sunny ? '#A5633B' : '#78482C';
    ctx.fillRect(474, 110, 86, 12);

    // Warm hanging lantern inside gazebo (glows brighter when rainy)
    ctx.fillStyle = sunny ? '#FDE68A' : '#FCD34D';
    ctx.fillRect(513, 154, 8, 10);
    if (!sunny) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.18)';
      ctx.beginPath();
      ctx.arc(517, 160, 26, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#FEF3C7';
    ctx.font = 'bold 9px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CEDAR GAZEBO', 517, 142);
  }

  private drawWhiteCat(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    facing: 1 | -1,
    variant: 'lilo' | 'cheeto',
  ): void {
    const bob = Math.sin(this.elapsed * 5.2 + (variant === 'lilo' ? 0 : 1.7)) * 1.5;
    const tailWag = Math.round(Math.sin(this.elapsed * 6 + (variant === 'lilo' ? 0 : 2.1)) * 3);
    const cx = Math.floor(x);
    const cy = Math.floor(y + bob);

    // Soft ground shadow
    ctx.fillStyle = 'rgba(20, 48, 24, 0.32)';
    ctx.fillRect(cx - 13, cy + 11, 26, 5);

    // Wagging white tail
    const tailX = facing === 1 ? cx - 15 : cx + 10;
    ctx.fillStyle = '#E4E4E7';
    ctx.fillRect(tailX, cy - 2 + tailWag, 5, 10);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(tailX + 1, cy - 4 + tailWag, 3, 7);

    // Subtle crisp outline so pure-white fur pops clearly on sunny meadow grass
    ctx.fillStyle = '#334155';
    ctx.fillRect(cx - 12, cy - 8, 24, 20);
    ctx.fillRect(cx - 11, cy - 14, 7, 7);
    ctx.fillRect(cx + 4, cy - 14, 7, 7);

    // Pure white body & head (BOTH Lilo and Cheeto are white cats!)
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(cx - 11, cy - 7, 22, 18);
    // Soft pearl-gray lower shading for pixel depth
    ctx.fillStyle = '#E5E7EB';
    ctx.fillRect(cx - 11, cy + 6, 22, 5);
    // White paws
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(cx - 9, cy + 9, 5, 3);
    ctx.fillRect(cx + 4, cy + 9, 5, 3);

    // White ears with soft pink inner ear triangles
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(cx - 10, cy - 13, 5, 6);
    ctx.fillRect(cx + 5, cy - 13, 5, 6);
    ctx.fillStyle = '#F9A8D4';
    ctx.fillRect(cx - 9, cy - 11, 3, 3);
    ctx.fillRect(cx + 6, cy - 11, 3, 3);

    // Cute pink nose
    ctx.fillStyle = '#F472B6';
    ctx.fillRect(cx - 1, cy - 1, 2, 2);

    if (variant === 'lilo') {
      // Lilo: bright white cat with dark warm eyes & signature blue collar + gold bell
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(cx - 6, cy - 5, 3, 3);
      ctx.fillRect(cx + 3, cy - 5, 3, 3);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(cx - 5, cy - 5, 1, 1);
      ctx.fillRect(cx + 4, cy - 5, 1, 1);

      // Signature blue collar
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(cx - 10, cy + 2, 20, 3);
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(cx - 1, cy + 3, 3, 3);
    } else {
      // Cheeto: bright white cat with signature heterochromia (amber-gold & sky-blue eyes)
      ctx.fillStyle = '#D97706';
      ctx.fillRect(cx - 6, cy - 5, 3, 3);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(cx - 5, cy - 5, 2, 2);

      ctx.fillStyle = '#0284C7';
      ctx.fillRect(cx + 3, cy - 5, 3, 3);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(cx + 4, cy - 5, 2, 2);
    }

    // Crisp name tag plate above each cat
    const label = variant === 'lilo' ? 'LILO' : 'CHEETO';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    const w = label.length * 7 + 8;
    ctx.fillRect(cx - Math.floor(w / 2), cy - 28, w, 12);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 9px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy - 22);
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    const sunny = this.weather === 'SUNNY';

    // 1. Bright sky band & lush distant garden hedge along the upper horizon
    ctx.fillStyle = sunny ? '#87CEEB' : '#536878';
    ctx.fillRect(0, 48, CRT_CANVAS_WIDTH, 48);

    // Sun + soft pixel clouds when SUNNY, overcast cloud bank when RAINY
    if (sunny) {
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(558, 56, 20, 20);
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(562, 60, 12, 12);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fillRect(198, 58, 42, 10);
      ctx.fillRect(208, 53, 22, 6);
      ctx.fillRect(366, 62, 50, 10);
      ctx.fillRect(378, 56, 26, 7);
    } else {
      ctx.fillStyle = '#6B7D8C';
      ctx.fillRect(120, 56, 90, 12);
      ctx.fillRect(320, 54, 110, 14);
      ctx.fillRect(500, 58, 86, 12);
    }

    // Garden shrubbery hedge + crisp white picket fence across top of meadow
    ctx.fillStyle = sunny ? '#3D7E42' : '#2C5244';
    ctx.fillRect(0, 88, CRT_CANVAS_WIDTH, 24);
    ctx.fillStyle = sunny ? '#4E9953' : '#376454';
    for (let x = 0; x < CRT_CANVAS_WIDTH; x += 28) {
      ctx.fillRect(x + 4, 82, 20, 12);
    }
    // White picket fence posts
    ctx.fillStyle = sunny ? '#F4F4F0' : '#CBD5E1';
    ctx.fillRect(0, 103, CRT_CANVAS_WIDTH, 3);
    ctx.fillRect(0, 112, CRT_CANVAS_WIDTH, 3);
    for (let x = 6; x < CRT_CANVAS_WIDTH; x += 18) {
      ctx.fillRect(x, 96, 6, 22);
    }

    // 2. Vibrant layered sunlit garden grass (never dark black!)
    ctx.fillStyle = sunny ? '#64AA57' : '#3E6B5C';
    ctx.fillRect(0, 118, CRT_CANVAS_WIDTH, CRT_CANVAS_HEIGHT - 160);

    // Alternating mowed meadow bands for natural garden warmth
    ctx.fillStyle = sunny ? '#72B964' : '#467666';
    for (let y = 132; y < 440; y += 44) {
      ctx.fillRect(0, y, CRT_CANVAS_WIDTH, 20);
    }

    // Warm cream stepping-stone garden walkway connecting memorial to gazebo & center
    const stones = [
      [246, 224, 30, 14],
      [284, 242, 32, 15],
      [324, 258, 32, 15],
      [364, 248, 30, 14],
      [404, 236, 32, 15],
      [444, 226, 28, 14],
      [322, 294, 30, 15],
      [318, 332, 32, 16],
      [320, 372, 30, 15],
    ];
    for (const [sx, sy, sw, sh] of stones) {
      ctx.fillStyle = sunny ? '#A89F8D' : '#64748B';
      ctx.fillRect(sx, sy + 2, sw, sh);
      ctx.fillStyle = sunny ? '#E7DFCE' : '#94A3B8';
      ctx.fillRect(sx, sy, sw, sh - 2);
    }

    // Pixel grass blades & wildflowers scattered across the meadow
    for (let i = 0; i < 34; i++) {
      const gx = ((i * 89) % 596) + 20;
      const gy = 138 + ((i * 53) % 288);
      ctx.fillStyle = sunny ? '#44823D' : '#2C5245';
      ctx.fillRect(gx, gy, 2, 5);
      ctx.fillRect(gx + 4, gy + 1, 2, 4);
      if (i % 4 === 0) {
        ctx.fillStyle = i % 8 === 0 ? '#FFFFFF' : '#FDE047';
        ctx.fillRect(gx + 1, gy - 2, 4, 4);
      } else if (i % 5 === 0) {
        ctx.fillStyle = '#93C5FD';
        ctx.fillRect(gx + 1, gy - 2, 4, 4);
      }
    }

    // 3. Garden landmarks: Tree beside Lilo's Grave + Cedar Gazebo
    this.drawGardenTree(ctx, sunny);
    this.drawMemorialGrave(ctx, sunny);
    this.drawCedarGazebo(ctx, sunny);

    // Drifting sunlit petals/leaves near the tree
    if (sunny) {
      ctx.fillStyle = '#FEF08A';
      for (const p of this.petals) {
        ctx.fillRect(Math.floor(p.x), Math.floor(p.y), 3, 3);
      }
    }

    // 4. Both white cats (Lilo & Cheeto)
    this.drawWhiteCat(ctx, this.lilo.x, this.lilo.y, this.lilo.facing, 'lilo');
    this.drawWhiteCat(ctx, this.cheeto.x, this.cheeto.y, this.cheeto.facing, 'cheeto');

    // 5. Player visitor sprite
    const px = Math.floor(this.playerX);
    const py = Math.floor(this.playerY);
    ctx.fillStyle = 'rgba(20, 48, 24, 0.34)';
    ctx.fillRect(px - 10, py + 9, 20, 5);
    // Hair & face
    ctx.fillStyle = '#18181B';
    ctx.fillRect(px - 8, py - 20, 16, 7);
    ctx.fillStyle = '#F5CBA7';
    ctx.fillRect(px - 7, py - 14, 14, 10);
    ctx.fillStyle = '#18181B';
    ctx.fillRect(px - 4, py - 11, 2, 2);
    ctx.fillRect(px + 2, py - 11, 2, 2);
    // Crisp white studio shirt & dark trousers
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(px - 8, py - 4, 16, 10);
    ctx.fillStyle = '#334155';
    ctx.fillRect(px - 7, py + 6, 6, 5);
    ctx.fillRect(px + 1, py + 6, 6, 5);

    // Floating purr hearts
    ctx.fillStyle = '#FB7185';
    ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    for (const h of this.hearts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, h.life));
      ctx.fillText('♥', Math.floor(h.x), Math.floor(h.y));
    }
    ctx.globalAlpha = 1;

    // Rain streaks overlay
    if (!sunny) {
      ctx.strokeStyle = 'rgba(219, 234, 254, 0.55)';
      ctx.lineWidth = 1;
      for (const drop of this.rainDrops) {
        ctx.beginPath();
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x - 3, drop.y + 12);
        ctx.stroke();
      }
    }

    // 6. Top Sanctuary Header Bar
    ctx.fillStyle = '#14261B';
    ctx.fillRect(0, 0, CRT_CANVAS_WIDTH, 48);
    ctx.fillStyle = 'rgba(187, 247, 208, 0.4)';
    ctx.fillRect(0, 47, CRT_CANVAS_WIDTH, 1);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#DCFCE7';
    ctx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText("LILO'S GARDEN · SANCTUARY", 18, 24);

    // Clickable Weather Toggle
    ctx.fillStyle = sunny ? '#234A2D' : '#1E3A4C';
    ctx.fillRect(470, 10, 152, 28);
    ctx.strokeStyle = '#BBF7D0';
    ctx.strokeRect(470.5, 10.5, 151, 27);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`WEATHER: ${this.weather} [R]`, 546, 24);

    // 7. Bottom Whisper Footer
    ctx.fillStyle = '#14261B';
    ctx.fillRect(0, 442, CRT_CANVAS_WIDTH, 38);
    ctx.fillStyle = 'rgba(187, 247, 208, 0.35)';
    ctx.fillRect(0, 442, CRT_CANVAS_WIDTH, 1);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ECFDF5';
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`> ${this.whisper}`, 18, 462);

    ctx.restore();
  }
}
