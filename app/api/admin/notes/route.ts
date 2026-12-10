import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { isValidUuid } from '@/src/lib/adminAuth';
import { requireAdminSession } from '@/src/lib/adminSessionServer';
import {
  getSupabaseDiagnosticHint,
  getSupabaseServerClient,
  logSupabaseError,
} from '@/src/lib/supabaseServer';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};

const MAX_ADMIN_NOTES = 100;

export interface AdminVisitorNote {
  readonly id: string;
  readonly author_name: string;
  readonly author_role: string;
  readonly message: string;
  readonly is_visible: boolean;
  readonly created_at: string;
}

export async function GET() {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      {
        notes: [] as AdminVisitorNote[],
        counts: { total: 0, visible: 0, hidden: 0 },
        configured: false,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const { data, error } = await supabase
      .from('visitor_notes')
      .select('id, author_name, author_role, message, is_visible, created_at')
      .order('created_at', { ascending: false })
      .limit(MAX_ADMIN_NOTES);

    if (error) {
      const code = logSupabaseError(
        'api/admin/notes',
        'GET visitor_notes failed',
        error,
      );
      return NextResponse.json(
        {
          notes: [] as AdminVisitorNote[],
          counts: { total: 0, visible: 0, hidden: 0 },
          configured: true,
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Unable to load visitor notes.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    const notes = (data ?? []) as AdminVisitorNote[];
    const visible = notes.filter((n) => n.is_visible).length;
    const hidden = notes.length - visible;

    return NextResponse.json(
      {
        notes,
        counts: {
          total: notes.length,
          visible,
          hidden,
        },
        configured: true,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    const code = logSupabaseError(
      'api/admin/notes',
      'Unexpected GET failure',
      err,
    );
    return NextResponse.json(
      {
        notes: [] as AdminVisitorNote[],
        counts: { total: 0, visible: 0, hidden: 0 },
        configured: true,
        code,
        hint: getSupabaseDiagnosticHint(code),
        error: 'Unable to load visitor notes.',
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}

export async function PATCH(req: NextRequest) {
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

  if (!isValidUuid(body.id) || typeof body.is_visible !== 'boolean') {
    return NextResponse.json(
      { error: 'Provide a valid note id and boolean is_visible value.' },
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
      .from('visitor_notes')
      .update({ is_visible: body.is_visible })
      .eq('id', body.id.trim())
      .select('id, author_name, author_role, message, is_visible, created_at')
      .maybeSingle();

    if (error) {
      const code = logSupabaseError(
        'api/admin/notes',
        'PATCH visitor_notes failed',
        error,
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Could not update note visibility.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: 'Note not found.' },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    revalidatePath('/');

    return NextResponse.json(
      { note: data as AdminVisitorNote },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    const code = logSupabaseError(
      'api/admin/notes',
      'Unexpected PATCH failure',
      err,
    );
    return NextResponse.json(
      {
        code,
        hint: getSupabaseDiagnosticHint(code),
        error: 'Could not update note visibility.',
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  let noteId: unknown = req.nextUrl.searchParams.get('id');
  if (!noteId) {
    try {
      const parsed = await req.json();
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        noteId = (parsed as Record<string, unknown>).id;
      }
    } catch {
      // Allow empty body if id was missing; handled by validation below
    }
  }

  if (!isValidUuid(noteId)) {
    return NextResponse.json(
      { error: 'Provide a valid note id to delete.' },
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
      .from('visitor_notes')
      .delete()
      .eq('id', noteId.trim())
      .select('id')
      .maybeSingle();

    if (error) {
      const code = logSupabaseError(
        'api/admin/notes',
        'DELETE visitor_notes failed',
        error,
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error: 'Could not delete note.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: 'Note not found.' },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    revalidatePath('/');

    return NextResponse.json(
      { deleted: true, id: (data as { id: string }).id },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    const code = logSupabaseError(
      'api/admin/notes',
      'Unexpected DELETE failure',
      err,
    );
    return NextResponse.json(
      {
        code,
        hint: getSupabaseDiagnosticHint(code),
        error: 'Could not delete note.',
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
