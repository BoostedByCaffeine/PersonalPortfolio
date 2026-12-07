#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const USERNAME = 'boostedbycaffeine';
const GRAPHQL_ENDPOINT = 'https://api.github.com/graphql';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_OUTPUT_PATH = path.resolve(
  __dirname,
  '..',
  'src',
  'data',
  'github-snapshot.json',
);

const OUTPUT_PATH = process.env.GITHUB_SNAPSHOT_OUTPUT
  ? path.resolve(process.env.GITHUB_SNAPSHOT_OUTPUT)
  : DEFAULT_OUTPUT_PATH;

const GRAPHQL_QUERY = `
  query GitHubActivitySnapshot($login: String!) {
    user(login: $login) {
      login
      name
      bio
      avatarUrl(size: 160)
      url
      followers {
        totalCount
      }
      originalRepos: repositories(privacy: PUBLIC, isFork: false) {
        totalCount
      }
      allPublicRepos: repositories(privacy: PUBLIC) {
        totalCount
      }
      latestRepos: repositories(
        first: 1
        privacy: PUBLIC
        orderBy: { field: PUSHED_AT, direction: DESC }
      ) {
        nodes {
          name
          url
          pushedAt
        }
      }
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }
    }
  }
`;

function mapLevel(level) {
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

function computeStats(weeks) {
  const days = weeks
    .flat()
    .filter((d) => d && d.date)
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
  let peakDay = { date: days[days.length - 1].date, count: 0 };
  let longestStreak = 0;
  let running = 0;

  for (const day of days) {
    const count = Math.max(0, Math.floor(day.count || 0));
    totalContributions += count;
    if (count > peakDay.count || (count === peakDay.count && count > 0)) {
      peakDay = { date: day.date, count };
    }
    if (count > 0) {
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 0;
    }
  }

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

function buildEmptyFallbackSnapshot() {
  const now = new Date();
  const endUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const totalDays = 52 * 7;
  const startUtc = new Date(endUtc.getTime() - (totalDays - 1) * 86_400_000);

  const weeks = [];
  for (let w = 0; w < 52; w += 1) {
    const week = [];
    for (let d = 0; d < 7; d += 1) {
      const cellDate = new Date(startUtc.getTime() + (w * 7 + d) * 86_400_000);
      week.push({
        date: cellDate.toISOString().slice(0, 10),
        count: 0,
        level: 0,
      });
    }
    weeks.push(week);
  }

  return {
    username: USERNAME,
    name: 'Anton Valois',
    bio: 'UI/UX Designer & Creative Developer',
    avatarUrl: 'https://avatars.githubusercontent.com/u/150909586?v=4',
    profileUrl: 'https://github.com/BoostedByCaffeine',
    publicRepos: 0,
    followers: 0,
    latestPush: null,
    totalContributions: 0,
    peakDay: { date: endUtc.toISOString().slice(0, 10), count: 0 },
    currentStreak: 0,
    longestStreak: 0,
    weeks,
    generatedAt: now.toISOString(),
  };
}

async function fileExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function writeSnapshot(snapshot) {
  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(
    OUTPUT_PATH,
    `${JSON.stringify(snapshot, null, 2)}\n`,
    'utf8',
  );
}

async function handleGracefulFallback(reason) {
  const exists = await fileExists(OUTPUT_PATH);
  if (exists) {
    console.warn(
      `[github-snapshot] ${reason}. Keeping existing snapshot at ${OUTPUT_PATH} untouched.`,
    );
    return;
  }

  console.warn(
    `[github-snapshot] ${reason}. No existing snapshot found; writing valid 52-week fallback to ${OUTPUT_PATH}.`,
  );
  await writeSnapshot(buildEmptyFallbackSnapshot());
}

function stripRepoOwnerPrefix(fullName) {
  const trimmed = String(fullName || '').trim();
  const slashIndex = trimmed.lastIndexOf('/');
  return slashIndex >= 0 ? trimmed.slice(slashIndex + 1) : trimmed;
}

function groupDaysIntoWeeks(days) {
  const byDate = new Map();
  for (const day of days) {
    if (!day?.date || !/^\d{4}-\d{2}-\d{2}$/.test(day.date)) continue;
    const count = Math.max(0, Math.floor(Number(day.count) || 0));
    const numLevel = Number(day.level);
    const level =
      numLevel === 1 || numLevel === 2 || numLevel === 3 || numLevel === 4
        ? numLevel
        : 0;
    byDate.set(day.date, { date: day.date, count, level });
  }

  const sorted = Array.from(byDate.values()).sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  if (sorted.length === 0) return [];

  let startIndex = 0;
  if (sorted.length > 365) {
    const firstSunday = sorted.findIndex(
      (d) => new Date(`${d.date}T00:00:00Z`).getUTCDay() === 0,
    );
    if (firstSunday > 0 && firstSunday < 7) {
      startIndex = firstSunday;
    }
  }

  const weeks = [];
  let currentWeek = [];
  for (let i = startIndex; i < sorted.length; i += 1) {
    const day = sorted[i];
    const dow = new Date(`${day.date}T00:00:00Z`).getUTCDay();
    if (dow === 0 && currentWeek.length > 0) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
    currentWeek.push(day);
  }
  if (currentWeek.length > 0) weeks.push(currentWeek);

  return weeks.length > 53 ? weeks.slice(-53) : weeks;
}

function resolveBestLatestPush(candidates) {
  let best = null;
  let bestMs = -Infinity;
  for (const item of candidates) {
    if (!item?.repoName || !item?.pushedAt) continue;
    const ms = Date.parse(item.pushedAt);
    if (Number.isNaN(ms)) continue;
    if (ms > bestMs) {
      bestMs = ms;
      best = item;
    }
  }
  return best;
}

function parseGitHubContributionsHtml(html) {
  const totalMatch = html.match(
    /([0-9,]+)\s+contributions?\s+in the last year/i,
  );
  const reportedTotal = totalMatch
    ? Number(totalMatch[1].replace(/,/g, ''))
    : NaN;

  const tooltipMap = new Map();
  const tooltipRe = /<tool-tip[^>]*for="([^"]+)"[^>]*>([^<]+)<\/tool-tip>/g;
  let tipMatch;
  while ((tipMatch = tooltipRe.exec(html)) !== null) {
    tooltipMap.set(tipMatch[1], tipMatch[2].trim());
  }

  const days = [];
  const tdRe = /<td\b[^>]*data-date="(\d{4}-\d{2}-\d{2})"[^>]*>/g;
  let tdMatch;
  while ((tdMatch = tdRe.exec(html)) !== null) {
    const tag = tdMatch[0];
    const date = tdMatch[1];
    const idMatch = tag.match(/\bid="([^"]+)"/);
    const levelMatch = tag.match(/\bdata-level="([0-4])"/);
    const tip = idMatch ? tooltipMap.get(idMatch[1]) || '' : '';
    const countMatch = tip.match(/^([0-9,]+)\s+contribution/i);
    const count = countMatch ? Number(countMatch[1].replace(/,/g, '')) : 0;
    const level = levelMatch ? Number(levelMatch[1]) : 0;
    days.push({ date, count, level });
  }

  const weeks = groupDaysIntoWeeks(days);
  if (weeks.length === 0) return null;

  const stats = computeStats(weeks);
  const totalContributions =
    Number.isFinite(reportedTotal) && reportedTotal >= stats.totalContributions
      ? Math.floor(reportedTotal)
      : stats.totalContributions;

  return { weeks, stats, totalContributions };
}

