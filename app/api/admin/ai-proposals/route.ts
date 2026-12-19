import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { isValidUuid } from '@/src/lib/adminAuth';
import { requireAdminSession } from '@/src/lib/adminSessionServer';
import { getDefaultCmsProfile, mergeCmsProfile, slugifyIdentifier } from '@/src/lib/cmsValidation';
import { sanitizeCustomFaqEntry } from '@/src/lib/companionConfig';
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
    return NextResponse.json({ proposals: [], configured: false }, { status: 200, headers: NO_STORE_HEADERS });
  }

  const { data, error } = await supabase
    .from('ai_proposals')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(60);

  if (error) {
    logSupabaseError('api/admin/ai-proposals', 'GET failed', error);
    return NextResponse.json(
      { proposals: [], error: 'Unable to load AI proposals.' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  return NextResponse.json({ proposals: data ?? [], configured: true }, { status: 200, headers: NO_STORE_HEADERS });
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
  const decision = body.decision;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: 'Invalid proposal ID.' }, { status: 400, headers: NO_STORE_HEADERS });
  }
  if (decision !== 'approve' && decision !== 'dismiss' && decision !== 'revert') {
    return NextResponse.json({ error: 'Invalid decision.' }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase not configured.' }, { status: 503, headers: NO_STORE_HEADERS });
  }

  const { data: proposal, error: readErr } = await supabase
    .from('ai_proposals')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (readErr || !proposal) {
    return NextResponse.json({ error: 'Proposal not found.' }, { status: 404, headers: NO_STORE_HEADERS });
  }

  const payload = (proposal.payload ?? {}) as Record<string, unknown>;
  const now = new Date().toISOString();
  let nextStatus = decision === 'approve' ? 'approved' : decision === 'revert' ? 'reverted' : 'dismissed';

  if (decision === 'revert' && proposal.target_type === 'note_moderation') {
    const noteId = typeof payload.noteId === 'string' ? payload.noteId : '';
    if (isValidUuid(noteId)) {
      await supabase.from('visitor_notes').update({ is_visible: true }).eq('id', noteId);
    }
  } else if (decision === 'approve') {
    if (proposal.target_type === 'note_moderation') {
      const noteId = typeof payload.noteId === 'string' ? payload.noteId : '';
      if (isValidUuid(noteId)) {
        await supabase.from('visitor_notes').update({ is_visible: false }).eq('id', noteId);
      }
    } else if (proposal.target_type === 'faq_entry') {
      const faq = sanitizeCustomFaqEntry(
        {
          id: slugifyIdentifier(String(payload.question ?? proposal.title), 'ai-faq'),
          question: payload.question,
          keywords: Array.isArray(payload.keywords) ? payload.keywords : [],
          answer: payload.answer,
        },
        `ai-faq-${Date.now().toString(36)}`,
      );
      if (faq) {
        const { data: profileRow } = await supabase
          .from('portfolio_profile')
          .select('data')
          .eq('id', 'main')
          .maybeSingle();
        const current = profileRow?.data
          ? mergeCmsProfile(profileRow.data)
          : getDefaultCmsProfile();
        const nextProfile = {
          ...current,
          companion: {
            ...current.companion,
            customFaqs: [...current.companion.customFaqs, faq].slice(0, 40),
          },
        };
        await supabase.from('portfolio_profile').upsert(
          { id: 'main', data: nextProfile, updated_at: now },
          { onConflict: 'id' },
        );
      }
    } else if (proposal.target_type === 'current_work_draft') {
      const wipTitle =
        typeof payload.title === 'string' && payload.title.trim()
          ? payload.title.trim().slice(0, 120)
          : proposal.title.slice(0, 120);
      const wipId = `ai-${slugifyIdentifier(wipTitle, 'wip')}-${Date.now().toString(36).slice(-4)}`;
      await supabase.from('current_work').upsert(
        {
          id: wipId,
          title: wipTitle,
          stage:
            typeof payload.stage === 'string' && payload.stage.trim()
              ? payload.stage.trim().slice(0, 48)
              : 'In Development',
          summary: typeof payload.summary === 'string' ? payload.summary.slice(0, 600) : '',
          current_focus:
            typeof payload.current_focus === 'string'
              ? payload.current_focus.slice(0, 240)
              : '',
          stack: Array.isArray(payload.stack)
            ? payload.stack.map((s) => String(s).slice(0, 32)).slice(0, 10)
            : [],
          repo_url:
            typeof payload.repo_url === 'string' && /^https:\/\//i.test(payload.repo_url)
              ? payload.repo_url
              : null,
          is_visible: false, // Saved safely as hidden WIP draft so owner verifies before publishing
          sort_order: 0,
          updated_at: now,
        },
        { onConflict: 'id' },
      );
    }
  }

  const { data: updated, error: updErr } = await supabase
    .from('ai_proposals')
    .update({ status: nextStatus, resolved_at: now })
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (updErr) {
    logSupabaseError('api/admin/ai-proposals', 'PATCH update failed', updErr);
    return NextResponse.json({ error: 'Could not update proposal.' }, { status: 500, headers: NO_STORE_HEADERS });
  }

  revalidatePath('/');
  revalidatePath('/admin');

  return NextResponse.json({ ok: true, proposal: updated }, { status: 200, headers: NO_STORE_HEADERS });
}
