'use client';

import {
  Check,
  Disc3,
  EyeOff,
  Gamepad2,
  Loader2,
  Lock,
  Save,
} from 'lucide-react';
import { useCallback, useState } from 'react';
import type { CmsProfileData } from '../../lib/cmsTypes';
import {
  resolveEffectiveDiskStatus,
  type CmsWorkbenchConfig,
  type DiskAvailabilityState,
  type WorkbenchDiskId,
} from '../../lib/workbenchConfig';
import { DISK_MANIFEST } from '../hero-workbench/data/diskManifest';
import {
  ADMIN_INPUT_CLASS,
  ADMIN_PRIMARY_BTN_CLASS,
  ADMIN_SECONDARY_BTN_CLASS,
  AdminAnimatedNotice,
  AdminElevatedCard,
} from './AdminMotionPrimitives';

interface WorkbenchGamesEditorProps {
  profile: CmsProfileData;
  supabaseConfigured: boolean;
  onProfileSaved: (updated: CmsProfileData) => void;
  onAuthExpired: () => void;
}

const STATE_OPTIONS: readonly {
  readonly id: DiskAvailabilityState;
  readonly label: string;
}[] = [
  { id: 'active', label: 'Active' },
  { id: 'locked', label: 'Locked' },
  { id: 'hidden', label: 'Hidden' },
] as const;

