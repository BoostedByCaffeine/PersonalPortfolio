export type AiJobType =
  | 'notes_moderation'
  | 'chat_faq_drafter'
  | 'github_wip_drafter'
  | 'portfolio_seo_audit'
  | 'custom_prompt';

export type AiJobExecutionMode = 'approval_queue' | 'auto_apply_safe';

export type AiProposalTargetType =
  | 'faq_entry'
  | 'current_work_draft'
  | 'note_moderation'
  | 'copy_suggestion'
  | 'studio_digest';

export type AiProposalStatus =
  | 'pending'
  | 'approved'
  | 'dismissed'
  | 'auto_applied'
  | 'reverted';

export interface AiCronJobRecord {
  id: string;
  name: string;
  job_type: AiJobType;
  cron_expr: string;
  timezone: string;
  enabled: boolean;
  execution_mode: AiJobExecutionMode;
  prompt_override: string | null;
  config_json: Record<string, unknown>;
  last_run_at: string | null;
  next_run_at: string | null;
  last_status: string | null;
  updated_at: string;
}

export interface AiJobRunRecord {
  id: string;
  job_id: string | null;
  trigger_source: 'cron' | 'manual';
  status: 'running' | 'succeeded' | 'failed' | 'skipped';
  summary: string | null;
  tokens_used: number | null;
  error_message: string | null;
  started_at: string;
  finished_at: string | null;
}

export interface AiProposalRecord {
  id: string;
  job_id: string | null;
  run_id: string | null;
  target_type: AiProposalTargetType;
  title: string;
  rationale: string;
  payload: Record<string, unknown>;
  status: AiProposalStatus;
  created_at: string;
  resolved_at: string | null;
}

export const AI_JOB_TEMPLATES: readonly {
  readonly job_type: AiJobType;
  readonly label: string;
  readonly defaultName: string;
  readonly defaultCron: string;
  readonly description: string;
  readonly supportsAutoApplySafe: boolean;
}[] = [
  {
    job_type: 'notes_moderation',
    label: 'Guestbook Note Triage',
    defaultName: 'Daily Guestbook Spam Check',
    defaultCron: '0 8 * * *',
    description:
      'Reviews recent visitor notes for spam, scams, or profanity. Can auto-hide high-confidence (≥ 0.92) spam reversibly.',
    supportsAutoApplySafe: true,
  },
  {
    job_type: 'chat_faq_drafter',
    label: 'Visitor Chat → FAQ Drafter',
    defaultName: 'Weekly Smart FAQ Miner',
    defaultCron: '0 9 * * 1',
    description:
      'Clusters recent anonymized companion Q&A logs and drafts new Smart FAQ entries for 1-click approval.',
    supportsAutoApplySafe: false,
  },
  {
    job_type: 'github_wip_drafter',
    label: 'GitHub → Current Work WIP',
    defaultName: 'Weekly GitHub WIP Sync',
    defaultCron: '0 10 * * 0',
    description:
      'Inspects recent public GitHub activity and proposes fresh Currently Building (WIP) cards for /admin review.',
    supportsAutoApplySafe: false,
  },
  {
    job_type: 'portfolio_seo_audit',
    label: 'Portfolio Copy & SEO Audit',
    defaultName: 'Monthly Copy & SEO Audit',
    defaultCron: '0 9 1 * *',
    description:
      'Audits profile headline, summaries, and project metrics for clarity, tone, and search discoverability.',
    supportsAutoApplySafe: false,
  },
  {
    job_type: 'custom_prompt',
    label: 'Custom Owner AI Prompt',
    defaultName: 'Custom Studio Digest',
    defaultCron: '0 18 * * 5',
    description:
      'Executes your custom recurring prompt grounded on live portfolio telemetry and delivers a report to your queue.',
    supportsAutoApplySafe: false,
  },
] as const;

export const CRON_SCHEDULE_PRESETS: readonly {
  readonly label: string;
  readonly expr: string;
}[] = [
  { label: 'Every 6 hours', expr: '0 */6 * * *' },
  { label: 'Daily 8:00 AM', expr: '0 8 * * *' },
  { label: 'Daily 8:00 PM', expr: '0 20 * * *' },
  { label: 'Every Monday 9:00 AM', expr: '0 9 * * 1' },
  { label: 'Every Sunday 10:00 AM', expr: '0 10 * * 0' },
  { label: 'Monthly 1st 9:00 AM', expr: '0 9 1 * *' },
] as const;

