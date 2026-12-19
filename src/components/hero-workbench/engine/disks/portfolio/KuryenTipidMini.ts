import { CRT_CANVAS_HEIGHT, CRT_CANVAS_WIDTH } from '../../../data/diskManifest';
import type { AudioSynth } from '../../AudioSynth';
import type { DiskApp } from '../../ScreenBridge';

export interface UtilityRatePreset {
  id: string;
  label: string;
  ratePerKwh: number;
}

export interface HouseholdAppliance {
  id: string;
  name: string;
  watts: number;
  dutyFactor: number; // 1.0 steady, <1.0 cycling/inverter
  hoursPerDay: number;
  comfortPoints: number;
  enabled: boolean;
}

export interface HouseholdBillSummary {
  dailyKwh: number;
  monthlyKwh: number;
  monthlyPeso: number;
  lowPeso: number;
  highPeso: number;
  comfortScore: number;
  overBudget: boolean;
}

export const UTILITY_PRESETS: readonly UtilityRatePreset[] = [
  { id: 'casureco-1', label: 'CASURECO I', ratePerKwh: 12.5 },
  { id: 'meralco', label: 'MERALCO', ratePerKwh: 13.4 },
  { id: 'veco', label: 'VECO', ratePerKwh: 11.8 },
  { id: 'davao-light', label: 'DAVAO LT', ratePerKwh: 10.9 },
] as const;

export const CHALLENGE_BUDGET_PESO = 1800;

export function createDefaultAppliances(): HouseholdAppliance[] {
  return [
    {
      id: 'fan',
      name: 'STAND FAN',
      watts: 65,
      dutyFactor: 1.0,
      hoursPerDay: 8,
      comfortPoints: 18,
      enabled: true,
    },
    {
      id: 'inverter-ac',
      name: 'INVERTER AC',
      watts: 780,
      dutyFactor: 0.58,
      hoursPerDay: 4,
      comfortPoints: 34,
      enabled: true,
    },
    {
      id: 'fridge',
      name: 'REF (PELP)',
      watts: 110,
      dutyFactor: 0.48,
      hoursPerDay: 24,
      comfortPoints: 20,
      enabled: true,
    },
    {
      id: 'rice-cooker',
      name: 'RICE COOKER',
      watts: 500,
      dutyFactor: 0.72,
      hoursPerDay: 1,
      comfortPoints: 12,
      enabled: true,
    },
    {
      id: 'lights',
      name: 'LED BULBS x3',
      watts: 30,
      dutyFactor: 1.0,
      hoursPerDay: 6,
      comfortPoints: 10,
      enabled: true,
    },
    {
      id: 'pc-rig',
      name: 'STUDIO PC',
      watts: 320,
      dutyFactor: 0.78,
      hoursPerDay: 5,
      comfortPoints: 16,
      enabled: false,
    },
  ];
}

/**
 * Pure physics-grounded Philippine residential load estimator matching KuryenTipid's
 * ±12% honest band and duty-cycle modeling (cycling compressors vs. steady resistive loads).
 */
export function calculateHouseholdBill(
  appliances: readonly HouseholdAppliance[],
  ratePerKwh: number,
  budgetPeso = CHALLENGE_BUDGET_PESO,
): HouseholdBillSummary {
  let dailyKwh = 0;
  let comfortScore = 0;

  for (const app of appliances) {
    if (!app.enabled) continue;
    const clampedHours = Math.max(0, Math.min(24, app.hoursPerDay));
    const loadKwh = (app.watts * app.dutyFactor * clampedHours) / 1000;
    dailyKwh += loadKwh;
    comfortScore +=
      clampedHours > 0
        ? Math.round(app.comfortPoints * Math.min(1, 0.4 + clampedHours / 10))
        : 0;
  }

  const monthlyKwh = dailyKwh * 30;
  const safeRate = Math.max(1, ratePerKwh);
  const monthlyPeso = monthlyKwh * safeRate;
  const lowPeso = Math.round(monthlyPeso * 0.88);
  const highPeso = Math.round(monthlyPeso * 1.12);

  return {
    dailyKwh: Number(dailyKwh.toFixed(2)),
    monthlyKwh: Number(monthlyKwh.toFixed(1)),
    monthlyPeso: Math.round(monthlyPeso),
    lowPeso,
    highPeso,
    comfortScore: Math.min(100, comfortScore),
    overBudget: monthlyPeso > budgetPeso,
  };
}

