export type ContributionLevel = 0 | 1 | 2 | 3 | 4;

export interface ContributionDay {
  date: string;
  count: number;
  level: ContributionLevel;
}

export interface LatestPushInfo {
  repoName: string;
  repoUrl: string;
  pushedAt: string;
}

export interface PeakDayInfo {
  date: string;
  count: number;
}

export interface GitHubSnapshot {
  username: string;
  name: string;
  bio: string;
  avatarUrl: string;
  profileUrl: string;
  publicRepos: number;
  followers: number;
  latestPush: LatestPushInfo | null;
  totalContributions: number;
  peakDay: PeakDayInfo;
  currentStreak: number;
  longestStreak: number;
  weeks: ContributionDay[][];
  generatedAt: string;
}

export interface LiveGitHubOverlay {
  name?: string;
  bio?: string;
  avatarUrl?: string;
  publicRepos?: number;
  followers?: number;
  latestPush?: LatestPushInfo | null;
  weeks?: ContributionDay[][];
  totalContributions?: number;
  fetchedAt: number;
}

export interface GitHubRepoSummary {
  name?: string;
  full_name?: string;
  html_url?: string;
  pushed_at?: string | null;
  private?: boolean;
}

export interface GitHubPublicEventSummary {
  type?: string;
  created_at?: string;
  repo?: {
    name?: string;
  };
}

export interface ResolvedGitHubActivity {
  username: string;
  name: string;
  bio: string;
  avatarUrl: string;
  profileUrl: string;
  publicRepos: number;
  followers: number;
  latestPush: LatestPushInfo | null;
  weeks: ContributionDay[][];
  totalContributions: number;
  peakDay: PeakDayInfo;
  currentStreak: number;
  longestStreak: number;
}

export type HeatmapRange = '12M' | '6M';

export interface ContributionStats {
  totalContributions: number;
  peakDay: PeakDayInfo;
  currentStreak: number;
  longestStreak: number;
}

export interface MonthColumnLabel {
  weekIndex: number;
  label: string;
}

export const GITHUB_LIVE_CACHE_KEY = 'portfolio:gh:live:v2';
export const GITHUB_LIVE_CACHE_TTL_MS = 2 * 60 * 1000;

const MONTH_ABBR = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

/**
 * Maps GitHub GraphQL ContributionLevel enums to a strict 0–4 monochrome ramp index.
 */
export function mapGitHubLevel(level: string): ContributionLevel {
  switch (level) {
    case 'FIRST_QUARTILE':
      return 1;
    case 'SECOND_QUARTILE':
      return 2;
    case 'THIRD_QUARTILE':
      return 3;
    case 'FOURTH_QUARTILE':
      return 4;
    case 'NONE':
    default:
      return 0;
  }
}

/**
 * Computes total contributions, peak day, current streak, and longest streak
 * from a 2D array of weeks (each week containing up to 7 days).
 */
export function computeContributionStats(
  weeks: readonly (readonly ContributionDay[])[],
): ContributionStats {
  const days = weeks
    .flat()
    .filter((d) => Boolean(d && d.date))
    .sort((a, b) => a.date.localeCompare(b.date));

  if (days.length === 0) {
    return {
      totalContributions: 0,
      peakDay: { date: '', count: 0 },
      currentStreak: 0,
      longestStreak: 0,
    };
  }

  let totalContributions = 0;
  let peakDay: PeakDayInfo = { date: days[days.length - 1].date, count: 0 };
  let longestStreak = 0;
  let runningStreak = 0;

  for (const day of days) {
    const count = Math.max(0, Math.floor(day.count || 0));
    totalContributions += count;

    if (count > peakDay.count || (count === peakDay.count && count > 0)) {
      peakDay = { date: day.date, count };
    }

    if (count > 0) {
      runningStreak += 1;
      if (runningStreak > longestStreak) {
        longestStreak = runningStreak;
      }
    } else {
      runningStreak = 0;
    }
  }

  // Current streak: count backwards from the most recent day.
  // If today (last day) has 0 contributions so far, allow yesterday to anchor an active streak.
  let currentStreak = 0;
  let cursor = days.length - 1;
  if (cursor >= 0 && days[cursor].count === 0) {
    cursor -= 1;
  }
  while (cursor >= 0 && days[cursor].count > 0) {
    currentStreak += 1;
    cursor -= 1;
  }

  return {
    totalContributions,
    peakDay,
    currentStreak,
    longestStreak,
  };
}

