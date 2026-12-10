'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { animate, motion, useInView } from 'motion/react';
import { ArrowUpRight, RotateCcw } from 'lucide-react';
import rawSnapshot from '../data/github-snapshot.json';
import {
  computeContributionStats,
  countMatchingLevel,
  formatContributionReadout,
  formatRelativeTime,
  getMonthColumnLabels,
  mergeGitHubActivity,
  parseContributionsApiPayload,
  readLiveGitHubCache,
  resolveLatestPush,
  sliceWeeksByRange,
  writeLiveGitHubCache,
  type ContributionDay,
  type ContributionLevel,
  type GitHubPublicEventSummary,
  type GitHubRepoSummary,
  type GitHubSnapshot,
  type HeatmapRange,
  type LiveGitHubOverlay,
} from '../lib/github';
import { useSafeReducedMotion } from '../lib/useSafeReducedMotion';
import CardSnowCap from './CardSnowCap';
import EditorialReveal, { EDITORIAL_EASE } from './EditorialReveal';

const SNAPSHOT = rawSnapshot as GitHubSnapshot;

const CELL_LEVEL_CLASSES: Record<ContributionLevel, string> = {
  0: 'bg-[#F4F4F5] dark:bg-[#161618]',
  1: 'bg-[#D4D4D8] dark:bg-[#27272A]',
  2: 'bg-[#A1A1AA] dark:bg-[#52525B]',
  3: 'bg-[#52525B] dark:bg-[#A1A1AA]',
  4: 'bg-[#09090B] dark:bg-[#FAFAFA]',
};

const LEVEL_LABELS: Record<ContributionLevel, string> = {
  0: 'No activity',
  1: 'Light activity',
  2: 'Moderate activity',
  3: 'High activity',
  4: 'Peak activity',
};

const WEEKDAY_ROWS: readonly { index: number; label: string }[] = [
  { index: 0, label: '' },
  { index: 1, label: 'Mon' },
  { index: 2, label: '' },
  { index: 3, label: 'Wed' },
  { index: 4, label: '' },
  { index: 5, label: 'Fri' },
  { index: 6, label: '' },
];

interface ActiveCellState {
  weekIndex: number;
  dayIndex: number;
  day: ContributionDay;
}

interface KineticNumberProps {
  value: number;
  isInView: boolean;
  prefersReducedMotion: boolean;
}

/**
 * Hydration-safe kinetic counter that animates smoothly on first viewport entry
 * and whenever the target value updates (timeframe toggle or live hydration).
 */
function KineticNumber({
  value,
  isInView,
  prefersReducedMotion,
}: KineticNumberProps) {
  const [displayed, setDisplayed] = useState(value);
  const previousRef = useRef<number>(value);
  const hasIntroAnimatedRef = useRef(false);

  useEffect(() => {
    if (prefersReducedMotion) {
      previousRef.current = value;
      const controls = animate(value, value, {
        duration: 0,
        onComplete: () => setDisplayed(value),
      });
      return () => controls.stop();
    }

    if (!isInView) return;

    const fromValue = !hasIntroAnimatedRef.current
      ? Math.max(0, Math.floor(value * 0.72))
      : previousRef.current;

    hasIntroAnimatedRef.current = true;
    previousRef.current = value;

    const controls = animate(fromValue, value, {
      duration: 0.48,
      ease: EDITORIAL_EASE,
      onUpdate: (latest) => setDisplayed(Math.round(latest)),
      onComplete: () => setDisplayed(value),
    });

    return () => controls.stop();
  }, [value, isInView, prefersReducedMotion]);

  return <span className="tabular-nums">{displayed.toLocaleString('en-US')}</span>;
}

interface GitHubUserResponse {
  name?: string | null;
  bio?: string | null;
  avatar_url?: string;
  public_repos?: number;
  followers?: number;
}

interface GitHubActivitySectionProps {
  embedded?: boolean;
  range?: HeatmapRange;
  onRangeChange?: (range: HeatmapRange) => void;
}

