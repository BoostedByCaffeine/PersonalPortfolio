import type { PaperStockId } from './notePrinter';

export const VISITOR_NOTE_ROLES = [
  'Visitor',
  'Designer',
  'Developer',
  'Collaborator',
  'Recruiter',
] as const;

export type VisitorNoteRole = (typeof VISITOR_NOTE_ROLES)[number];

export interface PublicVisitorNote {
  id: string;
  author_name: string;
  author_role: VisitorNoteRole;
  message: string;
  created_at: string;
  /** Optional deterministic archival paper stock assigned without DB schema migration */
  paper_stock?: PaperStockId;
}

export interface NoteSubmissionInput {
  author_name?: unknown;
  author_role?: unknown;
  message?: unknown;
  website?: unknown;
}

export type NoteValidationResult =
  | {
      status: 'honeypot';
    }
  | {
      status: 'invalid';
      error: string;
    }
  | {
      status: 'valid';
      data: {
        author_name: string;
        author_role: VisitorNoteRole;
        message: string;
      };
    };

export const NOTE_AUTHOR_MIN_LEN = 2;
export const NOTE_AUTHOR_MAX_LEN = 32;
export const NOTE_MESSAGE_MIN_LEN = 4;
export const NOTE_MESSAGE_MAX_LEN = 180;
export const NOTE_RATE_LIMIT_MAX = 2;
export const NOTE_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

const ROLE_SET = new Set<string>(VISITOR_NOTE_ROLES);

// Blocks URLs, bare www links, and common spam domain TLDs
const URL_OR_DOMAIN_REGEX =
  /(?:https?:\/\/|ftp:\/\/|\bwww\.|\b[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:com|net|org|io|co|xyz|info|biz|ru|cn|tk|ml|ga|cf|gq|top|shop|online|site|link|click|gg|me|app|dev|ai|vercel\.app)\b)/i;

// Basic profanity & slur word-boundary guard (kept concise and clear)
const PROFANITY_REGEX =
  /\b(?:fuck(?:ing|ed|er|s)?|shit(?:ty|ting|s)?|bitch(?:es|ing)?|asshole(?:s)?|bastard(?:s)?|cunt(?:s)?|dickhead(?:s)?|motherfucker(?:s)?|nigg(?:a|er|as|ers)|faggot(?:s)?|retard(?:ed|s)?|kike(?:s)?|chink(?:s)?|whore(?:s)?|slut(?:s)?)\b/i;

export function normalizeSingleLine(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function isAllowedVisitorRole(value: unknown): value is VisitorNoteRole {
  return typeof value === 'string' && ROLE_SET.has(value.trim());
}

export function containsBlockedUrl(text: string): boolean {
  return URL_OR_DOMAIN_REGEX.test(text);
}

export function containsBlockedLanguage(text: string): boolean {
  return PROFANITY_REGEX.test(text);
}

export function isHoneypotTripped(website: unknown): boolean {
  return typeof website === 'string' && website.trim().length > 0;
}

/**
 * Validates and sanitizes a Workbench Notes submission payload.
 * Enforces honeypot detection, trimmed length bounds, role whitelisting,
 * URL/link rejection, and basic profanity filtering.
 */
export function validateNoteSubmission(
  input: NoteSubmissionInput,
): NoteValidationResult {
  if (isHoneypotTripped(input.website)) {
    return { status: 'honeypot' };
  }

  if (typeof input.author_name !== 'string') {
    return {
      status: 'invalid',
      error: 'Please enter your name or handle (2–32 characters).',
    };
  }
  const authorName = normalizeSingleLine(input.author_name);
  if (
    authorName.length < NOTE_AUTHOR_MIN_LEN ||
    authorName.length > NOTE_AUTHOR_MAX_LEN
  ) {
    return {
      status: 'invalid',
      error: `Name or handle must be between ${NOTE_AUTHOR_MIN_LEN} and ${NOTE_AUTHOR_MAX_LEN} characters.`,
    };
  }

  const rawRole =
    typeof input.author_role === 'string' && input.author_role.trim().length > 0
      ? input.author_role.trim()
      : 'Visitor';
  if (!isAllowedVisitorRole(rawRole)) {
    return {
      status: 'invalid',
      error: 'Please select one of the listed visitor roles.',
    };
  }

  if (typeof input.message !== 'string') {
    return {
      status: 'invalid',
      error: `Please enter a note (${NOTE_MESSAGE_MIN_LEN}–${NOTE_MESSAGE_MAX_LEN} characters).`,
    };
  }
  const message = normalizeSingleLine(input.message);
  if (
    message.length < NOTE_MESSAGE_MIN_LEN ||
    message.length > NOTE_MESSAGE_MAX_LEN
  ) {
    return {
      status: 'invalid',
      error: `Note must be between ${NOTE_MESSAGE_MIN_LEN} and ${NOTE_MESSAGE_MAX_LEN} characters.`,
    };
  }

  if (containsBlockedUrl(authorName) || containsBlockedUrl(message)) {
    return {
      status: 'invalid',
      error: 'Links and URLs are not allowed in Workbench Notes.',
    };
  }

  if (containsBlockedLanguage(authorName) || containsBlockedLanguage(message)) {
    return {
      status: 'invalid',
      error: 'Please keep Workbench Notes respectful and free of profanity.',
    };
  }

  return {
    status: 'valid',
    data: {
      author_name: authorName,
      author_role: rawRole,
      message,
    },
  };
}

/**
 * Formats an ISO timestamp into crisp editorial YYYY.MM.DD tabular notation.
 */
export function formatEditorialNoteDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '----.--.--';
  }
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}.${month}.${day}`;
}

/**
 * Formats the latest visitor note into a clean single-line CRT BIOS dispatch readout.
 */
export function formatLatestDispatchLine(
  note: Pick<PublicVisitorNote, 'author_name' | 'message'> | null | undefined,
  maxChars = 44,
): string | null {
  if (!note) return null;
  const author = normalizeSingleLine(note.author_name).toUpperCase().slice(0, 14);
  const body = normalizeSingleLine(note.message);
  if (!author || !body) return null;
  const combined = `${author}: "${body}"`;
  if (combined.length <= maxChars) return combined;
  return `${combined.slice(0, Math.max(8, maxChars - 1)).trimEnd()}…"`;
}

/**
 * Formats the pinned note count for the architectural pinboard telemetry strip:
 * e.g. 6 -> "06 PINNED", 18 -> "18 PINNED".
 */
export function formatPinboardCountTag(count: number): string {
  const safe = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  return `${String(safe).padStart(2, '0')} PINNED`;
}