/**
 * Formats an ISO timestamp into concise monospace relative elapsed time.
 */
export function formatRelativeTime(isoDate: string, now: Date = new Date()): string {
  const targetMs = Date.parse(isoDate);
  if (Number.isNaN(targetMs)) return '';

  const diffSeconds = Math.floor((now.getTime() - targetMs) / 1000);
  if (diffSeconds < 60) return 'Just now';

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  const diffWeeks = Math.floor(diffDays / 7);
  if (diffDays < 35) return `${diffWeeks}w ago`;

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths}mo ago`;

  const diffYears = Math.floor(diffDays / 365);
  return `${diffYears}y ago`;
}

/**
 * Formats a single day's pinned telemetry readout with zero-padded count and singular/plural noun.
 * Example: "2026-11-18 · 07 contributions", "2026-11-19 · 01 contribution".
 */
export function formatContributionReadout(day: ContributionDay): string {
  const safeCount = Math.max(0, Math.floor(day.count || 0));
  const padded = String(safeCount).padStart(2, '0');
  const noun = safeCount === 1 ? 'contribution' : 'contributions';
  return `${day.date} · ${padded} ${noun}`;
}

/**
 * Slices a 52-week contribution calendar to either the trailing 26 weeks (6M) or full 12M window.
 */
export function sliceWeeksByRange(
  weeks: readonly (readonly ContributionDay[])[],
  range: HeatmapRange,
): ContributionDay[][] {
  if (range === '6M') {
    const start = Math.max(0, weeks.length - 26);
    return weeks.slice(start).map((week) => [...week]);
  }
  return weeks.map((week) => [...week]);
}

/**
 * Computes non-overlapping month column headers aligned to the first week a month appears.
 */
export function getMonthColumnLabels(
  weeks: readonly (readonly ContributionDay[])[],
): MonthColumnLabel[] {
  const labels: MonthColumnLabel[] = [];
  let lastMonth = -1;
  let lastLabelWeek = -4;

  weeks.forEach((week, weekIndex) => {
    const anchorDay = week.find((d) => Boolean(d?.date));
    if (!anchorDay) return;

    const parts = anchorDay.date.split('-');
    if (parts.length < 2) return;
    const monthIndex = Number(parts[1]) - 1;
    if (monthIndex < 0 || monthIndex > 11) return;

    if (monthIndex !== lastMonth && weekIndex - lastLabelWeek >= 3) {
      labels.push({
        weekIndex,
        label: MONTH_ABBR[monthIndex],
      });
      lastMonth = monthIndex;
      lastLabelWeek = weekIndex;
    } else if (monthIndex !== lastMonth) {
      lastMonth = monthIndex;
    }
  });

  return labels;
}

/**
 * Counts how many days and total contributions match a selected intensity level within the visible window.
 */
export function countMatchingLevel(
  weeks: readonly (readonly ContributionDay[])[],
  level: ContributionLevel,
): { days: number; contributions: number } {
  let days = 0;
  let contributions = 0;

  for (const week of weeks) {
    for (const day of week) {
      if (day.level === level) {
        days += 1;
        contributions += Math.max(0, day.count);
      }
    }
  }

  return { days, contributions };
}

/**
 * Strips the "owner/" prefix from GitHub API repo names (e.g. "BoostedByCaffeine/Klasik3D" -> "Klasik3D").
 */
export function stripRepoOwnerPrefix(fullName: string): string {
  const trimmed = fullName.trim();
  const slashIndex = trimmed.lastIndexOf('/');
  return slashIndex >= 0 ? trimmed.slice(slashIndex + 1) : trimmed;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function clampContributionLevel(level: unknown): ContributionLevel {
  const num = Number(level);
  if (num === 1 || num === 2 || num === 3 || num === 4) {
    return num;
  }
  return 0;
}

/**
 * Groups a flat list of contribution days into Sunday-anchored week columns (0 = Sun .. 6 = Sat).
 * Deduplicates dates, sorts chronologically, and keeps up to 53 trailing weeks.
 */
export function groupContributionDaysIntoWeeks(
  days: readonly ContributionDay[],
): ContributionDay[][] {
  const byDate = new Map<string, ContributionDay>();
  for (const day of days) {
    if (!day || typeof day.date !== 'string' || !ISO_DATE_RE.test(day.date)) {
      continue;
    }
    const count = Math.max(0, Math.floor(Number(day.count) || 0));
    const level = clampContributionLevel(day.level);
    byDate.set(day.date, { date: day.date, count, level });
  }

  const sorted = Array.from(byDate.values()).sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  if (sorted.length === 0) return [];

  // If the dataset starts mid-week and has more than 365 days, align cleanly to the first Sunday
  let startIndex = 0;
  if (sorted.length > 365) {
    const firstSunday = sorted.findIndex(
      (d) => new Date(`${d.date}T00:00:00Z`).getUTCDay() === 0,
    );
    if (firstSunday > 0 && firstSunday < 7) {
      startIndex = firstSunday;
    }
  }

  const weeks: ContributionDay[][] = [];
  let currentWeek: ContributionDay[] = [];

  for (let i = startIndex; i < sorted.length; i += 1) {
    const day = sorted[i];
    const dow = new Date(`${day.date}T00:00:00Z`).getUTCDay();
    if (dow === 0 && currentWeek.length > 0) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
    currentWeek.push(day);
  }

  if (currentWeek.length > 0) {
    weeks.push(currentWeek);
  }

  return weeks.length > 53 ? weeks.slice(-53) : weeks;
}

/**
 * Parses the live CORS-enabled GitHub contributions JSON payload (y=last)
 * into Sunday-anchored weeks and reconciled 12-month contribution totals.
 */
export function parseContributionsApiPayload(
  payload: unknown,
): { weeks: ContributionDay[][]; totalContributions: number } | null {
  if (!payload || typeof payload !== 'object') return null;
  const record = payload as {
    total?: { lastYear?: unknown };
    contributions?: unknown;
  };
  if (!Array.isArray(record.contributions) || record.contributions.length === 0) {
    return null;
  }

  const days: ContributionDay[] = [];
  for (const item of record.contributions) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as { date?: unknown; count?: unknown; level?: unknown };
    if (typeof entry.date !== 'string' || !ISO_DATE_RE.test(entry.date)) {
      continue;
    }
    days.push({
      date: entry.date,
      count: Math.max(0, Math.floor(Number(entry.count) || 0)),
      level: clampContributionLevel(entry.level),
    });
  }

  const weeks = groupContributionDaysIntoWeeks(days);
  if (weeks.length === 0) return null;

  const computed = computeContributionStats(weeks);
  const reportedTotal = Number(record.total?.lastYear);
  const totalContributions =
    Number.isFinite(reportedTotal) && reportedTotal >= computed.totalContributions
      ? Math.floor(reportedTotal)
      : computed.totalContributions;

  return { weeks, totalContributions };
}

/**
 * Resolves the strictly most recent public repository push across GitHub's /repos,
 * /events/public (scanning all PushEvents rather than assuming sorted order), and fallback snapshot.
 */
export function resolveLatestPush(sources: {
  repos?: readonly GitHubRepoSummary[] | null;
  events?: readonly GitHubPublicEventSummary[] | null;
  fallback?: LatestPushInfo | null;
}): LatestPushInfo | null {
  let best: LatestPushInfo | null = null;
  let bestMs = -Infinity;

  const consider = (candidate: LatestPushInfo | null | undefined) => {
    if (!candidate?.repoName || !candidate.pushedAt) return;
    const ms = Date.parse(candidate.pushedAt);
    if (Number.isNaN(ms)) return;
    if (ms > bestMs) {
      bestMs = ms;
      best = candidate;
    }
  };

  consider(sources.fallback);

  if (Array.isArray(sources.repos)) {
    for (const repo of sources.repos) {
      if (!repo || repo.private || !repo.pushed_at) continue;
      const fullName = repo.full_name || repo.name;
      if (!fullName) continue;
      const repoName = stripRepoOwnerPrefix(fullName);
      const repoUrl =
        typeof repo.html_url === 'string' && repo.html_url.startsWith('https://')
          ? repo.html_url
          : `https://github.com/${fullName}`;
      consider({
        repoName,
        repoUrl,
        pushedAt: repo.pushed_at,
      });
    }
  }

  if (Array.isArray(sources.events)) {
    for (const ev of sources.events) {
      if (ev?.type !== 'PushEvent' || !ev.repo?.name || !ev.created_at) continue;
      const fullName = ev.repo.name.trim();
      if (!fullName) continue;
      consider({
        repoName: stripRepoOwnerPrefix(fullName),
        repoUrl: `https://github.com/${fullName}`,
        pushedAt: ev.created_at,
      });
    }
  }

  return best;
}

