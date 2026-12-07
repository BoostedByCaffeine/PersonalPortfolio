import { CRT_CANVAS_HEIGHT, CRT_CANVAS_WIDTH } from '../../../data/diskManifest';
import type { AudioSynth } from '../../AudioSynth';
import type { DiskApp } from '../../ScreenBridge';

export interface FefoBatch {
  code: string;
  qty: number;
  expiresDays: number;
}

export interface FloralSku {
  id: string;
  name: string;
  price: number;
  batches: FefoBatch[];
}

export interface FefoDeductionResult {
  deducted: boolean;
  batchCode: string | null;
  batches: FefoBatch[];
}

/**
 * Pure FEFO (First-Expired, First-Out) stock deduction helper.
 * Deducts from the earliest-expiring non-empty batch first.
 */
export function deductFefoBatch(
  batches: readonly FefoBatch[],
  amount = 1,
): FefoDeductionResult {
  const cloned = batches.map((b) => ({ ...b })).sort((a, b) => a.expiresDays - b.expiresDays);
  const target = cloned.find((b) => b.qty >= amount);
  if (!target) {
    return { deducted: false, batchCode: null, batches: cloned };
  }
  target.qty -= amount;
  return { deducted: true, batchCode: target.code, batches: cloned };
}

function createInitialSkus(): FloralSku[] {
  return [
    {
      id: 'rose-velvet',
      name: 'RED ROSE BOUQUET (12)',
      price: 1250,
      batches: [
        { code: 'FEFO-A1', qty: 3, expiresDays: 2 },
        { code: 'FEFO-A2', qty: 6, expiresDays: 5 },
      ],
    },
    {
      id: 'sunflower-duo',
      name: 'SUNFLOWER STEM WRAP',
      price: 680,
      batches: [
        { code: 'FEFO-B1', qty: 2, expiresDays: 1 },
        { code: 'FEFO-B2', qty: 5, expiresDays: 4 },
      ],
    },
    {
      id: 'tulip-pastel',
      name: 'PASTEL TULIP BUNDLE',
      price: 1450,
      batches: [
        { code: 'FEFO-C1', qty: 4, expiresDays: 3 },
        { code: 'FEFO-C2', qty: 4, expiresDays: 6 },
      ],
    },
    {
      id: 'dried-mist',
      name: 'DRIED MISTY BOUQUET',
      price: 890,
      batches: [{ code: 'FEFO-D1', qty: 7, expiresDays: 30 }],
    },
    {
      id: 'ribbon-box',
      name: 'ANNSTHETIC GIFT BOX',
      price: 420,
      batches: [{ code: 'FEFO-E1', qty: 9, expiresDays: 45 }],
    },
  ];
}

interface CartEntry {
  skuId: string;
  name: string;
  price: number;
  batchCode: string;
  qty: number;
}

export class BloomHubPosMini implements DiskApp {
  public readonly id = 'bloomhub-pos';
  public readonly phosphorTint = '#F5D8A8';

  private audio!: AudioSynth;
  private skus: FloralSku[] = createInitialSkus();
  private cart: CartEntry[] = [];
  private receiptLines: string[] = [];
  private receiptProgress = 0; // 0..1 scrolling ESC/POS thermal ticket
  private isPrinting = false;
  private txNumber = 1042;
  private statusText = 'CLICK SKU TO ADD · FEFO AUTO-DEDUCT';

  public init(_ctx: CanvasRenderingContext2D, audio: AudioSynth): void {
    this.audio = audio;
    this.skus = createInitialSkus();
    this.cart = [];
    this.receiptLines = [];
    this.receiptProgress = 0;
    this.isPrinting = false;
    this.statusText = 'CLICK SKU TO ADD · FEFO AUTO-DEDUCT';
  }

  private getStockTotal(sku: FloralSku): number {
    return sku.batches.reduce((sum, b) => sum + b.qty, 0);
  }

  private getActiveBatch(sku: FloralSku): FefoBatch | null {
    const sorted = [...sku.batches].sort((a, b) => a.expiresDays - b.expiresDays);
    return sorted.find((b) => b.qty > 0) ?? null;
  }

  private addSku(index: number): void {
    const sku = this.skus[index];
    if (!sku) return;
    const res = deductFefoBatch(sku.batches, 1);
    if (!res.deducted || !res.batchCode) {
      this.statusText = `OUT OF STOCK: ${sku.name}`;
      this.audio.playTick();
      return;
    }
    sku.batches = res.batches;
    const existing = this.cart.find(
      (c) => c.skuId === sku.id && c.batchCode === res.batchCode,
    );
    if (existing) {
      existing.qty += 1;
    } else {
      this.cart.push({
        skuId: sku.id,
        name: sku.name,
        price: sku.price,
        batchCode: res.batchCode,
        qty: 1,
      });
    }
    this.isPrinting = false;
    this.receiptProgress = 0;
    this.statusText = `DEDUCTED 1x ${res.batchCode} (${sku.name})`;
    this.audio.playBlip(640, 0.05);
  }