export default function WorkbenchGamesEditor({
  profile,
  supabaseConfigured,
  onProfileSaved,
  onAuthExpired,
}: WorkbenchGamesEditorProps) {
  const [draft, setDraft] = useState<CmsWorkbenchConfig>(() => ({
    ...profile.workbench,
    diskOverrides: { ...profile.workbench.diskOverrides },
  }));
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const setDiskStatus = useCallback(
    (diskId: WorkbenchDiskId, status: DiskAvailabilityState) => {
      setDraft((prev) => {
        const nextOverrides = { ...prev.diskOverrides };
        const existingLabel = nextOverrides[diskId]?.statusLabel;
        if (status === 'active' && !existingLabel) {
          delete nextOverrides[diskId];
        } else {
          nextOverrides[diskId] = {
            status,
            ...(status === 'locked'
              ? { statusLabel: existingLabel || 'WIP / Maintenance' }
              : {}),
          };
        }
        return { ...prev, diskOverrides: nextOverrides };
      });
    },
    [],
  );

  const setDiskLabel = useCallback((diskId: WorkbenchDiskId, statusLabel: string) => {
    setDraft((prev) => ({
      ...prev,
      diskOverrides: {
        ...prev.diskOverrides,
        [diskId]: {
          status: prev.diskOverrides[diskId]?.status ?? 'locked',
          statusLabel: statusLabel.slice(0, 48),
        },
      },
    }));
  }, []);

  const handleSave = useCallback(async () => {
    if (saving || !supabaseConfigured) return;
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch('/api/admin/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workbench: draft }),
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
        setError(data.error ?? 'Could not save workbench settings.');
        return;
      }
      onProfileSaved(data.profile);
      setNotice('CRT workbench & disk availability updated live.');
    } catch {
      setError('Network error while saving workbench settings.');
    } finally {
      setSaving(false);
    }
  }, [draft, onAuthExpired, onProfileSaved, saving, supabaseConfigured]);

  const workDisks = DISK_MANIFEST.filter((d) => d.group === 'work');
  const arcadeDisks = DISK_MANIFEST.filter((d) => d.group === 'arcade');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-900/10 pb-5 dark:border-white/10">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
            CRT // 13 FLOPPY CARTRIDGES
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-normal tracking-tight text-[#09090B] dark:text-[#FAFAFA]">
            Workbench &amp; Games Control
          </h1>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || !supabaseConfigured}
          className={ADMIN_PRIMARY_BTN_CLASS}
        >
          {saving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          <span>{saving ? 'Saving...' : 'Save Workbench'}</span>
        </button>
      </div>

      <AdminAnimatedNotice variant="status" message={notice} onDismiss={() => setNotice(null)} />
      <AdminAnimatedNotice variant="error" message={error} onDismiss={() => setError(null)} />

      {/* Master Switches */}
      <AdminElevatedCard className="grid grid-cols-1 gap-4 p-5 md:grid-cols-3">
        <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-zinc-900/10 bg-[#F4F3EF]/70 p-4 dark:border-white/10 dark:bg-[#0D0D11]">
          <div>
            <p className="font-mono text-xs font-medium text-[#09090B] dark:text-white">
              Work Disks Tray
            </p>
            <p className="mt-1 text-[11px] leading-snug text-[#52525B] dark:text-[#A1A1AA]">
              OFF enables pure <strong>Arcade-Only Mode</strong> (hides right tray &amp; CRT links).
            </p>
          </div>
          <input
            type="checkbox"
            checked={draft.workDisksEnabled}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, workDisksEnabled: e.target.checked }))
            }
            className="mt-1 h-4 w-4 accent-[#09090B] dark:accent-white"
          />
        </label>

        <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-zinc-900/10 bg-[#F4F3EF]/70 p-4 dark:border-white/10 dark:bg-[#0D0D11]">
          <div>
            <p className="font-mono text-xs font-medium text-[#09090B] dark:text-white">
              Arcade Disks Case
            </p>
            <p className="mt-1 text-[11px] leading-snug text-[#52525B] dark:text-[#A1A1AA]">
              Controls the 7 built-in retro arcade floppy disks in the left flip-top case.
            </p>
          </div>
          <input
            type="checkbox"
            checked={draft.arcadeDisksEnabled}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, arcadeDisksEnabled: e.target.checked }))
            }
            className="mt-1 h-4 w-4 accent-[#09090B] dark:accent-white"
          />
        </label>

        <div className="rounded-xl border border-zinc-900/10 bg-[#F4F3EF]/70 p-4 dark:border-white/10 dark:bg-[#0D0D11]">
          <label
            htmlFor="default-boot-disk"
            className="block font-mono text-xs font-medium text-[#09090B] dark:text-white"
          >
            Default CRT Click Disk
          </label>
          <select
            id="default-boot-disk"
            value={draft.defaultBootDiskId}
            onChange={(e) =>
              setDraft((prev) => ({
                ...prev,
                defaultBootDiskId: e.target.value as WorkbenchDiskId,
              }))
            }
            className={`${ADMIN_INPUT_CLASS} mt-2`}
          >
            {DISK_MANIFEST.map((d) => (
              <option key={d.id} value={d.id}>
                {d.fileName} ({d.group})
              </option>
            ))}
          </select>
        </div>
      </AdminElevatedCard>

      {/* Work & WIP Disks */}
      {[
        {
          title: 'Portfolio & WIP Disks (Right Tray · 6 Cartridges)',
          icon: <Disc3 className="h-4 w-4" />,
          items: workDisks,
          groupEnabled: draft.workDisksEnabled,
        },
        {
          title: 'Built-In Arcade Games (Left Case · 7 Cartridges)',
          icon: <Gamepad2 className="h-4 w-4" />,
          items: arcadeDisks,
          groupEnabled: draft.arcadeDisksEnabled,
        },
      ].map((section) => (
        <AdminElevatedCard key={section.title} className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-xs font-medium text-[#09090B] dark:text-white">
              {section.icon}
              <span>{section.title}</span>
            </div>
            {!section.groupEnabled ? (
              <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-amber-700 dark:text-amber-300">
                Group Disabled
              </span>
            ) : null}
          </div>

          <div className="divide-y divide-zinc-900/8 dark:divide-white/8">
            {section.items.map((disk) => {
              const override = draft.diskOverrides[disk.id];
              const localStatus: DiskAvailabilityState = override?.status ?? 'active';
              const eff = resolveEffectiveDiskStatus(disk.id, disk.group, draft);
              return (
                <div
                  key={disk.id}
                  className="flex flex-col gap-3 py-3.5 md:flex-row md:items-center md:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-full border border-black/10"
                        style={{ backgroundColor: disk.accentColor }}
                      />
                      <span className="font-mono text-xs font-semibold text-[#09090B] dark:text-white">
                        {disk.fileName}
                      </span>
                      <span className="text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                        {disk.shortLabel}
                      </span>
                      {eff.status === 'locked' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 font-mono text-[9.5px] text-amber-700 dark:text-amber-300">
                          <Lock className="h-2.5 w-2.5" />
                          LOCKED
                        </span>
                      )}
                      {eff.status === 'hidden' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-zinc-500/15 px-2 py-0.5 font-mono text-[9.5px] text-zinc-600 dark:text-zinc-400">
                          <EyeOff className="h-2.5 w-2.5" />
                          HIDDEN
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                      {disk.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {localStatus === 'locked' ? (
                      <input
                        type="text"
                        placeholder="Teaser note (e.g. v2 WIP)"
                        value={override?.statusLabel ?? ''}
                        onChange={(e) => setDiskLabel(disk.id, e.target.value)}
                        className={`${ADMIN_INPUT_CLASS} h-8 w-44 text-[11px]`}
                      />
                    ) : null}

                    <div className="inline-flex rounded-xl border border-zinc-900/12 bg-[#F4F3EF] p-0.5 dark:border-white/12 dark:bg-[#0D0D11]">
                      {STATE_OPTIONS.map((opt) => {
                        const active = localStatus === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setDiskStatus(disk.id, opt.id)}
                            className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[10.5px] transition-colors ${
                              active
                                ? 'bg-[#09090B] text-white dark:bg-[#FAFAFA] dark:text-[#09090B]'
                                : 'text-[#52525B] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-white'
                            }`}
                          >
                            {active && <Check className="h-2.5 w-2.5" />}
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </AdminElevatedCard>
      ))}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() =>
            setDraft({
              workDisksEnabled: true,
              arcadeDisksEnabled: true,
              defaultBootDiskId: 'super-tonio',
              diskOverrides: {},
            })
          }
          className={ADMIN_SECONDARY_BTN_CLASS}
        >
          Reset to Defaults
        </button>
      </div>
    </div>
  );
}
