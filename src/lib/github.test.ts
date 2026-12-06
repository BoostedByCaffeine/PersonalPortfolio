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
  mapGitHubLevel,
  readLiveGitHubCache,
  sliceWeeksByRange,
  stripRepoOwnerPrefix,
  writeLiveGitHubCache,
  type ContributionDay,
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

test('sessionStorage live cache helpers respect 15-minute TTL and guard SSR environments', () => {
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
      fetchedAt: baseTime,
    });
    assert.ok(store.has(GITHUB_LIVE_CACHE_KEY));

    const fresh = readLiveGitHubCache(baseTime + GITHUB_LIVE_CACHE_TTL_MS - 1000);
    assert.equal(fresh?.publicRepos, 9);
    assert.equal(fresh?.followers, 4);

    const expired = readLiveGitHubCache(baseTime + GITHUB_LIVE_CACHE_TTL_MS + 1000);
    assert.equal(expired, null);
  } finally {
    delete (globalThis as unknown as { window?: unknown }).window;
  }
});
