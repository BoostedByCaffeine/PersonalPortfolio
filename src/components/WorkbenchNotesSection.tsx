'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  Archive,
  Check,
  Download,
  Loader2,
  Printer,
  Reply,
} from 'lucide-react';
import {
  PRINT_FEED_DURATION_MS,
  PRINT_FLIGHT_DURATION_MS,
  PRINT_PIN_SNAP_DURATION_MS,
  computeFlightArcKeyframes,
  computeNotePinPresentation,
  cycleNotePaperStock,
  formatNoteTimestamp,
  getTearEdgeCssClipPath,
  normalizeNotePaperStockId,
  partitionNotesBySlipCap,
  readStoredNotePaperStocks,
  saveSubmittedNotePaperStock,
  transitionPrintSequenceState,
  type PaperStockId,
  type PrintSequenceStage,
  type ViewportRectLike,
} from '../lib/notePrinter';
import {
  NOTE_AUTHOR_MAX_LEN,
  NOTE_MESSAGE_MAX_LEN,
  VISITOR_NOTE_ROLES,
  VISITOR_STAMP_IDS,
  VISITOR_STAMP_META,
  formatEditorialNoteDate,
  formatPinboardCountTag,
  validateNoteSubmission,
  type PublicVisitorNote,
  type VisitorNoteRole,
  type VisitorStampId,
} from '../lib/notesValidation';
import {
  NOTE_PAPER_STOCK_IDS,
  NOTE_PAPER_STOCKS,
  VISITOR_STAMP_SVG_PATHS,
  exportReceiptAsPng,
  resolveInkForStock,
} from '../lib/receiptRenderer';
import { resolveHeroSyncedNotePrinter } from '../lib/siteExperience';
import { formatEditorialVisitCount } from '../lib/telemetry';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';
import EditorialReveal, { KineticSectionNumber } from './EditorialReveal';
import { usePortfolioTelemetry } from './PortfolioTelemetryProvider';
import { useSiteExperience } from './SiteExperienceProvider';
import WorkbenchPrinter3D, {
  type WorkbenchPrinter3DHandle,
} from './WorkbenchPrinter3D';

function StampSvg({ id, className = 'h-4 w-4' }: { id: VisitorStampId; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={VISITOR_STAMP_SVG_PATHS[id]} />
    </svg>
  );
}

interface PostNoteResponse {
  note?: PublicVisitorNote;
  configured?: boolean;
  saved?: boolean;
  error?: string;
}

interface FlyingSlipPayload {
  note: PublicVisitorNote;
  stockId: ReturnType<typeof normalizeNotePaperStockId>;
  startRect: ViewportRectLike;
  targetRect: ViewportRectLike;
  targetTiltDeg: number;
}

function FlyingSlip({
  payload,
  onDone,
}: {
  payload: FlyingSlipPayload;
  onDone: () => void;
}) {
  const elRef = useRef<HTMLDivElement | null>(null);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  useLayoutEffect(() => {
    const el = elRef.current;
    if (!el || typeof el.animate !== 'function') {
      const id = window.setTimeout(() => doneRef.current(), PRINT_FLIGHT_DURATION_MS);
      return () => window.clearTimeout(id);
    }
    const waypoints = computeFlightArcKeyframes(
      payload.startRect,
      payload.targetRect,
      payload.targetTiltDeg,
    );
    const anim = el.animate(
      waypoints.map((w) => ({
        offset: w.offset,
        opacity: w.opacity,
        transform: `translate3d(${w.x}px, ${w.y}px, 0) scale(${w.scaleX}, ${w.scaleY}) rotate(${w.rotateDeg}deg)`,
      })),
      {
        duration: PRINT_FLIGHT_DURATION_MS,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards',
      },
    );
    anim.onfinish = () => doneRef.current();
    const safety = window.setTimeout(() => doneRef.current(), PRINT_FLIGHT_DURATION_MS + 90);
    return () => {
      window.clearTimeout(safety);
      anim.cancel();
    };
  }, [payload]);

  const stock =
    NOTE_PAPER_STOCKS[payload.stockId] ?? NOTE_PAPER_STOCKS['thermal-white'];
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50">
      <div
        ref={elRef}
        style={{
          position: 'fixed',
          left: payload.targetRect.left,
          top: payload.targetRect.top,
          width: payload.targetRect.width,
          height: payload.targetRect.height,
          backgroundColor: stock.bgHex,
          borderColor: stock.borderHex,
        }}
        className="overflow-hidden border p-4 shadow-xl"
      >
        <p className="font-mono text-xs font-semibold uppercase text-[#18181B]">
          {payload.note.author_name}
        </p>
        <p className="mt-2 text-xs text-[#18181B]">{payload.note.message}</p>
      </div>
    </div>
  );
}

