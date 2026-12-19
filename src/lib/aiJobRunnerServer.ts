import { GoogleGenAI } from '@google/genai';
import { resolveActiveGeminiApiKey } from './adminSecretsServer';
import {
  computeNextRunAt,
  sanitizeAiProposalDraft,
  type AiCronJobRecord,
  type AiProposalTargetType,
} from './aiCronEngine';
import { getPortfolioCmsData } from './cmsData';
import { getSupabaseServerClient, logSupabaseError } from './supabaseServer';

interface DraftProposal {
  target_type: AiProposalTargetType;
  title: string;
  rationale: string;
  payload: Record<string, unknown>;
  confidence?: number;
}

function parseJsonArrayFromText(raw: string): unknown[] {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    const parsed = JSON.parse(cleaned) as unknown;
    if (Array.isArray(parsed)) return parsed;
    if (
      parsed &&
      typeof parsed === 'object' &&
      Array.isArray((parsed as { proposals?: unknown }).proposals)
    ) {
      return (parsed as { proposals: unknown[] }).proposals;
    }
  } catch {
    return [];
  }
  return [];
}

/**
 * Executes a single database-defined AI Cron Job safely on the server, recording
 * an `ai_job_runs` audit entry and queueing structured `ai_proposals`
 * (with reversible `auto_apply_safe` allowed strictly for high-confidence spam note hiding).
 */
