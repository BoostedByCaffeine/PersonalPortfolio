import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeContributionStats,
  countMatchingLevel,
  formatContributionReadout,
  formatRelativeTime,
  getMonthColumnLabels,
  GITHUB_LIVE_CACHE_KEY,
  GITHUB_LIVE_CACHE_TTL_MS,
  groupContributionDaysIntoWeeks,
  mapGitHubLevel,
  mergeGitHubActivity,
  parseContributionsApiPayload,
  readLiveGitHubCache,
  resolveLatestPush,
  sliceWeeksByRange,
  stripRepoOwnerPrefix,
  writeLiveGitHubCache,
  type ContributionDay,
  type GitHubSnapshot,
} from './github';

test('mapGitHubLevel maps GraphQL enum values to strict 0-4 scale and defaults unknown inputs to 0', () => {
  assert.equal(mapGitHubLevel('NONE'), 0);
  assert.equal(mapGitHubLevel('FIRST_QUARTILE'), 1);
  assert.equal(mapGitHubLevel('SECOND_QUARTILE'), 2);
  assert.equal(mapGitHubLevel('THIRD_QUARTILE'), 3);
  assert.equal(mapGitHubLevel('FOURTH_QUARTILE'), 4);
  assert.equal(mapGitHubLevel('UNKNOWN'), 0);
  assert.equal(mapGitHubLevel(''), 0);
});

test('computeContributionStats calculates totals, peak day, current streak, and longest streak accurately', () => {
  const weeks: ContributionDay[][] = [
    [
      { date: '2026-11-01', count: 2, level: 1 },
      { date: '2026-11-02', count: 5, level: 2 },
      { date: '2026-11-03', count: 9, level: 4 },
      { date: '2026-11-04', count: 1, level: 1 },
      { date: '2026-11-05', count: 0, level: 0 },
      { date: '2026-11-06', count: 3, level: 2 },
      { date: '2026-11-07', count: 4, level: 2 },
    ],
    [
      { date: '2026-11-08', count: 0, level: 0 }, // Today has 0 so far, yesterday had 4
    ],
  ];

  const stats = computeContributionStats(weeks);
  assert.equal(stats.totalContributions, 24);
  assert.deepEqual(stats.peakDay, { date: '2026-11-03', count: 9 });
  assert.equal(stats.longestStreak, 4);
  assert.equal(stats.currentStreak, 2);

  // Empty calendar edge case
  const empty = computeContributionStats([]);
  assert.equal(empty.totalContributions, 0);
  assert.deepEqual(empty.peakDay, { date: '', count: 0 });
  assert.equal(empty.currentStreak, 0);
  assert.equal(empty.longestStreak, 0);
});

test('formatRelativeTime formats seconds, minutes, hours, days, weeks, and months cleanly', () => {
  const now = new Date('2026-12-06T12:00:00Z');
  assert.equal(formatRelativeTime('2026-12-06T11:59:30Z', now), 'Just now');
  assert.equal(formatRelativeTime('2026-12-06T11:35:00Z', now), '25m ago');
  assert.equal(formatRelativeTime('2026-12-06T08:00:00Z', now), '4h ago');
  assert.equal(formatRelativeTime('2026-12-04T12:00:00Z', now), '2d ago');
  assert.equal(formatRelativeTime('2026-11-15T12:00:00Z', now), '3w ago');
  assert.equal(formatRelativeTime('2026-09-01T12:00:00Z', now), '3mo ago');
  assert.equal(formatRelativeTime('invalid-date', now), '');
});

test('formatContributionReadout zero-pads counts and handles singular vs plural grammar', () => {
  assert.equal(
    formatContributionReadout({ date: '2026-11-18', count: 7, level: 3 }),
    '2026-11-18 · 07 contributions',
  );
  assert.equal(
    formatContributionReadout({ date: '2026-11-19', count: 1, level: 1 }),
    '2026-11-19 · 01 contribution',
  );
  assert.equal(
    formatContributionReadout({ date: '2026-11-20', count: 0, level: 0 }),
    '2026-11-20 · 00 contributions',
  );
  assert.equal(
    formatContributionReadout({ date: '2026-11-21', count: 14, level: 4 }),
    '2026-11-21 · 14 contributions',
  );
});

