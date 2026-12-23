import type { VisitorNoteRole, VisitorStampId } from './notesValidation';
import { encodeBarcode1D, generateQrMatrix } from './qrMatrix';
import type {
  CmsNotePrinterConfig,
  NoteInkToneId,
  NotePaperStockId,
  ReceiptHeaderEmblem,
} from './siteExperience';

export interface NotePaperStockPalette {
  readonly id: NotePaperStockId;
  readonly label: string;
  readonly finishLabel: string;
  readonly bgHex: string;
  readonly borderHex: string;
  readonly ruleHex: string;
  readonly pattern: 'plain' | 'grid' | 'kraft';
  readonly isDarkStock: boolean;
}

export const NOTE_PAPER_STOCK_IDS: readonly NotePaperStockId[] = [
  'thermal-white',
  'archive-cream',
  'blueprint-grid',
  'botanical-kraft',
  'inverted-carbon',
] as const;

export const NOTE_PAPER_STOCKS: Readonly<
  Record<NotePaperStockId, NotePaperStockPalette>
> = {
  'thermal-white': {
    id: 'thermal-white',
    label: 'Thermal White',
    finishLabel: 'Crisp POS Roll',
    bgHex: '#F7F5F0',
    borderHex: '#D8D4C9',
    ruleHex: 'rgba(24, 24, 27, 0.16)',
    pattern: 'plain',
    isDarkStock: false,
  },
  'archive-cream': {
    id: 'archive-cream',
    label: 'Archive Cream',
    finishLabel: 'Cotton Drafting',
    bgHex: '#EFE4CE',
    borderHex: '#D1C1A3',
    ruleHex: 'rgba(34, 28, 18, 0.18)',
    pattern: 'plain',
    isDarkStock: false,
  },
  'blueprint-grid': {
    id: 'blueprint-grid',
    label: 'Blueprint Grid',
    finishLabel: 'CAD Graph Stock',
    bgHex: '#E5ECF4',
    borderHex: '#B6C6DA',
    ruleHex: 'rgba(29, 78, 216, 0.2)',
    pattern: 'grid',
    isDarkStock: false,
  },
  'botanical-kraft': {
    id: 'botanical-kraft',
    label: 'Botanical Kraft',
    finishLabel: 'Warm Fiber Roll',
    bgHex: '#DFC9A6',
    borderHex: '#BD9F74',
    ruleHex: 'rgba(54, 41, 22, 0.22)',
    pattern: 'kraft',
    isDarkStock: false,
  },
  'inverted-carbon': {
    id: 'inverted-carbon',
    label: 'Inverted Carbon',
    finishLabel: 'Matte Reverse Thermal',
    bgHex: '#18181B',
    borderHex: '#33333A',
    ruleHex: 'rgba(244, 244, 245, 0.18)',
    pattern: 'plain',
    isDarkStock: true,
  },
};

export const NOTE_INK_TONES: Readonly<
  Record<
    NoteInkToneId,
    { readonly id: NoteInkToneId; readonly label: string; readonly hex: string; readonly mutedHex: string }
  >
> = {
  'deep-carbon': {
    id: 'deep-carbon',
    label: 'Deep Carbon',
    hex: '#18181B',
    mutedHex: '#52525B',
  },
  'faded-slate': {
    id: 'faded-slate',
    label: 'Faded Slate',
    hex: '#334155',
    mutedHex: '#64748B',
  },
  'cobalt-blue': {
    id: 'cobalt-blue',
    label: 'Cobalt Blue',
    hex: '#1E3A8A',
    mutedHex: '#3B5998',
  },
  'espresso-sepia': {
    id: 'espresso-sepia',
    label: 'Espresso Sepia',
    hex: '#3E2723',
    mutedHex: '#6D4C41',
  },
  'botanical-green': {
    id: 'botanical-green',
    label: 'Botanical Green',
    hex: '#14532D',
    mutedHex: '#3F6A4F',
  },
};

