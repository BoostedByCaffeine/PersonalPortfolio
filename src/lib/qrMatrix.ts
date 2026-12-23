/**
 * Zero-dependency pure-TypeScript QR Code generator (Byte mode, ECC Level L,
 * Versions 1–4 up to 78 ASCII bytes) and deterministic 1D barcode encoder.
 */

export interface QrMatrix {
  readonly size: number;
  readonly modules: Uint8Array;
}

const VERSION_SPEC: ReadonlyArray<{
  readonly version: number;
  readonly size: number;
  readonly dataCodewords: number;
  readonly ecCodewords: number;
  readonly alignment: readonly number[];
}> = [
  { version: 1, size: 21, dataCodewords: 19, ecCodewords: 7, alignment: [] },
  { version: 2, size: 25, dataCodewords: 34, ecCodewords: 10, alignment: [6, 18] },
  { version: 3, size: 29, dataCodewords: 55, ecCodewords: 15, alignment: [6, 22] },
  { version: 4, size: 33, dataCodewords: 80, ecCodewords: 20, alignment: [6, 26] },
];

// GF(256) exp/log tables with primitive polynomial 0x11d
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function buildGeneratorPoly(degree: number): Uint8Array {
  let poly: Uint8Array = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function computeReedSolomonEc(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = buildGeneratorPoly(ecCount);
  const rem = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecCount - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j++) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return rem;
}

function computeFormatBits(ecLevelBits: number, mask: number): number {
  const data = (ecLevelBits << 3) | mask;
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) {
      rem ^= 0x537 << (i - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function encodeBytesToCodewords(
  text: string,
  dataCodewords: number,
): Uint8Array {
  const encoder = new TextEncoder();
  const raw = encoder.encode(text);
  const maxBytes = Math.max(0, dataCodewords - 2);
  const payload = raw.slice(0, maxBytes);

  const bits: number[] = [];
  const pushBits = (val: number, count: number) => {
    for (let i = count - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1);
    }
  };

  // Byte mode indicator (0100) + 8-bit length (valid for Versions 1–9)
  pushBits(0b0100, 4);
  pushBits(payload.length, 8);
  for (let i = 0; i < payload.length; i++) {
    pushBits(payload[i], 8);
  }

  const totalBits = dataCodewords * 8;
  const termLen = Math.min(4, totalBits - bits.length);
  pushBits(0, termLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const out = new Uint8Array(dataCodewords);
  let idx = 0;
  for (let i = 0; i < bits.length && idx < dataCodewords; i += 8) {
    let byte = 0;
    for (let b = 0; b < 8; b++) {
      byte = (byte << 1) | (bits[i + b] ?? 0);
    }
    out[idx++] = byte;
  }

  const pads = [0xec, 0x11];
  let p = 0;
  while (idx < dataCodewords) {
    out[idx++] = pads[p % 2];
    p++;
  }
  return out;
}

/**
 * Generates a scannable QR Code matrix (Byte mode, ECC Level L, Versions 1–4).
 */
export function generateQrMatrix(text: string): QrMatrix {
  const safeText = (text || 'https://github.com/boostedbycaffeine').trim();
  const bytesLen = new TextEncoder().encode(safeText).length;
  const spec =
    VERSION_SPEC.find((s) => bytesLen <= s.dataCodewords - 2) ??
    VERSION_SPEC[VERSION_SPEC.length - 1];

  const { size, dataCodewords, ecCodewords, alignment } = spec;
  const data = encodeBytesToCodewords(safeText, dataCodewords);
  const ec = computeReedSolomonEc(data, ecCodewords);
  const allCodewords = new Uint8Array(data.length + ec.length);
  allCodewords.set(data, 0);
  allCodewords.set(ec, data.length);

  const modules = new Uint8Array(size * size);
  const isFunc = new Uint8Array(size * size);

  const setModule = (r: number, c: number, dark: boolean, func = false) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    const i = r * size + c;
    modules[i] = dark ? 1 : 0;
    if (func) isFunc[i] = 1;
  };

  // Finder patterns + separators
  const drawFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const isDark =
          inOuter &&
          (dr === 0 ||
            dr === 6 ||
            dc === 0 ||
            dc === 6 ||
            (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setModule(r, c, isDark, true);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setModule(6, i, i % 2 === 0, true);
    setModule(i, 6, i % 2 === 0, true);
  }

  // Alignment patterns (skip corners overlapping finders)
  for (const ar of alignment) {
    for (const ac of alignment) {
      if (isFunc[ar * size + ac]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setModule(ar + dr, ac + dc, dist !== 1, true);
        }
      }
    }
  }

  // Reserve format info + dark module
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      setModule(8, i, false, true);
      setModule(i, 8, false, true);
    }
  }
  for (let i = 0; i < 8; i++) {
    setModule(8, size - 1 - i, false, true);
    setModule(size - 1 - i, 8, false, true);
  }
  setModule(size - 8, 8, true, true);

  // Place data bits in upward/downward zig-zag columns
  let bitIndex = 0;
  const totalBits = allCodewords.length * 8;
  let goingUp = true;
  for (let rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
    if (rightCol === 6) rightCol = 5;
    for (let step = 0; step < size; step++) {
      const r = goingUp ? size - 1 - step : step;
      for (let offset = 0; offset < 2; offset++) {
        const c = rightCol - offset;
        if (isFunc[r * size + c]) continue;
        let dark = false;
        if (bitIndex < totalBits) {
          const byte = allCodewords[bitIndex >>> 3];
          dark = ((byte >>> (7 - (bitIndex & 7))) & 1) === 1;
          bitIndex++;
        }
        // Apply mask 0: (r + c) % 2 === 0
        if ((r + c) % 2 === 0) dark = !dark;
        modules[r * size + c] = dark ? 1 : 0;
      }
    }
    goingUp = !goingUp;
  }

  // Write format info for ECC Level L (01) + Mask 0 (000)
  const format = computeFormatBits(0b01, 0);
  for (let i = 0; i <= 5; i++) setModule(8, i, ((format >>> (14 - i)) & 1) === 1, true);
  setModule(8, 7, ((format >>> 8) & 1) === 1, true);
  setModule(8, 8, ((format >>> 7) & 1) === 1, true);
  setModule(7, 8, ((format >>> 6) & 1) === 1, true);
  for (let i = 0; i <= 5; i++) {
    setModule(5 - i, 8, ((format >>> (5 - i)) & 1) === 1, true);
  }
  for (let i = 0; i <= 6; i++) {
    setModule(size - 1 - i, 8, ((format >>> (14 - i)) & 1) === 1, true);
  }
  for (let i = 0; i <= 7; i++) {
    setModule(8, size - 8 + i, ((format >>> (7 - i)) & 1) === 1, true);
  }

  return { size, modules };
}

/**
 * Deterministic 1D barcode bar-width pattern (alternating dark/light widths).
 */
export function encodeBarcode1D(seedText: string): number[] {
  const clean = (seedText || 'AV-PRN-07').slice(0, 24);
  const bars: number[] = [2, 1, 1, 2, 1]; // start guard
  let hash = 0x811c9dc5;
  for (let i = 0; i < clean.length; i++) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
    const nibble = (hash >>> (i % 16)) & 0xf;
    bars.push(1 + (nibble & 1), 1 + ((nibble >>> 1) & 1));
    bars.push(1 + ((nibble >>> 2) & 1), 1 + ((nibble >>> 3) & 1));
  }
  bars.push(2, 1, 2, 1, 2); // stop guard
  return bars;
}
