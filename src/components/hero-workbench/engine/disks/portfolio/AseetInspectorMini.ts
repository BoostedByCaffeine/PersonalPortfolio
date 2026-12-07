import { CRT_CANVAS_HEIGHT, CRT_CANVAS_WIDTH } from '../../../data/diskManifest';
import type { AudioSynth } from '../../AudioSynth';
import type { DiskApp } from '../../ScreenBridge';

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

// Unit icosahedron geometry (12 vertices, 30 unique edges)
function createIcosahedron(): { vertices: Vec3[]; edges: Array<[number, number]> } {
  const t = (1 + Math.sqrt(5)) / 2;
  const raw: Array<[number, number, number]> = [
    [-1, t, 0],
    [1, t, 0],
    [-1, -t, 0],
    [1, -t, 0],
    [0, -1, t],
    [0, 1, t],
    [0, -1, -t],
    [0, 1, -t],
    [t, 0, -1],
    [t, 0, 1],
    [-t, 0, -1],
    [-t, 0, 1],
  ];

  const vertices: Vec3[] = raw.map(([x, y, z]) => {
    const len = Math.hypot(x, y, z);
    return { x: x / len, y: y / len, z: z / len };
  });

  const edges: Array<[number, number]> = [];
  for (let i = 0; i < vertices.length; i++) {
    for (let j = i + 1; j < vertices.length; j++) {
      const d = Math.hypot(
        vertices[i].x - vertices[j].x,
        vertices[i].y - vertices[j].y,
        vertices[i].z - vertices[j].z,
      );
      if (d < 1.15) {
        edges.push([i, j]);
      }
    }
  }
  return { vertices, edges };
}

/**
 * Software-projected 3D wireframe inspector rendered directly on the 640×480 CRT canvas
 * for ASEET_VIEW.DSK. Drag on screen to orbit; click buttons for WIREFRAME / VERTICES / AUTO-SPIN.
 */
export class AseetInspectorMini implements DiskApp {
  public readonly id = 'aseet-view';
  public readonly phosphorTint = '#CBEAF4';

  private audio!: AudioSynth;
  private mesh = createIcosahedron();
  private rotX = 0.42;
  private rotY = 0.65;
  private showWireframe = true;
  private showVertices = true;
  private autoSpin = true;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;

  public init(_ctx: CanvasRenderingContext2D, audio: AudioSynth): void {
    this.audio = audio;
    this.rotX = 0.42;
    this.rotY = 0.65;
    this.showWireframe = true;
    this.showVertices = true;
    this.autoSpin = true;
    this.dragging = false;
  }

  public onPointer(type: 'down' | 'move' | 'up', x: number, y: number): void {
    if (type === 'down') {
      // Bottom toggle buttons (y: 418..454)
      if (y >= 418 && y <= 454) {
        if (x >= 72 && x <= 228) {
          this.showWireframe = !this.showWireframe;
          this.audio.playBlip(640, 0.05);
          return;
        }
        if (x >= 242 && x <= 398) {
          this.showVertices = !this.showVertices;
          this.audio.playBlip(720, 0.05);
          return;
        }
        if (x >= 412 && x <= 568) {
          this.autoSpin = !this.autoSpin;
          this.audio.playBlip(560, 0.05);
          return;
        }
      }
      this.dragging = true;
      this.lastX = x;
      this.lastY = y;
    } else if (type === 'move' && this.dragging) {
      const dx = x - this.lastX;
      const dy = y - this.lastY;
      this.lastX = x;
      this.lastY = y;
      this.rotY += dx * 0.012;
      this.rotX += dy * 0.012;
    } else if (type === 'up') {
      this.dragging = false;
    }
  }

  public onKey(type: 'down' | 'up', code: string): void {
    if (type !== 'down') return;
    if (code === 'ArrowLeft' || code === 'KeyA') this.rotY -= 0.25;
    else if (code === 'ArrowRight' || code === 'KeyD') this.rotY += 0.25;
    else if (code === 'ArrowUp' || code === 'KeyW') this.rotX -= 0.25;
    else if (code === 'ArrowDown' || code === 'KeyS') this.rotX += 0.25;
    else if (code === 'KeyW') this.showWireframe = !this.showWireframe;
    else if (code === 'Space') this.autoSpin = !this.autoSpin;
  }

  public update(dt: number): void {
    if (this.autoSpin && !this.dragging) {
      this.rotY += dt * 0.72;
      this.rotX += dt * 0.28;
    }
  }