function getLatestDateInWeeks(
  weeks: readonly (readonly ContributionDay[])[] | undefined,
): string {
  if (!weeks || weeks.length === 0) return '';
  for (let w = weeks.length - 1; w >= 0; w -= 1) {
    const week = weeks[w];
    for (let d = week.length - 1; d >= 0; d -= 1) {
      if (week[d]?.date) return week[d].date;
    }
  }
  return '';
}

/**
 * Merges the static build-time snapshot with any live client overlay, keeping profile,
 * latest push, contribution matrix, commit totals, peak day, and streaks in lockstep.
 */
export function mergeGitHubActivity(
  snapshot: GitHubSnapshot,
  overlay: LiveGitHubOverlay | null,
): ResolvedGitHubActivity {
  const rawName = overlay?.name ?? snapshot.name;
  const resolvedName =
    rawName === 'Anton Valois' || rawName === 'Anton'
      ? 'Dominique Anton E. Valois'
      : rawName;

  const rawBio = overlay?.bio ?? snapshot.bio;
  const resolvedBio =
    !rawBio || rawBio.trim().toLowerCase() === 'student'
      ? 'BSIT Student · CBSUA–Sipocot · Full-stack web & 3D web builds'
      : rawBio;

  const mergedLatestPush = resolveLatestPush({
    fallback: snapshot.latestPush,
    repos: overlay?.latestPush
      ? [
          {
            name: overlay.latestPush.repoName,
            html_url: overlay.latestPush.repoUrl,
            pushed_at: overlay.latestPush.pushedAt,
          },
        ]
      : null,
  });

  // Only adopt overlay weeks when they are at least as recent as the static snapshot
  const snapshotLastDate = getLatestDateInWeeks(snapshot.weeks);
  const overlayLastDate = getLatestDateInWeeks(overlay?.weeks);
  const useOverlayWeeks = Boolean(
    overlay?.weeks &&
      overlay.weeks.length > 0 &&
      (!snapshotLastDate || overlayLastDate >= snapshotLastDate),
  );

  const weeks = useOverlayWeeks
    ? (overlay!.weeks as ContributionDay[][])
    : snapshot.weeks;
  const stats = computeContributionStats(weeks);

  const totalContributions = useOverlayWeeks
    ? Math.max(
        stats.totalContributions,
        typeof overlay?.totalContributions === 'number'
          ? overlay.totalContributions
          : 0,
      )
    : Math.max(snapshot.totalContributions, stats.totalContributions);

  return {
    username: snapshot.username,
    name: resolvedName,
    bio: resolvedBio,
    avatarUrl: overlay?.avatarUrl ?? snapshot.avatarUrl,
    profileUrl: snapshot.profileUrl,
    publicRepos: overlay?.publicRepos ?? snapshot.publicRepos,
    followers: overlay?.followers ?? snapshot.followers,
    latestPush: mergedLatestPush,
    weeks,
    totalContributions,
    peakDay: stats.peakDay,
    currentStreak: stats.currentStreak,
    longestStreak: stats.longestStreak,
  };
}

/**
 * Reads the cached live GitHub overlay from sessionStorage if present and within TTL
 * (or returns stale data when allowStale=true for instant stale-while-revalidate rendering).
 * Safely guarded for SSR and privacy-restricted browsers.
 */
export function readLiveGitHubCache(
  nowMs: number = Date.now(),
  options?: { allowStale?: boolean },
): LiveGitHubOverlay | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(GITHUB_LIVE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LiveGitHubOverlay>;
    if (typeof parsed.fetchedAt !== 'number') return null;
    if (
      !options?.allowStale &&
      nowMs - parsed.fetchedAt > GITHUB_LIVE_CACHE_TTL_MS
    ) {
      return null;
    }
    return parsed as LiveGitHubOverlay;
  } catch {
    return null;
  }
}

/**
 * Writes the live GitHub overlay to sessionStorage with fail-safe error handling.
 */
export function writeLiveGitHubCache(overlay: LiveGitHubOverlay): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      GITHUB_LIVE_CACHE_KEY,
      JSON.stringify(overlay),
    );
  } catch {
    // Ignore storage quota or privacy-mode errors silently
  }
}
