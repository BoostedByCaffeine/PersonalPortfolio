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

async function main() {
  const token = process.env.GH_STATS_TOKEN || process.env.GITHUB_TOKEN;

  if (!token) {
    await handleGracefulFallback(
      'No GH_STATS_TOKEN or GITHUB_TOKEN found in environment',
    );
    return;
  }

  try {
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
      await handleGracefulFallback(
        `GitHub GraphQL returned HTTP ${response.status} ${response.statusText}`,
      );
      return;
    }

    const payload = await response.json();
    if (payload.errors?.length || !payload.data?.user) {
      const msg =
        payload.errors?.map((e) => e.message).join('; ') ||
        'Missing user object in GraphQL payload';
      await handleGracefulFallback(`GitHub GraphQL error: ${msg}`);
      return;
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

    // Keep trailing 52 weeks if GitHub returns 53 partial weeks
    const normalizedWeeks = weeks.length > 52 ? weeks.slice(-52) : weeks;
    const stats = computeStats(normalizedWeeks);

    const latestNode = user.latestRepos?.nodes?.[0] ?? null;
    const latestPush =
      latestNode && latestNode.name && latestNode.pushedAt
        ? {
            repoName: latestNode.name,
            repoUrl: latestNode.url,
            pushedAt: latestNode.pushedAt,
          }
        : null;

    const snapshot = {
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
      totalContributions: Number(
        calendar?.totalContributions ?? stats.totalContributions,
      ),
      peakDay: stats.peakDay,
      currentStreak: stats.currentStreak,
      longestStreak: stats.longestStreak,
      weeks: normalizedWeeks,
      generatedAt: new Date().toISOString(),
    };

    await writeSnapshot(snapshot);
    console.log(
      `[github-snapshot] Wrote live snapshot for @${snapshot.username} (${snapshot.totalContributions} contributions, ${snapshot.publicRepos} public repos).`,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await handleGracefulFallback(`Failed to fetch GitHub snapshot: ${message}`);
  }
}

main();
