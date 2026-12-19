'use client';

import {
  Eye,
  Loader2,
  RotateCcw,
  Save,
  Sparkles,
  Undo2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  CmsProfileData,
  CmsProjectRecord,
  CmsShowcaseLayoutConfig,
  ShowcaseFrameStyle,
  ShowcaseMotionProfile,
} from '../../lib/cmsTypes';
import {
  DESIGN_EDITORIAL_LAYOUT_OPTIONS,
  ORIGINAL_SHOWCASE_LAYOUT,
  SELECTED_WORK_LAYOUT_OPTIONS,
  getDesignEditorialLayoutMeta,
  getSelectedWorkLayoutMeta,
} from '../../lib/showcaseLayout';
import DesignEditorialSection from '../DesignEditorialSection';
import StudioMonitorSection from '../StudioMonitorSection';
import {
  ADMIN_PRIMARY_BTN_CLASS,
  ADMIN_SECONDARY_BTN_CLASS,
  AdminAnimatedNotice,
  AdminElevatedCard,
  AdminSegmentedControl,
} from './AdminMotionPrimitives';
import ShowcaseLayoutSchematicCard from './ShowcaseLayoutSchematicCard';

export interface ShowcaseStudioEditorProps {
  readonly layout: CmsShowcaseLayoutConfig;
  readonly projects: readonly CmsProjectRecord[];
  readonly supabaseConfigured: boolean;
  readonly onSaved: (updatedProfile: CmsProfileData) => void;
  readonly onAuthExpired: () => void;
}

const FRAME_OPTIONS: readonly { id: ShowcaseFrameStyle; label: string }[] = [
  { id: 'window-chrome', label: 'Window Chrome' },
  { id: 'frameless-hairline', label: 'Frameless Hairline' },
];

const MOTION_OPTIONS: readonly { id: ShowcaseMotionProfile; label: string }[] = [
  { id: 'fluid-spring', label: 'Fluid Spring' },
  { id: 'crisp-editorial', label: 'Crisp Editorial' },
  { id: 'minimal', label: 'Minimal' },
];

