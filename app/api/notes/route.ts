import { NextRequest, NextResponse } from 'next/server';
import {
  NOTE_RATE_LIMIT_MAX,
  NOTE_RATE_LIMIT_WINDOW_MS,
  validateNoteSubmission,
  type PublicVisitorNote,
} from '@/src/lib/notesValidation';
import {
  getSupabaseServerClient,
  hashRequesterIp,
  isSupabaseConfigured,
  logSupabaseError,
} from '@/src/lib/supabaseServer';

export const dynamic = 'force-dynamic';

const MAX_PUBLIC_NOTES = 18;

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};

export async function GET() {
  try {
    const supabase = getSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json(
        { notes: [] as PublicVisitorNote[], configured: false },
        { status: 200, headers: NO_STORE_HEADERS },
      );
    }

    const { data, error } = await supabase
      .from('visitor_notes')
      .select('id, author_name, author_role, message, created_at')
      .eq('is_visible', true)
      .order('created_at', { ascending: false })
      .limit(MAX_PUBLIC_NOTES);

    if (error) {
      const code = logSupabaseError(
        'api/notes',
        'GET visitor_notes failed',
        error,
      );
      return NextResponse.json(
        {
          notes: [] as PublicVisitorNote[],
          configured: true,
          code,
          error: 'Unable to load notes right now.',
        },
        { status: 200, headers: NO_STORE_HEADERS },
      );
    }

    return NextResponse.json(
      {
        notes: (data ?? []) as PublicVisitorNote[],
        configured: true,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    const code = logSupabaseError('api/notes', 'Unexpected GET failure', err);
    return NextResponse.json(
      {
        notes: [] as PublicVisitorNote[],
        configured: isSupabaseConfigured(),
        code,
        error: 'Unable to load notes right now.',
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  }
}

export async function POST(req: NextRequest) {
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

  const validation = validateNoteSubmission({
    author_name: body.author_name,
    author_role: body.author_role,
    message: body.message,
    website: body.website,
  });

  // Silent honeypot success: bots receive 200 OK without persisting anything
  if (validation.status === 'honeypot') {
    return NextResponse.json(
      { ok: true, configured: true, saved: false, note: null },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  }

  if (validation.status === 'invalid') {
    return NextResponse.json(
      { error: validation.error },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      {
        configured: false,
        saved: false,
        note: null,
        error:
          'Workbench dispatch is currently offline · Check back soon.',
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  }

  try {
    // Cold-start-safe 60-minute rate limit keyed by salted SHA-256 requester IP
    const ipHash = hashRequesterIp(req.headers);
    const windowStartIso = new Date(
      Date.now() - NOTE_RATE_LIMIT_WINDOW_MS,
    ).toISOString();

    const { count, error: countError } = await supabase
      .from('visitor_notes')
      .select('id', { count: 'exact', head: true })
      .eq('ip_hash', ipHash)
      .gte('created_at', windowStartIso);

    if (countError) {
      const code = logSupabaseError(
        'api/notes',
        'POST rate-limit check failed',
        countError,
      );
      return NextResponse.json(
        {
          code,
          error: 'Unable to verify posting limit. Please try again shortly.',
        },
        { status: 503, headers: NO_STORE_HEADERS },
      );
    }

    if ((count ?? 0) >= NOTE_RATE_LIMIT_MAX) {
      return NextResponse.json(
        {
          error:
            'Rate limit reached — you can post up to 2 notes per hour. Thank you for visiting.',
        },
        { status: 429, headers: NO_STORE_HEADERS },
      );
    }

    const { data, error: insertError } = await supabase
      .from('visitor_notes')
      .insert({
        author_name: validation.data.author_name,
        author_role: validation.data.author_role,
        message: validation.data.message,
        ip_hash: ipHash,
        is_visible: true,
      })
      .select('id, author_name, author_role, message, created_at')
      .single();

    if (insertError || !data) {
      const code = logSupabaseError(
        'api/notes',
        'POST insert visitor_notes failed',
        insertError ?? new Error('Insert succeeded without returning a row'),
      );
      return NextResponse.json(
        {
          code,
          error: 'Could not save your note right now. Please try again.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    return NextResponse.json(
      {
        configured: true,
        saved: true,
        note: data as PublicVisitorNote,
      },
      { status: 201, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    const code = logSupabaseError('api/notes', 'Unexpected POST failure', err);
    return NextResponse.json(
      {
        code,
        error: 'Could not save your note right now. Please try again.',
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
