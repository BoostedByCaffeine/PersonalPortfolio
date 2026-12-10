import type { CurrentWorkItem } from './cmsTypes';
import { isSafeMediaOrLinkUrl, slugifyIdentifier } from './cmsValidation';

export const CURRENT_WORK_STAGE_PRESETS = [
  'Scoping',
  'Prototyping',
  'In Development',
  'Testing',
  'Polishing',
] as const;

export interface RawCurrentWorkRow {
  id: string;
  title?: unknown;
  stage?: unknown;
  summary?: unknown;
  current_focus?: unknown;
  stack?: unknown;
  preview_image_url?: unknown;
  repo_url?: unknown;
  is_visible?: unknown;
  sort_order?: unknown;
  updated_at?: unknown;
}

function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n/g, '\n').trim().slice(0, maxLength);
}

function parseStackList(value: unknown): string[] {
  const rawList = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(',')
      : [];

  const deduped: string[] = [];
  const seen = new Set<string>();

  for (const entry of rawList) {
    if (typeof entry !== 'string') continue;
    const item = entry.trim().slice(0, 40);
    if (!item) continue;
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
    if (deduped.length >= 16) break;
  }

  return deduped;
}

export function isValidCurrentWorkId(id: unknown): id is string {
  return (
    typeof id === 'string' &&
    id.trim().length > 0 &&
    id.trim().length <= 120 &&
    /^[a-zA-Z0-9_-]+$/.test(id.trim())
  );
}

export function normalizeCurrentWorkRow(
  row: RawCurrentWorkRow,
): CurrentWorkItem | null {
  if (!isValidCurrentWorkId(row.id)) return null;
  const title = cleanText(row.title, 120);
  if (!title) return null;

  const stage = cleanText(row.stage, 48) || 'In Development';
  const summary = cleanText(row.summary, 600);
  const current_focus = cleanText(row.current_focus, 240);
  const stack = parseStackList(row.stack);

  const rawPreview = cleanText(row.preview_image_url, 2048);
  const preview_image_url =
    rawPreview && isSafeMediaOrLinkUrl(rawPreview, { allowRelative: true })
      ? rawPreview
      : null;

  const rawRepo = cleanText(row.repo_url, 2048);
  const repo_url =
    rawRepo && isSafeMediaOrLinkUrl(rawRepo, { allowRelative: false })
      ? rawRepo
      : null;

  const sortOrderNum = Number(row.sort_order);
  const sort_order = Number.isFinite(sortOrderNum)
    ? Math.max(0, Math.min(9999, Math.round(sortOrderNum)))
    : 0;

  const updated_at =
    typeof row.updated_at === 'string' && row.updated_at.trim()
      ? row.updated_at.trim()
      : new Date().toISOString();

  return {
    id: row.id.trim(),
    title,
    stage,
    summary,
    current_focus,
    stack,
    preview_image_url,
    repo_url,
    is_visible: Boolean(row.is_visible),
    sort_order,
    updated_at,
  };
}

export type SanitizeCurrentWorkResult =
  | {
      ok: true;
      record: Omit<CurrentWorkItem, 'updated_at'>;
    }
  | {
      ok: false;
      error: string;
    };

export function sanitizeCurrentWorkPayload(
  body: Record<string, unknown>,
): SanitizeCurrentWorkResult {
  const title = cleanText(body.title, 120);
  if (!title) {
    return { ok: false, error: 'Build title is required.' };
  }

  const stage = cleanText(body.stage, 48) || 'In Development';
  const summary = cleanText(body.summary, 600);
  const current_focus = cleanText(body.current_focus, 240);
  const stack = parseStackList(body.stack);

  const rawPreview =
    typeof body.preview_image_url === 'string'
      ? body.preview_image_url.trim()
      : '';
  if (rawPreview && !isSafeMediaOrLinkUrl(rawPreview, { allowRelative: true })) {
    return {
      ok: false,
      error: 'Preview image URL must be a valid https:// URL or relative asset path.',
    };
  }

  const rawRepo =
    typeof body.repo_url === 'string' ? body.repo_url.trim() : '';
  if (rawRepo && !isSafeMediaOrLinkUrl(rawRepo, { allowRelative: false })) {
    return {
      ok: false,
      error: 'Repository URL must start with https:// or http://.',
    };
  }

  const rawId = typeof body.id === 'string' ? body.id.trim() : '';
  if (rawId && !isValidCurrentWorkId(rawId)) {
    return {
      ok: false,
      error: 'Build ID may only contain letters, numbers, hyphens, and underscores.',
    };
  }

  const id = rawId || `wip-${slugifyIdentifier(title, 'build')}`;

  const rawSort = Number(body.sort_order);
  const sort_order = Number.isFinite(rawSort)
    ? Math.max(0, Math.min(9999, Math.round(rawSort)))
    : 0;

  return {
    ok: true,
    record: {
      id,
      title,
      stage,
      summary,
      current_focus,
      stack,
      preview_image_url: rawPreview || null,
      repo_url: rawRepo || null,
      is_visible: Boolean(body.is_visible),
      sort_order,
    },
  };
}

export function formatCurrentWorkAdminStatus(
  items: readonly Pick<CurrentWorkItem, 'is_visible'>[],
): string {
  const visibleCount = items.filter((item) => item.is_visible).length;
  if (visibleCount === 0) {
    return 'Hidden on live portfolio (0 visible builds)';
  }
  return `Live on portfolio (${visibleCount} visible)`;
}
