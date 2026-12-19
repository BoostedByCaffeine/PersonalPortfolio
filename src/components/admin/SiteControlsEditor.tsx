'use client';

import { Loader2, Megaphone, Save, SlidersHorizontal, Snowflake } from 'lucide-react';
import { useCallback, useState } from 'react';
import type { CmsProfileData } from '../../lib/cmsTypes';
import type {
  AvailabilityStatus,
  CmsSiteControlsConfig,
  SeasonalWinterOverride,
} from '../../lib/siteControls';
import {
  ADMIN_INPUT_CLASS,
  ADMIN_PRIMARY_BTN_CLASS,
  AdminAnimatedNotice,
  AdminElevatedCard,
} from './AdminMotionPrimitives';

interface SiteControlsEditorProps {
  profile: CmsProfileData;
  supabaseConfigured: boolean;
  onProfileSaved: (updated: CmsProfileData) => void;
  onAuthExpired: () => void;
}

const SECTION_TOGGLES: readonly {
  readonly key: keyof CmsSiteControlsConfig['sections'];
  readonly label: string;
  readonly hint: string;
}[] = [
  { key: 'showSelectedWork', label: '02. Selected Work', hint: 'Main projects & Studio Monitor showcase.' },
  { key: 'showCurrentlyBuilding', label: 'Currently Building (WIP)', hint: 'Opt-in active workshop builds.' },
  { key: 'showDesignEditorial', label: '03. Design & Editorial', hint: 'Print monograph & Figma prototype archive.' },
  { key: 'showWorkflow', label: '04. Bio & Workflow', hint: 'Avatar portrait, skills, tools & approach.' },
  { key: 'showGitHubActivity', label: 'GitHub Activity Matrix', hint: '52-week contribution heatmap inside Bio.' },
  { key: 'showCertificates', label: '05. Certificates', hint: 'E-certificate vault & PDF downloads.' },
  { key: 'showWorkbenchNotes', label: '06. Workbench Notes', hint: 'Public thermal-printed guestbook pinboard.' },
] as const;

