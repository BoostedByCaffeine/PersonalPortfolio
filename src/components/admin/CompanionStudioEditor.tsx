'use client';

import {
  Bot,
  Check,
  KeyRound,
  Loader2,
  MessageSquarePlus,
  Plus,
  Save,
  Trash2,
  UploadCloud,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { CmsProfileData } from '../../lib/cmsTypes';
import {
  COMPANION_MODEL_OPTIONS,
  GEMINI_MODEL_OPTIONS,
  type CmsCompanionConfig,
  type CompanionActionType,
  type CompanionModelId,
  type CustomFaqEntry,
  type GeminiModelId,
} from '../../lib/companionConfig';
import { buildCompanionRobot } from '../companion/RobotModelFactory';
import {
  ADMIN_INPUT_CLASS,
  ADMIN_PRIMARY_BTN_CLASS,
  ADMIN_SECONDARY_BTN_CLASS,
  ADMIN_TEXTAREA_CLASS,
  AdminAnimatedNotice,
  AdminElevatedCard,
} from './AdminMotionPrimitives';

interface CompanionStudioEditorProps {
  profile: CmsProfileData;
  supabaseConfigured: boolean;
  onProfileSaved: (updated: CmsProfileData) => void;
  onAuthExpired: () => void;
}

interface SecretStatus {
  configured: boolean;
  source: 'admin_panel' | 'env' | 'none';
  keyHint: string;
  verifiedAt: string | null;
  encryptionReady: boolean;
}

interface ChatLogRow {
  id: string;
  user_message: string;
  assistant_reply: string;
  mode: string;
  model: string | null;
  promoted_to_faq: boolean;
  created_at: string;
}

function CompanionPreviewCanvas({
  modelId,
  colors,
  customGlbUrl,
}: {
  modelId: CompanionModelId;
  colors: CmsCompanionConfig['colors'];
  customGlbUrl: string | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setSize(280, 220, false);

    const scene = new THREE.Scene();
    let envRT: THREE.WebGLRenderTarget | null = null;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envRT = pmrem.fromScene(roomEnv, 0.04);
      roomEnv.dispose();
      pmrem.dispose();
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.85;
    } catch {
      envRT = null;
    }

    const camera = new THREE.PerspectiveCamera(34, 280 / 220, 0.1, 10);
    camera.position.set(0.32, 0.36, 1.32);
    camera.lookAt(0, 0.22, 0);

    scene.add(new THREE.HemisphereLight('#FFFFFF', '#3F3F46', 1.35));
    const key = new THREE.DirectionalLight('#FFFBF2', 2.2);
    key.position.set(2.2, 3.0, 2.5);
    scene.add(key);

    const rig = buildCompanionRobot(modelId, colors, {
      enableShadows: false,
      customGlbUrl,
    });
    scene.add(rig.group);

    let rafId = 0;
    let last = performance.now();
    let elapsed = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;
      rig.group.rotation.y = Math.sin(elapsed * 0.7) * 0.45;
      rig.update(dt, { pointerX: Math.sin(elapsed * 0.9) * 0.4, pointerY: 0, hovered: false, mood: 'idle' });
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      rig.dispose();
      envRT?.dispose();
      renderer.dispose();
    };
  }, [modelId, colors, customGlbUrl]);

  return (
    <canvas
      ref={canvasRef}
      width={280}
      height={220}
      className="mx-auto block h-[220px] w-[280px]"
    />
  );
}

