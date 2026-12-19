import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { executeAiJob } from '@/src/lib/aiJobRunnerServer';
import type { AiCronJobRecord } from '@/src/lib/aiCronEngine';
import { getSupabaseServerClient, logSupabaseError } from '@/src/lib/supabaseServer';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};

function isAuthorizedCron(req: NextRequest): boolean {
  const expected = (process.env.CRON_SECRET ?? '').trim();
  if (expected.length < 16) return false;
  const authHeader = req.headers.get('authorization') ?? '';
  const provided = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';
  if (!provided) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

async function handleDispatch(req: NextRequest) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json(
      { error: 'Unauthorized cron dispatch request.' },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: true, dispatched: 0, message: 'Supabase unconfigured.' },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  }

  const nowIso = new Date().toISOString();
  const { data: dueJobs, error } = await supabase
    .from('ai_cron_jobs')
    .select('*')
    .eq('enabled', true)
    .or(`next_run_at.is.null,next_run_at.lte.${nowIso}`)
    .order('next_run_at', { ascending: true })
    .limit(3);

  if (error) {
    logSupabaseError('api/cron/ai-dispatch', 'Query due ai_cron_jobs failed', error);
    return NextResponse.json(
      { error: 'Could not query scheduled AI jobs.' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  const results = [];
  for (const rawJob of (dueJobs ?? []) as AiCronJobRecord[]) {
    const res = await executeAiJob(rawJob, 'cron');
    results.push({ jobId: rawJob.id, name: rawJob.name, ...res });
  }

  return NextResponse.json(
    {
      ok: true,
      checkedAt: nowIso,
      dispatched: results.length,
      results,
    },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}

export async function POST(req: NextRequest) {
  return handleDispatch(req);
}

export async function GET(req: NextRequest) {
  return handleDispatch(req);
}