export function resolveInkForStock(
  stock: NotePaperStockPalette,
  inkTone: NoteInkToneId,
): { inkHex: string; mutedHex: string } {
  if (stock.isDarkStock) {
    return {
      inkHex: '#F4F4F5',
      mutedHex: '#A1A1AA',
    };
  }
  const chosen = NOTE_INK_TONES[inkTone] ?? NOTE_INK_TONES['deep-carbon'];
  return {
    inkHex: chosen.hex,
    mutedHex: chosen.mutedHex,
  };
}

export const VISITOR_STAMP_SVG_PATHS: Readonly<Record<VisitorStampId, string>> = {
  spark: 'M12 2l2.1 6.9L21 11l-6.9 2.1L12 20l-2.1-6.9L3 11l6.9-2.1L12 2z',
  coffee: 'M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8zm12 1h2a2.5 2.5 0 0 1 0 5h-2M6 4v2m4-2v2m4-2v2',
  terminal: 'M4 6h16v12H4zM8 10l2.5 2L8 14m4 0h4',
  flower: 'M12 12m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M12 4a2.5 2.5 0 0 1 0 5a2.5 2.5 0 0 1 0-5zm0 11a2.5 2.5 0 0 1 0 5a2.5 2.5 0 0 1 0-5zM4 12a2.5 2.5 0 0 1 5 0a2.5 2.5 0 0 1-5 0zm11 0a2.5 2.5 0 0 1 5 0a2.5 2.5 0 0 1-5 0z',
  cassette: 'M3 7h18v10H3zM8 12m-1.5 0a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M16 12m-1.5 0a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M9.5 12h5',
  star: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7L12 3z',
};

export interface ReceiptRenderInput {
  readonly authorName: string;
  readonly role: VisitorNoteRole;
  readonly message: string;
  readonly dateLabel: string;
  readonly stockId: NotePaperStockId;
  readonly config: CmsNotePrinterConfig;
  readonly stampId?: VisitorStampId | null;
  readonly ownerReply?: string | null;
  readonly serialId?: string;
  readonly isPrinting?: boolean;
  readonly portfolioUrl?: string;
  readonly drawTearEdges?: boolean;
}

function wrapReceiptText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else if (!current) {
      let slice = word;
      while (slice.length > 1 && ctx.measureText(`${slice}…`).width > maxWidth) {
        slice = slice.slice(0, -1);
      }
      lines.push(`${slice}…`);
      if (lines.length >= maxLines) return lines;
      current = '';
    } else {
      lines.push(current);
      if (lines.length >= maxLines) return lines;
      current = word;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function drawHeaderEmblem(
  ctx: CanvasRenderingContext2D,
  emblem: ReceiptHeaderEmblem,
  x: number,
  y: number,
  color: string,
): void {
  if (emblem === 'none') return;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.2;

  if (emblem === 'monogram') {
    ctx.strokeRect(-14, -14, 28, 28);
    ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AV', 0, 1);
  } else if (emblem === 'spark') {
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(3.5, -3.5);
    ctx.lineTo(13, 0);
    ctx.lineTo(3.5, 3.5);
    ctx.lineTo(0, 13);
    ctx.lineTo(-3.5, 3.5);
    ctx.lineTo(-13, 0);
    ctx.lineTo(-3.5, -3.5);
    ctx.closePath();
    ctx.stroke();
  } else if (emblem === 'leaf') {
    ctx.beginPath();
    ctx.moveTo(-10, 10);
    ctx.quadraticCurveTo(-12, -10, 10, -10);
    ctx.quadraticCurveTo(10, 12, -10, 10);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-9, 9);
    ctx.lineTo(6, -6);
    ctx.stroke();
  } else if (emblem === 'wave') {
    ctx.beginPath();
    ctx.moveTo(-13, 0);
    ctx.bezierCurveTo(-6, -12, -2, 12, 4, 0);
    ctx.bezierCurveTo(8, -8, 11, -2, 13, 0);
    ctx.stroke();
  }
  ctx.restore();
}