function parseCronField(
  field: string,
  min: number,
  max: number,
): Set<number> | null {
  const result = new Set<number>();
  const parts = field.split(',');
  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) return null;

    if (part === '*') {
      for (let i = min; i <= max; i += 1) result.add(i);
      continue;
    }

    const stepMatch = part.match(/^(\*|\d+(?:-\d+)?)\/(\d+)$/);
    if (stepMatch) {
      const step = Number.parseInt(stepMatch[2], 10);
      if (!Number.isFinite(step) || step <= 0 || step > max) return null;
      let start = min;
      let end = max;
      if (stepMatch[1] !== '*') {
        const range = stepMatch[1].split('-');
        start = Number.parseInt(range[0], 10);
        end = range[1] ? Number.parseInt(range[1], 10) : max;
      }
      if (!Number.isFinite(start) || !Number.isFinite(end) || start < min || end > max || start > end) {
        return null;
      }
      for (let i = start; i <= end; i += step) result.add(i);
      continue;
    }

    const rangeMatch = part.match(/^(\d+)-(\d+)$/);
    if (rangeMatch) {
      const start = Number.parseInt(rangeMatch[1], 10);
      const end = Number.parseInt(rangeMatch[2], 10);
      if (!Number.isFinite(start) || !Number.isFinite(end) || start < min || end > max || start > end) {
        return null;
      }
      for (let i = start; i <= end; i += 1) result.add(i);
      continue;
    }

    if (/^\d+$/.test(part)) {
      const val = Number.parseInt(part, 10);
      if (val < min || val > max) return null;
      result.add(val);
      continue;
    }

    return null;
  }

  return result.size > 0 ? result : null;
}

export interface ParsedCronExpression {
  minutes: Set<number>;
  hours: Set<number>;
  daysOfMonth: Set<number>;
  months: Set<number>;
  daysOfWeek: Set<number>;
}

/**
 * Pure 5-field cron expression parser (`minute hour dom month dow`).
 * Returns null if the expression is malformed or out of bounds.
 */
export function parseCronExpression(expr: string): ParsedCronExpression | null {
  const fields = expr.trim().split(/\s+/);
  if (fields.length !== 5) return null;
  const minutes = parseCronField(fields[0], 0, 59);
  const hours = parseCronField(fields[1], 0, 23);
  const daysOfMonth = parseCronField(fields[2], 1, 31);
  const months = parseCronField(fields[3], 1, 12);
  const daysOfWeek = parseCronField(fields[4], 0, 6);
  if (!minutes || !hours || !daysOfMonth || !months || !daysOfWeek) {
    return null;
  }
  return { minutes, hours, daysOfMonth, months, daysOfWeek };
}

function getDatePartsInTimezone(
  date: Date,
  timezone: string,
): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  dow: number;
} {
  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      weekday: 'short',
      hour12: false,
    });
    const parts = fmt.formatToParts(date);
    const getNum = (type: string) =>
      Number.parseInt(parts.find((p) => p.type === type)?.value ?? '0', 10);
    const weekdayMap: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };
    const wk = parts.find((p) => p.type === 'weekday')?.value ?? 'Sun';
    const rawHour = getNum('hour');
    return {
      year: getNum('year'),
      month: getNum('month'),
      day: getNum('day'),
      hour: rawHour === 24 ? 0 : rawHour,
      minute: getNum('minute'),
      dow: weekdayMap[wk] ?? 0,
    };
  } catch {
    return {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
      hour: date.getUTCHours(),
      minute: date.getUTCMinutes(),
      dow: date.getUTCDay(),
    };
  }
}

/**
 * Computes the next matching execution Date strictly after `fromDate` (searches up to 60 days ahead).
 */
export function computeNextRunAt(
  cronExpr: string,
  fromDate: Date = new Date(),
  timezone = 'Asia/Manila',
): Date | null {
  const parsed = parseCronExpression(cronExpr);
  if (!parsed) return null;

  // Start at the next full minute
  const cursor = new Date(fromDate.getTime());
  cursor.setUTCSeconds(0, 0);
  cursor.setUTCMinutes(cursor.getUTCMinutes() + 1);

  const maxIterations = 60 * 24 * 60; // 60 days in 1-minute steps
  for (let i = 0; i < maxIterations; i += 1) {
    const p = getDatePartsInTimezone(cursor, timezone);
    if (!parsed.months.has(p.month)) {
      cursor.setUTCMinutes(cursor.getUTCMinutes() + 60 * 12);
      continue;
    }
    if (
      !parsed.daysOfMonth.has(p.day) ||
      !parsed.daysOfWeek.has(p.dow)
    ) {
      cursor.setUTCMinutes(cursor.getUTCMinutes() + 60);
      continue;
    }
    if (!parsed.hours.has(p.hour)) {
      const skipMins = 60 - p.minute;
      cursor.setUTCMinutes(cursor.getUTCMinutes() + Math.max(1, skipMins));
      continue;
    }
    if (parsed.minutes.has(p.minute)) {
      return cursor;
    }
    cursor.setUTCMinutes(cursor.getUTCMinutes() + 1);
  }
  return null;
}

export function isValidJobType(value: unknown): value is AiJobType {
  return (
    typeof value === 'string' &&
    AI_JOB_TEMPLATES.some((t) => t.job_type === value)
  );
}

/**
 * Validates and extracts a safe proposal object from Gemini JSON output.
 */
export function sanitizeAiProposalDraft(raw: unknown): {
  title: string;
  rationale: string;
  payload: Record<string, unknown>;
} | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const rec = raw as Record<string, unknown>;
  const title =
    typeof rec.title === 'string' ? rec.title.trim().slice(0, 160) : '';
  const rationale =
    typeof rec.rationale === 'string' ? rec.rationale.trim().slice(0, 1000) : '';
  if (title.length < 2) return null;
  const payload =
    rec.payload && typeof rec.payload === 'object' && !Array.isArray(rec.payload)
      ? (rec.payload as Record<string, unknown>)
      : {};
  return { title, rationale, payload };
}
