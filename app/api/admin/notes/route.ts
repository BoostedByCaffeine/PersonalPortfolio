import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { isValidUuid } from '@/src/lib/adminAuth';
import { requireAdminSession } from '@/src/lib/adminSessionServer';
import {
  NOTE_OWNER_REPLY_MAX_LEN,
  type VisitorStampId,
} from '@/src/lib/notesValidation';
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
  readonly stamp_id?: VisitorStampId | null;
  readonly paper_stock?: string | null;
  readonly owner_reply?: string | null;
  readonly owner_reply_at?: string | null;
}

function isMissingColumnError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const rec = error as { code?: unknown; message?: unknown };
  const code = typeof rec.code === 'string' ? rec.code : '';
  const msg = typeof rec.message === 'string' ? rec.message.toLowerCase() : '';
  return (
    code === '42703' ||
    code === 'PGRST204' ||
    (msg.includes('column') && msg.includes('does not exist'))
  );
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
    let { data, error } = await supabase
      .from('visitor_notes')
      .select(
        'id, author_name, author_role, message, is_visible, created_at, stamp_id, paper_stock, owner_reply, owner_reply_at',
      )
      .order('created_at', { ascending: false })
      .limit(MAX_ADMIN_NOTES);

    if (error && isMissingColumnError(error)) {
      const legacy = await supabase
        .from('visitor_notes')
        .select('id, author_name, author_role, message, is_visible, created_at')
        .order('created_at', { ascending: false })
        .limit(MAX_ADMIN_NOTES);
      data = legacy.data as typeof data;
      error = legacy.error;
    }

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

  const hasVisibility = typeof body.is_visible === 'boolean';
  const hasReply = body.owner_reply !== undefined;

  if (!isValidUuid(body.id) || (!hasVisibility && !hasReply)) {
    return NextResponse.json(
      {
        error:
          'Provide a valid note id and either boolean is_visible or owner_reply.',
      },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const updatePatch: Record<string, unknown> = {};
  if (hasVisibility) {
    updatePatch.is_visible = body.is_visible;
  }
  if (hasReply) {
    if (body.owner_reply === null) {
      updatePatch.owner_reply = null;
      updatePatch.owner_reply_at = null;
    } else if (typeof body.owner_reply === 'string') {
      const cleaned = body.owner_reply.replace(/\s+/g, ' ').trim();
      if (cleaned.length === 0) {
        updatePatch.owner_reply = null;
        updatePatch.owner_reply_at = null;
      } else {
        updatePatch.owner_reply = cleaned.slice(0, NOTE_OWNER_REPLY_MAX_LEN);
        updatePatch.owner_reply_at = new Date().toISOString();
      }
    } else {
      return NextResponse.json(
        { error: 'owner_reply must be a string or null.' },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase is not configured.' },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  try {
    let { data, error } = await supabase
      .from('visitor_notes')
      .update(updatePatch)
      .eq('id', body.id.trim())
      .select(
        'id, author_name, author_role, message, is_visible, created_at, stamp_id, paper_stock, owner_reply, owner_reply_at',
      )
      .maybeSingle();

    if (error && isMissingColumnError(error)) {
      if (hasReply) {
        return NextResponse.json(
          {
            error:
              'Owner reply columns are not installed yet. Re-run the latest supabase/schema.sql migration in Supabase SQL Editor.',
          },
          { status: 400, headers: NO_STORE_HEADERS },
        );
      }
      const legacy = await supabase
        .from('visitor_notes')
        .update({ is_visible: body.is_visible })
        .eq('id', body.id.trim())
        .select('id, author_name, author_role, message, is_visible, created_at')
        .maybeSingle();
      data = legacy.data as typeof data;
      error = legacy.error;
    }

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
          error: 'Could not update note.',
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
        error: 'Could not update note.',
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