export default function ShowcaseStudioEditor({
  layout,
  projects,
  supabaseConfigured,
  onSaved,
  onAuthExpired,
}: ShowcaseStudioEditorProps) {
  const [draft, setDraft] = useState<CmsShowcaseLayoutConfig>(() => ({
    ...layout,
  }));
  const [sandboxTab, setSandboxTab] = useState<'selected' | 'editorial'>(
    'selected',
  );
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sandboxNote, setSandboxNote] = useState<string | null>(null);

  const isDirty = JSON.stringify(draft) !== JSON.stringify(layout);

  const visibleProjects = useMemo(
    () =>
      projects
        .filter((p) => p.is_visible)
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((p) => p.data),
    [projects],
  );

  const activeWorkMeta = getSelectedWorkLayoutMeta(draft.selectedWorkLayout);
  const activeEditorialMeta = getDesignEditorialLayoutMeta(
    draft.designEditorialLayout,
  );

  const handleSave = async () => {
    if (saving || !supabaseConfigured) return;
    setSaving(true);
    setStatusMessage(null);
    setErrorMessage(null);

    try {
      const res = await fetch('/api/admin/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ showcaseLayout: draft }),
      });

      if (res.status === 401) {
        onAuthExpired();
        return;
      }

      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        profile?: CmsProfileData;
        error?: string;
        hint?: string;
      };

      if (!res.ok || !payload.profile) {
        setErrorMessage(
          payload.hint
            ? `${payload.error ?? 'Could not save layout settings.'} ${payload.hint}`
            : (payload.error ?? 'Could not save layout settings.'),
        );
        return;
      }

      onSaved(payload.profile);
      setDraft({ ...payload.profile.showcaseLayout });
      setStatusMessage(
        'Showcase layouts published live to the public portfolio.',
      );
    } catch {
      setErrorMessage('Network error while publishing layout settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleRevertToOriginal = () => {
    setDraft({ ...ORIGINAL_SHOWCASE_LAYOUT });
    setStatusMessage(null);
    setErrorMessage(null);
  };

  const handleResetUnsaved = () => {
    setDraft({ ...layout });
    setStatusMessage(null);
    setErrorMessage(null);
  };

  return (
    <div className="space-y-7">
      {/* Studio Header & Action Toolbar */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-900/10 pb-5 dark:border-white/10">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
            <Sparkles className="h-3 w-3" strokeWidth={1.8} />
            <span>02 // LIVE SHOWCASE ENGINE</span>
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-normal tracking-tight text-[#09090B] dark:text-[#FAFAFA]">
            Showcase Studio
          </h1>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
            Choose between 4 curated monochrome layouts for both{' '}
            <strong>02. Selected Work</strong> and{' '}
            <strong>03. Design &amp; Editorial</strong>, tune frame chrome and
            motion feel, and preview everything live with your real projects
            before publishing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRevertToOriginal}
            className={ADMIN_SECONDARY_BTN_CLASS}
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.7} />
            <span>Revert Both to Original</span>
          </button>

          {isDirty && (
            <button
              type="button"
              onClick={handleResetUnsaved}
              className={ADMIN_SECONDARY_BTN_CLASS}
            >
              <Undo2 className="h-3.5 w-3.5" strokeWidth={1.7} />
              <span>Discard Draft</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !supabaseConfigured || !isDirty}
            className={ADMIN_PRIMARY_BTN_CLASS}
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.8} />
            ) : (
              <Save className="h-3.5 w-3.5" strokeWidth={1.8} />
            )}
            <span>
              {saving
                ? 'Publishing...'
                : isDirty
                  ? 'Save & Publish Layout'
                  : 'Published'}
            </span>
          </button>
        </div>
      </div>

      {/* Notices */}
      <AdminAnimatedNotice
        variant="status"
        message={statusMessage}
        onDismiss={() => setStatusMessage(null)}
      />
      <AdminAnimatedNotice
        variant="error"
        message={errorMessage}
        onDismiss={() => setErrorMessage(null)}
      />

      {!supabaseConfigured && (
        <p className="rounded-xl border border-zinc-900/15 bg-white/80 px-4 py-3 font-mono text-xs text-[#52525B] dark:border-white/15 dark:bg-[#141418]/80 dark:text-[#A1A1AA]">
          Supabase is not configured in this environment. You can still test all
          8 layouts in the Live Interactive Sandbox below.
        </p>
      )}

      {/* Section 02 Picker */}
      <section className="space-y-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-[#09090B] dark:text-[#FAFAFA]">
              02. Selected Work Layout
            </h2>
            <p className="mt-0.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
              Controls Client Flagship &amp; Hobbyist Lab builds (BloomHub,
              KuryenTipid, Klasik 3D, Lilo&apos;s Garden, aSEEt).
            </p>
          </div>
          <span className="rounded-full border border-zinc-900/12 bg-white px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-[#52525B] dark:border-white/12 dark:bg-[#151519] dark:text-[#A1A1AA]">
            Selected: {activeWorkMeta.shortLabel}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {SELECTED_WORK_LAYOUT_OPTIONS.map((option) => (
            <ShowcaseLayoutSchematicCard
              key={option.id}
              option={option}
              selected={draft.selectedWorkLayout === option.id}
              selectionLayoutId="selected-work-preset-ring"
              onSelect={(id) =>
                setDraft((prev) => ({ ...prev, selectedWorkLayout: id }))
              }
            />
          ))}
        </div>
      </section>

      {/* Section 03 Picker */}
      <section className="space-y-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-[#09090B] dark:text-[#FAFAFA]">
              03. Design &amp; Editorial Layout
            </h2>
            <p className="mt-0.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
              Controls Print Layouts, Figma UI/UX studies, and Frontend
              Prototypes.
            </p>
          </div>
          <span className="rounded-full border border-zinc-900/12 bg-white px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-[#52525B] dark:border-white/12 dark:bg-[#151519] dark:text-[#A1A1AA]">
            Selected: {activeEditorialMeta.shortLabel}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {DESIGN_EDITORIAL_LAYOUT_OPTIONS.map((option) => (
            <ShowcaseLayoutSchematicCard
              key={option.id}
              option={option}
              selected={draft.designEditorialLayout === option.id}
              selectionLayoutId="design-editorial-preset-ring"
              onSelect={(id) =>
                setDraft((prev) => ({ ...prev, designEditorialLayout: id }))
              }
            />
          ))}
        </div>
      </section>

      {/* Fine-Tuning Controls */}
      <AdminElevatedCard className="p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-zinc-900/10 pb-3 dark:border-white/10">
          <h2 className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-[#09090B] dark:text-[#FAFAFA]">
            Fine-Tuning Studio Controls
          </h2>
          {isDirty && (
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#52525B] dark:text-[#A1A1AA]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#09090B] animate-pulse dark:bg-white" />
              Unsaved changes
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-2.5">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A] dark:text-[#A1A1AA]">
              Miniature Page Frame Style
            </p>
            <AdminSegmentedControl
              ariaLabel="Miniature page frame style"
              layoutId="showcase-frame-style-pill"
              options={FRAME_OPTIONS}
              value={draft.frameStyle}
              onChange={(frameStyle) =>
                setDraft((prev) => ({ ...prev, frameStyle }))
              }
            />
          </div>

          <div className="space-y-2.5">
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A] dark:text-[#A1A1AA]">
              Carousel Motion Feel
            </p>
            <AdminSegmentedControl
              ariaLabel="Carousel motion feel"
              layoutId="showcase-motion-pill"
              options={MOTION_OPTIONS}
              value={draft.motionProfile}
              onChange={(motionProfile) =>
                setDraft((prev) => ({ ...prev, motionProfile }))
              }
            />
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-zinc-900/10 bg-[#F7F6F2] px-4 py-3 dark:border-white/10 dark:bg-[#0D0D11]">
            <div>
              <p className="font-mono text-xs font-medium text-[#09090B] dark:text-[#FAFAFA]">
                Active Screen / Page Mini-Strip
              </p>
              <p className="mt-0.5 text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                Let visitors flip multiple screens or print pages directly below
                the active miniature sheet.
              </p>
            </div>
            <input
              type="checkbox"
              checked={draft.showScreenStrip}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  showScreenStrip: e.target.checked,
                }))
              }
              className="h-4 w-4 accent-[#09090B] dark:accent-white"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-zinc-900/10 bg-[#F7F6F2] px-4 py-3 dark:border-white/10 dark:bg-[#0D0D11]">
            <div>
              <p className="font-mono text-xs font-medium text-[#09090B] dark:text-[#FAFAFA]">
                Arrow Controls &amp; Progress Track
              </p>
              <p className="mt-0.5 text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                Show tactile prev/next buttons and hairline scroll progress bar
                beneath carousels.
              </p>
            </div>
            <input
              type="checkbox"
              checked={draft.showNavigationRail}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  showNavigationRail: e.target.checked,
                }))
              }
              className="h-4 w-4 accent-[#09090B] dark:accent-white"
            />
          </label>
        </div>
      </AdminElevatedCard>

      {/* Live Interactive Preview Sandbox */}
      <AdminElevatedCard className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-900/10 bg-[#F7F6F2]/85 px-5 py-3.5 dark:border-white/10 dark:bg-[#0E0E12]/90">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-[#52525B] dark:text-[#A1A1AA]" strokeWidth={1.7} />
            <div>
              <h2 className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-[#09090B] dark:text-[#FAFAFA]">
                Live Interactive Preview Sandbox
              </h2>
              <p className="text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                Rendering your actual visible portfolio projects with the draft
                settings above.
              </p>
            </div>
          </div>

          <AdminSegmentedControl
            ariaLabel="Sandbox preview section"
            layoutId="showcase-sandbox-section-pill"
            options={[
              { id: 'selected', label: '02. Selected Work' },
              { id: 'editorial', label: '03. Design & Editorial' },
            ]}
            value={sandboxTab}
            onChange={(next) => {
              setSandboxTab(next);
              setSandboxNote(null);
            }}
          />
        </div>

        {sandboxNote && (
          <div className="border-b border-zinc-900/10 bg-white px-5 py-2 font-mono text-[11px] text-[#52525B] dark:border-white/10 dark:bg-[#16161B] dark:text-[#A1A1AA]">
            {sandboxNote}
          </div>
        )}

        <div className="bg-[#FAFAFA] dark:bg-[#09090B]">
          {visibleProjects.length === 0 ? (
            <div className="p-10 text-center font-mono text-xs text-[#71717A]">
              No visible projects found. Publish at least one project in
              Projects &amp; Editorial to preview live cards.
            </div>
          ) : sandboxTab === 'selected' ? (
            <StudioMonitorSection
              projects={visibleProjects}
              layoutConfig={draft}
              previewMode
              onSelect={(project) =>
                setSandboxNote(
                  `Preview click captured: "${project.title}" would open its Case Study Drawer on the live site.`,
                )
              }
            />
          ) : (
            <DesignEditorialSection
              projects={visibleProjects}
              layoutConfig={draft}
              previewMode
              onSelect={(project) =>
                setSandboxNote(
                  `Preview click captured: "${project.title}" would open its Case Study Drawer on the live site.`,
                )
              }
            />
          )}
        </div>
      </AdminElevatedCard>
    </div>
  );
}
