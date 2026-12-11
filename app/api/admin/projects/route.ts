import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/src/lib/adminSessionServer';
import type { CmsProjectRecord, CmsProjectSection } from '@/src/lib/cmsTypes';
import {
  getDefaultSeedProjects,
  isCmsProjectSection,
  normalizeProjectData,
  sanitizeProjectPayload,
} from '@/src/lib/cmsValidation';
import {
  getSupabaseDiagnosticHint,
  getSupabaseServerClient,
  logSupabaseError,
} from '@/src/lib/supabaseServer';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};

interface RawProjectRow {
  id: string;
  section: string;
  sort_order: number;
  is_visible: boolean;
  data: unknown;
  updated_at?: string;
}

function mapRawRow(row: RawProjectRow): CmsProjectRecord | null {
  if (!isCmsProjectSection(row.section)) return null;
  const section: CmsProjectSection = row.section;
  const sortOrder = Number(row.sort_order) || 0;
  return {
    id: row.id,
    section,
    sort_order: sortOrder,
    is_visible: Boolean(row.is_visible),
    data: normalizeProjectData(
      row.data,
      section,
      row.id,
      String(sortOrder + 1).padStart(2, '0'),
    ),
    updated_at: row.updated_at,
  };
}

function isValidRecordId(id: unknown): id is string {
  return (
    typeof id === 'string' &&
    id.trim().length > 0 &&
    id.trim().length <= 120 &&
    /^[a-zA-Z0-9_-]+$/.test(id.trim())
  );
}

