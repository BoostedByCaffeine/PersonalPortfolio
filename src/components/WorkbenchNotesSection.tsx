'use client';

import { useState, type FormEvent } from 'react';
import { ArrowRight, Check, Loader2 } from 'lucide-react';
import {
  NOTE_AUTHOR_MAX_LEN,
  NOTE_MESSAGE_MAX_LEN,
  VISITOR_NOTE_ROLES,
  formatEditorialNoteDate,
  validateNoteSubmission,
  type PublicVisitorNote,
  type VisitorNoteRole,
} from '../lib/notesValidation';
import { formatEditorialVisitCount } from '../lib/telemetry';
import EditorialReveal, { KineticSectionNumber } from './EditorialReveal';
import { usePortfolioTelemetry } from './PortfolioTelemetryProvider';

interface PostNoteResponse {
  note?: PublicVisitorNote;
  configured?: boolean;
  ignored?: boolean;
  error?: string;
}

/**
 * Section 07. Workbench Notes — monochrome editorial visitor dispatch board
 * with an always-visible compact inline composer, segmented role selector,
 * live tabular character counter, hidden honeypot trap, and 1/2/3-col wall.
 */
export default function WorkbenchNotesSection() {
  const { visits, notes, notesConfigured, notesLoading, prependNote } =
    usePortfolioTelemetry();
  const formattedVisits = formatEditorialVisitCount(visits);

  const [authorName, setAuthorName] = useState('');
  const [role, setRole] = useState<VisitorNoteRole>('Visitor');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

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

      if (data.note) {
        prependNote(data.note);
      }

      setAuthorName('');
      setMessage('');
      setWebsite('');
      setSuccessMessage('Note logged to the workbench.');
    } catch {
      setErrorMessage('Network error while posting note. Please try again.');
    } finally {
      setSubmitting(false);
    }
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
              <KineticSectionNumber value="07." />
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
                  Leave a quick note for Anton — thoughts, feedback, or just
                  saying hi.
                </p>
              </div>
            </EditorialReveal>
          </div>
          <EditorialReveal variant="hairline" />
        </div>

        {/* Always-Visible Compact Inline Monochrome Composer */}
        <form
          onSubmit={handleSubmit}
          noValidate
          data-testid="workbench-notes-form"
          className="border border-[#E4E4E7] bg-[#F6F5F2]/75 p-4 transition-colors duration-200 dark:border-[#27272A] dark:bg-[#0F0F11] sm:p-5"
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

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Name / Handle */}
            <div className="lg:col-span-4">
              <label
                htmlFor="note-author"
                className="block font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA]"
              >
                Name / Handle
              </label>
              <input
                id="note-author"
                name="author_name"
                type="text"
                required
                maxLength={NOTE_AUTHOR_MAX_LEN}
                value={authorName}
                onChange={(e) => {
                  setAuthorName(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                  if (successMessage) setSuccessMessage(null);
                }}
                placeholder="e.g. Maya or @handle"
                data-testid="note-author-input"
                className="mt-1.5 h-10 w-full rounded-sm border border-[#E4E4E7] bg-white px-3 text-sm text-[#09090B] placeholder:text-[#A1A1AA] transition-colors focus:border-[#09090B] focus:outline-none dark:border-[#27272A] dark:bg-[#141417] dark:text-[#FAFAFA] dark:placeholder:text-[#52525B] dark:focus:border-[#FAFAFA]"
              />
            </div>

            {/* Segmented Monochrome Role Selector */}
            <div className="lg:col-span-8">
              <span className="block font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                Role
              </span>
              <div
                role="radiogroup"
                aria-label="Visitor role"
                data-testid="note-role-selector"
                className="mt-1.5 flex flex-wrap gap-1.5"
              >
                {VISITOR_NOTE_ROLES.map((option) => {
                  const selected = role === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setRole(option)}
                      data-testid={`note-role-${option.toLowerCase()}`}
                      className={`inline-flex h-10 cursor-pointer items-center justify-center rounded-sm border px-3 font-mono text-xs transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
                        selected
                          ? 'border-[#09090B] bg-[#09090B] text-white dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B]'
                          : 'border-[#E4E4E7] bg-white text-[#52525B] hover:border-[#18181B] hover:text-[#09090B] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#A1A1AA] dark:hover:border-[#FAFAFA] dark:hover:text-[#FAFAFA]'
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Message Input with Live Tabular Character Counter */}
            <div className="lg:col-span-12">
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor="note-message"
                  className="block font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA]"
                >
                  Message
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
                className="mt-1.5 w-full resize-none rounded-sm border border-[#E4E4E7] bg-white px-3 py-2.5 text-sm leading-relaxed text-[#09090B] placeholder:text-[#A1A1AA] transition-colors focus:border-[#09090B] focus:outline-none dark:border-[#27272A] dark:bg-[#141417] dark:text-[#FAFAFA] dark:placeholder:text-[#52525B] dark:focus:border-[#FAFAFA]"
              />
            </div>
          </div>

          {/* Composer Footer: Validation / Status Feedback + Post Note CTA */}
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
                  <Check className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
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
                  Plain text only · No links · Publicly displayed on this wall.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              data-testid="note-submit-button"
              className="inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-sm bg-[#09090B] px-4 py-2 font-mono text-xs font-medium text-white transition-colors duration-150 hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
            >
              {submitting ? (
                <>
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                  <span>Logging...</span>
                </>
              ) : (
                <>
                  <span>Post Note</span>
                  <ArrowRight
                    className="h-3.5 w-3.5"
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                </>
              )}
            </button>
          </div>
        </form>

        {/* Notes Wall Display */}
        <div className="mt-8" data-testid="workbench-notes-wall">
          {notesLoading ? (
            <div
              aria-label="Loading workbench notes"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="h-28 border border-[#E4E4E7] bg-white/60 p-4 dark:border-[#27272A] dark:bg-[#111113]/60"
                >
                  <div className="h-3 w-36 bg-[#E4E4E7] dark:bg-[#27272A]" />
                  <div className="mt-4 h-3 w-full bg-[#F0F0F2] dark:bg-[#18181B]" />
                  <div className="mt-2 h-3 w-4/5 bg-[#F0F0F2] dark:bg-[#18181B]" />
                </div>
              ))}
            </div>
          ) : notes.length === 0 ? (
            <div
              data-testid="workbench-notes-empty"
              className="border border-dashed border-[#D4D4D8] bg-white/60 px-6 py-10 text-left dark:border-[#27272A] dark:bg-[#111113]/60"
            >
              <p className="font-mono text-xs text-[#52525B] dark:text-[#A1A1AA]">
                No notes logged yet. Leave the first dispatch on the workbench.
              </p>
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {notes.map((note) => (
                <li
                  key={note.id}
                  data-testid="workbench-note-card"
                  className="flex flex-col justify-between border border-[#E4E4E7] bg-white p-4 transition-colors duration-150 hover:border-[#18181B] dark:border-[#27272A] dark:bg-[#111113] dark:hover:border-[#52525B]"
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-2 border-b border-[#E4E4E7] pb-2.5 dark:border-[#27272A]">
                      <p className="min-w-0 truncate font-mono text-[11px] font-medium uppercase tracking-[0.02em] text-[#09090B] dark:text-[#FAFAFA]">
                        <span>{note.author_name}</span>
                        <span className="mx-1.5 text-[#A1A1AA] dark:text-[#52525B]">
                          ·
                        </span>
                        <span className="font-normal text-[#71717A] dark:text-[#A1A1AA]">
                          {note.author_role}
                        </span>
                      </p>
                      <time
                        dateTime={note.created_at}
                        className="shrink-0 font-mono text-[10px] tabular-nums text-[#71717A] dark:text-[#71717A]"
                      >
                        {formatEditorialNoteDate(note.created_at)}
                      </time>
                    </div>
                    <p className="mt-3 break-words text-sm leading-relaxed text-[#27272A] dark:text-[#D4D4D8]">
                      {note.message}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
