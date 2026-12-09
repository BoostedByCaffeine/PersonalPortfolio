export const VISIT_SESSION_STORAGE_KEY = 'av_portfolio_visit_logged';
export const WORKBENCH_ACTIVITY_EVENT = 'av:workbench-activity';

export interface WorkbenchActivityDetail {
  playing: boolean;
  mobile: boolean;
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