export default function SiteControlsEditor({
  profile,
  supabaseConfigured,
  onProfileSaved,
  onAuthExpired,
}: SiteControlsEditorProps) {
  const [draft, setDraft] = useState<CmsSiteControlsConfig>(() =>
    structuredClone(profile.siteControls),
  );
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSave = useCallback(async () => {
    if (saving || !supabaseConfigured) return;
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch('/api/admin/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ siteControls: draft }),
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
        setError(data.error ?? 'Could not save site controls.');
        return;
      }
      onProfileSaved(data.profile);
      setNotice('Owner site controls published live.');
    } catch {
      setError('Network error while saving site controls.');
    } finally {
      setSaving(false);
    }
  }, [draft, onAuthExpired, onProfileSaved, saving, supabaseConfigured]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-900/10 pb-5 dark:border-white/10">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
            OWNER // SITE SWITCHBOARD
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-normal tracking-tight text-[#09090B] dark:text-[#FAFAFA]">
            Site Controls
          </h1>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || !supabaseConfigured}
          className={ADMIN_PRIMARY_BTN_CLASS}
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          <span>{saving ? 'Saving...' : 'Save Controls'}</span>
        </button>
      </div>

      <AdminAnimatedNotice variant="status" message={notice} onDismiss={() => setNotice(null)} />
      <AdminAnimatedNotice variant="error" message={error} onDismiss={() => setError(null)} />

      {/* Section Visibility */}
      <AdminElevatedCard className="space-y-4 p-5">
        <div className="flex items-center gap-2 font-mono text-xs font-medium text-[#09090B] dark:text-white">
          <SlidersHorizontal className="h-4 w-4" />
          <span>Public Section Visibility</span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {SECTION_TOGGLES.map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-zinc-900/10 bg-[#F4F3EF]/70 p-3.5 dark:border-white/10 dark:bg-[#0D0D11]"
            >
              <div>
                <p className="font-mono text-xs font-medium text-[#09090B] dark:text-white">
                  {item.label}
                </p>
                <p className="mt-0.5 text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                  {item.hint}
                </p>
              </div>
              <input
                type="checkbox"
                checked={draft.sections[item.key]}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    sections: { ...prev.sections, [item.key]: e.target.checked },
                  }))
                }
                className="mt-1 h-4 w-4 accent-[#09090B] dark:accent-white"
              />
            </label>
          ))}
        </div>
      </AdminElevatedCard>

      {/* Availability & Winter Override */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <AdminElevatedCard className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-medium text-[#09090B] dark:text-white">
              Availability Badge (Hero)
            </span>
            <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
              <input
                type="checkbox"
                checked={draft.availability.visible}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    availability: { ...prev.availability, visible: e.target.checked },
                  }))
                }
                className="accent-[#09090B] dark:accent-white"
              />
              <span>Visible</span>
            </label>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <select
              value={draft.availability.status}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  availability: {
                    ...prev.availability,
                    status: e.target.value as AvailabilityStatus,
                  },
                }))
              }
              className={ADMIN_INPUT_CLASS}
            >
              <option value="available">Available (Green)</option>
              <option value="selective">Selective (Amber)</option>
              <option value="booked">Booked (Neutral)</option>
            </select>
            <input
              type="text"
              value={draft.availability.label}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  availability: { ...prev.availability, label: e.target.value },
                }))
              }
              maxLength={64}
              placeholder="Open for OJT & Collabs"
              className={ADMIN_INPUT_CLASS}
            />
          </div>
        </AdminElevatedCard>

        <AdminElevatedCard className="space-y-4 p-5">
          <div className="flex items-center gap-2 font-mono text-xs font-medium text-[#09090B] dark:text-white">
            <Snowflake className="h-4 w-4" />
            <span>Seasonal Winter Mode Override</span>
          </div>
          <select
            value={draft.seasonal.winterMode}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                seasonal: { winterMode: e.target.value as SeasonalWinterOverride },
              }))
            }
            className={ADMIN_INPUT_CLASS}
          >
            <option value="auto">Auto (Dec 1 – Jan 6)</option>
            <option value="force-on">Force ON (Snow &amp; Santa Hat)</option>
            <option value="force-off">Force OFF (Always Geometric)</option>
          </select>
          <p className="text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
            Overrides calendar window across site backdrop, snow caps, and the 3D rocket Santa hat.
          </p>
        </AdminElevatedCard>
      </div>

      {/* Studio Announcement Banner */}
      <AdminElevatedCard className="space-y-4 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-mono text-xs font-medium text-[#09090B] dark:text-white">
            <Megaphone className="h-4 w-4" />
            <span>Studio Announcement Banner</span>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
            <input
              type="checkbox"
              checked={draft.announcement.enabled}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  announcement: { ...prev.announcement, enabled: e.target.checked },
                }))
              }
              className="accent-[#09090B] dark:accent-white"
            />
            <span>Show Top Banner</span>
          </label>
        </div>

        <input
          type="text"
          value={draft.announcement.text}
          onChange={(e) =>
            setDraft((prev) => ({
              ...prev,
              announcement: { ...prev.announcement, text: e.target.value },
            }))
          }
          maxLength={180}
          placeholder="e.g., Currently open for BSIT OJT internships & freelance UI/UX work."
          className={ADMIN_INPUT_CLASS}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            type="text"
            value={draft.announcement.linkLabel ?? ''}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                announcement: {
                  ...prev.announcement,
                  linkLabel: e.target.value || undefined,
                },
              }))
            }
            placeholder="Optional link label (e.g., View Work)"
            className={ADMIN_INPUT_CLASS}
          />
          <input
            type="text"
            value={draft.announcement.linkHref ?? ''}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                announcement: {
                  ...prev.announcement,
                  linkHref: e.target.value || undefined,
                },
              }))
            }
            placeholder="#work or https://..."
            className={ADMIN_INPUT_CLASS}
          />
        </div>
      </AdminElevatedCard>
    </div>
  );
}
