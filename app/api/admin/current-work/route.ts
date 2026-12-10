import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/src/lib/adminSessionServer';
import type { CurrentWorkItem } from '@/src/lib/cmsTypes';
import {
  isValidCurrentWorkId,
  normalizeCurrentWorkRow,
  sanitizeCurrentWorkPayload,
  type RawCurrentWorkRow,
} from '@/src/lib/currentWork';
import {
  getSupabaseDiagnosticHint,
  getSupabaseServerClient,
  logSupabaseError,
} from '@/src/lib/supabaseServer';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};

const SELECT_COLUMNS =
  'id, title, stage, summary, current_focus, stack, preview_image_url, repo_url, is_visible, sort_order, updated_at';

export async function GET() {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { items: [] as CurrentWorkItem[], configured: false },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const { data, error } = await supabase
      .from('current_work')
      .select(SELECT_COLUMNS)
      .order('sort_order', { ascending: true })
      .order('updated_at', { ascending: false });

    if (error) {
      const code = logSupabaseError(
        'api/admin/current-work',
        'GET current_work failed',
        error,
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Unable to load current work items.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    const items = ((data ?? []) as RawCurrentWorkRow[])
      .map(normalizeCurrentWorkRow)
      .filter((item): item is CurrentWorkItem => item !== null);

    return NextResponse.json(
      { items, configured: true },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    const code = logSupabaseError(
      'api/admin/current-work',
      'Unexpected GET failure',
      err,
    );
    return NextResponse.json(
      {
        code,
        hint: getSupabaseDiagnosticHint(code),
        error: 'Unable to load current work items.',
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json(
        { error: 'Invalid current work payload.' },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const sanitized = sanitizeCurrentWorkPayload(body);
  if (!sanitized.ok) {
    return NextResponse.json(
      { error: sanitized.error },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase is not configured.' },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const record = { ...sanitized.record };

    // Auto-append sort_order if omitted
    if (
      typeof body.sort_order !== 'number' ||
      !Number.isFinite(body.sort_order)
    ) {
      const { data: existingRows } = await supabase
        .from('current_work')
        .select('sort_order')
        .order('sort_order', { ascending: false })
        .limit(1);

      const maxOrder =
        existingRows && existingRows.length > 0
          ? Number(existingRows[0].sort_order)
          : -1;
      record.sort_order = Number.isFinite(maxOrder) ? maxOrder + 1 : 0;
    }

    // Prevent ID collisions cleanly
    const explicitId =
      typeof body.id === 'string' && body.id.trim().length > 0;
    const { data: collision } = await supabase
      .from('current_work')
      .select('id')
      .eq('id', record.id)
      .maybeSingle();

    if (collision) {
      if (explicitId) {
        return NextResponse.json(
          { error: `A build with id "${record.id}" already exists.` },
          { status: 409, headers: NO_STORE_HEADERS },
        );
      }
      record.id = `${record.id.slice(0, 88)}-${randomUUID().slice(0, 4)}`;
    }

    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from('current_work')
      .insert({
        id: record.id,
        title: record.title,
        stage: record.stage,
        summary: record.summary,
        current_focus: record.current_focus,
        stack: record.stack,
        preview_image_url: record.preview_image_url,
        repo_url: record.repo_url,
        is_visible: record.is_visible,
        sort_order: record.sort_order,
        updated_at: now,
      })
      .select(SELECT_COLUMNS)
      .maybeSingle();

    if (error || !data) {
      const code = logSupabaseError(
        'api/admin/current-work',
        'POST current_work failed',
        error ?? new Error('Insert returned no row'),
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Could not create current work item.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    revalidatePath('/');
    revalidatePath('/admin');

    return NextResponse.json(
      { ok: true, item: normalizeCurrentWorkRow(data as RawCurrentWorkRow) },
      { status: 201, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    const code = logSupabaseError(
      'api/admin/current-work',
      'Unexpected POST failure',
      err,
    );
    return NextResponse.json(
      {
        code,
        hint: getSupabaseDiagnosticHint(code),
        error: 'Could not create current work item.',
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json(
        { error: 'Invalid request payload.' },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase is not configured.' },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  const now = new Date().toISOString();

  // Action 1: Batch reorder
  if (body.action === 'reorder') {
    if (
      !Array.isArray(body.items) ||
      body.items.length === 0 ||
      body.items.length > 100
    ) {
      return NextResponse.json(
        { error: 'Provide a non-empty items array to reorder.' },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    const updates: { id: string; sort_order: number }[] = [];
    for (const entry of body.items) {
      if (!entry || typeof entry !== 'object') {
        return NextResponse.json(
          { error: 'Invalid reorder item.' },
          { status: 400, headers: NO_STORE_HEADERS },
        );
      }
      const item = entry as Record<string, unknown>;
      const sortNum = Number(item.sort_order);
      if (!isValidCurrentWorkId(item.id) || !Number.isFinite(sortNum)) {
        return NextResponse.json(
          { error: 'Each reorder item must include valid id and sort_order.' },
          { status: 400, headers: NO_STORE_HEADERS },
        );
      }
      updates.push({
        id: item.id.trim(),
        sort_order: Math.max(0, Math.min(9999, Math.round(sortNum))),
      });
    }

    try {
      const results = await Promise.all(
        updates.map((u) =>
          supabase
            .from('current_work')
            .update({ sort_order: u.sort_order, updated_at: now })
            .eq('id', u.id),
        ),
      );
      const firstErr = results.find((r) => r.error)?.error;
      if (firstErr) {
        const code = logSupabaseError(
          'api/admin/current-work',
          'PUT reorder failed',
          firstErr,
        );
        return NextResponse.json(
          {
            code,
            hint: getSupabaseDiagnosticHint(code),
            error: 'Could not update build order.',
          },
          { status: 500, headers: NO_STORE_HEADERS },
        );
      }

      revalidatePath('/');
      revalidatePath('/admin');

      return NextResponse.json(
        { ok: true, updatedCount: updates.length },
        { status: 200, headers: NO_STORE_HEADERS },
      );
    } catch (err) {
      const code = logSupabaseError(
        'api/admin/current-work',
        'Unexpected reorder failure',
        err,
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Could not update build order.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }
  }

  // Action 2: Quick visibility toggle
  if (body.action === 'toggle_visibility') {
    if (
      !isValidCurrentWorkId(body.id) ||
      typeof body.is_visible !== 'boolean'
    ) {
      return NextResponse.json(
        { error: 'Provide a valid build id and boolean is_visible.' },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    try {
      const { data, error } = await supabase
        .from('current_work')
        .update({ is_visible: body.is_visible, updated_at: now })
        .eq('id', body.id.trim())
        .select(SELECT_COLUMNS)
        .maybeSingle();

      if (error) {
        const code = logSupabaseError(
          'api/admin/current-work',
          'PUT toggle_visibility failed',
          error,
        );
        return NextResponse.json(
          {
            code,
            hint: getSupabaseDiagnosticHint(code),
            error: 'Could not update build visibility.',
          },
          { status: 500, headers: NO_STORE_HEADERS },
        );
      }

      if (!data) {
        return NextResponse.json(
          { error: 'Build not found.' },
          { status: 404, headers: NO_STORE_HEADERS },
        );
      }

      revalidatePath('/');
      revalidatePath('/admin');

      return NextResponse.json(
        { ok: true, item: normalizeCurrentWorkRow(data as RawCurrentWorkRow) },
        { status: 200, headers: NO_STORE_HEADERS },
      );
    } catch (err) {
      const code = logSupabaseError(
        'api/admin/current-work',
        'Unexpected visibility toggle failure',
        err,
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Could not update build visibility.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }
  }

  // Action 3: Full update
  if (!isValidCurrentWorkId(body.id)) {
    return NextResponse.json(
      { error: 'Provide a valid build id to update.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const sanitized = sanitizeCurrentWorkPayload(body);
  if (!sanitized.ok) {
    return NextResponse.json(
      { error: sanitized.error },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const targetId = body.id.trim();

  try {
    const { data, error } = await supabase
      .from('current_work')
      .update({
        title: sanitized.record.title,
        stage: sanitized.record.stage,
        summary: sanitized.record.summary,
        current_focus: sanitized.record.current_focus,
        stack: sanitized.record.stack,
        preview_image_url: sanitized.record.preview_image_url,
        repo_url: sanitized.record.repo_url,
        is_visible: sanitized.record.is_visible,
        sort_order: sanitized.record.sort_order,
        updated_at: now,
      })
      .eq('id', targetId)
      .select(SELECT_COLUMNS)
      .maybeSingle();

    if (error) {
      const code = logSupabaseError(
        'api/admin/current-work',
        'PUT current_work update failed',
        error,
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Could not save build updates.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: 'Build not found.' },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    revalidatePath('/');
    revalidatePath('/admin');

    return NextResponse.json(
      { ok: true, item: normalizeCurrentWorkRow(data as RawCurrentWorkRow) },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    const code = logSupabaseError(
      'api/admin/current-work',
      'Unexpected PUT failure',
      err,
    );
    return NextResponse.json(
      {
        code,
        hint: getSupabaseDiagnosticHint(code),
        error: 'Could not save build updates.',
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  let buildId: unknown = req.nextUrl.searchParams.get('id');
  if (!buildId) {
    try {
      const parsed = await req.json();
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        buildId = (parsed as Record<string, unknown>).id;
      }
    } catch {
      // handled below
    }
  }

  if (!isValidCurrentWorkId(buildId)) {
    return NextResponse.json(
      { error: 'Provide a valid build id to delete.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase is not configured.' },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const { data, error } = await supabase
      .from('current_work')
      .delete()
      .eq('id', buildId.trim())
      .select('id')
      .maybeSingle();

    if (error) {
      const code = logSupabaseError(
        'api/admin/current-work',
        'DELETE current_work failed',
        error,
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Could not delete build.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: 'Build not found.' },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    revalidatePath('/');
    revalidatePath('/admin');

    return NextResponse.json(
      { ok: true, deleted: true, id: (data as { id: string }).id },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    const code = logSupabaseError(
      'api/admin/current-work',
      'Unexpected DELETE failure',
      err,
    );
    return NextResponse.json(
      {
        code,
        hint: getSupabaseDiagnosticHint(code),
        error: 'Could not delete build.',
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