export async function executeAiJob(
  job: AiCronJobRecord,
  triggerSource: 'cron' | 'manual',
): Promise<{
  ok: boolean;
  status: 'succeeded' | 'failed' | 'skipped';
  summary: string;
  proposalsCreated: number;
  runId: string | null;
}> {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return {
      ok: false,
      status: 'skipped',
      summary: 'Supabase is not configured.',
      proposalsCreated: 0,
      runId: null,
    };
  }

  const startedAt = new Date().toISOString();
  let runId: string | null = null;

  const { data: runInsert } = await supabase
    .from('ai_job_runs')
    .insert({
      job_id: job.id,
      trigger_source: triggerSource,
      status: 'running',
      started_at: startedAt,
    })
    .select('id')
    .maybeSingle();
  if (runInsert?.id) runId = String(runInsert.id);

  const finalize = async (
    status: 'succeeded' | 'failed' | 'skipped',
    summary: string,
    errorMessage?: string,
    tokensUsed?: number,
  ) => {
    const finishedAt = new Date().toISOString();
    const nextRun = computeNextRunAt(
      job.cron_expr,
      new Date(),
      job.timezone || 'Asia/Manila',
    );
    if (runId) {
      await supabase
        .from('ai_job_runs')
        .update({
          status,
          summary: summary.slice(0, 500),
          error_message: errorMessage ? errorMessage.slice(0, 500) : null,
          tokens_used: tokensUsed ?? null,
          finished_at: finishedAt,
        })
        .eq('id', runId);
    }
    await supabase
      .from('ai_cron_jobs')
      .update({
        last_run_at: finishedAt,
        next_run_at: nextRun ? nextRun.toISOString() : null,
        last_status: status,
        updated_at: finishedAt,
      })
      .eq('id', job.id);
  };

  try {
    const geminiKey = await resolveActiveGeminiApiKey();
    if (!geminiKey) {
      const msg = 'Skipped: No Gemini API key configured in /admin or environment.';
      await finalize('skipped', msg, msg);
      return { ok: false, status: 'skipped', summary: msg, proposalsCreated: 0, runId };
    }

    const cms = await getPortfolioCmsData();
    const model = cms.profile.companion.geminiModel || 'gemini-2.5-flash';
    const ai = new GoogleGenAI({ apiKey: geminiKey.apiKey });

    let prompt = '';
    let defaultTargetType: AiProposalTargetType = 'studio_digest';

    if (job.job_type === 'notes_moderation') {
      defaultTargetType = 'note_moderation';
      const { data: notes } = await supabase
        .from('visitor_notes')
        .select('id, author_name, author_role, message, is_visible, created_at')
        .eq('is_visible', true)
        .order('created_at', { ascending: false })
        .limit(40);
      if (!notes || notes.length === 0) {
        const msg = 'No visible visitor notes to review.';
        await finalize('succeeded', msg);
        return { ok: true, status: 'succeeded', summary: msg, proposalsCreated: 0, runId };
      }
      prompt = [
        job.prompt_override ||
          'Review these guestbook visitor notes and flag ONLY genuine spam, scams, phishing, or abusive profanity.',
        'Return JSON {"proposals": [{"title": "Hide note from <name>", "rationale": "why", "confidence": 0.95, "payload": {"noteId": "<uuid>", "action": "hide", "authorName": "<name>", "excerpt": "<short>"}}]}.',
        'If all notes look clean, return {"proposals": []}.',
        JSON.stringify(notes),
      ].join('\n\n');
    } else if (job.job_type === 'chat_faq_drafter') {
      defaultTargetType = 'faq_entry';
      const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const { data: logs } = await supabase
        .from('companion_chat_logs')
        .select('id, user_message, assistant_reply, promoted_to_faq')
        .eq('promoted_to_faq', false)
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(40);
      if (!logs || logs.length === 0) {
        const msg = 'No recent unpromoted visitor chat logs found.';
        await finalize('succeeded', msg);
        return { ok: true, status: 'succeeded', summary: msg, proposalsCreated: 0, runId };
      }
      prompt = [
        job.prompt_override ||
          'Analyze these visitor questions to Anton’s portfolio bot and draft up to 3 high-value Smart FAQ entries that aren’t already covered.',
        'Existing FAQs: ' + JSON.stringify(cms.profile.companion.customFaqs.map((f) => f.question)),
        'Return JSON {"proposals": [{"title": "FAQ: <question>", "rationale": "why visitors ask this", "payload": {"question": "...", "keywords": ["kw1","kw2"], "answer": "concise factual answer"}}]}.',
        JSON.stringify(logs),
      ].join('\n\n');
    } else if (job.job_type === 'github_wip_drafter') {
      defaultTargetType = 'current_work_draft';
      const username = encodeURIComponent(cms.profile.githubUsername || 'boostedbycaffeine');
      let repoSummary = 'GitHub fetch unavailable';
      try {
        const ghRes = await fetch(
          `https://api.github.com/users/${username}/repos?sort=pushed&per_page=8`,
          {
            headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'PersonalPortfolio-AI' },
            signal: AbortSignal.timeout(8000),
          },
        );
        if (ghRes.ok) {
          const repos = (await ghRes.json()) as Array<{
            name: string;
            description: string | null;
            language: string | null;
            html_url: string;
            pushed_at: string;
          }>;
          repoSummary = JSON.stringify(
            repos.map((r) => ({
              name: r.name,
              description: r.description,
              language: r.language,
              html_url: r.html_url,
              pushed_at: r.pushed_at,
            })),
          );
        }
      } catch {
        repoSummary = 'GitHub API timed out.';
      }
      prompt = [
        job.prompt_override ||
          'Based on these recently pushed GitHub repos, draft up to 2 concise Currently Building (WIP) entries for Anton’s portfolio. Skip repos already listed in Current Work.',
        'Existing WIP titles: ' + JSON.stringify(cms.currentWork.map((w) => w.title)),
        'Return JSON {"proposals": [{"title": "<repo title>", "rationale": "recent activity summary", "payload": {"title": "...", "stage": "In Development", "summary": "...", "current_focus": "...", "stack": ["..."], "repo_url": "https://..."}}]}.',
        repoSummary,
      ].join('\n\n');
    } else if (job.job_type === 'portfolio_seo_audit') {
      defaultTargetType = 'copy_suggestion';
      const digest = {
        headline: `${cms.profile.heroHeadlinePrefix} ${cms.profile.heroHeadlineEmphasis} ${cms.profile.heroHeadlineSuffix}`,
        bio: cms.profile.bio,
        projects: cms.projects.map((p) => ({
          slug: p.slug,
          title: p.title,
          summary: p.summary,
          hasMetrics: Boolean(p.metrics?.length),
        })),
      };
      prompt = [
        job.prompt_override ||
          'Audit this portfolio copy for clarity, recruiter appeal, and SEO. Produce up to 3 concrete, concise improvement proposals.',
        'Return JSON {"proposals": [{"title": "Improve <area>", "rationale": "why it helps", "payload": {"area": "...", "suggestion": "..."}}]}.',
        JSON.stringify(digest),
      ].join('\n\n');
    } else {
      defaultTargetType = 'studio_digest';
      prompt = [
        job.prompt_override ||
          'Write a crisp weekly executive digest of this portfolio’s current projects, WIP items, and one recommended improvement.',
        'Return JSON {"proposals": [{"title": "Studio Digest", "rationale": "Scheduled custom report", "payload": {"markdown": "..."}}]}.',
        JSON.stringify({
          projects: cms.projects.map((p) => p.title),
          currentWork: cms.currentWork.map((w) => w.title),
          certificates: cms.certificates.length,
        }),
      ].join('\n\n');
    }

    const aiRes = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        temperature: 0.3,
        maxOutputTokens: 1200,
        responseMimeType: 'application/json',
      },
    });

    const tokensUsed = aiRes.usageMetadata?.totalTokenCount ?? undefined;
    const rawItems = parseJsonArrayFromText(aiRes.text ?? '');
    const drafts: DraftProposal[] = [];
    for (const item of rawItems.slice(0, 6)) {
      const clean = sanitizeAiProposalDraft(item);
      if (!clean) continue;
      const confidence =
        typeof (item as Record<string, unknown>).confidence === 'number'
          ? ((item as Record<string, unknown>).confidence as number)
          : undefined;
      drafts.push({
        target_type: defaultTargetType,
        ...clean,
        confidence,
      });
    }

    let autoAppliedCount = 0;
    for (const draft of drafts) {
      let status: 'pending' | 'auto_applied' = 'pending';

      // Strictly reversible auto-apply: ONLY high-confidence spam note hiding when opted in
      if (
        job.execution_mode === 'auto_apply_safe' &&
        job.job_type === 'notes_moderation' &&
        draft.target_type === 'note_moderation' &&
        (draft.confidence ?? 0) >= 0.92 &&
        typeof draft.payload.noteId === 'string'
      ) {
        const { error: hideErr } = await supabase
          .from('visitor_notes')
          .update({ is_visible: false })
          .eq('id', draft.payload.noteId);
        if (!hideErr) {
          status = 'auto_applied';
          autoAppliedCount += 1;
        }
      }

      await supabase.from('ai_proposals').insert({
        job_id: job.id,
        run_id: runId,
        target_type: draft.target_type,
        title: draft.title,
        rationale: draft.rationale,
        payload: {
          ...draft.payload,
          ...(draft.confidence !== undefined ? { confidence: draft.confidence } : {}),
        },
        status,
        resolved_at: status === 'auto_applied' ? new Date().toISOString() : null,
      });
    }

    const summary =
      drafts.length === 0
        ? 'Completed cleanly with 0 proposals needed.'
        : `Created ${drafts.length} proposal${drafts.length === 1 ? '' : 's'}${autoAppliedCount > 0 ? ` (${autoAppliedCount} auto-applied)` : ''}.`;

    await finalize('succeeded', summary, undefined, tokensUsed);
    return {
      ok: true,
      status: 'succeeded',
      summary,
      proposalsCreated: drafts.length,
      runId,
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'AI job execution failed.';
    logSupabaseError('aiJobRunner', `Job ${job.id} failed`, err);
    await finalize('failed', 'Job failed — inspect run log details.', errMsg);
    return { ok: false, status: 'failed', summary: errMsg, proposalsCreated: 0, runId };
  }
}
