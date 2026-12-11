import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/src/lib/adminSessionServer';
import type { CmsCertificateRecord } from '@/src/lib/cmsTypes';
import {
  getDefaultSeedCertificates,
  normalizeCertificateData,
  sanitizeCertificatePayload,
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

interface RawCertificateRow {
  id: string;
  sort_order: number;
  is_visible: boolean;
  data: unknown;
  updated_at?: string;
}

function mapRawRow(row: RawCertificateRow, fallbackIdx: number): CmsCertificateRecord {
  const sortOrder = Number(row.sort_order) || 0;
  return {
    id: row.id,
    sort_order: sortOrder,
    is_visible: Boolean(row.is_visible),
    data: normalizeCertificateData(
      row.data,
      row.id,
      String(fallbackIdx + 1).padStart(2, '0'),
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
      { certificates: [] as CmsCertificateRecord[], configured: false },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const { data, error } = await supabase
      .from('portfolio_certificates')
      .select('id, sort_order, is_visible, data, updated_at')
      .order('sort_order', { ascending: true });

    if (error) {
      const code = logSupabaseError(
        'api/admin/certificates',
        'GET portfolio_certificates failed',
        error,
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Unable to load certificates.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    const certificates = ((data ?? []) as RawCertificateRow[]).map(mapRawRow);

    return NextResponse.json(
      { certificates, configured: true },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    const code = logSupabaseError(
      'api/admin/certificates',
      'Unexpected GET failure',
      err,
    );
    return NextResponse.json(
      {
        code,
        hint: getSupabaseDiagnosticHint(code),
        error: 'Unable to load certificates.',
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
        { error: 'Invalid certificate payload.' },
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

  const sanitized = sanitizeCertificatePayload(body);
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

    const { data: existingAny, error: countCheckError } = await supabase
      .from('portfolio_certificates')
      .select('id')
      .limit(1);

    if (countCheckError) {
      const code = logSupabaseError(
        'api/admin/certificates',
        'Pre-create empty-table check failed',
        countCheckError,
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Could not verify existing certificates before saving.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    if (!existingAny || existingAny.length === 0) {
      const seedCerts = getDefaultSeedCertificates();
      const { error: seedErr } = await supabase
        .from('portfolio_certificates')
        .upsert(
          seedCerts.map((item) => ({
            id: item.id,
            sort_order: item.sort_order,
            is_visible: item.is_visible,
            data: item.data,
            updated_at: now,
          })),
          { onConflict: 'id', ignoreDuplicates: true },
        );

      if (seedErr) {
        const code = logSupabaseError(
          'api/admin/certificates',
          'Auto-seed portfolio_certificates failed',
          seedErr,
        );
        return NextResponse.json(
          {
            code,
            hint: getSupabaseDiagnosticHint(code),
            error:
              'Could not preserve built-in certificates before creating your entry.',
          },
          { status: 500, headers: NO_STORE_HEADERS },
        );
      }
      autoSeededCount = seedCerts.length;
    }

    if (
      autoSeededCount > 0 ||
      typeof body.sort_order !== 'number' ||
      !Number.isFinite(body.sort_order)
    ) {
      const { data: existingRows } = await supabase
        .from('portfolio_certificates')
        .select('sort_order')
        .order('sort_order', { ascending: false })
        .limit(1);

      const maxOrder =
        existingRows && existingRows.length > 0
          ? Number(existingRows[0].sort_order)
          : -1;
      record.sort_order = Number.isFinite(maxOrder) ? maxOrder + 1 : 0;
    }

    const explicitId =
      typeof body.id === 'string' && body.id.trim().length > 0;
    const { data: collision } = await supabase
      .from('portfolio_certificates')
      .select('id')
      .eq('id', record.id)
      .maybeSingle();

    if (collision) {
      if (explicitId) {
        return NextResponse.json(
          { error: `A certificate with id "${record.id}" already exists.` },
          { status: 409, headers: NO_STORE_HEADERS },
        );
      }
      const uniqueSuffix = randomUUID().slice(0, 4);
      record.id = `${record.id.slice(0, 88)}-${uniqueSuffix}`;
      record.data = {
        ...record.data,
        id: record.id,
      };
    }

    const { data, error } = await supabase
      .from('portfolio_certificates')
      .insert({
        id: record.id,
        sort_order: record.sort_order,
        is_visible: record.is_visible,
        data: record.data,
        updated_at: now,
      })
      .select('id, sort_order, is_visible, data, updated_at')
      .maybeSingle();

    if (error || !data) {
      const code = logSupabaseError(
        'api/admin/certificates',
        'POST portfolio_certificates failed',
        error ?? new Error('Insert returned no row'),
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Could not create certificate.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    let refreshedCertificates: CmsCertificateRecord[] | undefined;
    if (autoSeededCount > 0) {
      const { data: allRows } = await supabase
        .from('portfolio_certificates')
        .select('id, sort_order, is_visible, data, updated_at')
        .order('sort_order', { ascending: true });
      if (Array.isArray(allRows)) {
        refreshedCertificates = (allRows as RawCertificateRow[]).map(mapRawRow);
      }
    }

    revalidatePath('/');
    revalidatePath('/admin');

    return NextResponse.json(
      {
        ok: true,
        certificate: mapRawRow(data as RawCertificateRow, record.sort_order),
        ...(refreshedCertificates
          ? { certificates: refreshedCertificates }
          : {}),
        autoSeededCount,
      },
      { status: 201, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    const code = logSupabaseError(
      'api/admin/certificates',
      'Unexpected POST failure',
      err,
    );
    return NextResponse.json(
      {
        code,
        hint: getSupabaseDiagnosticHint(code),
        error: 'Could not create certificate.',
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
            .from('portfolio_certificates')
            .update({ sort_order: u.sort_order, updated_at: now })
            .eq('id', u.id),
        ),
      );
      const firstErr = results.find((r) => r.error)?.error;
      if (firstErr) {
        const code = logSupabaseError(
          'api/admin/certificates',
          'PUT reorder portfolio_certificates failed',
          firstErr,
        );
        return NextResponse.json(
          {
            code,
            hint: getSupabaseDiagnosticHint(code),
            error: 'Could not update certificate order.',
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
        'api/admin/certificates',
        'Unexpected reorder failure',
        err,
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Could not update certificate order.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }
  }

  // Action 2: Quick visibility toggle
  if (body.action === 'toggle_visibility') {
    if (!isValidRecordId(body.id) || typeof body.is_visible !== 'boolean') {
      return NextResponse.json(
        { error: 'Provide a valid certificate id and boolean is_visible.' },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    try {
      const { data, error } = await supabase
        .from('portfolio_certificates')
        .update({ is_visible: body.is_visible, updated_at: now })
        .eq('id', body.id.trim())
        .select('id, sort_order, is_visible, data, updated_at')
        .maybeSingle();

      if (error) {
        const code = logSupabaseError(
          'api/admin/certificates',
          'PUT toggle_visibility failed',
          error,
        );
        return NextResponse.json(
          {
            code,
            hint: getSupabaseDiagnosticHint(code),
            error: 'Could not update certificate visibility.',
          },
          { status: 500, headers: NO_STORE_HEADERS },
        );
      }

      if (!data) {
        return NextResponse.json(
          { error: 'Certificate not found.' },
          { status: 404, headers: NO_STORE_HEADERS },
        );
      }

      revalidatePath('/');
      revalidatePath('/admin');

      return NextResponse.json(
        {
          ok: true,
          certificate: mapRawRow(
            data as RawCertificateRow,
            Number((data as RawCertificateRow).sort_order) || 0,
          ),
        },
        { status: 200, headers: NO_STORE_HEADERS },
      );
    } catch (err) {
      const code = logSupabaseError(
        'api/admin/certificates',
        'Unexpected visibility toggle failure',
        err,
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Could not update certificate visibility.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }
  }

  // Action 3: Full update
  if (!isValidRecordId(body.id)) {
    return NextResponse.json(
      { error: 'Provide a valid certificate id to update.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const sanitized = sanitizeCertificatePayload(body);
  if (!sanitized.ok) {
    return NextResponse.json(
      { error: sanitized.error },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const targetId = body.id.trim();

  try {
    const { data, error } = await supabase
      .from('portfolio_certificates')
      .update({
        sort_order: sanitized.record.sort_order,
        is_visible: sanitized.record.is_visible,
        data: {
          ...sanitized.record.data,
          id: targetId,
        },
        updated_at: now,
      })
      .eq('id', targetId)
      .select('id, sort_order, is_visible, data, updated_at')
      .maybeSingle();

    if (error) {
      const code = logSupabaseError(
        'api/admin/certificates',
        'PUT portfolio_certificates update failed',
        error,
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Could not save certificate updates.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: 'Certificate not found.' },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    revalidatePath('/');
    revalidatePath('/admin');

    return NextResponse.json(
      {
        ok: true,
        certificate: mapRawRow(
          data as RawCertificateRow,
          sanitized.record.sort_order,
        ),
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    const code = logSupabaseError(
      'api/admin/certificates',
      'Unexpected PUT failure',
      err,
    );
    return NextResponse.json(
      {
        code,
        hint: getSupabaseDiagnosticHint(code),
        error: 'Could not save certificate updates.',
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  let certId: unknown = req.nextUrl.searchParams.get('id');
  if (!certId) {
    try {
      const parsed = await req.json();
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        certId = (parsed as Record<string, unknown>).id;
      }
    } catch {
      // handled below
    }
  }

  if (!isValidRecordId(certId)) {
    return NextResponse.json(
      { error: 'Provide a valid certificate id to delete.' },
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
      .from('portfolio_certificates')
      .delete()
      .eq('id', certId.trim())
      .select('id')
      .maybeSingle();

    if (error) {
      const code = logSupabaseError(
        'api/admin/certificates',
        'DELETE portfolio_certificates failed',
        error,
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Could not delete certificate.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: 'Certificate not found.' },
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
      'api/admin/certificates',
      'Unexpected DELETE failure',
      err,
    );
    return NextResponse.json(
      {
        code,
        hint: getSupabaseDiagnosticHint(code),
        error: 'Could not delete certificate.',
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
