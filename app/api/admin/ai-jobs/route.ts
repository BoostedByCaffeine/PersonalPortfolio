import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/src/lib/adminSessionServer';
import {
  computeNextRunAt,
  isValidJobType,
  parseCronExpression,
  type AiCronJobRecord,
} from '@/src/lib/aiCronEngine';
import { executeAiJob } from '@/src/lib/aiJobRunnerServer';
import { slugifyIdentifier } from '@/src/lib/cmsValidation';
import { getSupabaseServerClient, logSupabaseError } from '@/src/lib/supabaseServer';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};

export async function GET() {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { jobs: [], runs: [], configured: false },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  }

  const [jobsRes, runsRes] = await Promise.all([
    supabase
      .from('ai_cron_jobs')
      .select('*')
      .order('updated_at', { ascending: false }),
    supabase
      .from('ai_job_runs')
      .select('*')
      .order('started_at', { ascending: false })
      .limit(30),
  ]);

  if (jobsRes.error) {
    logSupabaseError('api/admin/ai-jobs', 'GET jobs failed', jobsRes.error);
    return NextResponse.json(
      { jobs: [], runs: [], error: 'Run supabase/schema.sql Pass 3 to enable AI Cron Jobs.' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  return NextResponse.json(
    { jobs: jobsRes.data ?? [], runs: runsRes.data ?? [], configured: true },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase not configured.' }, { status: 503, headers: NO_STORE_HEADERS });
  }

  // Manual "Run Now" trigger
  if (body.action === 'run_now') {
    const jobId = typeof body.jobId === 'string' ? body.jobId.trim() : '';
    const { data: jobRow, error } = await supabase
      .from('ai_cron_jobs')
      .select('*')
      .eq('id', jobId)
      .maybeSingle();

    if (error || !jobRow) {
      return NextResponse.json({ error: 'Job not found.' }, { status: 404, headers: NO_STORE_HEADERS });
    }

    const result = await executeAiJob(jobRow as AiCronJobRecord, 'manual');
    return NextResponse.json({ ok: result.ok, result }, { status: 200, headers: NO_STORE_HEADERS });
  }

  // Create new scheduled job
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 100) : '';
  const jobType = body.job_type;
  const cronExpr =
    typeof body.cron_expr === 'string' ? body.cron_expr.trim().slice(0, 64) : '';
  const timezone =
    typeof body.timezone === 'string' && body.timezone.trim()
      ? body.timezone.trim().slice(0, 64)
      : 'Asia/Manila';
  const executionMode =
    body.execution_mode === 'auto_apply_safe' && jobType === 'notes_moderation'
      ? 'auto_apply_safe'
      : 'approval_queue';
  const promptOverride =
    typeof body.prompt_override === 'string' && body.prompt_override.trim()
      ? body.prompt_override.trim().slice(0, 1200)
      : null;

  if (name.length < 2) {
    return NextResponse.json({ error: 'Job name must be at least 2 characters.' }, { status: 400, headers: NO_STORE_HEADERS });
  }
  if (!isValidJobType(jobType)) {
    return NextResponse.json({ error: 'Invalid job type.' }, { status: 400, headers: NO_STORE_HEADERS });
  }
  if (!parseCronExpression(cronExpr)) {
    return NextResponse.json(
      { error: 'Invalid 5-field cron expression (e.g., "0 8 * * *").' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const id = `${slugifyIdentifier(name, 'ai-job')}-${Date.now().toString(36).slice(-4)}`;
  const nextRun = computeNextRunAt(cronExpr, new Date(), timezone);

  const { data, error } = await supabase
    .from('ai_cron_jobs')
    .insert({
      id,
      name,
      job_type: jobType,
      cron_expr: cronExpr,
      timezone,
      enabled: body.enabled !== false,
      execution_mode: executionMode,
      prompt_override: promptOverride,
      next_run_at: nextRun ? nextRun.toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .select('*')
    .maybeSingle();

  if (error) {
    logSupabaseError('api/admin/ai-jobs', 'INSERT failed', error);
    return NextResponse.json({ error: 'Could not create AI job.' }, { status: 500, headers: NO_STORE_HEADERS });
  }

  return NextResponse.json({ ok: true, job: data }, { status: 201, headers: NO_STORE_HEADERS });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const id = typeof body.id === 'string' ? body.id.trim() : '';
  if (!id) {
    return NextResponse.json({ error: 'Job ID is required.' }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase not configured.' }, { status: 503, headers: NO_STORE_HEADERS });
  }

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (typeof body.enabled === 'boolean') updates.enabled = body.enabled;
  if (typeof body.name === 'string' && body.name.trim().length >= 2) {
    updates.name = body.name.trim().slice(0, 100);
  }
  if (typeof body.cron_expr === 'string') {
    if (!parseCronExpression(body.cron_expr.trim())) {
      return NextResponse.json({ error: 'Invalid cron expression.' }, { status: 400, headers: NO_STORE_HEADERS });
    }
    updates.cron_expr = body.cron_expr.trim();
    const nextRun = computeNextRunAt(
      body.cron_expr.trim(),
      new Date(),
      typeof body.timezone === 'string' ? body.timezone : 'Asia/Manila',
    );
    updates.next_run_at = nextRun ? nextRun.toISOString() : null;
  }
  if (body.execution_mode === 'approval_queue' || body.execution_mode === 'auto_apply_safe') {
    updates.execution_mode = body.execution_mode;
  }
  if (typeof body.prompt_override === 'string') {
    updates.prompt_override = body.prompt_override.trim().slice(0, 1200) || null;
  }

  const { data, error } = await supabase
    .from('ai_cron_jobs')
    .update(updates)
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error) {
    logSupabaseError('api/admin/ai-jobs', 'PATCH failed', error);
    return NextResponse.json({ error: 'Could not update AI job.' }, { status: 500, headers: NO_STORE_HEADERS });
  }

  return NextResponse.json({ ok: true, job: data }, { status: 200, headers: NO_STORE_HEADERS });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const id = typeof body.id === 'string' ? body.id.trim() : '';
  if (!id) {
    return NextResponse.json({ error: 'Job ID is required.' }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase not configured.' }, { status: 503, headers: NO_STORE_HEADERS });
  }

  const { error } = await supabase.from('ai_cron_jobs').delete().eq('id', id);
  if (error) {
    logSupabaseError('api/admin/ai-jobs', 'DELETE failed', error);
    return NextResponse.json({ error: 'Could not delete AI job.' }, { status: 500, headers: NO_STORE_HEADERS });
  }

  return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE_HEADERS });
}