function drawStampGlyph(
  ctx: CanvasRenderingContext2D,
  stampId: VisitorStampId,
  x: number,
  y: number,
  size: number,
  color: string,
): void {
  if (typeof Path2D === 'undefined') return;
  ctx.save();
  ctx.translate(x, y);
  const scale = size / 24;
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(new Path2D(VISITOR_STAMP_SVG_PATHS[stampId]));
  ctx.restore();
}

/**
 * Shared high-DPI 2D receipt renderer powering:
 * - 3D WorkbenchPrinter3D slip texture
 * - Admin NotePrinterStudioEditor live 2D preview
 * - Client-side Save Receipt PNG export
 */
export function drawReceiptToCanvas(
  canvas: HTMLCanvasElement,
  input: ReceiptRenderInput,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = canvas.width;
  const H = canvas.height;
  const stock =
    NOTE_PAPER_STOCKS[input.stockId] ?? NOTE_PAPER_STOCKS['thermal-white'];
  const { inkHex, mutedHex } = resolveInkForStock(stock, input.config.inkTone);

  ctx.clearRect(0, 0, W, H);
  ctx.save();

  // Optional tear-edge clipping silhouette for PNG export & previews
  if (input.drawTearEdges) {
    const edge = input.config.tearEdgeStyle;
    const toothH = 12;
    ctx.beginPath();
    ctx.moveTo(0, toothH);
    if (edge === 'zigzag') {
      const step = 18;
      for (let x = 0; x < W; x += step) {
        ctx.lineTo(x + step / 2, 0);
        ctx.lineTo(Math.min(W, x + step), toothH);
      }
    } else if (edge === 'torn-fiber') {
      let s = 19283;
      for (let x = 0; x <= W; x += 14) {
        s = (s * 1664525 + 1013904223) >>> 0;
        const j = ((s >>> 16) % 10) + 1;
        ctx.lineTo(x, j);
      }
    } else {
      ctx.lineTo(W, toothH);
    }

    ctx.lineTo(W, H - toothH);
    if (edge === 'zigzag') {
      const step = 18;
      for (let x = W; x > 0; x -= step) {
        ctx.lineTo(x - step / 2, H);
        ctx.lineTo(Math.max(0, x - step), H - toothH);
      }
    } else if (edge === 'torn-fiber') {
      let s = 91823;
      for (let x = W; x >= 0; x -= 14) {
        s = (s * 1664525 + 1013904223) >>> 0;
        const j = ((s >>> 16) % 10) + 1;
        ctx.lineTo(x, H - j);
      }
    } else {
      ctx.lineTo(0, H - toothH);
    }
    ctx.closePath();
    ctx.clip();
  }

  // Paper base fill
  ctx.fillStyle = stock.bgHex;
  ctx.fillRect(0, 0, W, H);

  // Stock surface patterns
  if (stock.pattern === 'grid') {
    ctx.strokeStyle = 'rgba(29, 78, 216, 0.08)';
    ctx.lineWidth = 1;
    const step = 28;
    for (let x = step; x < W; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = step; y < H; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
  } else if (stock.pattern === 'kraft') {
    let seed = 88421;
    ctx.fillStyle = 'rgba(84, 58, 28, 0.08)';
    for (let i = 0; i < 240; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const fx = (seed >>> 16) % W;
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const fy = (seed >>> 16) % H;
      ctx.fillRect(fx, fy, 4 + (seed % 8), 1.5);
    }
  }

  // Procedural thermal printhead grit & subtle horizontal banding
  const gritStrength = Math.max(0, Math.min(100, input.config.thermalGrit)) / 100;
  if (gritStrength > 0.01) {
    let seed = 41807;
    const speckCount = Math.round(90 + gritStrength * 320);
    ctx.fillStyle = stock.isDarkStock
      ? `rgba(255,255,255,${0.018 + gritStrength * 0.045})`
      : `rgba(24,24,27,${0.018 + gritStrength * 0.05})`;
    for (let i = 0; i < speckCount; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const gx = (seed >>> 16) % W;
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const gy = (seed >>> 16) % H;
      ctx.fillRect(gx, gy, 2, 2);
    }
    ctx.fillStyle = stock.isDarkStock
      ? `rgba(255,255,255,${gritStrength * 0.025})`
      : `rgba(0,0,0,${gritStrength * 0.022})`;
    for (let y = 16; y < H - 16; y += 14) {
      if ((y / 14) % 3 === 0) {
        ctx.fillRect(18, y, W - 36, 1);
      }
    }
  }

  const pad = 34;
  const tpl = input.config.receiptTemplate;

  // Template frame styling
  if (tpl === 'studio-postage') {
    ctx.strokeStyle = stock.ruleHex;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.strokeRect(18, 22, W - 36, H - 44);
    ctx.setLineDash([]);
  } else if (tpl === 'signal-telemetry') {
    ctx.strokeStyle = inkHex;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(18, 22, W - 36, H - 44);
    // Corner brackets
    ctx.fillStyle = inkHex;
    ctx.fillRect(18, 22, 16, 5);
    ctx.fillRect(W - 34, 22, 16, 5);
    ctx.fillRect(18, H - 27, 16, 5);
    ctx.fillRect(W - 34, H - 27, 16, 5);
  } else if (tpl === 'archive-tag') {
    ctx.strokeStyle = stock.ruleHex;
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 24, W - 40, H - 48);
    ctx.beginPath();
    ctx.arc(W / 2, 42, 7, 0, Math.PI * 2);
    ctx.stroke();
  } else if (tpl === 'editorial-specimen') {
    ctx.fillStyle = inkHex;
    ctx.fillRect(pad, 28, W - pad * 2, 2.5);
  } else {
    ctx.strokeStyle = stock.ruleHex;
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 24, W - 40, H - 48);
  }

  // Header band
  let y = tpl === 'archive-tag' ? 68 : 44;
  const hasEmblem = input.config.headerEmblem !== 'none';
  if (hasEmblem) {
    drawHeaderEmblem(ctx, input.config.headerEmblem, pad + 16, y + 16, inkHex);
  }
  const titleX = hasEmblem ? pad + 44 : pad;
  ctx.fillStyle = inkHex;
  ctx.font =
    tpl === 'editorial-specimen'
      ? '600 21px Georgia, serif'
      : 'bold 19px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(input.config.headerTitle || 'AV // DISPATCH SLIP', titleX, y + 2);

  ctx.fillStyle = mutedHex;
  ctx.font = '500 13px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(
    `${input.config.headerSubtitle || 'WORKBENCH ARCHIVE'}  ·  ${input.dateLabel}`,
    titleX,
    y + 26,
  );

  y += 58;
  ctx.strokeStyle = stock.ruleHex;
  ctx.lineWidth = 1.5;
  ctx.setLineDash(tpl === 'pos-classic' ? [5, 5] : []);
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(W - pad, y);
  ctx.stroke();
  ctx.setLineDash([]);

  // Role stamp + Author + optional visitor stamp
  y += 16;
  const roleLabel = input.role.toUpperCase();
  ctx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
  const roleW = ctx.measureText(roleLabel).width + 20;
  ctx.strokeStyle = inkHex;
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, y, roleW, 28);
  ctx.fillStyle = inkHex;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(roleLabel, pad + 10, y + 14.5);

  if (input.isPrinting) {
    ctx.fillStyle = mutedHex;
    ctx.textAlign = 'right';
    ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('● PRINTING…', W - pad, y + 14.5);
  } else if (input.stampId) {
    drawStampGlyph(ctx, input.stampId, W - pad - 34, y - 2, 32, inkHex);
  }

  y += 44;
  ctx.fillStyle = inkHex;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = 'bold 24px ui-sans-serif, system-ui, -apple-system, sans-serif';
  ctx.fillText(
    (input.authorName.trim() || 'ANONYMOUS VISITOR').toUpperCase().slice(0, 26),
    pad,
    y,
  );

  // Message body
  y += 38;
  ctx.font =
    tpl === 'editorial-specimen'
      ? 'italic 22px Georgia, serif'
      : '500 20px ui-sans-serif, system-ui, -apple-system, sans-serif';
  const messageLines = wrapReceiptText(
    ctx,
    input.message.trim() || 'Drop a short note, pick a stamp, and print it to the wall.',
    W - pad * 2,
    5,
  );
  ctx.fillStyle = inkHex;
  for (const line of messageLines) {
    ctx.fillText(line, pad, y);
    y += 28;
  }

  // Optional owner reply block
  if (input.ownerReply && input.ownerReply.trim()) {
    y += 10;
    ctx.fillStyle = stock.isDarkStock
      ? 'rgba(255,255,255,0.06)'
      : 'rgba(24,24,27,0.05)';
    ctx.fillRect(pad, y, W - pad * 2, 58);
    ctx.fillStyle = inkHex;
    ctx.fillRect(pad, y, 4, 58);
    ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = mutedHex;
    ctx.fillText('OWNER REPLY', pad + 14, y + 9);
    ctx.font = '500 14px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = inkHex;
    const replyLines = wrapReceiptText(ctx, input.ownerReply, W - pad * 2 - 22, 2);
    let ry = y + 26;
    for (const rline of replyLines) {
      ctx.fillText(rline, pad + 14, ry);
      ry += 17;
    }
    y += 66;
  }

  // Footer section (barcode / QR / stock tag)
  const footerY = H - (input.config.footerCode === 'portfolio-qr' ? 126 : 86);
  ctx.strokeStyle = stock.ruleHex;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(pad, footerY);
  ctx.lineTo(W - pad, footerY);
  ctx.stroke();
  ctx.setLineDash([]);

  if (input.config.footerCode === 'barcode-1d') {
    const bars = encodeBarcode1D(input.serialId || input.authorName || 'AV-07');
    let bx = pad;
    const barY = footerY + 14;
    const barH = 34;
    const maxW = W - pad * 2 - 140;
    const unitW = Math.max(1.6, maxW / bars.reduce((a, b) => a + b, 0));
    ctx.fillStyle = inkHex;
    for (let i = 0; i < bars.length; i++) {
      const bw = bars[i] * unitW;
      if (i % 2 === 0) ctx.fillRect(bx, barY, bw, barH);
      bx += bw;
    }
    ctx.fillStyle = mutedHex;
    ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(stock.label.toUpperCase(), W - pad, footerY + 31);
  } else if (input.config.footerCode === 'portfolio-qr') {
    const qr = generateQrMatrix(
      input.portfolioUrl || 'https://github.com/boostedbycaffeine',
    );
    const cell = Math.floor(76 / qr.size);
    const qSize = cell * qr.size;
    const qx = pad;
    const qy = footerY + 14;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(qx - 4, qy - 4, qSize + 8, qSize + 8);
    ctx.fillStyle = '#09090B';
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r * qr.size + c]) {
          ctx.fillRect(qx + c * cell, qy + r * cell, cell, cell);
        }
      }
    }
    ctx.fillStyle = mutedHex;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('SCAN ARCHIVE', qx + qSize + 18, qy + 8);
    ctx.font = '500 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(stock.label.toUpperCase(), qx + qSize + 18, qy + 28);
    ctx.fillText(
      `#${(input.serialId || '00000').slice(-6).toUpperCase()}`,
      qx + qSize + 18,
      qy + 48,
    );
  } else {
    ctx.fillStyle = mutedHex;
    ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(stock.label.toUpperCase(), pad, footerY + 26);
    ctx.textAlign = 'right';
    ctx.fillText('ARCHIVAL SLIP', W - pad, footerY + 26);
  }

  ctx.restore();
}

export async function exportReceiptAsPng(
  input: ReceiptRenderInput,
  filename: string,
): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 680;
  drawReceiptToCanvas(canvas, { ...input, drawTearEdges: true });

  return new Promise<boolean>((resolve) => {
    if (typeof canvas.toBlob !== 'function') {
      resolve(false);
      return;
    }
    canvas.toBlob((blob) => {
      if (!blob) {
        resolve(false);
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename.endsWith('.png') ? filename : `${filename}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      resolve(true);
    }, 'image/png');
  });
}
