import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/src/lib/adminSessionServer';
import { isValidUuid } from '@/src/lib/adminAuth';
import { getSupabaseServerClient, logSupabaseError } from '@/src/lib/supabaseServer';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};

export async function GET() {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ logs: [], configured: false }, { status: 200, headers: NO_STORE_HEADERS });
  }

  const { data, error } = await supabase
    .from('companion_chat_logs')
    .select(
      'id, session_hash, user_message, assistant_reply, mode, model, promoted_to_faq, created_at',
    )
    .order('created_at', { ascending: false })
    .limit(60);

  if (error) {
    logSupabaseError('api/admin/chat-logs', 'GET failed', error);
    return NextResponse.json(
      { logs: [], error: 'Unable to load chat logs. Ensure schema.sql Pass 3 is applied.' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  return NextResponse.json(
    { logs: data ?? [], configured: true },
    { status: 200, headers: NO_STORE_HEADERS },
  );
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
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: 'Invalid log ID.' }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase not configured.' }, { status: 503, headers: NO_STORE_HEADERS });
  }

  const { error } = await supabase
    .from('companion_chat_logs')
    .update({ promoted_to_faq: Boolean(body.promoted_to_faq) })
    .eq('id', id);

  if (error) {
    logSupabaseError('api/admin/chat-logs', 'PATCH failed', error);
    return NextResponse.json({ error: 'Update failed.' }, { status: 500, headers: NO_STORE_HEADERS });
  }

  return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE_HEADERS });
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
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: 'Invalid log ID.' }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase not configured.' }, { status: 503, headers: NO_STORE_HEADERS });
  }

  const { error } = await supabase
    .from('companion_chat_logs')
    .delete()
    .eq('id', id);

  if (error) {
    logSupabaseError('api/admin/chat-logs', 'DELETE failed', error);
    return NextResponse.json({ error: 'Delete failed.' }, { status: 500, headers: NO_STORE_HEADERS });
  }

  return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE_HEADERS });
}