export default function CompanionStudioEditor({
  profile,
  supabaseConfigured,
  onProfileSaved,
  onAuthExpired,
}: CompanionStudioEditorProps) {
  const [draft, setDraft] = useState<CmsCompanionConfig>(() =>
    structuredClone(profile.companion),
  );
  const [saving, setSaving] = useState(false);
  const [uploadingGlb, setUploadingGlb] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [secretStatus, setSecretStatus] = useState<SecretStatus | null>(null);
  const [keyInput, setKeyInput] = useState('');
  const [keyBusy, setKeyBusy] = useState(false);
  const [chatLogs, setChatLogs] = useState<ChatLogRow[]>([]);

  const loadSecretsAndLogs = useCallback(async () => {
    try {
      const [secRes, logsRes] = await Promise.all([
        fetch('/api/admin/secrets', { cache: 'no-store' }),
        fetch('/api/admin/chat-logs', { cache: 'no-store' }),
      ]);
      if (secRes.status === 401 || logsRes.status === 401) {
        onAuthExpired();
        return;
      }
      if (secRes.ok) {
        const sData = (await secRes.json()) as { gemini?: SecretStatus };
        setSecretStatus(sData.gemini ?? null);
      }
      if (logsRes.ok) {
        const lData = (await logsRes.json()) as { logs?: ChatLogRow[] };
        setChatLogs(lData.logs ?? []);
      }
    } catch {
      // Quietly ignore offline preview
    }
  }, [onAuthExpired]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [secRes, logsRes] = await Promise.all([
          fetch('/api/admin/secrets', { cache: 'no-store' }),
          fetch('/api/admin/chat-logs', { cache: 'no-store' }),
        ]);
        if (cancelled) return;
        if (secRes.status === 401 || logsRes.status === 401) {
          onAuthExpired();
          return;
        }
        if (secRes.ok) {
          const sData = (await secRes.json()) as { gemini?: SecretStatus };
          if (!cancelled) setSecretStatus(sData.gemini ?? null);
        }
        if (logsRes.ok) {
          const lData = (await logsRes.json()) as { logs?: ChatLogRow[] };
          if (!cancelled) setChatLogs(lData.logs ?? []);
        }
      } catch {
        // Quietly ignore offline preview
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [onAuthExpired]);

  const handleSave = useCallback(async () => {
    if (saving || !supabaseConfigured) return;
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch('/api/admin/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companion: draft }),
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        profile?: CmsProfileData;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.profile) {
        setError(data.error ?? 'Could not save companion settings.');
        return;
      }
      onProfileSaved(data.profile);
      setNotice('3D AI companion settings saved & synced to Workbench + Floating Widget.');
    } catch {
      setError('Network error while saving companion.');
    } finally {
      setSaving(false);
    }
  }, [draft, onAuthExpired, onProfileSaved, saving, supabaseConfigured]);

  const handleSaveKey = useCallback(async () => {
    if (!keyInput.trim() || keyBusy) return;
    setKeyBusy(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch('/api/admin/secrets', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: keyInput.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        gemini?: SecretStatus;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error ?? 'Failed to store Gemini API key.');
        return;
      }
      setSecretStatus(data.gemini ?? null);
      setKeyInput('');
      setNotice('Gemini API key encrypted (AES-256-GCM) and saved privately in admin_secrets.');
    } catch {
      setError('Network error while saving key.');
    } finally {
      setKeyBusy(false);
    }
  }, [keyBusy, keyInput]);

  const handleTestKey = useCallback(async () => {
    if (keyBusy) return;
    setKeyBusy(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch('/api/admin/secrets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: draft.geminiModel }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        latencyMs?: number;
        model?: string;
        gemini?: SecretStatus;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error ?? 'Gemini test failed.');
        return;
      }
      setSecretStatus(data.gemini ?? null);
      setNotice(`Gemini connected (${data.model}, ${data.latencyMs}ms).`);
    } catch {
      setError('Network error during connection test.');
    } finally {
      setKeyBusy(false);
    }
  }, [draft.geminiModel, keyBusy]);

  const handleDeleteKey = useCallback(async () => {
    if (keyBusy) return;
    setKeyBusy(true);
    try {
      const res = await fetch('/api/admin/secrets', { method: 'DELETE' });
      const data = (await res.json().catch(() => ({}))) as { gemini?: SecretStatus };
      setSecretStatus(data.gemini ?? null);
      setNotice('Stored Gemini key removed.');
    } finally {
      setKeyBusy(false);
    }
  }, [keyBusy]);

  const handleGlbUpload = useCallback(
    async (file: File | null) => {
      if (!file || uploadingGlb) return;
      setUploadingGlb(true);
      setError(null);
      try {
        const fd = new FormData();
        fd.append('folder', 'companion-models');
        fd.append('file', file);
        const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          url?: string;
          error?: string;
        };
        if (!res.ok || !data.ok || !data.url) {
          setError(data.error ?? 'GLB upload failed.');
          return;
        }
        setDraft((prev) => ({
          ...prev,
          modelId: 'custom-glb',
          customGlbUrl: data.url!,
        }));
        setNotice('Custom .GLB uploaded and normalized! Click Save Companion to publish.');
      } catch {
        setError('Network error while uploading .GLB model.');
      } finally {
        setUploadingGlb(false);
      }
    },
    [uploadingGlb],
  );

  const promoteLogToFaq = useCallback(async (log: ChatLogRow) => {
    const entry: CustomFaqEntry = {
      id: `faq-log-${Date.now().toString(36)}`,
      question: log.user_message.slice(0, 140),
      keywords: log.user_message
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, '')
        .split(/\s+/)
        .filter((w) => w.length >= 4)
        .slice(0, 5),
      answer: log.assistant_reply.slice(0, 700),
    };
    setDraft((prev) => ({
      ...prev,
      customFaqs: [...prev.customFaqs, entry],
    }));
    await fetch('/api/admin/chat-logs', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: log.id, promoted_to_faq: true }),
    });
    setChatLogs((prev) =>
      prev.map((row) => (row.id === log.id ? { ...row, promoted_to_faq: true } : row)),
    );
    setNotice('Promoted visitor question to Smart FAQ draft — click Save Companion to publish.');
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-900/10 pb-5 dark:border-white/10">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
            3D ROBOT // GEMINI AI &amp; SMART FAQ
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-normal tracking-tight text-[#09090B] dark:text-[#FAFAFA]">
            3D Companion Studio
          </h1>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || !supabaseConfigured}
          className={ADMIN_PRIMARY_BTN_CLASS}
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          <span>{saving ? 'Saving...' : 'Save Companion'}</span>
        </button>
      </div>

      <AdminAnimatedNotice variant="status" message={notice} onDismiss={() => setNotice(null)} />
      <AdminAnimatedNotice variant="error" message={error} onDismiss={() => setError(null)} />

      {/* Live 3D Model Picker & Color Customizer */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[310px_minmax(0,1fr)]">
        <AdminElevatedCard className="flex flex-col items-center justify-between p-4">
          <p className="w-full font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#71717A]">
            Live 3D Preview
          </p>
          <div className="my-2 flex w-full items-center justify-center rounded-xl border border-zinc-900/8 bg-[#F4F3EF]/80 dark:border-white/8 dark:bg-[#0B0B0E]">
            <CompanionPreviewCanvas
              modelId={draft.modelId}
              colors={draft.colors}
              customGlbUrl={draft.customGlbUrl}
            />
          </div>
          <div className="grid w-full grid-cols-3 gap-2">
            {(
              [
                ['primary', 'Chassis'],
                ['secondary', 'Trim'],
                ['accent', 'Eyes/Glow'],
              ] as const
            ).map(([k, label]) => (
              <label
                key={k}
                className="flex flex-col items-center gap-1 rounded-xl border border-zinc-900/10 bg-[#F4F3EF]/60 p-2 dark:border-white/10 dark:bg-[#0D0D11]"
              >
                <input
                  type="color"
                  value={draft.colors[k]}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      colors: { ...prev.colors, [k]: e.target.value.toUpperCase() },
                    }))
                  }
                  className="h-7 w-full cursor-pointer rounded border-0 bg-transparent"
                />
                <span className="font-mono text-[10px] text-[#52525B] dark:text-[#A1A1AA]">
                  {label}
                </span>
              </label>
            ))}
          </div>
        </AdminElevatedCard>

        <AdminElevatedCard className="space-y-4 p-5">
          <div className="flex flex-wrap items-center gap-4">
            {[
              ['enabled', 'Master Enable'],
              ['showOnWorkbench', 'Seat on Workbench Desk'],
              ['showFloatingWidget', 'Floating Bottom-Left'],
              ['allowPortfolioActions', 'Action Chips'],
            ].map(([field, label]) => (
              <label
                key={field}
                className="inline-flex cursor-pointer items-center gap-2 font-mono text-[11px] text-[#18181B] dark:text-[#E4E4E7]"
              >
                <input
                  type="checkbox"
                  checked={Boolean(draft[field as keyof CmsCompanionConfig])}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, [field]: e.target.checked }))
                  }
                  className="accent-[#09090B] dark:accent-white"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {COMPANION_MODEL_OPTIONS.map((m) => {
              const active = draft.modelId === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, modelId: m.id }))}
                  className={`cursor-pointer rounded-xl border p-3 text-left transition-all ${
                    active
                      ? 'border-[#09090B] bg-[#09090B] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                      : 'border-zinc-900/10 bg-[#F4F3EF]/60 hover:border-zinc-900/30 dark:border-white/10 dark:bg-[#0D0D11]'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-xs font-semibold">
                    <span>{m.label}</span>
                    {active && <Check className="h-3.5 w-3.5" />}
                  </div>
                  <p
                    className={`mt-1 text-[10.5px] leading-snug ${
                      active ? 'opacity-80' : 'text-[#52525B] dark:text-[#A1A1AA]'
                    }`}
                  >
                    {m.description}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-zinc-900/10 pt-3 dark:border-white/10">
            <label className={ADMIN_SECONDARY_BTN_CLASS}>
              <UploadCloud className="h-3.5 w-3.5" />
              <span>{uploadingGlb ? 'Uploading .GLB...' : 'Upload Custom .GLB (≤10MB)'}</span>
              <input
                type="file"
                accept=".glb,model/gltf-binary"
                className="hidden"
                onChange={(e) => void handleGlbUpload(e.target.files?.[0] ?? null)}
              />
            </label>
            {draft.customGlbUrl ? (
              <span className="truncate font-mono text-[10.5px] text-[#71717A]">
                Custom .GLB ready
              </span>
            ) : null}
          </div>
        </AdminElevatedCard>
      </div>

      {/* Encrypted Gemini API Key Import */}
      <AdminElevatedCard className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono text-xs font-medium text-[#09090B] dark:text-white">
            <KeyRound className="h-4 w-4" />
            <span>Encrypted Gemini API Key (AES-256-GCM · private admin_secrets)</span>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] ${
              secretStatus?.configured
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
            }`}
          >
            {secretStatus?.configured
              ? `${secretStatus.source === 'admin_panel' ? 'Panel Key' : 'ENV Key'} (${secretStatus.keyHint})`
              : 'Smart FAQ Mode Only'}
          </span>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="password"
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            placeholder="Paste Gemini API key (AIza...)"
            autoComplete="off"
            className={ADMIN_INPUT_CLASS}
          />
          <button
            type="button"
            onClick={() => void handleSaveKey()}
            disabled={keyBusy || !keyInput.trim()}
            className={ADMIN_PRIMARY_BTN_CLASS}
          >
            Import Key
          </button>
          <button
            type="button"
            onClick={() => void handleTestKey()}
            disabled={keyBusy || !secretStatus?.configured}
            className={ADMIN_SECONDARY_BTN_CLASS}
          >
            <Zap className="h-3.5 w-3.5" />
            Test
          </button>
          {secretStatus?.source === 'admin_panel' ? (
            <button
              type="button"
              onClick={() => void handleDeleteKey()}
              disabled={keyBusy}
              className={ADMIN_SECONDARY_BTN_CLASS}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
              Gemini Model
            </label>
            <select
              value={draft.geminiModel}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  geminiModel: e.target.value as GeminiModelId,
                }))
              }
              className={`${ADMIN_INPUT_CLASS} mt-1`}
            >
              {GEMINI_MODEL_OPTIONS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="flex justify-between font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
              <span>Temperature</span>
              <span>{draft.temperature}</span>
            </label>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={draft.temperature}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, temperature: Number(e.target.value) }))
              }
              className="mt-3 w-full accent-[#09090B] dark:accent-white"
            />
          </div>
          <div>
            <label className="font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
              Rate Limit / IP / Hour
            </label>
            <input
              type="number"
              min={3}
              max={120}
              value={draft.rateLimitPerHour}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  rateLimitPerHour: Number(e.target.value) || 20,
                }))
              }
              className={`${ADMIN_INPUT_CLASS} mt-1`}
            />
          </div>
        </div>
      </AdminElevatedCard>

      {/* Persona, Greeting & Smart FAQs */}
      <AdminElevatedCard className="space-y-4 p-5">
        <div className="flex items-center gap-2 font-mono text-xs font-medium text-[#09090B] dark:text-white">
          <Bot className="h-4 w-4" />
          <span>Identity, Persona &amp; Smart Response Rules</span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            type="text"
            value={draft.botName}
            onChange={(e) => setDraft((p) => ({ ...p, botName: e.target.value }))}
            placeholder="Bot name"
            className={ADMIN_INPUT_CLASS}
          />
          <input
            type="text"
            value={draft.tagline}
            onChange={(e) => setDraft((p) => ({ ...p, tagline: e.target.value }))}
            placeholder="Tagline"
            className={ADMIN_INPUT_CLASS}
          />
        </div>
        <textarea
          rows={2}
          value={draft.greetingMessage}
          onChange={(e) => setDraft((p) => ({ ...p, greetingMessage: e.target.value }))}
          className={ADMIN_TEXTAREA_CLASS}
          placeholder="Greeting message..."
        />
        <textarea
          rows={3}
          value={draft.systemPersona}
          onChange={(e) => setDraft((p) => ({ ...p, systemPersona: e.target.value }))}
          className={ADMIN_TEXTAREA_CLASS}
          placeholder="System persona instructions..."
        />

        {/* Custom FAQs */}
        <div className="space-y-3 border-t border-zinc-900/10 pt-4 dark:border-white/10">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-medium text-[#09090B] dark:text-white">
              Smart FAQ Overrides ({draft.customFaqs.length})
            </span>
            <button
              type="button"
              onClick={() =>
                setDraft((p) => ({
                  ...p,
                  customFaqs: [
                    ...p.customFaqs,
                    {
                      id: `faq-${Date.now().toString(36)}`,
                      question: 'New question',
                      keywords: ['keyword'],
                      answer: 'Answer goes here.',
                      actionType: 'none',
                    },
                  ],
                }))
              }
              className={ADMIN_SECONDARY_BTN_CLASS}
            >
              <Plus className="h-3.5 w-3.5" />
              Add FAQ
            </button>
          </div>
          <div className="space-y-2.5">
            {draft.customFaqs.map((faq, idx) => (
              <div
                key={faq.id}
                className="space-y-2 rounded-xl border border-zinc-900/10 bg-[#F4F3EF]/60 p-3 dark:border-white/10 dark:bg-[#0D0D11]"
              >
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={faq.question}
                    onChange={(e) =>
                      setDraft((p) => {
                        const next = [...p.customFaqs];
                        next[idx] = { ...faq, question: e.target.value };
                        return { ...p, customFaqs: next };
                      })
                    }
                    className={ADMIN_INPUT_CLASS}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        customFaqs: p.customFaqs.filter((_, i) => i !== idx),
                      }))
                    }
                    className={ADMIN_SECONDARY_BTN_CLASS}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={faq.answer}
                  onChange={(e) =>
                    setDraft((p) => {
                      const next = [...p.customFaqs];
                      next[idx] = { ...faq, answer: e.target.value };
                      return { ...p, customFaqs: next };
                    })
                  }
                  className={ADMIN_TEXTAREA_CLASS}
                />
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    value={faq.keywords.join(', ')}
                    onChange={(e) =>
                      setDraft((p) => {
                        const next = [...p.customFaqs];
                        next[idx] = {
                          ...faq,
                          keywords: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        };
                        return { ...p, customFaqs: next };
                      })
                    }
                    placeholder="keywords, comma, separated"
                    className={`${ADMIN_INPUT_CLASS} text-[11px]`}
                  />
                  <select
                    value={faq.actionType ?? 'none'}
                    onChange={(e) =>
                      setDraft((p) => {
                        const next = [...p.customFaqs];
                        next[idx] = {
                          ...faq,
                          actionType: e.target.value as CompanionActionType,
                        };
                        return { ...p, customFaqs: next };
                      })
                    }
                    className={`${ADMIN_INPUT_CLASS} text-[11px]`}
                  >
                    <option value="none">No action chip</option>
                    <option value="open-project">Open Project</option>
                    <option value="boot-disk">Boot CRT Disk</option>
                    <option value="jump-section">Jump to Section</option>
                    <option value="copy-email">Copy Email</option>
                  </select>
                  <input
                    type="text"
                    value={faq.actionTarget ?? ''}
                    onChange={(e) =>
                      setDraft((p) => {
                        const next = [...p.customFaqs];
                        next[idx] = {
                          ...faq,
                          actionTarget: e.target.value || undefined,
                        };
                        return { ...p, customFaqs: next };
                      })
                    }
                    placeholder="slug / diskId / section"
                    className={`${ADMIN_INPUT_CLASS} text-[11px]`}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </AdminElevatedCard>

      {/* Anonymized Visitor Q&A Log */}
      <AdminElevatedCard className="space-y-3 p-5">
        <p className="font-mono text-xs font-medium text-[#09090B] dark:text-white">
          Anonymized Visitor Q&amp;A Logs ({chatLogs.length})
        </p>
        {chatLogs.length === 0 ? (
          <p className="text-xs text-[#71717A]">
            No visitor chats recorded yet (or apply supabase/schema.sql Pass 3).
          </p>
        ) : (
          <div className="divide-y divide-zinc-900/8 dark:divide-white/8">
            {chatLogs.slice(0, 15).map((log) => (
              <div key={log.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-medium text-[#09090B] dark:text-white">
                    Q: {log.user_message}
                  </p>
                  <p className="line-clamp-2 text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                    A ({log.mode}): {log.assistant_reply}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={log.promoted_to_faq}
                  onClick={() => void promoteLogToFaq(log)}
                  className={ADMIN_SECONDARY_BTN_CLASS}
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  <span>{log.promoted_to_faq ? 'Promoted' : 'Promote to FAQ'}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </AdminElevatedCard>
    </div>
  );
}