interface HitButton {
  x: number;
  y: number;
  w: number;
  h: number;
  action: () => void;
}

/**
 * Interactive 640×480 CRT mini-app replicating KuryenTipid's offline-first
 * Philippine electricity estimator, spinning kWh dial, utility presets & budget cap.
 */
export class KuryenTipidMini implements DiskApp {
  public readonly id = 'kuryentipid';
  public readonly phosphorTint = '#D9F99D';
  public readonly targetFps = 20;

  private audio!: AudioSynth;
  private appliances: HouseholdAppliance[] = createDefaultAppliances();
  private presetIdx = 0;
  private selectedIdx = 0;
  private dialAngle = 0;
  private elapsed = 0;
  private statusFlash = '';
  private statusTimer = 0;
  private buttons: HitButton[] = [];

  public init(_ctx: CanvasRenderingContext2D, audio: AudioSynth): void {
    this.audio = audio;
    this.elapsed = 0;
    this.statusFlash = 'TIP: CYCLING AC USES 58% DUTY';
    this.statusTimer = 4;
  }

  public update(dt: number): void {
    this.elapsed += dt;
    const summary = this.getSummary();
    // Spinning electric meter disc speed proportional to daily kWh load
    this.dialAngle += dt * (0.4 + summary.dailyKwh * 0.55);
    if (this.statusTimer > 0) {
      this.statusTimer -= dt;
      if (this.statusTimer <= 0) {
        this.statusFlash = summary.overBudget
          ? 'BREAKER WARN: OVER P1,800 CAP'
          : 'TARGET MET · WITHIN BUDGET BAND';
      }
    }
  }

  private getPreset(): UtilityRatePreset {
    return UTILITY_PRESETS[this.presetIdx] ?? UTILITY_PRESETS[0];
  }

  private getSummary(): HouseholdBillSummary {
    return calculateHouseholdBill(
      this.appliances,
      this.getPreset().ratePerKwh,
      CHALLENGE_BUDGET_PESO,
    );
  }

  private cycleUtility(): void {
    this.presetIdx = (this.presetIdx + 1) % UTILITY_PRESETS.length;
    this.audio.playTick();
    this.statusFlash = `RATE: ${this.getPreset().label} P${this.getPreset().ratePerKwh.toFixed(2)}/kWh`;
    this.statusTimer = 2.5;
  }

  private toggleAppliance(index: number): void {
    const app = this.appliances[index];
    if (!app) return;
    app.enabled = !app.enabled;
    this.selectedIdx = index;
    const summary = this.getSummary();
    if (summary.overBudget) {
      this.audio.playAlertBuzz();
    } else {
      this.audio.playTick();
    }
  }

  private adjustHours(index: number, delta: number): void {
    const app = this.appliances[index];
    if (!app) return;
    app.hoursPerDay = Math.max(1, Math.min(24, app.hoursPerDay + delta));
    if (!app.enabled) app.enabled = true;
    this.selectedIdx = index;
    this.audio.playTick();
  }

  public onKey(type: 'down' | 'up', code: string): void {
    if (type !== 'down') return;
    if (code === 'ArrowUp' || code === 'KeyW') {
      this.selectedIdx =
        (this.selectedIdx - 1 + this.appliances.length) % this.appliances.length;
      this.audio.playTick();
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      this.selectedIdx = (this.selectedIdx + 1) % this.appliances.length;
      this.audio.playTick();
    } else if (code === 'ArrowLeft' || code === 'KeyA') {
      this.adjustHours(this.selectedIdx, -1);
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      this.adjustHours(this.selectedIdx, 1);
    } else if (code === 'Space' || code === 'Enter') {
      this.toggleAppliance(this.selectedIdx);
    } else if (code === 'KeyU' || code === 'KeyR') {
      this.cycleUtility();
    }
  }