export default function GitHubActivitySection({
  embedded = false,
  range: controlledRange,
  onRangeChange,
}: GitHubActivitySectionProps = {}) {
  const prefersReducedMotion = useSafeReducedMotion();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const matrixScrollRef = useRef<HTMLDivElement | null>(null);
  const isScrubbingRef = useRef(false);
  const userScrolledMatrixRef = useRef(false);

  const isCardInView = useInView(cardRef, { once: true, amount: 0.2 });
  const isRevealed = prefersReducedMotion || isCardInView;

  // Profile & telemetry state initialized synchronously from static snapshot (Zero CLS)
  const [liveOverlay, setLiveOverlay] = useState<LiveGitHubOverlay | null>(null);
  const [clientNowMs, setClientNowMs] = useState<number | null>(null);
  const [avatarError, setAvatarError] = useState(false);

  // Interactive matrix state (controlled by WorkflowSection when embedded, standalone otherwise)
  const [internalRange, setInternalRange] = useState<HeatmapRange>(
    controlledRange ?? '12M',
  );
  const range = controlledRange ?? internalRange;
  const [activeLevelFilter, setActiveLevelFilter] =
    useState<ContributionLevel | null>(null);
  const [activeCell, setActiveCell] = useState<ActiveCellState | null>(null);
  const [pinnedCell, setPinnedCell] = useState<ActiveCellState | null>(null);
  const [showLeftFade, setShowLeftFade] = useState(false);

  // Layer 3: Live client hydration (profile, latest push across repos + events, and 12-month contribution matrix)
  // Uses stale-while-revalidate caching (2-minute TTL) and independent Promise.allSettled merging.
  useEffect(() => {
    const nowTimer = window.setTimeout(() => {
      setClientNowMs(Date.now());
    }, 0);

    const staleOrFresh = readLiveGitHubCache(Date.now(), { allowStale: true });
    let cacheTimer: number | undefined;
    if (staleOrFresh) {
      cacheTimer = window.setTimeout(() => {
        setLiveOverlay(staleOrFresh);
      }, 0);
    }

    let activeController: AbortController | null = null;
    let isMounted = true;

    async function hydrateLiveActivity(forceRefresh = false) {
      const now = Date.now();
      if (!forceRefresh && readLiveGitHubCache(now)) {
        return;
      }

      activeController?.abort();
      const controller = new AbortController();
      activeController = controller;
      const { signal } = controller;

      const username = encodeURIComponent(SNAPSHOT.username);
      const githubHeaders = { Accept: 'application/vnd.github+json' };

      const [userResult, reposResult, eventsResult, contribResult] =
        await Promise.allSettled([
          fetch(`https://api.github.com/users/${username}`, {
            signal,
            cache: 'no-store',
            headers: githubHeaders,
          }),
          fetch(
            `https://api.github.com/users/${username}/repos?type=all&sort=pushed&direction=desc&per_page=10`,
            {
              signal,
              cache: 'no-store',
              headers: githubHeaders,
            },
          ),
          fetch(
            `https://api.github.com/users/${username}/events/public?per_page=30`,
            {
              signal,
              cache: 'no-store',
              headers: githubHeaders,
            },
          ),
          fetch(
            `https://github-contributions-api.jogruber.de/v4/${username}?y=last`,
            {
              signal,
              cache: 'no-store',
              headers: { Accept: 'application/json' },
            },
          ),
        ]);

      if (signal.aborted || !isMounted) return;

      const priorOverlay = readLiveGitHubCache(Date.now(), {
        allowStale: true,
      });
      let hasAnyFreshPayload = false;

      let userJson: GitHubUserResponse | null = null;
      if (userResult.status === 'fulfilled' && userResult.value.ok) {
        try {
          userJson = (await userResult.value.json()) as GitHubUserResponse;
          hasAnyFreshPayload = true;
        } catch {
          userJson = null;
        }
      }

      let reposJson: GitHubRepoSummary[] | null = null;
      if (reposResult.status === 'fulfilled' && reposResult.value.ok) {
        try {
          const parsed = (await reposResult.value.json()) as unknown;
          if (Array.isArray(parsed)) {
            reposJson = parsed as GitHubRepoSummary[];
            hasAnyFreshPayload = true;
          }
        } catch {
          reposJson = null;
        }
      }

      let eventsJson: GitHubPublicEventSummary[] | null = null;
      if (eventsResult.status === 'fulfilled' && eventsResult.value.ok) {
        try {
          const parsed = (await eventsResult.value.json()) as unknown;
          if (Array.isArray(parsed)) {
            eventsJson = parsed as GitHubPublicEventSummary[];
            hasAnyFreshPayload = true;
          }
        } catch {
          eventsJson = null;
        }
      }

      let liveCalendar: {
        weeks: ContributionDay[][];
        totalContributions: number;
      } | null = null;
      if (contribResult.status === 'fulfilled' && contribResult.value.ok) {
        try {
          const parsed = (await contribResult.value.json()) as unknown;
          liveCalendar = parseContributionsApiPayload(parsed);
          if (liveCalendar) {
            hasAnyFreshPayload = true;
          }
        } catch {
          liveCalendar = null;
        }
      }

      if (signal.aborted || !isMounted || !hasAnyFreshPayload) return;

      const resolvedPush = resolveLatestPush({
        repos: reposJson,
        events: eventsJson,
        fallback: priorOverlay?.latestPush ?? SNAPSHOT.latestPush,
      });

      const rawUserName =
        typeof userJson?.name === 'string' && userJson.name.trim().length > 0
          ? userJson.name.trim()
          : undefined;
      const normalizedUserName =
        rawUserName === 'Anton' || rawUserName === 'Anton Valois'
          ? 'Dominique Anton E. Valois'
          : rawUserName;

      const normalizedBio =
        typeof userJson?.bio === 'string' &&
        userJson.bio.trim().length > 0 &&
        userJson.bio.trim().toLowerCase() !== 'student'
          ? userJson.bio.trim()
          : undefined;

      const nextOverlay: LiveGitHubOverlay = {
        name: normalizedUserName ?? priorOverlay?.name,
        bio: normalizedBio ?? priorOverlay?.bio,
        avatarUrl:
          typeof userJson?.avatar_url === 'string' &&
          userJson.avatar_url.startsWith('https://')
            ? userJson.avatar_url
            : priorOverlay?.avatarUrl,
        publicRepos:
          typeof userJson?.public_repos === 'number'
            ? userJson.public_repos
            : priorOverlay?.publicRepos,
        followers:
          typeof userJson?.followers === 'number'
            ? userJson.followers
            : priorOverlay?.followers,
        latestPush: resolvedPush,
        weeks: liveCalendar?.weeks ?? priorOverlay?.weeks,
        totalContributions:
          liveCalendar?.totalContributions ?? priorOverlay?.totalContributions,
        fetchedAt: Date.now(),
      };

      writeLiveGitHubCache(nextOverlay);
      setLiveOverlay(nextOverlay);
      setClientNowMs(Date.now());
    }

    void hydrateLiveActivity(false);

    // Keep relative push time fresh and revalidate when tab regains visibility after cache TTL
    const clockInterval = window.setInterval(() => {
      setClientNowMs(Date.now());
    }, 60_000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        setClientNowMs(Date.now());
        void hydrateLiveActivity(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isMounted = false;
      window.clearTimeout(nowTimer);
      if (cacheTimer !== undefined) {
        window.clearTimeout(cacheTimer);
      }
      window.clearInterval(clockInterval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      activeController?.abort();
    };
  }, []);

  // Merge static snapshot with live client overlay (profile, latest push, contributions, and streaks)
  const profile = useMemo(
    () => mergeGitHubActivity(SNAPSHOT, liveOverlay),
    [liveOverlay],
  );

  const visibleWeeks = useMemo(
    () => sliceWeeksByRange(profile.weeks, range),
    [profile.weeks, range],
  );

  const visibleStats = useMemo(
    () => computeContributionStats(visibleWeeks),
    [visibleWeeks],
  );

  const monthLabels = useMemo(
    () => getMonthColumnLabels(visibleWeeks),
    [visibleWeeks],
  );

  const levelSummary = useMemo(
    () =>
      activeLevelFilter !== null
        ? countMatchingLevel(visibleWeeks, activeLevelFilter)
        : null,
    [visibleWeeks, activeLevelFilter],
  );

  // Hydration-safe relative timestamp: anchored to snapshot.generatedAt on SSR, live Date on client
  const relativePushTime = useMemo(() => {
    if (!profile.latestPush?.pushedAt) return '';
    const refDate =
      clientNowMs !== null
        ? new Date(clientNowMs)
        : new Date(SNAPSHOT.generatedAt);
    return formatRelativeTime(profile.latestPush.pushedAt, refDate);
  }, [profile.latestPush, clientNowMs]);

  // Mobile ergonomics: auto-scroll heatmap container to rightmost (most recent) weeks on narrow viewports
  const updateFadeState = useCallback(() => {
    const el = matrixScrollRef.current;
    if (!el) return;
    const isScrollable = el.scrollWidth > el.clientWidth + 4;
    setShowLeftFade(isScrollable && el.scrollLeft > 8);
  }, []);

  useEffect(() => {
    const el = matrixScrollRef.current;
    if (!el) return;

    userScrolledMatrixRef.current = false;

    const scrollToLatest = () => {
      if (userScrolledMatrixRef.current) return;
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll > 24) {
        el.scrollTo({
          left: maxScroll,
          behavior: 'instant' as ScrollBehavior,
        });
      } else {
        el.scrollLeft = 0;
      }
      updateFadeState();
    };

    const raf1 = window.requestAnimationFrame(() => {
      scrollToLatest();
      window.requestAnimationFrame(scrollToLatest);
    });
    const fallbackTimer = window.setTimeout(scrollToLatest, 160);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        scrollToLatest();
      });
      observer.observe(el);
    }

    const markUserScrolled = () => {
      userScrolledMatrixRef.current = true;
    };

    el.addEventListener('pointerdown', markUserScrolled, { passive: true });
    el.addEventListener('wheel', markUserScrolled, { passive: true });
    el.addEventListener('touchstart', markUserScrolled, { passive: true });
    window.addEventListener('resize', updateFadeState, { passive: true });

    return () => {
      window.cancelAnimationFrame(raf1);
      window.clearTimeout(fallbackTimer);
      observer?.disconnect();
      el.removeEventListener('pointerdown', markUserScrolled);
      el.removeEventListener('wheel', markUserScrolled);
      el.removeEventListener('touchstart', markUserScrolled);
      window.removeEventListener('resize', updateFadeState);
    };
  }, [range, updateFadeState]);

  const displayedCell = activeCell ?? pinnedCell;

  const handleRangeChange = (nextRange: HeatmapRange) => {
    if (nextRange === range) return;
    setInternalRange(nextRange);
    onRangeChange?.(nextRange);
    setActiveCell(null);
    setPinnedCell(null);
  };

  const handleToggleLevelFilter = (level: ContributionLevel) => {
    setActiveLevelFilter((prev) => (prev === level ? null : level));
    setPinnedCell(null);
  };

  // Pointer/touch ruler scrub hit-testing across day cells
  const selectCellFromPoint = useCallback(
    (clientX: number, clientY: number, shouldPin: boolean) => {
      const target = document.elementFromPoint(
        clientX,
        clientY,
      ) as HTMLElement | null;
      const cellEl = target?.closest<HTMLElement>('[data-week-index]');
      if (!cellEl) return;

      const wIdx = Number(cellEl.dataset.weekIndex);
      const dIdx = Number(cellEl.dataset.dayIndex);
      const day = visibleWeeks[wIdx]?.[dIdx];
      if (!day) return;

      const nextState: ActiveCellState = {
        weekIndex: wIdx,
        dayIndex: dIdx,
        day,
      };
      setActiveCell(nextState);
      if (shouldPin) {
        setPinnedCell(nextState);
      }
    },
    [visibleWeeks],
  );

  const handleGridPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    isScrubbingRef.current = true;
    selectCellFromPoint(
      event.clientX,
      event.clientY,
      event.pointerType !== 'mouse',
    );
  };

  const handleGridPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!isScrubbingRef.current) return;
    selectCellFromPoint(
      event.clientX,
      event.clientY,
      event.pointerType !== 'mouse',
    );
  };

  const handleGridPointerEnd = () => {
    isScrubbingRef.current = false;
  };

  // Keyboard arrow navigation across the contribution matrix
  const handleCellKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    weekIndex: number,
    dayIndex: number,
  ) => {
    if (event.key === 'Escape') {
      setActiveLevelFilter(null);
      setPinnedCell(null);
      setActiveCell(null);
      return;
    }

    let nextWeek = weekIndex;
    let nextDay = dayIndex;

    if (event.key === 'ArrowRight') nextWeek += 1;
    else if (event.key === 'ArrowLeft') nextWeek -= 1;
    else if (event.key === 'ArrowDown') nextDay += 1;
    else if (event.key === 'ArrowUp') nextDay -= 1;
    else return;

    event.preventDefault();
    const clampedWeek = Math.max(0, Math.min(visibleWeeks.length - 1, nextWeek));
    const weekLen = visibleWeeks[clampedWeek]?.length ?? 1;
    const clampedDay = Math.max(0, Math.min(weekLen - 1, nextDay));

    const selector = `[data-week-index="${clampedWeek}"][data-day-index="${clampedDay}"]`;
    const nextButton =
      matrixScrollRef.current?.querySelector<HTMLButtonElement>(selector);
    if (nextButton) {
      nextButton.focus();
    }
  };

  const monthByWeekIndex = useMemo(() => {
    const map = new Map<number, string>();
    for (const item of monthLabels) {
      map.set(item.weekIndex, item.label);
    }
    return map;
  }, [monthLabels]);

  const commitsMetricCount =
    range === '12M'
      ? profile.totalContributions
      : visibleStats.totalContributions;
  const commitsMetricLabel = range === '12M' ? '12-Mo Commits' : '6-Mo Commits';
  const idlePeriodLabel = range === '12M' ? '12 months' : '6 months';

  const telemetryCard = (
    <EditorialReveal delay={0.04} yOffset={16}>
      <div
        ref={cardRef}
        data-testid="github-activity-card"
        className="group relative border border-[#E4E4E7] bg-white dark:border-[#27272A] dark:bg-[#111113]"
      >
        <CardSnowCap variant="ledger" />
            {/* BAND 1 — Live Profile Header + 3-Cell Metrics Strip */}
            <div className="grid grid-cols-1 border-b border-[#E4E4E7] dark:border-[#27272A] lg:grid-cols-12">
              {/* Left Column: Square Grayscale Avatar, Identity, Bio & Latest Push */}
              <div className="group/profile flex flex-col justify-between gap-4 px-6 py-5 sm:px-8 sm:py-6 lg:col-span-7">
                <div className="flex items-start gap-4">
                  <div className="h-11 w-11 shrink-0 overflow-hidden rounded-sm border border-[#E4E4E7] bg-[#F4F4F5] dark:border-[#27272A] dark:bg-[#161618]">
                    {!avatarError && profile.avatarUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={profile.avatarUrl}
                        alt={`${profile.name} (@${profile.username}) GitHub avatar`}
                        width={44}
                        height={44}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarError(true)}
                        className="h-11 w-11 object-cover grayscale transition-[filter] duration-200 group-hover/profile:grayscale-0"
                      />
                    ) : (
                      <div
                        aria-hidden="true"
                        className="flex h-full w-full items-center justify-center font-mono text-xs font-medium tracking-wider text-[#09090B] dark:text-[#FAFAFA]"
                      >
                        AV
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      <h3 className="text-sm font-medium text-[#09090B] dark:text-[#FAFAFA] sm:text-base">
                        {profile.name}
                      </h3>
                      <span className="font-mono text-xs text-[#71717A] dark:text-[#A1A1AA]">
                        @{profile.username}
                      </span>
                    </div>
                    {profile.bio && (
                      <p className="mt-1 truncate text-xs leading-relaxed text-[#52525B] dark:text-[#A1A1AA] sm:text-[13px]">
                        {profile.bio}
                      </p>
                    )}
                  </div>
                </div>

                {/* Compact Monospace Latest Push Status Line */}
                <div
                  data-testid="github-latest-push"
                  className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]"
                >
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#09090B] dark:bg-[#FAFAFA]"
                  />
                  <span>Latest push</span>
                  <span aria-hidden="true">·</span>
                  {profile.latestPush ? (
                    <>
                      <a
                        href={profile.latestPush.repoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-[#09090B] underline decoration-[#D4D4D8] underline-offset-4 transition-colors hover:decoration-[#09090B] dark:text-[#FAFAFA] dark:decoration-[#3F3F46] dark:hover:decoration-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                      >
                        {profile.latestPush.repoName}
                      </a>
                      {relativePushTime && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{relativePushTime}</span>
                        </>
                      )}
                    </>
                  ) : (
                    <span>Syncing public repositories</span>
                  )}
                </div>
              </div>

              {/* Right Column: Hairline-Divided 3-Cell Metrics Strip + View Profile Link */}
              <div className="flex flex-col justify-between border-t border-[#E4E4E7] dark:border-[#27272A] lg:col-span-5 lg:border-t-0 lg:border-l">
                <dl className="grid flex-1 grid-cols-3 divide-x divide-[#E4E4E7] dark:divide-[#27272A]">
                  <div className="flex flex-col justify-center px-4 py-4 sm:px-5">
                    <dt className="font-mono text-[10px] text-[#71717A] dark:text-[#A1A1AA]">
                      Public Repos
                    </dt>
                    <dd
                      data-testid="github-stat-repos"
                      className="mt-1 font-mono text-lg font-medium tracking-tight text-[#09090B] tabular-nums dark:text-[#FAFAFA] sm:text-xl"
                    >
                      <KineticNumber
                        value={profile.publicRepos}
                        isInView={isCardInView}
                        prefersReducedMotion={prefersReducedMotion}
                      />
                    </dd>
                  </div>

                  <div className="flex flex-col justify-center px-4 py-4 sm:px-5">
                    <dt className="font-mono text-[10px] text-[#71717A] dark:text-[#A1A1AA]">
                      {commitsMetricLabel}
                    </dt>
                    <dd
                      data-testid="github-stat-commits"
                      className="mt-1 font-mono text-lg font-medium tracking-tight text-[#09090B] tabular-nums dark:text-[#FAFAFA] sm:text-xl"
                    >
                      <KineticNumber
                        value={commitsMetricCount}
                        isInView={isCardInView}
                        prefersReducedMotion={prefersReducedMotion}
                      />
                    </dd>
                  </div>

                  <div className="flex flex-col justify-center px-4 py-4 sm:px-5">
                    <dt className="font-mono text-[10px] text-[#71717A] dark:text-[#A1A1AA]">
                      Peak Day
                    </dt>
                    <dd
                      data-testid="github-stat-peak"
                      className="mt-1 font-mono text-lg font-medium tracking-tight text-[#09090B] tabular-nums dark:text-[#FAFAFA] sm:text-xl"
                    >
                      <KineticNumber
                        value={visibleStats.peakDay.count}
                        isInView={isCardInView}
                        prefersReducedMotion={prefersReducedMotion}
                      />
                    </dd>
                  </div>
                </dl>

                <div className="flex items-center justify-between gap-4 border-t border-[#E4E4E7] bg-[#FAFAFA]/60 px-4 py-3 dark:border-[#27272A] dark:bg-[#161618]/40 sm:px-5">
                  <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                    <span data-testid="github-streak">
                      Streak {profile.currentStreak}d · Best{' '}
                      {profile.longestStreak}d
                    </span>
                  </div>

                  <a
                    href={profile.profileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group/link inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-mono text-[11px] font-medium text-[#09090B] transition-colors duration-150 hover:text-[#52525B] dark:text-[#FAFAFA] dark:hover:text-[#D4D4D8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                  >
                    <span>View Profile</span>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 transition-transform duration-150 group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5"
                      strokeWidth={1.5}
                    />
                  </a>
                </div>
              </div>
            </div>

            {/* BAND 2 — Pinned Single-Line Telemetry Readout Bar + 6M/12M Toggle + Interactive Legend */}
            <div className="flex flex-col gap-3 border-b border-[#E4E4E7] bg-[#FAFAFA]/75 px-6 py-3 dark:border-[#27272A] dark:bg-[#161618]/50 sm:flex-row sm:items-center sm:justify-between sm:px-8">
              {/* Pinned Monospace Telemetry Readout (Fixed single-line height, zero floating tooltip jitter) */}
              <div className="flex min-h-6 min-w-0 flex-1 items-center gap-2.5">
                <p
                  data-testid="github-telemetry-readout"
                  aria-live="polite"
                  className={`truncate font-mono text-[11px] tabular-nums transition-colors duration-150 sm:text-xs ${
                    displayedCell || activeLevelFilter !== null
                      ? 'font-medium text-[#09090B] dark:text-[#FAFAFA]'
                      : 'text-[#52525B] dark:text-[#A1A1AA]'
                  }`}
                >
                  {displayedCell ? (
                    formatContributionReadout(displayedCell.day)
                  ) : activeLevelFilter !== null && levelSummary ? (
                    <>
                      Level 0{activeLevelFilter} ({LEVEL_LABELS[activeLevelFilter]}
                      ) · {levelSummary.days}{' '}
                      {levelSummary.days === 1 ? 'day' : 'days'} ·{' '}
                      {levelSummary.contributions}{' '}
                      {levelSummary.contributions === 1
                        ? 'contribution'
                        : 'contributions'}
                    </>
                  ) : (
                    <>
                      <span className="sm:hidden">
                        {commitsMetricCount.toLocaleString('en-US')} commits (
                        {range}) · Peak: {visibleStats.peakDay.count}
                      </span>
                      <span className="hidden sm:inline">
                        {commitsMetricCount.toLocaleString('en-US')}{' '}
                        contributions in the last {idlePeriodLabel} · Peak:{' '}
                        {visibleStats.peakDay.count}
                        {visibleStats.peakDay.date
                          ? ` (${visibleStats.peakDay.date})`
                          : ''}
                      </span>
                    </>
                  )}
                </p>

                {(pinnedCell || activeLevelFilter !== null) && (
                  <button
                    type="button"
                    onClick={() => {
                      setPinnedCell(null);
                      setActiveCell(null);
                      setActiveLevelFilter(null);
                    }}
                    aria-label="Reset telemetry selection and filters"
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap font-mono text-[10px] text-[#71717A] transition-colors hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA]"
                  >
                    <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              {/* Right Controls: 6M/12M Segmented Range Toggle + Interactive 5-Level Monochrome Legend */}
              <div className="flex shrink-0 flex-wrap items-center gap-4">
                {/* 6M / 12M Timeframe Toggle */}
                <div
                  role="group"
                  aria-label="Contribution timeframe"
                  className="inline-flex items-center rounded-sm border border-[#E4E4E7] bg-white p-0.5 dark:border-[#27272A] dark:bg-[#111113]"
                >
                  {(['6M', '12M'] as const).map((option) => {
                    const isSelected = range === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => handleRangeChange(option)}
                        aria-pressed={isSelected}
                        data-testid={`github-range-${option.toLowerCase()}`}
                        className={`cursor-pointer whitespace-nowrap rounded-[1px] px-2 py-0.5 font-mono text-[10px] font-medium tabular-nums transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
                          isSelected
                            ? 'bg-[#09090B] text-white dark:bg-[#FAFAFA] dark:text-[#09090B]'
                            : 'text-[#71717A] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]'
                        }`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>

                {/* Interactive 5-Level Monochrome Intensity Filter Legend */}
                <div
                  role="group"
                  aria-label="Filter contribution intensity level"
                  className="flex items-center gap-1.5 font-mono text-[10px] text-[#71717A] dark:text-[#A1A1AA]"
                >
                  <span>Less</span>
                  <div className="flex items-center gap-1">
                    {([0, 1, 2, 3, 4] as const).map((level) => {
                      const isFilterActive = activeLevelFilter === level;
                      return (
                        <button
                          key={level}
                          type="button"
                          onClick={() => handleToggleLevelFilter(level)}
                          aria-pressed={isFilterActive}
                          aria-label={`Filter level ${level}: ${LEVEL_LABELS[level]}`}
                          title={`Filter level ${level}: ${LEVEL_LABELS[level]}`}
                          data-testid={`github-legend-level-${level}`}
                          className={`h-[10px] w-[10px] cursor-pointer rounded-[1px] border border-[#E4E4E7]/80 transition-transform duration-150 hover:scale-110 dark:border-[#27272A]/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-[#FAFAFA] ${
                            CELL_LEVEL_CLASSES[level]
                          } ${
                            isFilterActive
                              ? 'ring-1 ring-[#09090B] ring-offset-1 ring-offset-white dark:ring-[#FAFAFA] dark:ring-offset-[#111113]'
                              : activeLevelFilter !== null
                                ? 'opacity-40'
                                : ''
                          }`}
                        />
                      );
                    })}
                  </div>
                  <span>More</span>
                </div>
              </div>
            </div>

            {/* BAND 3 — Interactive 52×7 / 26×7 Monochrome Contribution Matrix */}
            <div className="px-6 py-5 sm:px-8 sm:py-6">
              <div className="relative">
                {/* Subtle left-edge scroll cue on mobile when scrolled right to latest weeks */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-y-0 left-0 z-20 w-7 bg-gradient-to-r from-white via-white/75 to-transparent transition-opacity duration-200 dark:from-[#111113] dark:via-[#111113]/75 sm:hidden ${
                    showLeftFade ? 'opacity-100' : 'opacity-0'
                  }`}
                />

                <div
                  ref={matrixScrollRef}
                  data-testid="github-matrix-scroll"
                  onScroll={updateFadeState}
                  onMouseLeave={() => {
                    isScrubbingRef.current = false;
                    setActiveCell(null);
                  }}
                  className="overflow-x-auto pb-1"
                >
                  <div
                    role="grid"
                    aria-label={`GitHub contribution heatmap for @${profile.username}`}
                    onPointerDown={handleGridPointerDown}
                    onPointerMove={handleGridPointerMove}
                    onPointerUp={handleGridPointerEnd}
                    onPointerCancel={handleGridPointerEnd}
                    className={`flex min-w-max select-none items-start gap-2.5 ${
                      range === '12M' ? 'lg:w-full lg:min-w-0' : ''
                    }`}
                  >
                    {/* Left Weekday Axis (Mon / Wed / Fri) with active crosshair highlight */}
                    <div
                      aria-hidden="true"
                      className="flex shrink-0 flex-col pt-5"
                    >
                      <div className="flex flex-col gap-[3px] sm:gap-[4px]">
                        {WEEKDAY_ROWS.map((row) => {
                          const isRowHighlighted =
                            displayedCell?.dayIndex === row.index;
                          return (
                            <span
                              key={row.index}
                              className={`flex h-[11px] items-center font-mono text-[10px] leading-none transition-colors duration-100 sm:h-[13px] ${
                                isRowHighlighted
                                  ? 'font-medium text-[#09090B] dark:text-[#FAFAFA]'
                                  : 'text-[#71717A] dark:text-[#71717A]'
                              }`}
                            >
                              {row.label}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    {/* Week Columns with Month Header Labels & Opacity-Only Left-to-Right Reveal */}
                    <div
                      className={`flex ${
                        range === '6M'
                          ? 'gap-[5px] sm:gap-[7px]'
                          : 'gap-[3px] sm:gap-[4px] lg:flex-1 lg:justify-between lg:gap-0'
                      }`}
                    >
                      {visibleWeeks.map((week, weekIndex) => {
                        const monthLabel = monthByWeekIndex.get(weekIndex);
                        const isColumnHighlighted =
                          displayedCell?.weekIndex === weekIndex;
                        const weekKey = week[0]?.date ?? `week-${weekIndex}`;

                        return (
                          <motion.div
                            key={`${range}-${weekKey}`}
                            initial={
                              prefersReducedMotion ? false : { opacity: 0 }
                            }
                            animate={{ opacity: isRevealed ? 1 : 0 }}
                            transition={{
                              duration: prefersReducedMotion ? 0 : 0.25,
                              delay: prefersReducedMotion
                                ? 0
                                : weekIndex * 0.007,
                              ease: EDITORIAL_EASE,
                            }}
                            className="flex flex-col"
                          >
                            {/* Top Month Label + Active Column Ruler Tick */}
                            <div className="relative mb-1.5 h-3.5">
                              {monthLabel && (
                                <span
                                  aria-hidden="true"
                                  className={`absolute bottom-0 whitespace-nowrap font-mono text-[10px] leading-none text-[#71717A] dark:text-[#A1A1AA] ${
                                    weekIndex >= visibleWeeks.length - 2
                                      ? 'right-0'
                                      : 'left-0'
                                  }`}
                                >
                                  {monthLabel}
                                </span>
                              )}
                              {isColumnHighlighted && (
                                <span
                                  aria-hidden="true"
                                  className="absolute right-0 bottom-0 left-0 h-[1.5px] bg-[#09090B] dark:bg-[#FAFAFA]"
                                />
                              )}
                            </div>

                            {/* 7 Day Cells in the Week Column */}
                            <div
                              role="row"
                              className={`flex flex-col gap-[3px] rounded-[2px] transition-colors duration-100 sm:gap-[4px] ${
                                isColumnHighlighted
                                  ? 'bg-[#F4F4F5]/90 dark:bg-[#1E1E22]/90'
                                  : ''
                              }`}
                            >
                              {week.map((day, dayIndex) => {
                                const isActiveCell =
                                  displayedCell?.weekIndex === weekIndex &&
                                  displayedCell?.dayIndex === dayIndex;
                                const isDimmedByFilter =
                                  activeLevelFilter !== null &&
                                  day.level !== activeLevelFilter;

                                return (
                                  <button
                                    key={day.date}
                                    type="button"
                                    role="gridcell"
                                    data-week-index={weekIndex}
                                    data-day-index={dayIndex}
                                    data-level={day.level}
                                    data-date={day.date}
                                    aria-label={formatContributionReadout(day)}
                                    onMouseEnter={() =>
                                      setActiveCell({
                                        weekIndex,
                                        dayIndex,
                                        day,
                                      })
                                    }
                                    onFocus={() =>
                                      setActiveCell({
                                        weekIndex,
                                        dayIndex,
                                        day,
                                      })
                                    }
                                    onBlur={() => setActiveCell(null)}
                                    onClick={() => {
                                      const nextState: ActiveCellState = {
                                        weekIndex,
                                        dayIndex,
                                        day,
                                      };
                                      setPinnedCell((prev) =>
                                        prev?.day.date === day.date
                                          ? null
                                          : nextState,
                                      );
                                      setActiveCell(nextState);
                                    }}
                                    onKeyDown={(e) =>
                                      handleCellKeyDown(e, weekIndex, dayIndex)
                                    }
                                    className={`relative block cursor-pointer rounded-[1px] transition-[opacity,transform] duration-100 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#09090B] focus-visible:ring-offset-1 focus-visible:ring-offset-white dark:focus-visible:ring-[#FAFAFA] dark:focus-visible:ring-offset-[#111113] ${
                                      range === '6M'
                                        ? 'h-[12px] w-[12px] sm:h-[14px] sm:w-[14px]'
                                        : 'h-[11px] w-[11px] sm:h-[13px] sm:w-[13px]'
                                    } ${CELL_LEVEL_CLASSES[day.level]} ${
                                      isActiveCell
                                        ? 'z-10 ring-1 ring-[#09090B] ring-offset-1 ring-offset-white dark:ring-[#FAFAFA] dark:ring-offset-[#111113]'
                                        : ''
                                    } ${
                                      isDimmedByFilter
                                        ? 'opacity-15'
                                        : 'opacity-100'
                                    }`}
                                  />
                                );
                              })}
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Quiet Architectural Footnote */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E4E7]/70 pt-3 font-mono text-[10px] text-[#71717A] dark:border-[#27272A]/70 dark:text-[#71717A]">
                <span>
                  Hover, scrub, or use arrow keys to inspect daily commit volume
                </span>
                <span className="tabular-nums">
                  {visibleWeeks.length} weeks · Monochrome commit log
                </span>
              </div>
            </div>
          </div>
        </EditorialReveal>
  );

  if (embedded) {
    return telemetryCard;
  }

  return (
    <section
      id="activity"
      aria-labelledby="github-activity-heading"
      className="w-full bg-[#FAFAFA] transition-colors duration-200 dark:bg-[#09090B]"
    >
      <EditorialReveal variant="hairline" />

      <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24 lg:px-8 lg:py-28">
        <div className="mb-12">
          <div className="flex flex-col gap-2 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-xs tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                02.
              </span>
              <EditorialReveal variant="line">
                <h2
                  id="github-activity-heading"
                  className="font-serif text-2xl font-medium tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA] sm:text-3xl"
                >
                  GitHub Activity
                </h2>
              </EditorialReveal>
            </div>
            <EditorialReveal delay={0.08} yOffset={10}>
              <p className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
                Open source cadence &amp; live repository activity
              </p>
            </EditorialReveal>
          </div>
          <EditorialReveal variant="hairline" />
        </div>

        {telemetryCard}
      </div>
    </section>
  );
}