async function fetchPublicRestExtras(authHeader) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'anton-valois-portfolio-snapshot',
    ...(authHeader ? { Authorization: authHeader } : {}),
  };

  const [userRes, reposRes, eventsRes] = await Promise.allSettled([
    fetch(`https://api.github.com/users/${USERNAME}`, { headers }),
    fetch(
      `https://api.github.com/users/${USERNAME}/repos?type=all&sort=pushed&direction=desc&per_page=10`,
      { headers },
    ),
    fetch(
      `https://api.github.com/users/${USERNAME}/events/public?per_page=30`,
      { headers },
    ),
  ]);

  const user =
    userRes.status === 'fulfilled' && userRes.value.ok
      ? await userRes.value.json()
      : null;
  const repos =
    reposRes.status === 'fulfilled' && reposRes.value.ok
      ? await reposRes.value.json()
      : [];
  const events =
    eventsRes.status === 'fulfilled' && eventsRes.value.ok
      ? await eventsRes.value.json()
      : [];

  const pushCandidates = [];
  if (Array.isArray(repos)) {
    for (const repo of repos) {
      if (!repo || repo.private || !repo.pushed_at) continue;
      const fullName = repo.full_name || repo.name;
      if (!fullName) continue;
      pushCandidates.push({
        repoName: stripRepoOwnerPrefix(fullName),
        repoUrl: repo.html_url || `https://github.com/${fullName}`,
        pushedAt: repo.pushed_at,
      });
    }
  }
  if (Array.isArray(events)) {
    for (const ev of events) {
      if (ev?.type !== 'PushEvent' || !ev.repo?.name || !ev.created_at) {
        continue;
      }
      pushCandidates.push({
        repoName: stripRepoOwnerPrefix(ev.repo.name),
        repoUrl: `https://github.com/${ev.repo.name}`,
        pushedAt: ev.created_at,
      });
    }
  }

  return { user, pushCandidates };
}