  public onPointer(type: 'down' | 'move' | 'up', x: number, y: number): void {
    if (type !== 'down') return;
    for (const btn of this.buttons) {
      if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
        btn.action();
        return;
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    this.buttons = [];
    const preset = this.getPreset();
    const summary = this.getSummary();
    const blink = Math.floor(this.elapsed * 3) % 2 === 0;

    ctx.save();
    ctx.fillStyle = '#090C08';
    ctx.fillRect(0, 0, CRT_CANVAS_WIDTH, CRT_CANVAS_HEIGHT);

    // Outer phosphor frame
    ctx.strokeStyle = 'rgba(217, 249, 157, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(12, 12, CRT_CANVAS_WIDTH - 24, CRT_CANVAS_HEIGHT - 24);

    // Top Header Bar
    ctx.fillStyle = '#121810';
    ctx.fillRect(14, 14, CRT_CANVAS_WIDTH - 28, 42);
    ctx.fillStyle = '#D9F99D';
    ctx.font = 'bold 17px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('KURYENTIPID // LOAD SIM v2.0', 26, 35);

    // Clickable Utility Preset Switcher Pill
    const rateRect = { x: 422, y: 20, w: 192, h: 30 };
    ctx.fillStyle = '#1D2918';
    ctx.fillRect(rateRect.x, rateRect.y, rateRect.w, rateRect.h);
    ctx.strokeStyle = '#A3E635';
    ctx.lineWidth = 1.25;
    ctx.strokeRect(rateRect.x, rateRect.y, rateRect.w, rateRect.h);
    ctx.fillStyle = '#ECFCCB';
    ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      `[U] ${preset.label} P${preset.ratePerKwh.toFixed(2)}`,
      rateRect.x + rateRect.w / 2,
      rateRect.y + rateRect.h / 2 + 1,
    );
    this.buttons.push({
      ...rateRect,
      action: () => this.cycleUtility(),
    });

    // LEFT COLUMN: Appliance Load Switches (6 rows)
    const listX = 24;
    const listW = 358;
    const rowStartY = 74;
    const rowH = 50;
    const rowGap = 6;

    ctx.textAlign = 'left';
    ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#A3B88E';
    ctx.fillText('APPLIANCES (TAP OR ARROWS/SPACE)', listX, 65);

    for (let i = 0; i < this.appliances.length; i++) {
      const app = this.appliances[i];
      const ry = rowStartY + i * (rowH + rowGap);
      const isSelected = i === this.selectedIdx;

      ctx.fillStyle = app.enabled ? '#152012' : '#0D100C';
      ctx.fillRect(listX, ry, listW, rowH);
      ctx.strokeStyle = isSelected
        ? '#D9F99D'
        : app.enabled
          ? 'rgba(163, 230, 53, 0.45)'
          : 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = isSelected ? 2 : 1;
      ctx.strokeRect(listX, ry, listW, rowH);

      // Power checkbox
      const toggleRect = { x: listX + 10, y: ry + 13, w: 24, h: 24 };
      ctx.fillStyle = app.enabled ? '#A3E635' : 'transparent';
      ctx.fillRect(toggleRect.x, toggleRect.y, toggleRect.w, toggleRect.h);
      ctx.strokeStyle = app.enabled ? '#D9F99D' : '#64748B';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(toggleRect.x, toggleRect.y, toggleRect.w, toggleRect.h);
      if (app.enabled) {
        ctx.fillStyle = '#090C08';
        ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('ON', toggleRect.x + 12, toggleRect.y + 13);
      }

      // Label + Wattage
      ctx.textAlign = 'left';
      ctx.fillStyle = app.enabled ? '#ECFCCB' : '#6B7280';
      ctx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(app.name, listX + 44, ry + 18);

      ctx.fillStyle = app.enabled ? '#86A372' : '#4B5563';
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
      const dutyTag = app.dutyFactor < 1 ? 'CYC' : 'STD';
      ctx.fillText(
        `${app.watts}W · ${dutyTag} ${Math.round(app.dutyFactor * 100)}%`,
        listX + 44,
        ry + 36,
      );

      // Click row body to toggle power
      this.buttons.push({
        x: listX,
        y: ry,
        w: 236,
        h: rowH,
        action: () => this.toggleAppliance(i),
      });

      // [-][Xh][+] hour stepper buttons
      const minusRect = { x: listX + 242, y: ry + 10, w: 30, h: 30 };
      const plusRect = { x: listX + 318, y: ry + 10, w: 30, h: 30 };

      for (const [r, sym, delta] of [
        [minusRect, '-', -1],
        [plusRect, '+', 1],
      ] as const) {
        ctx.fillStyle = '#1C2617';
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = 'rgba(217, 249, 157, 0.45)';
        ctx.lineWidth = 1;
        ctx.strokeRect(r.x, r.y, r.w, r.h);
        ctx.fillStyle = '#D9F99D';
        ctx.textAlign = 'center';
        ctx.font = 'bold 16px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(sym, r.x + r.w / 2, r.y + r.h / 2 + 1);
        this.buttons.push({
          ...r,
          action: () => this.adjustHours(i, delta),
        });
      }

      ctx.fillStyle = app.enabled ? '#ECFCCB' : '#6B7280';
      ctx.textAlign = 'center';
      ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(`${app.hoursPerDay}h`, listX + 295, ry + 26);
    }

    // RIGHT COLUMN: Spinning Electric Meter Dial & Monthly Bill Summary
    const panelX = 398;
    const panelY = 74;
    const panelW = 218;
    const panelH = 330;

    ctx.fillStyle = '#10160E';
    ctx.fillRect(panelX, panelY, panelW, panelH);
    ctx.strokeStyle = summary.overBudget
      ? blink
        ? '#F87171'
        : '#EF4444'
      : 'rgba(163, 230, 53, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(panelX, panelY, panelW, panelH);

    // Spinning kWh meter wheel
    const cx = panelX + panelW / 2;
    const cy = panelY + 62;
    ctx.strokeStyle = 'rgba(217, 249, 157, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating marker notch
    const mx = cx + Math.cos(this.dialAngle) * 28;
    const my = cy + Math.sin(this.dialAngle) * 28;
    ctx.strokeStyle = summary.overBudget ? '#F87171' : '#A3E635';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(mx, my);
    ctx.stroke();

    ctx.fillStyle = '#D9F99D';
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#9BB883';
    ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('EST. MONTHLY BILL', cx, panelY + 122);

    ctx.fillStyle = summary.overBudget ? '#FCA5A5' : '#ECFCCB';
    ctx.font = 'bold 34px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`P${summary.monthlyPeso.toLocaleString()}`, cx, panelY + 158);

    ctx.fillStyle = '#9BB883';
    ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      `±12% BAND: P${summary.lowPeso}–P${summary.highPeso}`,
      cx,
      panelY + 188,
    );

