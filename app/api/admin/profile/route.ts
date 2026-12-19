import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/src/lib/adminSessionServer';
import {
  getDefaultCmsProfile,
  mergeCmsProfile,
  sanitizeProfilePayload,
} from '@/src/lib/cmsValidation';
import { mergeShowcaseLayoutConfig } from '@/src/lib/showcaseLayout';
import {
  getSupabaseDiagnosticHint,
  getSupabaseServerClient,
  logSupabaseError,
} from '@/src/lib/supabaseServer';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};

export async function GET() {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      {
        profile: getDefaultCmsProfile(),
        existsInDb: false,
        configured: false,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const { data, error } = await supabase
      .from('portfolio_profile')
      .select('id, data, updated_at')
      .eq('id', 'main')
      .maybeSingle();

    if (error) {
      const code = logSupabaseError(
        'api/admin/profile',
        'GET portfolio_profile failed',
        error,
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Unable to load profile record.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    const existsInDb = Boolean(data?.data);
    const profile = existsInDb
      ? mergeCmsProfile(data?.data)
      : getDefaultCmsProfile();

    return NextResponse.json(
      {
        profile,
        existsInDb,
        updatedAt: data?.updated_at ?? null,
        configured: true,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    const code = logSupabaseError(
      'api/admin/profile',
      'Unexpected GET failure',
      err,
    );
    return NextResponse.json(
      {
        code,
        hint: getSupabaseDiagnosticHint(code),
        error: 'Unable to load profile record.',
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const sanitized = sanitizeProfilePayload(body);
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
    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from('portfolio_profile')
      .upsert(
        {
          id: 'main',
          data: sanitized.data,
          updated_at: now,
        },
        { onConflict: 'id' },
      )
      .select('id, data, updated_at')
      .maybeSingle();

    if (error) {
      const code = logSupabaseError(
        'api/admin/profile',
        'PUT portfolio_profile failed',
        error,
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Could not save profile changes.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    revalidatePath('/');
    revalidatePath('/admin');

    return NextResponse.json(
      {
        ok: true,
        profile: mergeCmsProfile(data?.data ?? sanitized.data),
        updatedAt: data?.updated_at ?? now,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    const code = logSupabaseError(
      'api/admin/profile',
      'Unexpected PUT failure',
      err,
    );
    return NextResponse.json(
      {
        code,
        hint: getSupabaseDiagnosticHint(code),
        error: 'Could not save profile changes.',
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json(
      { error: 'Patch payload must be a JSON object.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const patch = body as Record<string, unknown>;
  if (
    !patch.showcaseLayout ||
    typeof patch.showcaseLayout !== 'object' ||
    Array.isArray(patch.showcaseLayout)
  ) {
    return NextResponse.json(
      { error: 'Provide a valid showcaseLayout object to update.' },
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
    const existingRes = await supabase
      .from('portfolio_profile')
      .select('id, data')
      .eq('id', 'main')
      .maybeSingle();

    if (existingRes.error) {
      const code = logSupabaseError(
        'api/admin/profile',
        'PATCH read portfolio_profile failed',
        existingRes.error,
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Could not read current profile settings.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    const baseProfile = existingRes.data?.data
      ? mergeCmsProfile(existingRes.data.data)
      : getDefaultCmsProfile();

    const nextProfile = {
      ...baseProfile,
      showcaseLayout: mergeShowcaseLayoutConfig(
        patch.showcaseLayout,
        baseProfile.showcaseLayout,
      ),
    };

    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from('portfolio_profile')
      .upsert(
        {
          id: 'main',
          data: nextProfile,
          updated_at: now,
        },
        { onConflict: 'id' },
      )
      .select('id, data, updated_at')
      .maybeSingle();

    if (error) {
      const code = logSupabaseError(
        'api/admin/profile',
        'PATCH upsert portfolio_profile failed',
        error,
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Could not save showcase layout changes.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    revalidatePath('/');
    revalidatePath('/admin');

    return NextResponse.json(
      {
        ok: true,
        profile: mergeCmsProfile(data?.data ?? nextProfile),
        updatedAt: data?.updated_at ?? now,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    const code = logSupabaseError(
      'api/admin/profile',
      'Unexpected PATCH failure',
      err,
    );
    return NextResponse.json(
      {
        code,
        hint: getSupabaseDiagnosticHint(code),
        error: 'Could not save showcase layout changes.',
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