async function fetchViaGraphQL(token) {
  const response = await fetch(GRAPHQL_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'anton-valois-portfolio-snapshot',
    },
    body: JSON.stringify({
      query: GRAPHQL_QUERY,
      variables: { login: USERNAME },
    }),
  });

  if (!response.ok) {
    throw new Error(
      `GitHub GraphQL returned HTTP ${response.status} ${response.statusText}`,
    );
  }

  const payload = await response.json();
  if (payload.errors?.length || !payload.data?.user) {
    const msg =
      payload.errors?.map((e) => e.message).join('; ') ||
      'Missing user object in GraphQL payload';
    throw new Error(`GitHub GraphQL error: ${msg}`);
  }

  const user = payload.data.user;
  const calendar = user.contributionsCollection?.contributionCalendar;
  const rawWeeks = calendar?.weeks ?? [];

  const weeks = rawWeeks.map((week) =>
    (week.contributionDays ?? []).map((day) => ({
      date: day.date,
      count: Number(day.contributionCount ?? 0),
      level: mapLevel(day.contributionLevel),
    })),
  );

  // Keep trailing 53 Sunday-anchored weeks so visible cells match GitHub's full last-year total
  const normalizedWeeks = weeks.length > 53 ? weeks.slice(-53) : weeks;
  const stats = computeStats(normalizedWeeks);

  const restExtras = await fetchPublicRestExtras(`Bearer ${token}`);
  const latestNode = user.latestRepos?.nodes?.[0] ?? null;
  const latestPush = resolveBestLatestPush([
    latestNode && latestNode.name && latestNode.pushedAt
      ? {
          repoName: latestNode.name,
          repoUrl: latestNode.url,
          pushedAt: latestNode.pushedAt,
        }
      : null,
    ...restExtras.pushCandidates,
  ]);

  return {
    username: (user.login || USERNAME).toLowerCase(),
    name: (user.name || 'Anton Valois').trim(),
    bio: (user.bio || '').trim(),
    avatarUrl: user.avatarUrl || '',
    profileUrl: user.url || `https://github.com/${USERNAME}`,
    publicRepos: Number(
      user.allPublicRepos?.totalCount ?? user.originalRepos?.totalCount ?? 0,
    ),
    followers: Number(user.followers?.totalCount ?? 0),
    latestPush,
    totalContributions: Math.max(
      Number(calendar?.totalContributions ?? 0),
      stats.totalContributions,
    ),
    peakDay: stats.peakDay,
    currentStreak: stats.currentStreak,
    longestStreak: stats.longestStreak,
    weeks: normalizedWeeks,
    generatedAt: new Date().toISOString(),
  };
}

async function fetchViaPublicEndpoints() {
  const [contribRes, restExtras] = await Promise.all([
    fetch(`https://github.com/users/${USERNAME}/contributions`, {
      headers: {
        'User-Agent': 'anton-valois-portfolio-snapshot',
        Accept: 'text/html',
      },
    }),
    fetchPublicRestExtras(null),
  ]);

  if (!contribRes.ok) {
    throw new Error(
      `GitHub contributions page returned HTTP ${contribRes.status} ${contribRes.statusText}`,
    );
  }

  const html = await contribRes.text();
  const parsedCalendar = parseGitHubContributionsHtml(html);
  if (!parsedCalendar) {
    throw new Error('Could not parse GitHub contributions calendar HTML');
  }

  const user = restExtras.user;
  const latestPush = resolveBestLatestPush(restExtras.pushCandidates);

  return {
    username: (user?.login || USERNAME).toLowerCase(),
    name: (user?.name || 'Anton Valois').trim(),
    bio: (user?.bio || '').trim(),
    avatarUrl:
      user?.avatar_url || 'https://avatars.githubusercontent.com/u/150909586?v=4',
    profileUrl: user?.html_url || `https://github.com/${USERNAME}`,
    publicRepos: Number(user?.public_repos ?? 0),
    followers: Number(user?.followers ?? 0),
    latestPush,
    totalContributions: parsedCalendar.totalContributions,
    peakDay: parsedCalendar.stats.peakDay,
    currentStreak: parsedCalendar.stats.currentStreak,
    longestStreak: parsedCalendar.stats.longestStreak,
    weeks: parsedCalendar.weeks,
    generatedAt: new Date().toISOString(),
  };
}

async function main() {
  const token = process.env.GH_STATS_TOKEN || process.env.GITHUB_TOKEN;

  try {
    let snapshot = null;

    if (token) {
      try {
        snapshot = await fetchViaGraphQL(token);
      } catch (graphqlError) {
        const msg =
          graphqlError instanceof Error
            ? graphqlError.message
            : String(graphqlError);
        console.warn(
          `[github-snapshot] GraphQL fetch failed (${msg}); falling back to public GitHub endpoints.`,
        );
      }
    }

    if (!snapshot) {
      snapshot = await fetchViaPublicEndpoints();
    }

    await writeSnapshot(snapshot);
    console.log(
      `[github-snapshot] Wrote live snapshot for @${snapshot.username} (${snapshot.totalContributions} contributions, ${snapshot.publicRepos} public repos, latest push: ${snapshot.latestPush?.repoName ?? 'none'} @ ${snapshot.latestPush?.pushedAt ?? 'n/a'}).`,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await handleGracefulFallback(`Failed to fetch GitHub snapshot: ${message}`);
  }
}

main();