  private clearCart(): void {
    this.skus = createInitialSkus();
    this.cart = [];
    this.isPrinting = false;
    this.receiptProgress = 0;
    this.statusText = 'CART CLEARED · FEFO BATCHES RESTORED';
    this.audio.playTick();
  }

  private printReceipt(): void {
    if (this.cart.length === 0) {
      this.statusText = 'ADD AT LEAST 1 FLORAL SKU TO PRINT';
      this.audio.playTick();
      return;
    }
    const subtotal = this.cart.reduce((s, c) => s + c.price * c.qty, 0);
    this.txNumber += 1;
    this.receiptLines = [
      '==============================',
      '   ANNSTHETIC FLOWERS & GIFT  ',
      '   SIPOCOT BRANCH · POS #01   ',
      `   TXN #BH-${this.txNumber}  ESC/POS 58MM `,
      '------------------------------',
      ...this.cart.map(
        (c) =>
          `${c.qty}x ${c.name.slice(0, 14).padEnd(14, ' ')} P${(c.price * c.qty).toLocaleString()}`,
      ),
      '------------------------------',
      `TOTAL DUE         PHP ${subtotal.toLocaleString()}`,
      'FEFO TAGS LOGGED · PAID CASH',
      '   THANK YOU — BLOOMHUB.SHOP  ',
      '==============================',
    ];
    this.isPrinting = true;
    this.receiptProgress = 0;
    this.statusText = `PRINTING ESC/POS TICKET #BH-${this.txNumber}...`;
    this.audio.playPowerUp();
  }

  public onPointer(type: 'down' | 'move' | 'up', x: number, y: number): void {
    if (type !== 'down') return;

    // Left column SKU buttons: x: 20..336, y: 76 + idx * 62, h: 52
    if (x >= 20 && x <= 336) {
      for (let i = 0; i < this.skus.length; i++) {
        const top = 76 + i * 62;
        if (y >= top && y <= top + 52) {
          this.addSku(i);
          return;
        }
      }
    }

    // Bottom-right PRINT RECEIPT (x: 356..514, y: 392..432) & CLEAR (x: 524..620, y: 392..432)
    if (y >= 392 && y <= 432) {
      if (x >= 356 && x <= 514) {
        this.printReceipt();
        return;
      }
      if (x >= 524 && x <= 620) {
        this.clearCart();
        return;
      }
    }
  }

  public onKey(type: 'down' | 'up', code: string): void {
    if (type !== 'down') return;
    if (code === 'Digit1') this.addSku(0);
    else if (code === 'Digit2') this.addSku(1);
    else if (code === 'Digit3') this.addSku(2);
    else if (code === 'Digit4') this.addSku(3);
    else if (code === 'Digit5') this.addSku(4);
    else if (code === 'KeyR' || code === 'Space' || code === 'Enter') {
      this.printReceipt();
    } else if (code === 'KeyC') {
      this.clearCart();
    }
  }

