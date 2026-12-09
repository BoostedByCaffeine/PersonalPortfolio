export const VISIT_SESSION_STORAGE_KEY = 'av_portfolio_visit_logged';
export const WORKBENCH_ACTIVITY_EVENT = 'av:workbench-activity';
export const WORKBENCH_AUDIO_CUE_EVENT = 'av:workbench-audio-cue';
export const ODOMETER_MIN_DIGITS = 5;

export interface WorkbenchActivityDetail {
  playing: boolean;
  mobile: boolean;
}

export type WorkbenchAudioCue =
  | 'switch-click'
  | 'frost-click'
  | 'printer-feed'
  | 'paper-tear'
  | 'pin-snap';

export interface WorkbenchAudioCueDetail {
  cue: WorkbenchAudioCue;
}

/**
 * Dispatches a lightweight UI audio cue listened to by the 3D workbench's AudioSynth.
 * Strictly silent unless the user explicitly enabled workbench audio.
 */
export function dispatchWorkbenchAudioCue(cue: WorkbenchAudioCue): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<WorkbenchAudioCueDetail>(WORKBENCH_AUDIO_CUE_EVENT, {
      detail: { cue },
    }),
  );
}

const BOT_USER_AGENT_REGEX =
  /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|whatsapp|telegrambot|twitterbot|linkedinbot|discordbot|headlesschrome|lighthouse|pagespeed|pingdom|uptimerobot|curl|wget|python-requests|go-http-client|axios|node-fetch|postmanruntime/i;

export interface SessionStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * Lightweight crawler/bot User-Agent filter so automated scanners do not inflate visits.
 */
export function isLikelyBotUserAgent(userAgent: string | null | undefined): boolean {
  if (!userAgent) return false;
  return BOT_USER_AGENT_REGEX.test(userAgent);
}

/**
 * Determines whether the current browser session should POST a new visit increment
 * or simply GET the latest count (preventing reload inflation).
 */
export function shouldLogVisitForSession(
  storage: SessionStorageLike | null | undefined,
): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(VISIT_SESSION_STORAGE_KEY) !== '1';
  } catch {
    return false;
  }
}

export function markVisitLoggedForSession(
  storage: SessionStorageLike | null | undefined,
): void {
  if (!storage) return;
  try {
    storage.setItem(VISIT_SESSION_STORAGE_KEY, '1');
  } catch {
    // Ignore restricted storage environments cleanly
  }
}

/**
 * Formats a visit count into zero-padded 5-digit grouped editorial notation:
 * e.g. 418 -> "00,418", 12450 -> "12,450", null -> "—".
 */
export function formatEditorialVisitCount(
  visits: number | null | undefined,
): string {
  if (
    typeof visits !== 'number' ||
    !Number.isFinite(visits) ||
    visits < 0
  ) {
    return '—';
  }
  const whole = Math.floor(visits);
  const padded = String(whole).padStart(5, '0');
  return padded.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * Formats a visit count for the CRT BIOS terminal header:
 * e.g. 418 -> "SESSION #00418".
 */
export function formatBiosSessionTag(
  visits: number | null | undefined,
): string | null {
  if (
    typeof visits !== 'number' ||
    !Number.isFinite(visits) ||
    visits < 0
  ) {
    return null;
  }
  const padded = String(Math.floor(visits)).padStart(5, '0');
  return `SESSION #${padded}`;
}

/**
 * Formats a visit count for always-present CRT BIOS readout slots:
 * displays "SESSION #00000" until the live Supabase visit count resolves,
 * then replaces 00000 with the zero-padded live count (e.g. "SESSION #00418").
 */
export function formatBiosSessionReadout(
  visits: number | null | undefined,
): string {
  return formatBiosSessionTag(visits) ?? 'SESSION #00000';
}

/**
 * Formats a visit count into individual framed tabular digit tiles for the
 * mechanical Workbench HUD Split-Flap / Odometer counter.
 * - Loading: ['0', '0', '0', '0', '0']
 * - Offline/unconfigured: ['-', '-', '-', '-', '-']
 * - Loaded (e.g. 418): ['0', '0', '4', '1', '8']
 * - Overflow (>= 100,000): expands gracefully without truncation
 */
export function formatOdometerDigits(
  visits: number | null | undefined,
  options?: { loading?: boolean; minDigits?: number },
): string[] {
  const minDigits = Math.max(
    1,
    Math.floor(options?.minDigits ?? ODOMETER_MIN_DIGITS),
  );
  if (
    typeof visits !== 'number' ||
    !Number.isFinite(visits) ||
    visits < 0
  ) {
    const fill = options?.loading ? '0' : '-';
    return Array.from({ length: minDigits }, () => fill);
  }
  const raw = String(Math.floor(visits));
  const padded = raw.padStart(Math.max(minDigits, raw.length), '0');
  return padded.split('');
}