    // Budget progress bar
    const barX = panelX + 20;
    const barY = panelY + 216;
    const barW = panelW - 40;
    const barH = 14;
    const fillRatio = Math.min(1, summary.monthlyPeso / (CHALLENGE_BUDGET_PESO * 1.35));
    const capX = barX + (barW * 1) / 1.35;

    ctx.fillStyle = '#1E2918';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = summary.overBudget ? '#EF4444' : '#84CC16';
    ctx.fillRect(barX, barY, Math.round(barW * fillRatio), barH);
    // Cap marker tick
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(Math.round(capX), barY - 3, 2, barH + 6);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#A3B88E';
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`CAP: P${CHALLENGE_BUDGET_PESO}`, barX, barY + 28);
    ctx.textAlign = 'right';
    ctx.fillStyle = summary.overBudget ? '#FCA5A5' : '#A3E635';
    ctx.fillText(
      summary.overBudget ? 'OVER' : 'SAFE',
      barX + barW,
      barY + 28,
    );

    // Metrics footer inside right panel
    ctx.textAlign = 'left';
    ctx.fillStyle = '#D9F99D';
    ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`DAILY:   ${summary.dailyKwh.toFixed(2)} kWh`, barX, panelY + 278);
    ctx.fillText(`MONTHLY: ${summary.monthlyKwh.toFixed(1)} kWh`, barX, panelY + 298);
    ctx.fillText(`COMFORT: ${summary.comfortScore}/100`, barX, panelY + 318);

    // Bottom Status Strip
    ctx.fillStyle = '#121810';
    ctx.fillRect(14, 420, CRT_CANVAS_WIDTH - 28, 46);
    ctx.fillStyle = summary.overBudget && blink ? '#FCA5A5' : '#D9F99D';
    ctx.textAlign = 'left';
    ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`> ${this.statusFlash}`, 26, 444);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#86A372';
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('100% OFFLINE MATH', CRT_CANVAS_WIDTH - 26, 444);

    ctx.restore();
  }
}
