export const ARCHIVAL_PAPER_STOCK_IDS = [
  'vellum',
  'cream',
  'slate',
  'charcoal',
] as const;

export type PaperStockId = (typeof ARCHIVAL_PAPER_STOCK_IDS)[number];

export interface ArchivalPaperStock {
  readonly id: PaperStockId;
  readonly label: string;
  readonly finishLabel: string;
  readonly bgHex: string;
  readonly inkHex: string;
  readonly mutedInkHex: string;
  readonly borderHex: string;
  readonly ruleHex: string;
  readonly stampInkHex: string;
  readonly isDarkStock: boolean;
}

export const ARCHIVAL_PAPER_STOCKS: Readonly<
  Record<PaperStockId, ArchivalPaperStock>
> = {
  vellum: {
    id: 'vellum',
    label: 'Vellum',
    finishLabel: 'Warm Archival',
    bgHex: '#EFEADF',
    inkHex: '#1C1B18',
    mutedInkHex: '#5C584F',
    borderHex: '#D5CDBA',
    ruleHex: 'rgba(28, 27, 24, 0.16)',
    stampInkHex: '#18181B',
    isDarkStock: false,
  },
  cream: {
    id: 'cream',
    label: 'Cream',
    finishLabel: 'Drafting Cotton',
    bgHex: '#EAE0C8',
    inkHex: '#1F1C16',
    mutedInkHex: '#5E5646',
    borderHex: '#CFC09F',
    ruleHex: 'rgba(31, 28, 22, 0.16)',
    stampInkHex: '#1C1914',
    isDarkStock: false,
  },
  slate: {
    id: 'slate',
    label: 'Slate',
    finishLabel: 'Blueprint Grey',
    bgHex: '#DDE2E8',
    inkHex: '#14181F',
    mutedInkHex: '#4F5966',
    borderHex: '#BCC6D2',
    ruleHex: 'rgba(20, 24, 31, 0.16)',
    stampInkHex: '#14181F',
    isDarkStock: false,
  },
  charcoal: {
    id: 'charcoal',
    label: 'Charcoal',
    finishLabel: 'Matte Carbon',
    bgHex: '#1B1B1F',
    inkHex: '#F2F0EA',
    mutedInkHex: '#A1A1AA',
    borderHex: '#33333C',
    ruleHex: 'rgba(242, 240, 234, 0.16)',
    stampInkHex: '#F2F0EA',
    isDarkStock: true,
  },
};

export const ARCHIVAL_PAPER_STOCK_LIST: readonly ArchivalPaperStock[] =
  ARCHIVAL_PAPER_STOCK_IDS.map((id) => ARCHIVAL_PAPER_STOCKS[id]);

export const DEFAULT_PAPER_STOCK: PaperStockId = 'vellum';
export const NOTE_STOCK_STORAGE_KEY = 'av_portfolio_note_stocks_v1';
export const NOTE_STOCK_CACHE_MAX_ENTRIES = 32;

// 3D Printer strict performance budgets
export const PRINTER_MAX_TRIANGLE_BUDGET = 450;
// Exact triangle sum of WorkbenchPrinter3D procedural geometry:
// plinth(12) + chassis(108) + deck(12) + slotRails(48) + slotCavity(2) + tearBar(40)
// + roller(24) + badge(12) + feedKeyCollar(12) + feedKey(12) + ledBezel(40) + ledCore(10)
// + paperSlip(20) + contactShadow(2) = 354 (hit proxy uses material.visible = false: 0 GPU tris)
export const PRINTER_ESTIMATED_TRIANGLES = 354;
export const PRINTER_DPR_CAP = 1.5;

// Scroll-driven 3D staging & direct hardware interaction parameters
export const PRINTER_ENTRY_YAW_DEG = 28;
export const PRINTER_HERO_YAW_DEG = 6;
export const PRINTER_ENTRY_PITCH_DEG = 7.5;
export const PRINTER_HERO_PITCH_DEG = 2;
export const PRINTER_MAX_DRAG_DEG = 35;
export const PRINTER_CLICK_DRAG_THRESHOLD_PX = 6;
export const PRINTER_BUTTON_PRESS_MS = 210;

const DEG_TO_RAD = Math.PI / 180;