  public update(dt: number): void {
    if (this.isPrinting && this.receiptProgress < 1) {
      this.receiptProgress = Math.min(1, this.receiptProgress + dt * 1.15);
      if (this.receiptProgress >= 1) {
        this.statusText = `TICKET #BH-${this.txNumber} PRINTED · READY`;
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.fillStyle = '#0B0A08';
    ctx.fillRect(0, 0, CRT_CANVAS_WIDTH, CRT_CANVAS_HEIGHT);

    // Header Bar
    ctx.fillStyle = '#14120F';
    ctx.fillRect(0, 0, CRT_CANVAS_WIDTH, 48);
    ctx.fillStyle = 'rgba(245, 216, 168, 0.32)';
    ctx.fillRect(0, 47, CRT_CANVAS_WIDTH, 1);

    ctx.fillStyle = '#F5D8A8';
    ctx.font = 'bold 15px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText('BLOOMHUB COUNTER POS · SIPOCOT BRANCH', 20, 24);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#A1A1AA';
    ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('FEFO LIVE', CRT_CANVAS_WIDTH - 20, 24);
    ctx.textAlign = 'left';

    // Column labels
    ctx.fillStyle = '#A1A1AA';
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('FLORAL CATALOG [CLICK OR KEYS 1-5]', 20, 64);
    ctx.fillText(
      this.isPrinting ? 'ESC/POS THERMAL PREVIEW' : 'ACTIVE ORDER CART',
      356,
      64,
    );

    // Left column: 5 clickable SKU cards
    this.skus.forEach((sku, idx) => {
      const top = 76 + idx * 62;
      const total = this.getStockTotal(sku);
      const active = this.getActiveBatch(sku);

      ctx.fillStyle = total > 0 ? '#161411' : '#100E0C';
      ctx.fillRect(20, top, 316, 52);
      ctx.strokeStyle =
        total > 0 ? 'rgba(245, 216, 168, 0.42)' : 'rgba(161, 161, 170, 0.2)';
      ctx.lineWidth = 1;
      ctx.strokeRect(20.5, top + 0.5, 315, 51);

      ctx.fillStyle = total > 0 ? '#F4F4F0' : '#71717A';
      ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(`[${idx + 1}] ${sku.name}`, 30, top + 18);

      ctx.fillStyle = '#F5D8A8';
      ctx.textAlign = 'right';
      ctx.fillText(`P${sku.price.toLocaleString()}`, 326, top + 18);
      ctx.textAlign = 'left';

      ctx.fillStyle = total > 0 ? '#A1A1AA' : '#71717A';
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(
        active
          ? `NEXT: ${active.code} (${active.expiresDays}d) · STOCK: ${total}`
          : 'STOCK DEPLETED · CLICK CLEAR',
        30,
        top + 38,
      );
    });

    // Right column: Cart OR Animated ESC/POS Thermal Receipt
    ctx.fillStyle = '#12100E';
    ctx.fillRect(356, 76, 264, 304);
    ctx.strokeStyle = 'rgba(245, 216, 168, 0.32)';
    ctx.strokeRect(356.5, 76.5, 263, 303);

    if (this.isPrinting && this.receiptLines.length > 0) {
      // Thermal paper scrolling up cleanly inside clip region
      ctx.save();
      ctx.beginPath();
      ctx.rect(364, 84, 248, 288);
      ctx.clip();

      const paperHeight = this.receiptLines.length * 18 + 26;
      const startY = 368 - paperHeight * this.receiptProgress;
      ctx.fillStyle = '#F4F4F0';
      ctx.fillRect(370, startY, 236, paperHeight);
      ctx.fillStyle = '#18181B';
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
      this.receiptLines.forEach((line, i) => {
        ctx.fillText(line, 378, startY + 18 + i * 18);
      });
      ctx.restore();
    } else {
      if (this.cart.length === 0) {
        ctx.fillStyle = '#71717A';
        ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText('CART IS EMPTY.', 372, 112);
        ctx.fillText('SELECT BOUQUETS ON LEFT', 372, 134);
        ctx.fillText('TO TEST LIVE FEFO DEDUCTION.', 372, 154);
      } else {
        ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
        this.cart.slice(0, 8).forEach((item, idx) => {
          const y = 102 + idx * 26;
          ctx.fillStyle = '#F4F4F0';
          ctx.fillText(`${item.qty}x ${item.name.slice(0, 15)}`, 368, y);
          ctx.fillStyle = '#A1A1AA';
          ctx.fillText(item.batchCode, 368, y + 12);
          ctx.textAlign = 'right';
          ctx.fillStyle = '#F5D8A8';
          ctx.fillText(
            `P${(item.price * item.qty).toLocaleString()}`,
            608,
            y,
          );
          ctx.textAlign = 'left';
        });
      }

      const subtotal = this.cart.reduce((s, c) => s + c.price * c.qty, 0);
      ctx.fillStyle = 'rgba(245, 216, 168, 0.28)';
      ctx.fillRect(368, 338, 240, 1);
      ctx.fillStyle = '#F5D8A8';
      ctx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('TOTAL', 368, 360);
      ctx.textAlign = 'right';
      ctx.fillText(`PHP ${subtotal.toLocaleString()}`, 608, 360);
      ctx.textAlign = 'left';
    }

    // Action Buttons: PRINT RECEIPT & CLEAR
    ctx.fillStyle = '#F5D8A8';
    ctx.fillRect(356, 392, 158, 40);
    ctx.fillStyle = '#0B0A08';
    ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PRINT RECEIPT [R]', 435, 412);

    ctx.fillStyle = '#18181B';
    ctx.fillRect(524, 392, 96, 40);
    ctx.strokeStyle = 'rgba(245, 216, 168, 0.45)';
    ctx.strokeRect(524.5, 392.5, 95, 39);
    ctx.fillStyle = '#F4F4F0';
    ctx.fillText('CLEAR', 572, 412);

    // Bottom status ticker
    ctx.textAlign = 'left';
    ctx.fillStyle = '#A1A1AA';
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`> ${this.statusText}`, 20, 458);

    ctx.restore();
  }
}