export default function WorkbenchNotesSection() {
  const { siteControls } = useSiteExperience();
  const prefersReducedMotion = useSafeReducedMotion();
  const { visits, notes, notesConfigured, notesLoading, prependNote } =
    usePortfolioTelemetry();

  const resolvedPrinter = useMemo(
    () =>
      resolveHeroSyncedNotePrinter(
        siteControls.notePrinter,
        siteControls.hero.activeScene,
      ),
    [siteControls.hero.activeScene, siteControls.notePrinter],
  );

  const [authorName, setAuthorName] = useState('');
  const [role, setRole] = useState<VisitorNoteRole>('Visitor');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [paperStock, setPaperStock] = useState(resolvedPrinter.paperStock);
  const [stampId, setStampId] = useState<VisitorStampId | null>(null);
  const [stockOverrides, setStockOverrides] = useState<Record<string, PaperStockId>>({});
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [printStage, setPrintStage] = useState<PrintSequenceStage>('idle');
  const [awaitingManualPull, setAwaitingManualPull] = useState(false);
  const [pendingManualNote, setPendingManualNote] = useState<{
    note: PublicVisitorNote;
    stockId: ReturnType<typeof normalizeNotePaperStockId>;
  } | null>(null);
  const [printingSnapshot, setPrintingSnapshot] = useState<{
    authorName: string;
    role: VisitorNoteRole;
    message: string;
    paperStock: ReturnType<typeof normalizeNotePaperStockId>;
    stampId: VisitorStampId | null;
  } | null>(null);
  const [flyingSlip, setFlyingSlip] = useState<FlyingSlipPayload | null>(null);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [printCount, setPrintCount] = useState(0);
  const [reloadEventNonce, setReloadEventNonce] = useState(0);

  const printerRef = useRef<WorkbenchPrinter3DHandle | null>(null);
  const firstCardRef = useRef<HTMLLIElement | null>(null);

  useEffect(() => {
    setPaperStock(resolvedPrinter.paperStock);
  }, [resolvedPrinter.paperStock]);

  useEffect(() => {
    try {
      setStockOverrides(readStoredNotePaperStocks(window.localStorage));
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const launchFlightAndCommit = useCallback(
    (
      createdNote: PublicVisitorNote,
      chosenStock: ReturnType<typeof normalizeNotePaperStockId>,
    ) => {
      setAwaitingManualPull(false);
      setPendingManualNote(null);

      if (prefersReducedMotion || resolvedPrinter.feedCadence === 'instant') {
        prependNote(createdNote);
        setPrintStage('idle');
        setPrintingSnapshot(null);
        setStatusMessage('Note pinned to the studio board.');
        return;
      }

      const startRect = printerRef.current?.getPaperExitViewportRect() ?? null;
      const targetEl = firstCardRef.current;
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

      setPrintStage((prev) =>
        transitionPrintSequenceState(prev, { type: 'feed-complete' }, false),
      );

      if (startRect && targetRect) {
        const pres = computeNotePinPresentation(createdNote.id);
        setFlyingSlip({
          note: createdNote,
          stockId: chosenStock,
          startRect,
          targetRect,
          targetTiltDeg: pres.tiltDeg,
        });
      } else {
        prependNote(createdNote);
        setPrintStage('idle');
        setPrintingSnapshot(null);
        setStatusMessage('Note pinned to the studio board.');
      }
    },
    [prefersReducedMotion, prependNote, resolvedPrinter.feedCadence],
  );

  const handleFlightDone = useCallback(() => {
    if (flyingSlip) {
      prependNote(flyingSlip.note);
    }
    setFlyingSlip(null);
    setPrintStage('pinning');
    window.setTimeout(() => {
      setPrintStage('idle');
      setPrintingSnapshot(null);
      setStatusMessage('Note printed & pinned to the studio wall.');
    }, PRINT_PIN_SNAP_DURATION_MS);
  }, [flyingSlip, prependNote]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting || printStage !== 'idle' || awaitingManualPull) return;
    setErrorMessage(null);
    setStatusMessage(null);

    const validation = validateNoteSubmission({
      author_name: authorName,
      author_role: role,
      message,
      website,
      stamp_id: resolvedPrinter.enableVisitorStamps ? stampId : null,
      paper_stock: paperStock,
    });

    if (validation.status === 'honeypot') {
      setAuthorName('');
      setMessage('');
      setWebsite('');
      return;
    }
    if (validation.status === 'invalid') {
      setErrorMessage(validation.error);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          author_name: validation.data.author_name,
          author_role: validation.data.author_role,
          message: validation.data.message,
          website,
          stamp_id: validation.data.stamp_id,
          paper_stock: validation.data.paper_stock,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as PostNoteResponse;
      if (!res.ok || !payload.note) {
        setErrorMessage(payload.error ?? 'Could not save your note.');
        return;
      }

      const createdNote: PublicVisitorNote = {
        ...payload.note,
        stamp_id: payload.note.stamp_id ?? validation.data.stamp_id,
        paper_stock: payload.note.paper_stock ?? paperStock,
      };
      const chosenStock = normalizeNotePaperStockId(
        createdNote.paper_stock,
        paperStock,
      );

      // Persist stock override locally when it maps to a legacy ID
      try {
        if (['vellum', 'cream', 'slate', 'charcoal'].includes(chosenStock)) {
          setStockOverrides(
            saveSubmittedNotePaperStock(
              window.localStorage,
              createdNote.id,
              chosenStock as PaperStockId,
            ),
          );
        }
      } catch {
        // Ignore storage errors
      }

      setAuthorName('');
      setMessage('');
      setWebsite('');
      setStampId(null);

      const nextCount = printCount + 1;
      setPrintCount(nextCount);
      if (
        resolvedPrinter.lowPaperReloadInterval > 0 &&
        nextCount % resolvedPrinter.lowPaperReloadInterval === 0
      ) {
        setReloadEventNonce((n) => n + 1);
      }

      if (prefersReducedMotion || resolvedPrinter.feedCadence === 'instant') {
        prependNote(createdNote);
        setStatusMessage('Note pinned to the studio board.');
        return;
      }

      setPrintingSnapshot({
        authorName: createdNote.author_name,
        role: createdNote.author_role,
        message: createdNote.message,
        paperStock: chosenStock,
        stampId: createdNote.stamp_id ?? null,
      });
      setPrintStage('feeding');

      window.setTimeout(() => {
        if (resolvedPrinter.detachMode === 'manual-pull') {
          setPendingManualNote({ note: createdNote, stockId: chosenStock });
          setAwaitingManualPull(true);
        } else {
          launchFlightAndCommit(createdNote, chosenStock);
        }
      }, PRINT_FEED_DURATION_MS);
    } catch {
      setErrorMessage('Network error while posting note. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const { visible: visibleNotes, archived: archivedNotes } = useMemo(
    () => partitionNotesBySlipCap(notes, resolvedPrinter.visibleSlipCap),
    [notes, resolvedPrinter.visibleSlipCap],
  );

  const formattedVisits = formatEditorialVisitCount(visits);
  const pinnedTag = formatPinboardCountTag(notes.length);
  const isBusy = submitting || printStage !== 'idle' || awaitingManualPull;
  const tearClip = getTearEdgeCssClipPath(resolvedPrinter.tearEdgeStyle);
  const boardLayout = resolvedPrinter.boardLayout;

  const renderSlipCard = (
    note: PublicVisitorNote,
    index: number,
    isWelcome = false,
  ) => {
    const pres = computeNotePinPresentation(note.id);
    const resolvedStockId = normalizeNotePaperStockId(
      stockOverrides[note.id] ?? note.paper_stock,
      resolvedPrinter.paperStock,
    );
    const stock =
      NOTE_PAPER_STOCKS[resolvedStockId] ?? NOTE_PAPER_STOCKS['thermal-white'];
    const { inkHex, mutedHex } = resolveInkForStock(stock, resolvedPrinter.inkTone);
    const dateLabel = formatNoteTimestamp(
      note.created_at,
      resolvedPrinter.timestampFormat,
    );

    const handleDownloadPng = () => {
      void exportReceiptAsPng(
        {
          authorName: note.author_name,
          role: note.author_role,
          message: note.message,
          dateLabel: formatEditorialNoteDate(note.created_at),
          stockId: resolvedStockId,
          config: resolvedPrinter,
          stampId: note.stamp_id ?? null,
          ownerReply: note.owner_reply ?? null,
          serialId: note.id,
        },
        `av-note-${note.author_name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`,
      );
    };

    if (boardLayout === 'ledger-index') {
      return (
        <li
          key={note.id}
          ref={index === 0 && !isWelcome ? firstCardRef : undefined}
          className="flex flex-col gap-2 border-b border-[var(--av-border)] py-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <span className="font-mono text-[10.5px] tabular-nums text-[var(--av-muted)]">
              {String(index + 1).padStart(2, '0')}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold uppercase text-[var(--av-ink)]">
                  {note.author_name}
                </span>
                <span className="border border-[var(--av-border)] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[var(--av-muted)]">
                  {note.author_role}
                </span>
                {note.stamp_id ? <StampSvg id={note.stamp_id} className="h-3.5 w-3.5 text-[var(--av-ink)]" /> : null}
              </div>
              <p className="mt-1 text-xs text-[var(--av-ink)]">{note.message}</p>
              {note.owner_reply ? (
                <p className="mt-1 border-l-2 border-[var(--av-ink)] pl-2 text-[11px] text-[var(--av-muted)]">
                  <strong className="mr-1 font-mono text-[9.5px] uppercase">Reply:</strong>
                  {note.owner_reply}
                </p>
              ) : null}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3 font-mono text-[10px] text-[var(--av-muted)]">
            <time dateTime={note.created_at}>{dateLabel}</time>
            {resolvedPrinter.enablePngExport && !isWelcome ? (
              <button
                type="button"
                onClick={handleDownloadPng}
                aria-label="Save receipt as PNG"
                className="inline-flex cursor-pointer items-center gap-1 hover:text-[var(--av-ink)]"
              >
                <Download className="h-3 w-3" />
                <span>PNG</span>
              </button>
            ) : null}
          </div>
        </li>
      );
    }

    const tiltStyle =
      boardLayout === 'desk-pile'
        ? { transform: `rotate(${(pres.tiltDeg * 1.4).toFixed(2)}deg)` }
        : boardLayout === 'magnetic-grid'
          ? { transform: `rotate(${(pres.tiltDeg * 0.65).toFixed(2)}deg)` }
          : undefined;

    return (
      <li
        key={note.id}
        ref={index === 0 && !isWelcome ? firstCardRef : undefined}
        style={tiltStyle}
        className={`relative transition-transform duration-200 hover:z-20 hover:scale-[1.015] ${
          boardLayout === 'order-rail' ? 'w-[270px] shrink-0 snap-start' : ''
        }`}
      >
        <article
          style={{
            backgroundColor: stock.bgHex,
            borderColor: stock.borderHex,
            color: inkHex,
            clipPath: tearClip,
            borderStyle:
              resolvedPrinter.tearEdgeStyle === 'perforated' ? 'dashed' : 'solid',
          }}
          className={`relative flex h-full flex-col justify-between border p-4 shadow-[0_8px_22px_rgba(9,9,11,0.12)] ${
            resolvedPrinter.tearEdgeStyle === 'zigzag' ||
            resolvedPrinter.tearEdgeStyle === 'torn-fiber'
              ? 'pb-6'
              : ''
          }`}
        >
          <div>
            <div
              style={{ borderColor: stock.ruleHex }}
              className="flex items-start justify-between gap-2 border-b pb-2.5"
            >
              <div className="min-w-0">
                <p className="truncate font-mono text-[11px] font-semibold uppercase tracking-[0.03em]">
                  {isWelcome ? 'PINNED WELCOME' : note.author_name}
                </p>
                <div className="mt-1 flex items-center gap-1.5">
                  <span
                    style={{ borderColor: inkHex }}
                    className="inline-block border px-1.5 py-[1px] font-mono text-[9px] font-semibold uppercase opacity-85"
                  >
                    {isWelcome ? 'STUDIO HOST' : note.author_role}
                  </span>
                  {note.stamp_id ? (
                    <StampSvg id={note.stamp_id} className="h-3.5 w-3.5 opacity-85" />
                  ) : null}
                </div>
              </div>
              <time
                dateTime={note.created_at}
                style={{ color: mutedHex }}
                className="shrink-0 font-mono text-[10px] tabular-nums"
              >
                {isWelcome ? 'SLOT #01' : dateLabel}
              </time>
            </div>

            <p className="mt-3 break-words text-[13px] leading-relaxed">
              {note.message}
            </p>

            {note.owner_reply ? (
              <div
                style={{
                  borderColor: inkHex,
                  backgroundColor: stock.isDarkStock
                    ? 'rgba(255,255,255,0.06)'
                    : 'rgba(24,24,27,0.05)',
                }}
                className="mt-3 border-l-2 px-2.5 py-2 text-[11.5px]"
              >
                <p
                  style={{ color: mutedHex }}
                  className="flex items-center gap-1 font-mono text-[9px] font-semibold uppercase tracking-[0.08em]"
                >
                  <Reply className="h-2.5 w-2.5" />
                  <span>Owner Reply</span>
                </p>
                <p className="mt-0.5 leading-snug">{note.owner_reply}</p>
              </div>
            ) : null}
          </div>

          <div
            style={{ color: mutedHex }}
            className="mt-4 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.06em]"
          >
            <span>{stock.label}</span>
            {resolvedPrinter.enablePngExport && !isWelcome ? (
              <button
                type="button"
                onClick={handleDownloadPng}
                className="inline-flex cursor-pointer items-center gap-1 opacity-80 transition-opacity hover:opacity-100"
              >
                <Download className="h-3 w-3" />
                <span>Save PNG</span>
              </button>
            ) : (
              <span>{isWelcome ? 'HOST SLIP' : 'ARCHIVAL'}</span>
            )}
          </div>
        </article>
      </li>
    );
  };

  const welcomeSlipNote: PublicVisitorNote | null =
    resolvedPrinter.pinnedWelcomeEnabled &&
    resolvedPrinter.pinnedWelcomeText.trim()
      ? {
          id: 'pinned-welcome-receipt',
          author_name: 'Studio Host',
          author_role: 'Developer',
          message: resolvedPrinter.pinnedWelcomeText,
          created_at: new Date().toISOString(),
          paper_stock: resolvedPrinter.paperStock,
          stamp_id: 'spark',
        }
      : null;

  const listClassName =
    boardLayout === 'order-rail'
      ? 'showcase-scroll-rail flex gap-4 overflow-x-auto pb-4 snap-x'
      : boardLayout === 'continuous-feed'
        ? 'mx-auto flex max-w-md flex-col divide-y divide-dashed divide-[var(--av-border)]'
        : boardLayout === 'ledger-index'
          ? 'border-t border-[var(--av-border)]'
          : boardLayout === 'desk-pile'
            ? 'grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 p-2'
            : 'grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <section
      id="notes"
      aria-labelledby="notes-heading"
      className="w-full scroll-mt-20 bg-transparent transition-colors duration-200"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
        <div className="mb-10 flex flex-col gap-2 pb-5 sm:flex-row sm:items-end sm:justify-between border-b border-[var(--av-border)]">
          <div className="flex flex-wrap items-baseline gap-3">
            <KineticSectionNumber value="06." />
            <EditorialReveal variant="line">
              <h2
                id="notes-heading"
                className="font-serif text-2xl font-medium tracking-[-0.02em] text-[var(--av-ink)] sm:text-3xl"
              >
                Workbench Notes
              </h2>
            </EditorialReveal>
          </div>
          <div className="flex flex-col gap-1 sm:items-end">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-sm border border-[var(--av-border)] bg-[var(--av-surface)] px-2 py-0.5 font-mono text-[10.5px] font-medium tabular-nums tracking-[0.06em] text-[var(--av-ink)]">
              {formattedVisits} VISITS · {pinnedTag}
            </span>
            <p className="max-w-md text-xs text-[var(--av-muted)] sm:text-right">
              Compose a thermal slip, choose a stamp, and print it live onto the wall.
            </p>
          </div>
        </div>

        {/* 3D Thermal Printer + Dispatch Form */}
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-5">
            <WorkbenchPrinter3D
              ref={printerRef}
              authorName={authorName}
              role={role}
              message={message}
              paperStock={paperStock}
              printStage={printStage}
              disabled={isBusy}
              onCyclePaperStock={() => setPaperStock((prev) => cycleNotePaperStock(prev))}
              printingSnapshot={printingSnapshot}
              printerConfig={resolvedPrinter}
              activeHeroScene={siteControls.hero.activeScene}
              slipCount={notes.length}
              activeStampId={resolvedPrinter.enableVisitorStamps ? stampId : null}
              awaitingManualPull={awaitingManualPull}
              onManualPullTear={() => {
                if (pendingManualNote) {
                  launchFlightAndCommit(pendingManualNote.note, pendingManualNote.stockId);
                }
              }}
              reloadEventNonce={reloadEventNonce}
            />
          </div>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="flex flex-col gap-4 border-y border-[var(--av-border)] py-5 lg:col-span-7"
          >
            {/* Hidden honeypot */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden opacity-0">
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--av-muted)]">
                  Name / Handle
                </span>
                <input
                  type="text"
                  maxLength={NOTE_AUTHOR_MAX_LEN}
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Maya Lin"
                  className="h-10 w-full rounded-sm border border-[var(--av-border)] bg-[var(--av-surface)] px-3 text-sm text-[var(--av-ink)] focus:border-[var(--av-ink)] focus:outline-none"
                />
              </label>

              <label className="space-y-1">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--av-muted)]">
                  Role Stamp
                </span>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as VisitorNoteRole)}
                  className="h-10 w-full rounded-sm border border-[var(--av-border)] bg-[var(--av-surface)] px-3 text-sm text-[var(--av-ink)] focus:border-[var(--av-ink)] focus:outline-none"
                >
                  {VISITOR_NOTE_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--av-muted)]">
                  Message
                </span>
                <span className="font-mono text-[10px] tabular-nums text-[var(--av-muted)]">
                  {message.length}/{NOTE_MESSAGE_MAX_LEN}
                </span>
              </div>
              <textarea
                rows={3}
                maxLength={NOTE_MESSAGE_MAX_LEN}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write a short studio note, feedback, or say hello..."
                className="w-full rounded-sm border border-[var(--av-border)] bg-[var(--av-surface)] p-3 text-sm text-[var(--av-ink)] focus:border-[var(--av-ink)] focus:outline-none"
              />
            </label>

            {/* 5-Stock Paper Selector */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--av-muted)]">
                  Stock:
                </span>
                {NOTE_PAPER_STOCK_IDS.map((sid) => {
                  const st = NOTE_PAPER_STOCKS[sid];
                  const active = paperStock === sid;
                  return (
                    <button
                      key={sid}
                      type="button"
                      disabled={isBusy}
                      onClick={() => setPaperStock(sid)}
                      title={st.label}
                      style={{ backgroundColor: st.bgHex }}
                      className={`h-6 w-6 cursor-pointer rounded-full border transition-transform ${
                        active
                          ? 'scale-110 border-[#09090B] ring-2 ring-[#09090B]/30 dark:border-white dark:ring-white/30'
                          : 'border-black/25 hover:scale-105'
                      }`}
                      aria-label={`Select ${st.label} paper stock`}
                    />
                  );
                })}
              </div>

              {/* Pre-Print Visitor Stamp Picker */}
              {resolvedPrinter.enableVisitorStamps ? (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="mr-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--av-muted)]">
                    Stamp:
                  </span>
                  {VISITOR_STAMP_IDS.map((sid) => {
                    const active = stampId === sid;
                    return (
                      <button
                        key={sid}
                        type="button"
                        disabled={isBusy}
                        onClick={() => setStampId((p) => (p === sid ? null : sid))}
                        title={VISITOR_STAMP_META[sid].label}
                        aria-label={`Stamp ${VISITOR_STAMP_META[sid].label}`}
                        aria-pressed={active}
                        className={`inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border transition-colors ${
                          active
                            ? 'border-[var(--av-ink)] bg-[var(--av-accent)] text-[var(--av-accent-ink)]'
                            : 'border-[var(--av-border)] bg-[var(--av-surface)] text-[var(--av-muted)] hover:text-[var(--av-ink)]'
                        }`}
                      >
                        <StampSvg id={sid} className="h-3.5 w-3.5" />
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>

            {errorMessage ? (
              <p className="font-mono text-xs text-red-600 dark:text-red-400">
                {errorMessage}
              </p>
            ) : null}
            {statusMessage ? (
              <p className="flex items-center gap-1.5 font-mono text-xs text-emerald-700 dark:text-emerald-400">
                <Check className="h-3.5 w-3.5" />
                <span>{statusMessage}</span>
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="font-mono text-[10.5px] text-[var(--av-muted)]">
                {notesConfigured ? 'Live Supabase Wall' : 'Dispatch ready'} · Max 2/hr
              </span>
              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-sm bg-[var(--av-accent)] px-5 font-mono text-xs font-medium uppercase tracking-[0.08em] text-[var(--av-accent-ink)] transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {submitting || printStage === 'feeding' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Printer className="h-4 w-4" />
                )}
                <span>
                  {printStage === 'feeding'
                    ? 'Printing…'
                    : awaitingManualPull
                      ? 'Waiting for Tear…'
                      : 'Print & Pin Slip'}
                </span>
              </button>
            </div>
          </form>
        </div>

        {/* Notes Wall */}
        <div className="mt-14">
          {notesLoading ? (
            <p className="py-8 text-center font-mono text-xs text-[var(--av-muted)]">
              Loading archival slips...
            </p>
          ) : visibleNotes.length === 0 && !welcomeSlipNote ? (
            <p className="py-10 text-center font-mono text-xs text-[var(--av-muted)]">
              No printed slips yet. Be the first to leave a note on the wall!
            </p>
          ) : (
            <ul className={listClassName}>
              {welcomeSlipNote ? renderSlipCard(welcomeSlipNote, -1, true) : null}
              {visibleNotes.map((note, idx) => renderSlipCard(note, idx))}
            </ul>
          )}

          {/* Expandable Past Paper Rolls Archive Drawer */}
          {archivedNotes.length > 0 ? (
            <div className="mt-8 border-t border-[var(--av-border)] pt-6 text-center">
              <button
                type="button"
                onClick={() => setArchiveOpen((prev) => !prev)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-[var(--av-border)] bg-[var(--av-surface)] px-4 py-2 font-mono text-xs uppercase tracking-[0.08em] text-[var(--av-ink)] hover:border-[var(--av-ink)]"
              >
                <Archive className="h-3.5 w-3.5" />
                <span>
                  {archiveOpen
                    ? 'Hide Past Paper Rolls'
                    : `Past Paper Rolls (${archivedNotes.length})`}
                </span>
              </button>

              {archiveOpen ? (
                <ul className={`mt-6 text-left ${listClassName}`}>
                  {archivedNotes.map((note, idx) =>
                    renderSlipCard(note, visibleNotes.length + idx),
                  )}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {flyingSlip ? (
        <FlyingSlip payload={flyingSlip} onDone={handleFlightDone} />
      ) : null}
    </section>
  );
}