  private project(v: Vec3): { sx: number; sy: number; z: number } {
    const cosY = Math.cos(this.rotY);
    const sinY = Math.sin(this.rotY);
    const x1 = v.x * cosY - v.z * sinY;
    const z1 = v.x * sinY + v.z * cosY;

    const cosX = Math.cos(this.rotX);
    const sinX = Math.sin(this.rotX);
    const y2 = v.y * cosX - z1 * sinX;
    const z2 = v.y * sinX + z1 * cosX;

    const fov = 340;
    const dist = 3.2;
    const scale = fov / (dist - z2);
    return {
      sx: CRT_CANVAS_WIDTH / 2 + x1 * scale,
      sy: 232 - y2 * scale,
      z: z2,
    };
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.fillStyle = '#080B0D';
    ctx.fillRect(0, 0, CRT_CANVAS_WIDTH, CRT_CANVAS_HEIGHT);

    // Header
    ctx.fillStyle = '#0F1519';
    ctx.fillRect(0, 0, CRT_CANVAS_WIDTH, 46);
    ctx.fillStyle = 'rgba(203, 234, 244, 0.32)';
    ctx.fillRect(0, 45, CRT_CANVAS_WIDTH, 1);

    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#CBEAF4';
    ctx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('aSEEt · SOFTWARE 3D WIREFRAME VIEWER', 20, 23);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#94A3B8';
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('DRAG CRT TO ORBIT', CRT_CANVAS_WIDTH - 20, 23);
    ctx.textAlign = 'left';

    // Subtle viewport reticle & crosshair
    const cx = CRT_CANVAS_WIDTH / 2;
    const cy = 232;
    ctx.strokeStyle = 'rgba(203, 234, 244, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(40, cy);
    ctx.lineTo(CRT_CANVAS_WIDTH - 40, cy);
    ctx.moveTo(cx, 66);
    ctx.lineTo(cx, 396);
    ctx.stroke();

    // Project outer icosahedron + inner core
    const projected = this.mesh.vertices.map((v) => this.project(v));
    const innerProjected = this.mesh.vertices.map((v) =>
      this.project({ x: v.x * 0.52, y: v.y * 0.52, z: v.z * 0.52 }),
    );

    if (this.showWireframe) {
      // Inner core wireframe
      ctx.strokeStyle = 'rgba(203, 234, 244, 0.34)';
      ctx.lineWidth = 1;
      for (const [a, b] of this.mesh.edges) {
        ctx.beginPath();
        ctx.moveTo(innerProjected[a].sx, innerProjected[a].sy);
        ctx.lineTo(innerProjected[b].sx, innerProjected[b].sy);
        ctx.stroke();
      }

      // Outer wireframe with depth shading
      for (const [a, b] of this.mesh.edges) {
        const avgZ = (projected[a].z + projected[b].z) * 0.5;
        const alpha = Math.max(0.28, Math.min(1, 0.62 + avgZ * 0.4));
        ctx.strokeStyle = `rgba(203, 234, 244, ${alpha.toFixed(2)})`;
        ctx.lineWidth = avgZ > 0 ? 1.8 : 1.0;
        ctx.beginPath();
        ctx.moveTo(projected[a].sx, projected[a].sy);
        ctx.lineTo(projected[b].sx, projected[b].sy);
        ctx.stroke();
      }
    }

    if (this.showVertices) {
      for (const p of projected) {
        const size = p.z > 0 ? 6 : 4;
        ctx.fillStyle = p.z > 0 ? '#FFFFFF' : '#94A3B8';
        ctx.fillRect(p.sx - size / 2, p.sy - size / 2, size, size);
      }
    }

    // Telemetry corner specs
    ctx.fillStyle = '#94A3B8';
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`VERTS: ${this.mesh.vertices.length * 2}`, 22, 74);
    ctx.fillText(`EDGES: ${this.mesh.edges.length * 2}`, 22, 92);
    ctx.fillText(`YAW: ${((this.rotY * 180) / Math.PI).toFixed(0)}°`, 22, 110);
    ctx.fillText(`PITCH: ${((this.rotX * 180) / Math.PI).toFixed(0)}°`, 22, 128);

    // Clickable CRT Toolbar Buttons
    const buttons = [
      { x: 72, label: 'WIREFRAME', active: this.showWireframe },
      { x: 242, label: 'VERTICES', active: this.showVertices },
      { x: 412, label: 'AUTO-SPIN', active: this.autoSpin },
    ];
    for (const btn of buttons) {
      ctx.fillStyle = btn.active ? '#CBEAF4' : '#12191E';
      ctx.fillRect(btn.x, 418, 156, 36);
      ctx.strokeStyle = '#CBEAF4';
      ctx.strokeRect(btn.x + 0.5, 418.5, 155, 35);

      ctx.textAlign = 'center';
      ctx.fillStyle = btn.active ? '#080B0D' : '#CBEAF4';
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(
        `${btn.label}: ${btn.active ? 'ON' : 'OFF'}`,
        btn.x + 78,
        436,
      );
    }

    ctx.restore();
  }
}