// 3-Stage FLIP Print, Tear & Pin timings
export const PRINT_FEED_DURATION_MS = 750;
export const PRINT_FLIGHT_DURATION_MS = 600;
export const PRINT_PIN_SNAP_DURATION_MS = 180;
export const NOTE_MAX_TILT_DEG = 2.5;

export type NoteFastenerKind = 'pushpin' | 'tape';

export interface NotePinPresentation {
  readonly tiltDeg: number;
  readonly fastener: NoteFastenerKind;
  readonly tapeAngleDeg: number;
  readonly defaultStock: PaperStockId;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function isPaperStockId(value: unknown): value is PaperStockId {
  return (
    typeof value === 'string' &&
    (ARCHIVAL_PAPER_STOCK_IDS as readonly string[]).includes(value)
  );
}

/**
 * Cycles sequentially through the 4 archival paper stocks:
 * Vellum -> Cream -> Slate -> Charcoal -> Vellum.
 */
export function cyclePaperStock(current: PaperStockId): PaperStockId {
  const idx = ARCHIVAL_PAPER_STOCK_IDS.indexOf(current);
  const nextIdx = (idx >= 0 ? idx + 1 : 0) % ARCHIVAL_PAPER_STOCK_IDS.length;
  return ARCHIVAL_PAPER_STOCK_IDS[nextIdx];
}

export interface PrinterScrollStagingPose {
  readonly progress: number;
  readonly yawRad: number;
  readonly pitchRad: number;
  readonly slipEmergence: number;
  readonly isSettled: boolean;
}

/**
 * Computes scroll-driven 3D staging for UNIT 07 // PRINTER as Section 06 enters
 * from the bottom of the viewport:
 * - Entry (progress = 0): dynamic ~28deg 3/4 profile yaw, slight downward tilt, tucked slip
 * - Center view (progress = 1): heroic ~6deg front-facing operating angle, READY slip position
 * Scroll rotation is disabled cleanly under prefers-reduced-motion.
 */
export function computePrinterScrollStaging(
  rectTop: number,
  rectHeight: number,
  viewportHeight: number,
  prefersReducedMotion: boolean,
): PrinterScrollStagingPose {
  const heroYawRad = PRINTER_HERO_YAW_DEG * DEG_TO_RAD;
  const heroPitchRad = PRINTER_HERO_PITCH_DEG * DEG_TO_RAD;

  if (
    prefersReducedMotion ||
    !Number.isFinite(rectTop) ||
    !Number.isFinite(rectHeight) ||
    !Number.isFinite(viewportHeight) ||
    viewportHeight <= 0
  ) {
    return {
      progress: 1,
      yawRad: heroYawRad,
      pitchRad: heroPitchRad,
      slipEmergence: 1,
      isSettled: true,
    };
  }

  const startTop = viewportHeight * 0.96;
  const endTop = Math.max(96, viewportHeight * 0.3);
  const span = Math.max(120, startTop - endTop);
  const raw = Math.max(0, Math.min(1, (startTop - rectTop) / span));
  const eased = 1 - Math.pow(1 - raw, 3);
  const isSettled = eased >= 0.988;
  const progress = isSettled ? 1 : eased;

  const yawDeg =
    PRINTER_ENTRY_YAW_DEG + (PRINTER_HERO_YAW_DEG - PRINTER_ENTRY_YAW_DEG) * progress;
  const pitchDeg =
    PRINTER_ENTRY_PITCH_DEG +
    (PRINTER_HERO_PITCH_DEG - PRINTER_ENTRY_PITCH_DEG) * progress;
  const slipEmergence = 0.18 + 0.82 * progress;

  return {
    progress,
    yawRad: yawDeg * DEG_TO_RAD,
    pitchRad: pitchDeg * DEG_TO_RAD,
    slipEmergence,
    isSettled,
  };
}

/**
 * Maps horizontal pointer drag distance into a smoothly soft-clamped inspection
 * rotation strictly bounded within ±35deg (±PRINTER_MAX_DRAG_DEG).
 */
export function clampPrinterDragYaw(
  deltaPx: number,
  containerWidth: number,
): number {
  if (!Number.isFinite(deltaPx) || !Number.isFinite(containerWidth)) {
    return 0;
  }
  const maxRad = PRINTER_MAX_DRAG_DEG * DEG_TO_RAD;
  const safeWidth = Math.max(containerWidth, 160);
  const rawRad = (deltaPx / safeWidth) * 1.5;
  return maxRad * Math.tanh(rawRad / maxRad);
}

export interface PrinterSpringStepResult {
  readonly offsetRad: number;
  readonly velocityRadPerSec: number;
  readonly settled: boolean;
}

/**
 * Deterministic underdamped elastic spring-back integrator invoked after the visitor
 * releases a drag inspection on the 3D printer.
 */
export function stepPrinterDragSpring(
  offsetRad: number,
  velocityRadPerSec: number,
  dtSec: number,
): PrinterSpringStepResult {
  if (
    !Number.isFinite(offsetRad) ||
    !Number.isFinite(velocityRadPerSec) ||
    !Number.isFinite(dtSec) ||
    dtSec <= 0
  ) {
    return { offsetRad: 0, velocityRadPerSec: 0, settled: true };
  }

  const dt = Math.min(dtSec, 0.05);
  const stiffness = 175;
  const damping = 16;
  const accel = -stiffness * offsetRad - damping * velocityRadPerSec;
  const nextVel = velocityRadPerSec + accel * dt;
  const nextOffset = offsetRad + nextVel * dt;

  if (Math.abs(nextOffset) < 0.0008 && Math.abs(nextVel) < 0.004) {
    return { offsetRad: 0, velocityRadPerSec: 0, settled: true };
  }

  return {
    offsetRad: nextOffset,
    velocityRadPerSec: nextVel,
    settled: false,
  };
}

/**
 * Computes 0..1..0 tactile micro-press depression depth for the physical 3D
 * front stock-switch keycap over PRINTER_BUTTON_PRESS_MS (210ms).
 */
export function computePrinterButtonPress(elapsedMs: number): number {
  if (
    !Number.isFinite(elapsedMs) ||
    elapsedMs < 0 ||
    elapsedMs >= PRINTER_BUTTON_PRESS_MS
  ) {
    return 0;
  }
  const pressPeakMs = 65;
  if (elapsedMs <= pressPeakMs) {
    return Math.sin((elapsedMs / pressPeakMs) * (Math.PI / 2));
  }
  const reboundRatio =
    (elapsedMs - pressPeakMs) / (PRINTER_BUTTON_PRESS_MS - pressPeakMs);
  return Math.cos(reboundRatio * (Math.PI / 2));
}

/**
 * Deterministic 32-bit FNV-1a hash used to seed archival paper stock,
 * tilt angle (-2.5°..+2.5°), and fastener hardware identically on server & client.
 */
export function hashNoteSeed(noteId: string): number {
  const input = typeof noteId === 'string' && noteId.length > 0 ? noteId : 'av';
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Deterministically assigns one of the 4 archival paper stocks from a note ID.
 */
export function deriveDeterministicPaperStock(noteId: string): PaperStockId {
  const hash = hashNoteSeed(noteId);
  return ARCHIVAL_PAPER_STOCK_IDS[hash % ARCHIVAL_PAPER_STOCK_IDS.length];
}

/**
 * Derives deterministic pinboard tilt (-2.5° to +2.5°), fastener type
 * ('pushpin' or 'tape'), drafting tape angle, and fallback paper stock from note ID.
 */
export function computeNotePinPresentation(noteId: string): NotePinPresentation {
  const h1 = hashNoteSeed(noteId);
  const h2 = hashNoteSeed(`${noteId}:pin`);

  const sign = (h1 & 1) === 0 ? 1 : -1;
  // Keep magnitude comfortably noticeable while strictly bounded within [0.45°, 2.5°]
  const unit = ((h1 >>> 8) % 1000) / 999;
  const tiltDeg = Math.round(sign * (0.45 + unit * (NOTE_MAX_TILT_DEG - 0.45)) * 100) / 100;

  const fastener: NoteFastenerKind = (h2 & 1) === 0 ? 'pushpin' : 'tape';
  const tapeSign = ((h2 >>> 1) & 1) === 0 ? 1 : -1;
  const tapeUnit = ((h2 >>> 8) % 100) / 99;
  const tapeAngleDeg = Math.round(tapeSign * (0.8 + tapeUnit * 2.4) * 100) / 100;

  return {
    tiltDeg,
    fastener,
    tapeAngleDeg,
    defaultStock: ARCHIVAL_PAPER_STOCK_IDS[h1 % ARCHIVAL_PAPER_STOCK_IDS.length],
  };
}

/**
 * Reads cached submitter-chosen paper stock overrides from localStorage safely.
 */
export function readStoredNotePaperStocks(
  storage: StorageLike | null | undefined,
): Record<string, PaperStockId> {
  if (!storage) return {};
  try {
    const raw = storage.getItem(NOTE_STOCK_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const clean: Record<string, PaperStockId> = {};
    for (const [id, stock] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof id === 'string' && id.length > 0 && isPaperStockId(stock)) {
        clean[id] = stock;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

/**
 * Caches a newly submitted note ID's chosen paper stock in localStorage so the
 * submitter immediately sees their exact paper selection without a DB migration.
 */
export function saveSubmittedNotePaperStock(
  storage: StorageLike | null | undefined,
  noteId: string,
  stock: PaperStockId,
): Record<string, PaperStockId> {
  const existing = readStoredNotePaperStocks(storage);
  if (!noteId || !isPaperStockId(stock)) {
    return existing;
  }

  const nextEntries = Object.entries(existing).filter(([id]) => id !== noteId);
  nextEntries.push([noteId, stock]);
  const bounded = nextEntries.slice(-NOTE_STOCK_CACHE_MAX_ENTRIES);
  const nextMap: Record<string, PaperStockId> = {};
  for (const [id, val] of bounded) {
    nextMap[id] = val;
  }

  if (storage) {
    try {
      storage.setItem(NOTE_STOCK_STORAGE_KEY, JSON.stringify(nextMap));
    } catch {
      // Ignore private-mode / quota errors cleanly
    }
  }
  return nextMap;
}

/**
 * Resolves the active paper stock for a rendered pinboard note:
 * 1. Submitter's localStorage override for this note ID (if present)
 * 2. Server-provided paper_stock (if valid)
 * 3. Deterministic hash fallback from note ID
 */
export function resolveNotePaperStock(
  noteId: string,
  overrides: Readonly<Record<string, PaperStockId>> | null | undefined,
  serverStock?: PaperStockId | null,
): PaperStockId {
  const localOverride = overrides?.[noteId];
  if (isPaperStockId(localOverride)) {
    return localOverride;
  }
  if (isPaperStockId(serverStock)) {
    return serverStock;
  }
  return deriveDeterministicPaperStock(noteId);
}

// ============================================================================
// 3-STAGE PRINT, TEAR & PIN STATE MACHINE + KINEMATICS
// ============================================================================

export type PrintSequenceStage = 'idle' | 'feeding' | 'flying' | 'pinning';

export type PrintSequenceEvent =
  | { type: 'start-print' }
  | { type: 'feed-complete' }
  | { type: 'flight-complete' }
  | { type: 'pin-complete' }
  | { type: 'reset' };

/**
 * Deterministic 4-state lifecycle for the 3D-to-DOM FLIP print sequence:
 * 'idle' -> 'feeding' (0-750ms) -> 'flying' (750-1350ms) -> 'pinning' (1350-1530ms) -> 'idle'.
 * Under prefers-reduced-motion, 'start-print' skips feeding & flight directly to 'idle'
 * so the caller commits the newly printed note immediately onto the pinboard.
 */
export function transitionPrintSequenceState(
  current: PrintSequenceStage,
  event: PrintSequenceEvent,
  prefersReducedMotion: boolean,
): PrintSequenceStage {
  switch (event.type) {
    case 'start-print':
      if (current !== 'idle') return current;
      return prefersReducedMotion ? 'idle' : 'feeding';

    case 'feed-complete':
      if (prefersReducedMotion) return 'idle';
      return current === 'feeding' ? 'flying' : current;

    case 'flight-complete':
      if (prefersReducedMotion) return 'idle';
      return current === 'flying' ? 'pinning' : current;

    case 'pin-complete':
      return current === 'pinning' ? 'idle' : current;

    case 'reset':
      return 'idle';

    default:
      return current;
  }
}

export interface PrinterStepperPose {
  /** 0..1 stepped upward paper feed progress */
  readonly feedRatio: number;
  /** Subtle high-frequency chassis horizontal stepper chatter */
  readonly jitterX: number;
  /** Subtle high-frequency chassis vertical stepper chatter */
  readonly jitterY: number;
  /** 0..1 rapid pulse intensity for the PRINTING status LED */
  readonly ledPulse: number;
}

/**
 * Computes stepped thermal paper feed progress, chassis stepper-motor micro-vibration,
 * and rapid LED pulse intensity for Stage 1 (0-750ms).
 */
export function computePrinterStepperPose(progress: number): PrinterStepperPose {
  const t = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  // Smooth ease-out overlaid with subtle 10-step thermal line-feed micro-ratchet
  const baseCurve = 1 - Math.pow(1 - t, 2.15);
  const microStep = Math.sin(t * Math.PI * 10) * 0.014 * (1 - t * 0.4);
  const feedRatio = Math.max(0, Math.min(1, baseCurve + microStep));

  const envelope = Math.sin(t * Math.PI);
  const jitterX = Math.sin(t * Math.PI * 34) * 0.0045 * envelope;
  const jitterY = Math.cos(t * Math.PI * 28) * 0.002 * envelope;
  const ledPulse = 0.2 + 0.8 * (0.5 + 0.5 * Math.sin(t * Math.PI * 21));

  return {
    feedRatio,
    jitterX,
    jitterY,
    ledPulse,
  };
}

export interface ViewportRectLike {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface FlightArcKeyframe {
  readonly offset: number;
  readonly x: number;
  readonly y: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly rotateDeg: number;
  readonly opacity: number;
}

/**
 * Computes GPU-transform FLIP waypoints for Stage 2 (Tear & Curved Flight, 750-1350ms):
 * 0.00 -> anchored at printer paper exit rect
 * 0.22 -> tear-off upward micro-bounce & slight peel rotation
 * 0.58 -> elevated curved trajectory apex arching gracefully toward pinboard slot
 * 1.00 -> exact targetRect alignment at the note's deterministic angle (-2.5°..+2.5°)
 */
export function computeFlightArcKeyframes(
  startRect: ViewportRectLike,
  targetRect: ViewportRectLike,
  targetTiltDeg: number,
): readonly FlightArcKeyframe[] {
  const safeTargetW = Math.max(targetRect.width, 1);
  const safeTargetH = Math.max(targetRect.height, 1);
  const safeStartW = Math.max(startRect.width, 40);
  const safeStartH = Math.max(startRect.height, 40);

  const startScaleX = Math.max(0.35, Math.min(1.25, safeStartW / safeTargetW));
  const startScaleY = Math.max(0.35, Math.min(1.25, safeStartH / safeTargetH));

  const startCenterX = startRect.left + startRect.width / 2;
  const startCenterY = startRect.top + startRect.height / 2;
  const targetCenterX = targetRect.left + targetRect.width / 2;
  const targetCenterY = targetRect.top + targetRect.height / 2;

  const dx = startCenterX - targetCenterX;
  const dy = startCenterY - targetCenterY;

  const safeTilt = Number.isFinite(targetTiltDeg)
    ? Math.max(-NOTE_MAX_TILT_DEG, Math.min(NOTE_MAX_TILT_DEG, targetTiltDeg))
    : 0;

  // Curved arc bows gently upward & laterally so flight feels like an airborne paper slip
  const lateralCurve = dx >= 0 ? -24 : 24;

  return [
    {
      offset: 0,
      x: dx,
      y: dy,
      scaleX: startScaleX,
      scaleY: startScaleY,
      rotateDeg: -1.2,
      opacity: 1,
    },
    {
      offset: 0.2,
      x: dx * 0.94 + lateralCurve * 0.25,
      y: dy - 22,
      scaleX: startScaleX + (1.02 - startScaleX) * 0.35,
      scaleY: startScaleY + (1.02 - startScaleY) * 0.35,
      rotateDeg: safeTilt >= 0 ? -3.4 : 3.4,
      opacity: 1,
    },
    {
      offset: 0.56,
      x: dx * 0.36 + lateralCurve,
      y: dy * 0.42 - 44,
      scaleX: 1.03,
      scaleY: 1.03,
      rotateDeg: safeTilt * 1.35,
      opacity: 1,
    },
    {
      offset: 1,
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      rotateDeg: safeTilt,
      opacity: 1,
    },
  ];
}