test('sliceWeeksByRange, getMonthColumnLabels, countMatchingLevel, and stripRepoOwnerPrefix behave deterministically', () => {
  const fakeWeeks: ContributionDay[][] = Array.from({ length: 52 }, (_, w) => {
    const month = String((Math.floor(w / 4.33) % 12) + 1).padStart(2, '0');
    return [
      {
        date: `2026-${month}-01`,
        count: w % 5,
        level: (w % 5) as 0 | 1 | 2 | 3 | 4,
      },
    ];
  });

  const sixMonths = sliceWeeksByRange(fakeWeeks, '6M');
  const twelveMonths = sliceWeeksByRange(fakeWeeks, '12M');
  assert.equal(sixMonths.length, 26);
  assert.equal(twelveMonths.length, 52);

  const monthLabels = getMonthColumnLabels(twelveMonths);
  assert.ok(monthLabels.length >= 6);
  for (let i = 1; i < monthLabels.length; i++) {
    assert.ok(monthLabels[i].weekIndex - monthLabels[i - 1].weekIndex >= 3);
  }

  const level4 = countMatchingLevel(twelveMonths, 4);
  assert.equal(level4.days, 10);
  assert.equal(level4.contributions, 40);

  assert.equal(
    stripRepoOwnerPrefix('BoostedByCaffeine/PersonalPortfolio'),
    'PersonalPortfolio',
  );
  assert.equal(stripRepoOwnerPrefix('Klasik3D'), 'Klasik3D');
});

test('groupContributionDaysIntoWeeks aligns Sunday boundaries and deduplicates dates', () => {
  // 2026-11-29 is Sunday, 2026-12-05 is Saturday, 2026-12-06 is Sunday, 2026-12-07 is Monday
  const weeks = groupContributionDaysIntoWeeks([
    { date: '2026-12-07', count: 9, level: 4 },
    { date: '2026-12-06', count: 10, level: 4 },
    { date: '2026-12-05', count: 5, level: 2 },
    { date: '2026-11-29', count: 2, level: 1 },
    { date: '2026-12-07', count: 9, level: 4 }, // duplicate
  ]);

  assert.equal(weeks.length, 2);
  assert.equal(weeks[0][0].date, '2026-11-29');
  assert.equal(weeks[0][1].date, '2026-12-05');
  assert.equal(weeks[1][0].date, '2026-12-06');
  assert.equal(weeks[1][1].date, '2026-12-07');
  assert.equal(weeks[1][1].count, 9);
});

test('parseContributionsApiPayload parses y=last payload and reconciles total contributions', () => {
  const parsed = parseContributionsApiPayload({
    total: { lastYear: 265 },
    contributions: [
      { date: '2026-12-06', count: 10, level: 4 },
      { date: '2026-12-07', count: 9, level: 4 },
    ],
  });

  assert.ok(parsed);
  assert.equal(parsed.totalContributions, 265);
  assert.equal(parsed.weeks.length, 1);
  assert.equal(parsed.weeks[0].length, 2);
  assert.equal(parsed.weeks[0][1].count, 9);

  assert.equal(parseContributionsApiPayload(null), null);
  assert.equal(parseContributionsApiPayload({ contributions: [] }), null);
});

test('resolveLatestPush selects the strictly newest push across repos, unsorted events, and fallback', () => {
  const resolved = resolveLatestPush({
    fallback: {
      repoName: 'PersonalPortfolio',
      repoUrl: 'https://github.com/BoostedByCaffeine/PersonalPortfolio',
      pushedAt: '2026-12-06T16:18:18Z',
    },
    events: [
      {
        type: 'PublicEvent',
        repo: { name: 'BoostedByCaffeine/PersonalPortfolio' },
        created_at: '2026-12-06T13:34:51Z',
      },
      {
        type: 'PushEvent',
        repo: { name: 'BoostedByCaffeine/OldRepo' },
        created_at: '2026-12-06T20:15:10Z',
      },
      {
        type: 'PushEvent',
        repo: { name: 'BoostedByCaffeine/PersonalPortfolio' },
        created_at: '2026-12-07T07:38:55Z',
      },
    ],
    repos: [
      {
        name: 'PersonalPortfolio',
        full_name: 'BoostedByCaffeine/PersonalPortfolio',
        html_url: 'https://github.com/BoostedByCaffeine/PersonalPortfolio',
        pushed_at: '2026-12-07T17:30:36Z',
        private: false,
      },
      {
        name: 'SecretPrivateRepo',
        full_name: 'BoostedByCaffeine/SecretPrivateRepo',
        html_url: 'https://github.com/BoostedByCaffeine/SecretPrivateRepo',
        pushed_at: '2026-12-08T00:00:00Z',
        private: true,
      },
    ],
  });

  assert.deepEqual(resolved, {
    repoName: 'PersonalPortfolio',
    repoUrl: 'https://github.com/BoostedByCaffeine/PersonalPortfolio',
    pushedAt: '2026-12-07T17:30:36Z',
  });

  // When an external PushEvent is newer than owned repos, pick the PushEvent
  const fromEvent = resolveLatestPush({
    repos: [
      {
        name: 'PersonalPortfolio',
        full_name: 'BoostedByCaffeine/PersonalPortfolio',
        pushed_at: '2026-12-07T17:30:36Z',
      },
    ],
    events: [
      {
        type: 'PushEvent',
        repo: { name: 'external-org/collab-repo' },
        created_at: '2026-12-07T18:05:00Z',
      },
    ],
  });
  assert.deepEqual(fromEvent, {
    repoName: 'collab-repo',
    repoUrl: 'https://github.com/external-org/collab-repo',
    pushedAt: '2026-12-07T18:05:00Z',
  });
});

