'use client';

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from 'react';
import { Check, Loader2, Printer } from 'lucide-react';
import {
  ARCHIVAL_PAPER_STOCK_LIST,
  ARCHIVAL_PAPER_STOCKS,
  DEFAULT_PAPER_STOCK,
  PRINT_FEED_DURATION_MS,
  PRINT_FLIGHT_DURATION_MS,
  PRINT_PIN_SNAP_DURATION_MS,
  computeFlightArcKeyframes,
  computeNotePinPresentation,
  cyclePaperStock,
  readStoredNotePaperStocks,
  resolveNotePaperStock,
  saveSubmittedNotePaperStock,
  transitionPrintSequenceState,
  type NoteFastenerKind,
  type PaperStockId,
  type PrintSequenceStage,
  type ViewportRectLike,
} from '../lib/notePrinter';
import {
  NOTE_AUTHOR_MAX_LEN,
  NOTE_MESSAGE_MAX_LEN,
  VISITOR_NOTE_ROLES,
  formatEditorialNoteDate,
  formatPinboardCountTag,
  validateNoteSubmission,
  type PublicVisitorNote,
  type VisitorNoteRole,
} from '../lib/notesValidation';
import {
  dispatchWorkbenchAudioCue,
  formatEditorialVisitCount,
} from '../lib/telemetry';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';
import EditorialReveal, { KineticSectionNumber } from './EditorialReveal';
import { usePortfolioTelemetry } from './PortfolioTelemetryProvider';
import WorkbenchPrinter3D, {
  type WorkbenchPrinter3DHandle,
} from './WorkbenchPrinter3D';

interface PostNoteResponse {
  note?: PublicVisitorNote;
  configured?: boolean;
  saved?: boolean;
  ignored?: boolean;
  error?: string;
}

interface FlyingSlipPayload {
  note: PublicVisitorNote;
  stockId: PaperStockId;
  startRect: ViewportRectLike;
  targetRect: ViewportRectLike;
  targetTiltDeg: number;
}

function NoteFastener({
  kind,
  tapeAngleDeg,
  snapAnimate,
}: {
  kind: NoteFastenerKind;
  tapeAngleDeg: number;
  snapAnimate?: boolean;
}) {
  if (kind === 'pushpin') {
    const style = {
      '--fastener-angle': '0deg',
    } as CSSProperties;
    return (
      <span
        aria-hidden="true"
        style={style}
        className={`pointer-events-none absolute -top-[7px] left-1/2 z-20 flex h-3.5 w-3.5 -translate-x-1/2 items-center justify-center rounded-full border border-[#52525B] bg-[radial-gradient(circle_at_32%_30%,#FAFAFA_0%,#D4D4D8_48%,#71717A_100%)] shadow-[0_2px_4px_rgba(9,9,11,0.38)] ${
          snapAnimate ? 'pin-fastener-snap' : ''
        }`}
      >
        <span className="h-[3px] w-[3px] rounded-full bg-[#3F3F46]/65" />
      </span>
    );
  }

  const style = {
    '--fastener-angle': `${tapeAngleDeg}deg`,
    transform: `translateX(-50%) rotate(${tapeAngleDeg}deg)`,
  } as CSSProperties;

  return (
    <span
      aria-hidden="true"
      style={style}
      className={`pointer-events-none absolute -top-[8px] left-1/2 z-20 h-[14px] w-[48px] border-x border-dashed border-[#A1A1AA]/45 bg-[#F4F3EC]/72 shadow-[0_1px_2px_rgba(9,9,11,0.12)] backdrop-blur-[0.5px] dark:border-[#71717A]/40 dark:bg-[#E4E4E7]/22 ${
        snapAnimate ? 'pin-fastener-snap' : ''
      }`}
    />
  );
}

