'use client';

import {
  Check,
  Clock,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  AI_JOB_TEMPLATES,
  CRON_SCHEDULE_PRESETS,
  type AiCronJobRecord,
  type AiJobExecutionMode,
  type AiJobRunRecord,
  type AiJobType,
  type AiProposalRecord,
} from '../../lib/aiCronEngine';
import {
  ADMIN_INPUT_CLASS,
  ADMIN_PRIMARY_BTN_CLASS,
  ADMIN_SECONDARY_BTN_CLASS,
  ADMIN_TEXTAREA_CLASS,
  AdminAnimatedNotice,
  AdminElevatedCard,
} from './AdminMotionPrimitives';

interface AiAutomationEditorProps {
  onAuthExpired: () => void;
}

export default function AiAutomationEditor({
  onAuthExpired,
}: AiAutomationEditorProps) {
  const [jobs, setJobs] = useState<AiCronJobRecord[]>([]);
  const [runs, setRuns] = useState<AiJobRunRecord[]>([]);
  const [proposals, setProposals] = useState<AiProposalRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyJobId, setBusyJobId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Create job form state
  const [newType, setNewType] = useState<AiJobType>('notes_moderation');
  const [newName, setNewName] = useState('Daily Guestbook Spam Check');
  const [newCron, setNewCron] = useState('0 8 * * *');
  const [newMode, setNewMode] = useState<AiJobExecutionMode>('approval_queue');
  const [newPrompt, setNewPrompt] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [jobsRes, propRes] = await Promise.all([
        fetch('/api/admin/ai-jobs', { cache: 'no-store' }),
        fetch('/api/admin/ai-proposals', { cache: 'no-store' }),
      ]);
      if (jobsRes.status === 401 || propRes.status === 401) {
        onAuthExpired();
        return;
      }
      if (jobsRes.ok) {
        const jData = (await jobsRes.json()) as {
          jobs?: AiCronJobRecord[];
          runs?: AiJobRunRecord[];
        };
        setJobs(jData.jobs ?? []);
        setRuns(jData.runs ?? []);
      }
      if (propRes.ok) {
        const pData = (await propRes.json()) as { proposals?: AiProposalRecord[] };
        setProposals(pData.proposals ?? []);
      }
    } catch {
      setError('Unable to load AI automation tables. Apply schema.sql Pass 3.');
    } finally {
      setLoading(false);
    }
  }, [onAuthExpired]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [jobsRes, propRes] = await Promise.all([
          fetch('/api/admin/ai-jobs', { cache: 'no-store' }),
          fetch('/api/admin/ai-proposals', { cache: 'no-store' }),
        ]);
        if (cancelled) return;
        if (jobsRes.status === 401 || propRes.status === 401) {
          onAuthExpired();
          return;
        }
        if (jobsRes.ok) {
          const jData = (await jobsRes.json()) as {
            jobs?: AiCronJobRecord[];
            runs?: AiJobRunRecord[];
          };
          if (!cancelled) {
            setJobs(jData.jobs ?? []);
            setRuns(jData.runs ?? []);
          }
        }
        if (propRes.ok) {
          const pData = (await propRes.json()) as { proposals?: AiProposalRecord[] };
          if (!cancelled) {
            setProposals(pData.proposals ?? []);
          }
        }
      } catch {
        if (!cancelled) {
          setError('Unable to load AI automation tables. Apply schema.sql Pass 3.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [onAuthExpired]);

  const handleCreateJob = useCallback(async () => {
    setError(null);
    setNotice(null);
    const res = await fetch('/api/admin/ai-jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: newName,
        job_type: newType,
        cron_expr: newCron,
        execution_mode: newType === 'notes_moderation' ? newMode : 'approval_queue',
        prompt_override: newPrompt || undefined,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
    };
    if (!res.ok || !data.ok) {
      setError(data.error ?? 'Could not create cron job.');
      return;
    }
    setNotice(`Scheduled AI job "${newName}" created.`);
    setNewPrompt('');
    await loadAll();
  }, [loadAll, newCron, newMode, newName, newPrompt, newType]);

  const handleRunNow = useCallback(
    async (job: AiCronJobRecord) => {
      if (busyJobId) return;
      setBusyJobId(job.id);
      setNotice(null);
      setError(null);
      try {
        const res = await fetch('/api/admin/ai-jobs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'run_now', jobId: job.id }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          result?: { summary?: string; status?: string };
          error?: string;
        };
        if (!res.ok) {
          setError(data.error ?? 'Run failed.');
          return;
        }
        setNotice(`${job.name}: ${data.result?.summary ?? 'Finished.'}`);
        await loadAll();
      } finally {
        setBusyJobId(null);
      }
    },
    [busyJobId, loadAll],
  );

  const handleToggleJob = useCallback(
    async (job: AiCronJobRecord) => {
      await fetch('/api/admin/ai-jobs', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: job.id, enabled: !job.enabled }),
      });
      await loadAll();
    },
    [loadAll],
  );

  const handleDeleteJob = useCallback(
    async (jobId: string) => {
      await fetch('/api/admin/ai-jobs', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: jobId }),
      });
      await loadAll();
    },
    [loadAll],
  );

  const handleProposalDecision = useCallback(
    async (id: string, decision: 'approve' | 'dismiss' | 'revert') => {
      const res = await fetch('/api/admin/ai-proposals', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, decision }),
      });
      if (res.ok) {
        setNotice(
          decision === 'approve'
            ? 'Proposal approved & applied safely.'
            : decision === 'revert'
              ? 'Auto-applied action reverted.'
              : 'Proposal dismissed.',
        );
        await loadAll();
      }
    },
    [loadAll],
  );

  const pendingProposals = proposals.filter((p) => p.status === 'pending');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-900/10 pb-5 dark:border-white/10">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
            AUTONOMY // CRON &amp; APPROVAL QUEUE
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-normal tracking-tight text-[#09090B] dark:text-[#FAFAFA]">
            AI Jobs &amp; Automation
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          className={ADMIN_SECONDARY_BTN_CLASS}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <AdminAnimatedNotice variant="status" message={notice} onDismiss={() => setNotice(null)} />
      <AdminAnimatedNotice variant="error" message={error} onDismiss={() => setError(null)} />

      {/* Safe Approval Queue */}
      <AdminElevatedCard className="space-y-4 p-5">
        <div className="flex items-center justify-between">
          <p className="font-mono text-xs font-medium text-[#09090B] dark:text-white">
            01 // Proposal Approval Queue ({pendingProposals.length} pending)
          </p>
        </div>

        {proposals.length === 0 ? (
          <p className="text-xs text-[#71717A]">
            No AI proposals yet. Schedule a job below and click Run Now to test.
          </p>
        ) : (
          <div className="divide-y divide-zinc-900/8 dark:divide-white/8">
            {proposals.slice(0, 20).map((prop) => (
              <div
                key={prop.id}
                className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-zinc-900/12 bg-[#F4F3EF] px-2 py-0.5 font-mono text-[9.5px] uppercase dark:border-white/12 dark:bg-[#0D0D11]">
                      {prop.target_type.replace(/_/g, ' ')}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] uppercase ${
                        prop.status === 'pending'
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          : prop.status === 'approved' || prop.status === 'auto_applied'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {prop.status}
                    </span>
                    <span className="text-xs font-semibold text-[#09090B] dark:text-white">
                      {prop.title}
                    </span>
                  </div>
                  {prop.rationale ? (
                    <p className="text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                      {prop.rationale}
                    </p>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {prop.status === 'pending' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleProposalDecision(prop.id, 'approve')}
                        className={ADMIN_PRIMARY_BTN_CLASS}
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleProposalDecision(prop.id, 'dismiss')}
                        className={ADMIN_SECONDARY_BTN_CLASS}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </>
                  ) : prop.status === 'auto_applied' &&
                    prop.target_type === 'note_moderation' ? (
                    <button
                      type="button"
                      onClick={() => void handleProposalDecision(prop.id, 'revert')}
                      className={ADMIN_SECONDARY_BTN_CLASS}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Revert</span>
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </AdminElevatedCard>

      {/* Create Scheduled AI Cron Job */}
      <AdminElevatedCard className="space-y-4 p-5">
        <p className="font-mono text-xs font-medium text-[#09090B] dark:text-white">
          02 // Schedule New AI Cron Job (GitHub Actions / Vercel Dispatcher)
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <select
            value={newType}
            onChange={(e) => {
              const t = e.target.value as AiJobType;
              setNewType(t);
              const meta = AI_JOB_TEMPLATES.find((x) => x.job_type === t);
              if (meta) {
                setNewName(meta.defaultName);
                setNewCron(meta.defaultCron);
              }
            }}
            className={ADMIN_INPUT_CLASS}
          >
            {AI_JOB_TEMPLATES.map((t) => (
              <option key={t.job_type} value={t.job_type}>
                {t.label}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Job name"
            className={ADMIN_INPUT_CLASS}
          />

          <input
            type="text"
            value={newCron}
            onChange={(e) => setNewCron(e.target.value)}
            placeholder="0 8 * * *"
            className={`${ADMIN_INPUT_CLASS} font-mono`}
          />

          <select
            value={newType === 'notes_moderation' ? newMode : 'approval_queue'}
            disabled={newType !== 'notes_moderation'}
            onChange={(e) => setNewMode(e.target.value as AiJobExecutionMode)}
            className={ADMIN_INPUT_CLASS}
          >
            <option value="approval_queue">Safe Approval Queue</option>
            {newType === 'notes_moderation' && (
              <option value="auto_apply_safe">Auto-Apply Spam (≥0.92)</option>
            )}
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CRON_SCHEDULE_PRESETS.map((p) => (
            <button
              key={p.expr}
              type="button"
              onClick={() => setNewCron(p.expr)}
              className="cursor-pointer rounded-full border border-zinc-900/12 px-2.5 py-0.5 font-mono text-[10px] text-[#52525B] hover:border-[#09090B] dark:border-white/12 dark:text-[#A1A1AA]"
            >
              {p.label} ({p.expr})
            </button>
          ))}
        </div>

        <textarea
          rows={2}
          value={newPrompt}
          onChange={(e) => setNewPrompt(e.target.value)}
          placeholder="Optional custom instructions / prompt override..."
          className={ADMIN_TEXTAREA_CLASS}
        />

        <button
          type="button"
          onClick={() => void handleCreateJob()}
          className={ADMIN_PRIMARY_BTN_CLASS}
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Create Scheduled Job</span>
        </button>
      </AdminElevatedCard>

      {/* Active Jobs List */}
      <AdminElevatedCard className="space-y-4 p-5">
        <p className="font-mono text-xs font-medium text-[#09090B] dark:text-white">
          03 // Active AI Cron Jobs ({jobs.length})
        </p>
        {jobs.length === 0 ? (
          <p className="text-xs text-[#71717A]">No scheduled AI jobs configured yet.</p>
        ) : (
          <div className="divide-y divide-zinc-900/8 dark:divide-white/8">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="flex flex-col gap-3 py-3.5 md:flex-row md:items-center md:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#09090B] dark:text-white">
                      {job.name}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-zinc-900/12 px-2 py-0.5 font-mono text-[10px] dark:border-white/12">
                      <Clock className="h-2.5 w-2.5" />
                      {job.cron_expr}
                    </span>
                    <span className="font-mono text-[10px] text-[#71717A]">
                      {job.execution_mode === 'auto_apply_safe'
                        ? 'Auto-Apply Safe'
                        : 'Queue'}
                    </span>
                  </div>
                  <p className="mt-0.5 font-mono text-[10.5px] text-[#71717A]">
                    Last: {job.last_status ?? 'never'}{' '}
                    {job.next_run_at
                      ? `· Next: ${new Date(job.next_run_at).toLocaleString()}`
                      : ''}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleToggleJob(job)}
                    className={ADMIN_SECONDARY_BTN_CLASS}
                  >
                    {job.enabled ? 'Pause' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    disabled={busyJobId === job.id}
                    onClick={() => void handleRunNow(job)}
                    className={ADMIN_PRIMARY_BTN_CLASS}
                  >
                    {busyJobId === job.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    <span>Run Now</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteJob(job.id)}
                    className={ADMIN_SECONDARY_BTN_CLASS}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </AdminElevatedCard>

      {/* Run Logs */}
      <AdminElevatedCard className="space-y-3 p-5">
        <p className="font-mono text-xs font-medium text-[#09090B] dark:text-white">
          04 // Recent Execution Logs ({runs.length})
        </p>
        {runs.length === 0 ? (
          <p className="text-xs text-[#71717A]">No runs logged yet.</p>
        ) : (
          <div className="divide-y divide-zinc-900/8 font-mono text-[11px] dark:divide-white/8">
            {runs.slice(0, 12).map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="text-[#09090B] dark:text-white">
                  [{r.status.toUpperCase()}] {r.summary ?? r.error_message ?? '—'}
                </span>
                <span className="text-[#71717A]">
                  {r.trigger_source} · {new Date(r.started_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </AdminElevatedCard>
    </div>
  );
}