export async function GET() {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { projects: [] as CmsProjectRecord[], configured: false },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const { data, error } = await supabase
      .from('portfolio_projects')
      .select('id, section, sort_order, is_visible, data, updated_at')
      .order('sort_order', { ascending: true });

    if (error) {
      const code = logSupabaseError(
        'api/admin/projects',
        'GET portfolio_projects failed',
        error,
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Unable to load projects.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    const projects = ((data ?? []) as RawProjectRow[])
      .map(mapRawRow)
      .filter((item): item is CmsProjectRecord => item !== null);

    return NextResponse.json(
      { projects, configured: true },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    const code = logSupabaseError(
      'api/admin/projects',
      'Unexpected GET failure',
      err,
    );
    return NextResponse.json(
      {
        code,
        hint: getSupabaseDiagnosticHint(code),
        error: 'Unable to load projects.',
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
        { error: 'Invalid project payload.' },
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

  const sanitized = sanitizeProjectPayload(body);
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
    const now = new Date().toISOString();
    let autoSeededCount = 0;

    // Auto-seed built-in defaults if portfolio_projects is currently empty so adding
    // a first custom project never causes the 9 built-in projects to disappear.
    const { data: existingAny, error: countCheckError } = await supabase
      .from('portfolio_projects')
      .select('id')
      .limit(1);

    if (countCheckError) {
      const code = logSupabaseError(
        'api/admin/projects',
        'Pre-create empty-table check failed',
        countCheckError,
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Could not verify existing projects before saving.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    if (!existingAny || existingAny.length === 0) {
      const seedProjects = getDefaultSeedProjects();
      const { error: seedErr } = await supabase
        .from('portfolio_projects')
        .upsert(
          seedProjects.map((item) => ({
            id: item.id,
            section: item.section,
            sort_order: item.sort_order,
            is_visible: item.is_visible,
            data: item.data,
            updated_at: now,
          })),
          { onConflict: 'id', ignoreDuplicates: true },
        );

      if (seedErr) {
        const code = logSupabaseError(
          'api/admin/projects',
          'Auto-seed portfolio_projects failed',
          seedErr,
        );
        return NextResponse.json(
          {
            code,
            hint: getSupabaseDiagnosticHint(code),
            error: 'Could not preserve built-in projects before creating your entry.',
          },
          { status: 500, headers: NO_STORE_HEADERS },
        );
      }
      autoSeededCount = seedProjects.length;
    }

    // Auto-append at end of section when sort_order was omitted OR defaults were just auto-seeded
    if (
      autoSeededCount > 0 ||
      typeof body.sort_order !== 'number' ||
      !Number.isFinite(body.sort_order)
    ) {
      const { data: existingSectionRows } = await supabase
        .from('portfolio_projects')
        .select('sort_order')
        .eq('section', record.section)
        .order('sort_order', { ascending: false })
        .limit(1);

      const maxOrder =
        existingSectionRows && existingSectionRows.length > 0
          ? Number(existingSectionRows[0].sort_order)
          : -1;
      record.sort_order = Number.isFinite(maxOrder) ? maxOrder + 1 : 0;
    }

    // Ensure generated IDs never collide with existing rows
    const explicitId =
      typeof body.id === 'string' && body.id.trim().length > 0;
    const { data: collision } = await supabase
      .from('portfolio_projects')
      .select('id')
      .eq('id', record.id)
      .maybeSingle();

    if (collision) {
      if (explicitId) {
        return NextResponse.json(
          { error: `A project with id "${record.id}" already exists.` },
          { status: 409, headers: NO_STORE_HEADERS },
        );
      }
      const uniqueSuffix = randomUUID().slice(0, 4);
      record.id = `${record.id.slice(0, 88)}-${uniqueSuffix}`;
      record.data = {
        ...record.data,
        id: record.id,
        slug: `${record.data.slug.slice(0, 56)}-${uniqueSuffix}`,
      };
    }

    const { data, error } = await supabase
      .from('portfolio_projects')
      .insert({
        id: record.id,
        section: record.section,
        sort_order: record.sort_order,
        is_visible: record.is_visible,
        data: record.data,
        updated_at: now,
      })
      .select('id, section, sort_order, is_visible, data, updated_at')
      .maybeSingle();

    if (error || !data) {
      const code = logSupabaseError(
        'api/admin/projects',
        'POST portfolio_projects failed',
        error ?? new Error('Insert returned no row'),
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Could not create project.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    let refreshedProjects: CmsProjectRecord[] | undefined;
    if (autoSeededCount > 0) {
      const { data: allRows } = await supabase
        .from('portfolio_projects')
        .select('id, section, sort_order, is_visible, data, updated_at')
        .order('sort_order', { ascending: true });
      if (Array.isArray(allRows)) {
        refreshedProjects = (allRows as RawProjectRow[])
          .map(mapRawRow)
          .filter((item): item is CmsProjectRecord => item !== null);
      }
    }

    revalidatePath('/');
    revalidatePath('/admin');

    return NextResponse.json(
      {
        ok: true,
        project: mapRawRow(data as RawProjectRow),
        ...(refreshedProjects ? { projects: refreshedProjects } : {}),
        autoSeededCount,
      },
      { status: 201, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    const code = logSupabaseError(
      'api/admin/projects',
      'Unexpected POST failure',
      err,
    );
    return NextResponse.json(
      {
        code,
        hint: getSupabaseDiagnosticHint(code),
        error: 'Could not create project.',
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

  // Action 1: Batch reorder within section
  if (body.action === 'reorder') {
    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 100) {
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
      if (!isValidRecordId(item.id) || !Number.isFinite(sortNum)) {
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
            .from('portfolio_projects')
            .update({ sort_order: u.sort_order, updated_at: now })
            .eq('id', u.id),
        ),
      );
      const firstErr = results.find((r) => r.error)?.error;
      if (firstErr) {
        const code = logSupabaseError(
          'api/admin/projects',
          'PUT reorder portfolio_projects failed',
          firstErr,
        );
        return NextResponse.json(
          {
            code,
            hint: getSupabaseDiagnosticHint(code),
            error: 'Could not update project order.',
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
        'api/admin/projects',
        'Unexpected reorder failure',
        err,
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Could not update project order.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }
  }

  // Action 2: Quick visibility toggle
  if (body.action === 'toggle_visibility') {
    if (!isValidRecordId(body.id) || typeof body.is_visible !== 'boolean') {
      return NextResponse.json(
        { error: 'Provide a valid project id and boolean is_visible.' },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    try {
      const { data, error } = await supabase
        .from('portfolio_projects')
        .update({ is_visible: body.is_visible, updated_at: now })
        .eq('id', body.id.trim())
        .select('id, section, sort_order, is_visible, data, updated_at')
        .maybeSingle();

      if (error) {
        const code = logSupabaseError(
          'api/admin/projects',
          'PUT toggle_visibility failed',
          error,
        );
        return NextResponse.json(
          {
            code,
            hint: getSupabaseDiagnosticHint(code),
            error: 'Could not update project visibility.',
          },
          { status: 500, headers: NO_STORE_HEADERS },
        );
      }

      if (!data) {
        return NextResponse.json(
          { error: 'Project not found.' },
          { status: 404, headers: NO_STORE_HEADERS },
        );
      }

      revalidatePath('/');
      revalidatePath('/admin');

      return NextResponse.json(
        { ok: true, project: mapRawRow(data as RawProjectRow) },
        { status: 200, headers: NO_STORE_HEADERS },
      );
    } catch (err) {
      const code = logSupabaseError(
        'api/admin/projects',
        'Unexpected visibility toggle failure',
        err,
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Could not update project visibility.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }
  }

  // Action 3: Full project update
  if (!isValidRecordId(body.id)) {
    return NextResponse.json(
      { error: 'Provide a valid project id to update.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const sanitized = sanitizeProjectPayload(body);
  if (!sanitized.ok) {
    return NextResponse.json(
      { error: sanitized.error },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const targetId = body.id.trim();

  try {
    const { data, error } = await supabase
      .from('portfolio_projects')
      .update({
        section: sanitized.record.section,
        sort_order: sanitized.record.sort_order,
        is_visible: sanitized.record.is_visible,
        data: {
          ...sanitized.record.data,
          id: targetId,
        },
        updated_at: now,
      })
      .eq('id', targetId)
      .select('id, section, sort_order, is_visible, data, updated_at')
      .maybeSingle();

    if (error) {
      const code = logSupabaseError(
        'api/admin/projects',
        'PUT portfolio_projects update failed',
        error,
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Could not save project updates.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: 'Project not found.' },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    revalidatePath('/');
    revalidatePath('/admin');

    return NextResponse.json(
      { ok: true, project: mapRawRow(data as RawProjectRow) },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    const code = logSupabaseError(
      'api/admin/projects',
      'Unexpected PUT failure',
      err,
    );
    return NextResponse.json(
      {
        code,
        hint: getSupabaseDiagnosticHint(code),
        error: 'Could not save project updates.',
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  let projectId: unknown = req.nextUrl.searchParams.get('id');
  if (!projectId) {
    try {
      const parsed = await req.json();
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        projectId = (parsed as Record<string, unknown>).id;
      }
    } catch {
      // handled below
    }
  }

  if (!isValidRecordId(projectId)) {
    return NextResponse.json(
      { error: 'Provide a valid project id to delete.' },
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
      .from('portfolio_projects')
      .delete()
      .eq('id', projectId.trim())
      .select('id')
      .maybeSingle();

    if (error) {
      const code = logSupabaseError(
        'api/admin/projects',
        'DELETE portfolio_projects failed',
        error,
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Could not delete project.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: 'Project not found.' },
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
      'api/admin/projects',
      'Unexpected DELETE failure',
      err,
    );
    return NextResponse.json(
      {
        code,
        hint: getSupabaseDiagnosticHint(code),
        error: 'Could not delete project.',
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