function ArchivalNoteSlipBody({
  note,
  stockId,
  isFocused,
}: {
  note: PublicVisitorNote;
  stockId: PaperStockId;
  isFocused?: boolean;
}) {
  const stock = ARCHIVAL_PAPER_STOCKS[stockId];

  return (
    <>
      {/* Zero-asset subtle paper grain texture */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${
          stock.isDarkStock ? 'archival-note-grain-dark' : 'archival-note-grain'
        }`}
      />

      <div className="relative z-10 flex h-full flex-col justify-between">
        <div>
          {/* Top author + rubber-stamp role metadata */}
          <div
            style={{ borderColor: stock.ruleHex }}
            className="flex items-start justify-between gap-2 border-b pb-2.5"
          >
            <div className="min-w-0">
              <p
                style={{ color: stock.inkHex }}
                className="truncate font-mono text-[11px] font-semibold uppercase tracking-[0.03em]"
              >
                {note.author_name}
              </p>
              <span
                style={{
                  color: stock.stampInkHex,
                  borderColor: stock.stampInkHex,
                }}
                className="mt-1 inline-block rounded-[1px] border px-1.5 py-[1px] font-mono text-[9px] font-semibold uppercase tracking-[0.09em] opacity-85"
              >
                {note.author_role}
              </span>
            </div>
            <time
              dateTime={note.created_at}
              style={{ color: stock.mutedInkHex }}
              className="shrink-0 font-mono text-[10px] tabular-nums"
            >
              {formatEditorialNoteDate(note.created_at)}
            </time>
          </div>

          <p
            style={{ color: stock.inkHex }}
            className="mt-3 break-words text-[13.5px] leading-relaxed"
          >
            {note.message}
          </p>
        </div>

        <div
          style={{ color: stock.mutedInkHex }}
          className="mt-4 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.06em] opacity-75"
        >
          <span>{stock.label}</span>
          <span>{isFocused ? 'FOCUSED' : 'ARCHIVAL SLIP'}</span>
        </div>
      </div>
    </>
  );
}

/**
 * Fixed-viewport Stage 2 FLIP flying archival note clone.
 * Animates via Web Animations API along a curved trajectory with a brief tear-off
 * micro-bounce from the 3D printer's exit rect into the pinboard's first slot.
 */
function FlyingDispatchSlip({
  payload,
  onFinished,
}: {
  payload: FlyingSlipPayload;
  onFinished: () => void;
}) {
  const slipRef = useRef<HTMLDivElement | null>(null);
  const onFinishedRef = useRef(onFinished);
  const stock = ARCHIVAL_PAPER_STOCKS[payload.stockId];

  useEffect(() => {
    onFinishedRef.current = onFinished;
  }, [onFinished]);

  useLayoutEffect(() => {
    const el = slipRef.current;
    if (!el) {
      onFinishedRef.current();
      return;
    }

    const waypoints = computeFlightArcKeyframes(
      payload.startRect,
      payload.targetRect,
      payload.targetTiltDeg,
    );

    const keyframes: Keyframe[] = waypoints.map((wp) => ({
      offset: wp.offset,
      opacity: wp.opacity,
      transform: `translate3d(${wp.x}px, ${wp.y}px, 0) scale(${wp.scaleX}, ${wp.scaleY}) rotate(${wp.rotateDeg}deg)`,
    }));

    if (typeof el.animate !== 'function') {
      const fallbackId = window.setTimeout(
        () => onFinishedRef.current(),
        PRINT_FLIGHT_DURATION_MS,
      );
      return () => window.clearTimeout(fallbackId);
    }

    const animation = el.animate(keyframes, {
      duration: PRINT_FLIGHT_DURATION_MS,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards',
    });

    let settled = false;
    const finishOnce = () => {
      if (settled) return;
      settled = true;
      onFinishedRef.current();
    };

    animation.onfinish = finishOnce;
    const safetyTimer = window.setTimeout(
      finishOnce,
      PRINT_FLIGHT_DURATION_MS + 90,
    );

    return () => {
      settled = true;
      window.clearTimeout(safetyTimer);
      animation.cancel();
    };
  }, [payload]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      <div
        ref={slipRef}
        data-testid="flying-dispatch-slip"
        style={{
          position: 'fixed',
          left: `${payload.targetRect.left}px`,
          top: `${payload.targetRect.top}px`,
          width: `${payload.targetRect.width}px`,
          height: `${payload.targetRect.height}px`,
          backgroundColor: stock.bgHex,
          borderColor: stock.borderHex,
          transformOrigin: 'center center',
        }}
        className="overflow-hidden border p-4 shadow-[0_18px_36px_rgba(9,9,11,0.28)] will-change-transform"
      >
        <ArchivalNoteSlipBody note={payload.note} stockId={payload.stockId} />
      </div>
    </div>
  );
}

/**
 * Section 07. Workbench Notes — interactive 3D Studio Note Printer,
 * Tear-Off Archival Notepad Composer, 3-stage FLIP "Print, Tear & Pin"
 * sequence, and Architectural Dot-Grid Pinboard connected to `/api/notes`.
 */
export default function WorkbenchNotesSection() {
  const prefersReducedMotion = useSafeReducedMotion();
  const { visits, notes, notesConfigured, notesLoading, prependNote } =
    usePortfolioTelemetry();
  const formattedVisits = formatEditorialVisitCount(visits);
  const pinnedTag = formatPinboardCountTag(notes.length);

  const printerRef = useRef<WorkbenchPrinter3DHandle | null>(null);
  const cardRefs = useRef<Map<string, HTMLLIElement>>(new Map());
  const timersRef = useRef<number[]>([]);
  const rafsRef = useRef<number[]>([]);

  const [authorName, setAuthorName] = useState('');
  const [role, setRole] = useState<VisitorNoteRole>('Visitor');
  const [paperStock, setPaperStock] =
    useState<PaperStockId>(DEFAULT_PAPER_STOCK);
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Client-side localStorage cache of submitter-chosen paper stocks (hydration-safe, zero DB migration)
  const [stockOverrides, setStockOverrides] = useState<
    Record<string, PaperStockId>
  >({});

  useEffect(() => {
    queueMicrotask(() => {
      setStockOverrides(readStoredNotePaperStocks(window.localStorage));
    });
  }, []);

  // 3-Stage FLIP Print, Tear & Pin state
  const [printStage, setPrintStage] = useState<PrintSequenceStage>('idle');
  const [printingSnapshot, setPrintingSnapshot] = useState<{
    authorName: string;
    role: VisitorNoteRole;
    message: string;
    paperStock: PaperStockId;
  } | null>(null);
  const [inFlightNoteId, setInFlightNoteId] = useState<string | null>(null);
  const [flyingSlip, setFlyingSlip] = useState<FlyingSlipPayload | null>(null);
  const [justPinnedNoteId, setJustPinnedNoteId] = useState<string | null>(null);
  const [focusedNoteId, setFocusedNoteId] = useState<string | null>(null);

  const activeStockMeta = ARCHIVAL_PAPER_STOCKS[paperStock];

  useEffect(() => {
    const timers = timersRef.current;
    const rafs = rafsRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      rafs.forEach((id) => cancelAnimationFrame(id));
    };
  }, []);

  const scheduleTimeout = (cb: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      cb();
    }, ms);
    timersRef.current.push(id);
    return id;
  };

  const scheduleRaf = (cb: () => void) => {
    const id = requestAnimationFrame(() => {
      rafsRef.current = rafsRef.current.filter((r) => r !== id);
      cb();
    });
    rafsRef.current.push(id);
    return id;
  };

  const completePinSnapStage = (noteId: string) => {
    setFlyingSlip(null);
    setInFlightNoteId(null);
    setJustPinnedNoteId(noteId);
    setFocusedNoteId(noteId);
    setPrintStage((prev) =>
      transitionPrintSequenceState(prev, { type: 'flight-complete' }, false),
    );
    dispatchWorkbenchAudioCue('pin-snap');

    setAuthorName('');
    setMessage('');
    setWebsite('');
    setSuccessMessage('Dispatch printed and pinned to the board.');

    scheduleTimeout(() => {
      setPrintStage((prev) =>
        transitionPrintSequenceState(prev, { type: 'pin-complete' }, false),
      );
      setPrintingSnapshot(null);
      setJustPinnedNoteId(null);
    }, PRINT_PIN_SNAP_DURATION_MS + 60);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || printStage !== 'idle') return;

    setErrorMessage(null);
    setSuccessMessage(null);

    // Client-side validation mirrors server rules for instant feedback
    if (!website.trim()) {
      const validation = validateNoteSubmission({
        author_name: authorName,
        author_role: role,
        message,
      });
      if (validation.status === 'invalid') {
        setErrorMessage(validation.error);
        return;
      }
    }

    const chosenStock = paperStock;
    setSubmitting(true);

    try {
      const res = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          author_name: authorName,
          author_role: role,
          message,
          website,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as PostNoteResponse;

      if (res.status === 429) {
        setErrorMessage(
          data.error ??
            'Rate limit reached. Please wait before posting another note.',
        );
        return;
      }

      if (!res.ok) {
        setErrorMessage(
          data.error ?? 'Could not save your note. Please check your entry.',
        );
        return;
      }

      if (data.configured === false) {
        setErrorMessage(
          data.error ??
            'Workbench dispatch is currently offline. Please check back soon.',
        );
        return;
      }

      const createdNote = data.note;
      if (!createdNote) {
        // Silent honeypot 200 OK path: clear form without launching a fake flight
        setAuthorName('');
        setMessage('');
        setWebsite('');
        setSuccessMessage('Dispatch received.');
        return;
      }

      // Persist submitter's chosen paper stock locally for instant zero-migration recall
      const nextOverrides = saveSubmittedNotePaperStock(
        typeof window !== 'undefined' ? window.localStorage : null,
        createdNote.id,
        chosenStock,
      );
      setStockOverrides(nextOverrides);

      // Reduced motion fallback: skip mechanical feed & flight, pin immediately
      if (prefersReducedMotion) {
        prependNote({ ...createdNote, paper_stock: chosenStock });
        setFocusedNoteId(createdNote.id);
        setAuthorName('');
        setMessage('');
        setWebsite('');
        setSuccessMessage('Dispatch printed and pinned to the board.');
        return;
      }

      // Stage 1 — Mechanical Feed (0–750ms)
      setPrintingSnapshot({
        authorName: createdNote.author_name,
        role: createdNote.author_role,
        message: createdNote.message,
        paperStock: chosenStock,
      });
      setPrintStage((prev) =>
        transitionPrintSequenceState(prev, { type: 'start-print' }, false),
      );
      dispatchWorkbenchAudioCue('printer-feed');

      scheduleTimeout(() => {
        // Measure 3D printer paper slip exit rect at peak feed extension
        const startRect = printerRef.current?.getPaperExitViewportRect() ?? null;
        const presentation = computeNotePinPresentation(createdNote.id);

        // Prepend the real note into slot #1 (kept invisible during flight to reserve exact geometry)
        setInFlightNoteId(createdNote.id);
        prependNote({ ...createdNote, paper_stock: chosenStock });
        setPrintStage((prev) =>
          transitionPrintSequenceState(prev, { type: 'feed-complete' }, false),
        );
        dispatchWorkbenchAudioCue('paper-tear');

        // Measure Target Rect after React commits the new first pinboard slot
        scheduleRaf(() => {
          scheduleRaf(() => {
            const targetEl = cardRefs.current.get(createdNote.id);
            const rawTarget = targetEl?.getBoundingClientRect();
            const targetRect =
              rawTarget && rawTarget.width > 0 && rawTarget.height > 0
                ? {
                    left: rawTarget.left,
                    top: rawTarget.top,
                    width: rawTarget.width,
                    height: rawTarget.height,
                  }
                : null;

            if (startRect && targetRect) {
              setFlyingSlip({
                note: createdNote,
                stockId: chosenStock,
                startRect,
                targetRect,
                targetTiltDeg: presentation.tiltDeg,
              });
            } else {
              // Graceful instant settle if off-screen or rect unavailable
              completePinSnapStage(createdNote.id);
            }
          });
        });
      }, PRINT_FEED_DURATION_MS);
    } catch {
      setErrorMessage('Network error while posting note. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const pinnedNotes = useMemo(
    () =>
      notes.map((note) => {
        const presentation = computeNotePinPresentation(note.id);
        const resolvedStockId = resolveNotePaperStock(
          note.id,
          stockOverrides,
          note.paper_stock,
        );
        return {
          note,
          presentation,
          stockId: resolvedStockId,
        };
      }),
    [notes, stockOverrides],
  );

  const isBusy = submitting || printStage !== 'idle';

  const handleCyclePaperStock = () => {
    if (isBusy) return;
    setPaperStock((prev) => cyclePaperStock(prev));
  };

  return (
    <section
      id="notes"
      aria-labelledby="notes-heading"
      className="w-full scroll-mt-20 bg-transparent transition-colors duration-200"
    >
      <EditorialReveal variant="hairline" />

      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
        {/* Section Header */}
        <div className="mb-10">
          <div className="flex flex-col gap-2 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-wrap items-baseline gap-3">
              <KineticSectionNumber value="06." />
              <EditorialReveal variant="line">
                <h2
                  id="notes-heading"
                  className="font-serif text-2xl font-medium tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA] sm:text-3xl"
                >
                  Workbench Notes
                </h2>
              </EditorialReveal>
            </div>
            <EditorialReveal delay={0.08} yOffset={10}>
              <div className="flex flex-col gap-1 sm:items-end">
                <span
                  data-testid="notes-visits-counter"
                  aria-label={
                    visits !== null
                      ? `${visits} portfolio visits`
                      : 'Portfolio visits unavailable'
                  }
                  className="inline-flex w-fit items-center gap-1.5 rounded-sm border border-[#E4E4E7] bg-[#F6F5F2] px-2 py-0.5 font-mono text-[10.5px] font-medium tabular-nums tracking-[0.06em] text-[#18181B] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#E4E4E7]"
                >
                  {formattedVisits} VISITS
                </span>
                <p className="max-w-md text-xs leading-relaxed text-[#71717A] dark:text-[#A1A1AA] sm:text-right">
                  Compose an archival slip, print it from Unit 07, and pin it to
                  the studio board.
                </p>
              </div>
            </EditorialReveal>
          </div>
          <EditorialReveal variant="hairline" />
        </div>

        {/* Open Unboxed Studio Bench: Floating 3D Note Printer + Light Hairline Dispatch Pad */}
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Unboxed Floating 3D Archival Note Printer (left on lg+, top on mobile/tablet) */}
          <div className="lg:col-span-5">
            <WorkbenchPrinter3D
              ref={printerRef}
              authorName={authorName}
              role={role}
              message={message}
              paperStock={paperStock}
              printStage={printStage}
              disabled={isBusy}
              onCyclePaperStock={handleCyclePaperStock}
              printingSnapshot={printingSnapshot}
            />
          </div>

          {/* Open Hairline Tear-Off Archival Dispatch Pad */}
          <form
            onSubmit={handleSubmit}
            noValidate
            data-testid="workbench-notes-form"
            className="flex flex-col justify-between border-t border-b border-[#E4E4E7] py-5 transition-colors duration-200 dark:border-[#27272A] lg:col-span-7"
          >
            {/* Visually hidden honeypot field (never visible to real visitors) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-[9999px] h-0 w-0 overflow-hidden opacity-0"
            >
              <label htmlFor="note-website">Website</label>
              <input
                id="note-website"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>

            <div>
              {/* Tear-Off Pad Top Perforation Header + Curated Archival Paper Stock Selector */}
              <div className="flex flex-col gap-3 border-b border-dashed border-[#D4D4D8] pb-3.5 dark:border-[#27272A] sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.07em] text-[#52525B] dark:text-[#A1A1AA]">
                  <span
                    aria-hidden="true"
                    style={{
                      backgroundColor: activeStockMeta.bgHex,
                      borderColor: activeStockMeta.borderHex,
                    }}
                    className="h-2.5 w-2.5 rounded-[1px] border"
                  />
                  <span>STUDIO DISPATCH PAD</span>
                </div>

                <div
                  role="radiogroup"
                  aria-label="Archival paper stock"
                  data-testid="note-paper-selector"
                  className="flex flex-wrap items-center gap-1.5"
                >
                  {ARCHIVAL_PAPER_STOCK_LIST.map((stock) => {
                    const selected = paperStock === stock.id;
                    return (
                      <button
                        key={stock.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={isBusy}
                        onClick={() => {
                          dispatchWorkbenchAudioCue('switch-click');
                          setPaperStock(stock.id);
                        }}
                        data-testid={`note-paper-${stock.id}`}
                        className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[2px] border px-2 font-mono text-[10.5px] transition-all duration-100 active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
                          selected
                            ? 'border-[#09090B] bg-white text-[#09090B] shadow-[0_1px_0_rgba(9,9,11,0.16)] dark:border-[#FAFAFA] dark:bg-[#1B1B20] dark:text-[#FAFAFA]'
                            : 'border-[#D4D4D8] bg-transparent text-[#52525B] hover:border-[#18181B] hover:text-[#09090B] dark:border-[#27272A] dark:bg-transparent dark:text-[#A1A1AA] dark:hover:border-[#71717A] dark:hover:text-[#FAFAFA]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            backgroundColor: stock.bgHex,
                            borderColor: stock.borderHex,
                          }}
                          className="h-3 w-3 shrink-0 rounded-[1px] border"
                        />
                        <span>{stock.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 space-y-4">
                {/* Name / Handle */}
                <div>
                  <label
                    htmlFor="note-author"
                    className="block font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#52525B] dark:text-[#A1A1AA]"
                  >
                    Name / Handle
                  </label>
                  <input
                    id="note-author"
                    name="author_name"
                    type="text"
                    required
                    disabled={isBusy}
                    maxLength={NOTE_AUTHOR_MAX_LEN}
                    value={authorName}
                    onChange={(e) => {
                      setAuthorName(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                      if (successMessage) setSuccessMessage(null);
                    }}
                    placeholder="e.g. Maya or @handle"
                    data-testid="note-author-input"
                    className="mt-1.5 h-10 w-full rounded-[2px] border border-[#D4D4D8] bg-white/80 px-3 text-sm text-[#09090B] placeholder:text-[#A1A1AA] transition-colors focus:border-[#09090B] focus:bg-white focus:outline-none disabled:opacity-60 dark:border-[#27272A] dark:bg-[#111114]/70 dark:text-[#FAFAFA] dark:placeholder:text-[#52525B] dark:focus:border-[#FAFAFA] dark:focus:bg-[#141418]"
                  />
                </div>

                {/* Single-Row Monochrome Rubber-Stamp Role Selector on Desktop */}
                <div>
                  <span className="block font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#52525B] dark:text-[#A1A1AA]">
                    Rubber Stamp · Role
                  </span>
                  <div
                    role="radiogroup"
                    aria-label="Visitor role"
                    data-testid="note-role-selector"
                    className="mt-1.5 flex flex-wrap gap-1.5 md:flex-nowrap"
                  >
                    {VISITOR_NOTE_ROLES.map((option) => {
                      const selected = role === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          disabled={isBusy}
                          onClick={() => setRole(option)}
                          data-testid={`note-role-${option.toLowerCase()}`}
                          className={`inline-flex h-9 cursor-pointer items-center justify-center whitespace-nowrap rounded-[1px] border-[1.5px] px-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] transition-all duration-100 active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-60 md:flex-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
                            selected
                              ? 'border-[#09090B] bg-[#09090B] text-[#FAFAFA] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.2)] dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:shadow-[inset_0_0_0_1px_rgba(9,9,11,0.2)]'
                              : 'border-dashed border-[#A1A1AA] bg-transparent text-[#52525B] hover:border-solid hover:border-[#18181B] hover:text-[#09090B] dark:border-[#3F3F46] dark:bg-transparent dark:text-[#A1A1AA] dark:hover:border-solid dark:hover:border-[#FAFAFA] dark:hover:text-[#FAFAFA]'
                          }`}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Message Input with Live Tabular Character Counter */}
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <label
                      htmlFor="note-message"
                      className="block font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#52525B] dark:text-[#A1A1AA]"
                    >
                      Dispatch Message
                    </label>
                    <span
                      data-testid="note-char-count"
                      className="font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#71717A]"
                    >
                      {message.length} / {NOTE_MESSAGE_MAX_LEN}
                    </span>
                  </div>
                  <textarea
                    id="note-message"
                    name="message"
                    required
                    disabled={isBusy}
                    rows={2}
                    maxLength={NOTE_MESSAGE_MAX_LEN}
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                      if (successMessage) setSuccessMessage(null);
                    }}
                    placeholder="Write a brief note — feedback on a build, a favorite CRT disk, or a hello."
                    data-testid="note-message-input"
                    className="mt-1.5 w-full resize-none rounded-[2px] border border-[#D4D4D8] bg-white/80 px-3 py-2.5 text-sm leading-relaxed text-[#09090B] placeholder:text-[#A1A1AA] transition-colors focus:border-[#09090B] focus:bg-white focus:outline-none disabled:opacity-60 dark:border-[#27272A] dark:bg-[#111114]/70 dark:text-[#FAFAFA] dark:placeholder:text-[#52525B] dark:focus:border-[#FAFAFA] dark:focus:bg-[#141418]"
                  />
                </div>
              </div>
            </div>

            {/* Composer Footer: Validation / Status Feedback + Print & Pin CTA */}
            <div className="mt-4 flex flex-col gap-3 border-t border-[#E4E4E7] pt-3.5 dark:border-[#27272A] sm:flex-row sm:items-center sm:justify-between">
              <div
                role="status"
                aria-live="polite"
                className="min-h-[20px] font-mono text-[11px]"
              >
                {errorMessage ? (
                  <p
                    data-testid="note-error-message"
                    className="text-[#18181B] underline decoration-[#71717A] underline-offset-4 dark:text-[#FAFAFA]"
                  >
                    {errorMessage}
                  </p>
                ) : successMessage ? (
                  <p
                    data-testid="note-success-message"
                    className="inline-flex items-center gap-1.5 text-[#09090B] dark:text-[#FAFAFA]"
                  >
                    <Check
                      className="h-3.5 w-3.5"
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                    <span>{successMessage}</span>
                  </p>
                ) : !notesLoading && !notesConfigured ? (
                  <p
                    data-testid="notes-offline-notice"
                    className="text-[#71717A] dark:text-[#71717A]"
                  >
                    Workbench dispatch is currently offline · Check back soon.
                  </p>
                ) : (
                  <p className="text-[#71717A] dark:text-[#71717A]">
                    Plain text only · No links · Prints onto {activeStockMeta.label}{' '}
                    stock.
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isBusy}
                data-testid="note-submit-button"
                className="inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[2px] bg-[#09090B] px-4 py-2 font-mono text-xs font-medium text-white transition-all duration-150 hover:bg-[#27272A] active:translate-y-[1px] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
              >
                {isBusy ? (
                  <>
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                    <span>
                      {printStage === 'feeding'
                        ? 'Printing slip...'
                        : printStage === 'flying'
                          ? 'Pinning note...'
                          : 'Logging...'}
                    </span>
                  </>
                ) : (
                  <>
                    <Printer
                      className="h-3.5 w-3.5"
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                    <span>Print &amp; Pin Note</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Architectural Dot-Grid Pinboard Studio Mat */}
        <div
          data-testid="workbench-notes-wall"
          className="pinboard-studio-mat relative mt-8 border border-[#D4D4D8] dark:border-[#27272A]"
        >
          {/* Pinboard Telemetry Strip (00,418 VISITS · XX PINNED) */}
          <div
            data-testid="pinboard-telemetry-strip"
            className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4D4D8]/90 bg-[#F6F5F2]/90 px-4 py-2.5 font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#52525B] dark:border-[#27272A] dark:bg-[#0F0F11]/92 dark:text-[#A1A1AA]"
          >
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="text-[#A1A1AA] dark:text-[#52525B]">
                +
              </span>
              <span>ARCHIVAL DISPATCH BOARD // MAT 07</span>
            </span>
            <span className="tabular-nums text-[#18181B] dark:text-[#E4E4E7]">
              {formattedVisits} VISITS · {pinnedTag}
            </span>
          </div>

          <div className="relative p-5 sm:p-7">
            {/* Subtle architectural registration crosshairs in lower mat corners */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2 left-3 font-mono text-[10px] text-[#A1A1AA]/70 dark:text-[#3F3F46]"
            >
              +
            </span>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-3 bottom-2 font-mono text-[10px] text-[#A1A1AA]/70 dark:text-[#3F3F46]"
            >
              +
            </span>

            {notesLoading ? (
              <div
                aria-label="Loading workbench notes"
                className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
              >
                {[0, 1, 2].map((idx) => (
                  <div
                    key={idx}
                    className="h-36 border border-[#D4D4D8] bg-[#EFEADF]/65 p-4 dark:border-[#27272A] dark:bg-[#141417]/75"
                  >
                    <div className="h-3 w-36 bg-[#D4D4D8] dark:bg-[#27272A]" />
                    <div className="mt-4 h-3 w-full bg-[#E4E4E7] dark:bg-[#1E1E24]" />
                    <div className="mt-2 h-3 w-4/5 bg-[#E4E4E7] dark:bg-[#1E1E24]" />
                  </div>
                ))}
              </div>
            ) : pinnedNotes.length === 0 ? (
              <div
                data-testid="workbench-notes-empty"
                className="border border-dashed border-[#C4C4CC] bg-white/70 px-6 py-10 text-left dark:border-[#2E2E34] dark:bg-[#111113]/75"
              >
                <p className="font-mono text-xs text-[#52525B] dark:text-[#A1A1AA]">
                  No archival slips pinned yet. Print the first dispatch from
                  Unit 07 above.
                </p>
              </div>
            ) : (
              <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {pinnedNotes.map(({ note, presentation, stockId }) => {
                  const stock = ARCHIVAL_PAPER_STOCKS[stockId];
                  const isHiddenInFlight = inFlightNoteId === note.id;
                  const isJustPinned = justPinnedNoteId === note.id;
                  const isFocused = focusedNoteId === note.id;

                  const slipShellStyle = {
                    '--note-tilt': `${presentation.tiltDeg}deg`,
                  } as CSSProperties;

                  const paperSurfaceStyle = {
                    backgroundColor: stock.bgHex,
                    borderColor: isFocused ? stock.inkHex : stock.borderHex,
                  } as CSSProperties;

                  return (
                    <li
                      key={note.id}
                      ref={(el) => {
                        if (el) {
                          cardRefs.current.set(note.id, el);
                        } else {
                          cardRefs.current.delete(note.id);
                        }
                      }}
                      data-testid="workbench-note-card"
                      data-paper-stock={stockId}
                      data-focused={isFocused ? 'true' : 'false'}
                      tabIndex={0}
                      role="button"
                      aria-pressed={isFocused}
                      aria-label={`Archival note by ${note.author_name}, ${note.author_role}. Click to ${isFocused ? 'release' : 'bring forward'}.`}
                      onClick={() =>
                        setFocusedNoteId((prev) =>
                          prev === note.id ? null : note.id,
                        )
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setFocusedNoteId((prev) =>
                            prev === note.id ? null : note.id,
                          );
                        }
                      }}
                      style={slipShellStyle}
                      className={`archival-note-slip group relative flex min-h-[156px] cursor-pointer flex-col text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
                        isHiddenInFlight
                          ? 'pointer-events-none opacity-0'
                          : 'opacity-100'
                      } ${isFocused ? 'z-30' : 'z-10 hover:z-20'}`}
                    >
                      <NoteFastener
                        kind={presentation.fastener}
                        tapeAngleDeg={presentation.tapeAngleDeg}
                        snapAnimate={isJustPinned}
                      />
                      {/* Opaque z-10 paper surface sits cleanly above the -z-10 curled corner peel shadow */}
                      <div
                        style={paperSurfaceStyle}
                        className={`relative z-10 flex flex-1 flex-col justify-between overflow-hidden border p-4 transition-shadow duration-200 ${
                          isFocused
                            ? 'shadow-[0_14px_28px_rgba(9,9,11,0.22)] dark:shadow-[0_16px_32px_rgba(0,0,0,0.65)]'
                            : 'shadow-[0_3px_8px_rgba(9,9,11,0.08)] dark:shadow-[0_4px_12px_rgba(0,0,0,0.42)]'
                        }`}
                      >
                        <ArchivalNoteSlipBody
                          note={note}
                          stockId={stockId}
                          isFocused={isFocused}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Stage 2 FLIP Fixed-Viewport Curved Flight Clone */}
      {flyingSlip ? (
        <FlyingDispatchSlip
          payload={flyingSlip}
          onFinished={() => completePinSnapStage(flyingSlip.note.id)}
        />
      ) : null}
    </section>
  );
}