test('mergeGitHubActivity updates weeks, totalContributions, streaks, peakDay, and latestPush together without downgrading fresher snapshots', () => {
  const baseSnapshot: GitHubSnapshot = {
    username: 'boostedbycaffeine',
    name: 'Anton Valois',
    bio: 'student',
    avatarUrl: 'https://avatars.githubusercontent.com/u/150909586?v=4',
    profileUrl: 'https://github.com/BoostedByCaffeine',
    publicRepos: 7,
    followers: 1,
    latestPush: {
      repoName: 'PersonalPortfolio',
      repoUrl: 'https://github.com/BoostedByCaffeine/PersonalPortfolio',
      pushedAt: '2026-12-06T16:18:18Z',
    },
    totalContributions: 15,
    peakDay: { date: '2026-12-06', count: 10 },
    currentStreak: 2,
    longestStreak: 2,
    weeks: [
      [
        { date: '2026-12-05', count: 5, level: 2 },
      ],
      [
        { date: '2026-12-06', count: 10, level: 4 },
      ],
    ],
    generatedAt: '2026-12-06T16:49:58.184Z',
  };

  // Live overlay with newer day (2026-12-07) overrides stale snapshot
  const synced = mergeGitHubActivity(baseSnapshot, {
    publicRepos: 8,
    latestPush: {
      repoName: 'PersonalPortfolio',
      repoUrl: 'https://github.com/BoostedByCaffeine/PersonalPortfolio',
      pushedAt: '2026-12-07T17:30:36Z',
    },
    weeks: [
      [{ date: '2026-12-05', count: 5, level: 2 }],
      [
        { date: '2026-12-06', count: 10, level: 4 },
        { date: '2026-12-07', count: 14, level: 4 },
      ],
    ],
    totalContributions: 29,
    fetchedAt: Date.now(),
  });

  assert.equal(synced.name, 'Dominique Anton E. Valois');
  assert.equal(synced.publicRepos, 8);
  assert.equal(synced.totalContributions, 29);
  assert.equal(synced.currentStreak, 3);
  assert.equal(synced.longestStreak, 3);
  assert.deepEqual(synced.peakDay, { date: '2026-12-07', count: 14 });
  assert.equal(synced.latestPush?.pushedAt, '2026-12-07T17:30:36Z');

  // Stale overlay from an older date never downgrades a newer snapshot
  const guarded = mergeGitHubActivity(baseSnapshot, {
    weeks: [[{ date: '2026-12-05', count: 5, level: 2 }]],
    totalContributions: 5,
    latestPush: {
      repoName: 'PersonalPortfolio',
      repoUrl: 'https://github.com/BoostedByCaffeine/PersonalPortfolio',
      pushedAt: '2026-12-05T01:00:00Z',
    },
    fetchedAt: Date.now(),
  });

  assert.equal(guarded.totalContributions, 15);
  assert.equal(guarded.currentStreak, 2);
  assert.equal(guarded.latestPush?.pushedAt, '2026-12-06T16:18:18Z');
});

test('sessionStorage live cache helpers respect TTL, allowStale reads, and guard SSR environments', () => {
  // In Node without window, both read and write safely no-op
  assert.equal(readLiveGitHubCache(), null);
  writeLiveGitHubCache({ publicRepos: 7, fetchedAt: Date.now() });

  // Mock minimal browser window.sessionStorage
  const store = new Map<string, string>();
  const mockWindow = {
    sessionStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, val: string) => {
        store.set(key, val);
      },
    },
  };
  (globalThis as unknown as { window?: unknown }).window = mockWindow;

  try {
    const baseTime = 1_700_000_000_000;
    writeLiveGitHubCache({
      publicRepos: 9,
      followers: 4,
      totalContributions: 265,
      fetchedAt: baseTime,
    });
    assert.ok(store.has(GITHUB_LIVE_CACHE_KEY));

    const fresh = readLiveGitHubCache(baseTime + GITHUB_LIVE_CACHE_TTL_MS - 1000);
    assert.equal(fresh?.publicRepos, 9);
    assert.equal(fresh?.followers, 4);
    assert.equal(fresh?.totalContributions, 265);

    const expired = readLiveGitHubCache(baseTime + GITHUB_LIVE_CACHE_TTL_MS + 1000);
    assert.equal(expired, null);

    const stale = readLiveGitHubCache(
      baseTime + GITHUB_LIVE_CACHE_TTL_MS + 1000,
      { allowStale: true },
    );
    assert.equal(stale?.totalContributions, 265);
  } finally {
    delete (globalThis as unknown as { window?: unknown }).window;
  }
});
