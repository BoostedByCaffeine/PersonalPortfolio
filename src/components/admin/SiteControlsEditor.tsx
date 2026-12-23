'use client';

import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Check,
  Copy,
  Loader2,
  Megaphone,
  Save,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useCallback, useState } from 'react';
import type { CmsProfileData } from '../../lib/cmsTypes';
import type {
  AvailabilityStatus,
  CmsSiteControlsConfig,
  SeasonalWinterOverride,
} from '../../lib/siteControls';
import {
  BUILT_IN_STUDIO_SNAPSHOTS,
  applyBuiltInSnapshotToExperience,
  type AmbientAudioBed,
  type ArchiveDensityMode,
  type BuiltInStudioSnapshotId,
  type CustomStudioSnapshot,
  type DrawerPresentationMode,
  type HeroSceneId,
  type HeroStageComposition,
  type HeroTimeOfDay,
  type HomepageSectionId,
  type MotionRevealPreset,
  type NavigationShellMode,
  type PointerPhysicsMode,
  type ScrollPhysicsMode,
  type ScrollTopToyMode,
  type SectionDividerMode,
  type SectionVisibilityState,
  type UiSoundscapeMode,
  type UtilityDockMode,
} from '../../lib/siteExperience';
import {
  ADMIN_INPUT_CLASS,
  ADMIN_PRIMARY_BTN_CLASS,
  ADMIN_SECONDARY_BTN_CLASS,
  AdminAnimatedNotice,
  AdminElevatedCard,
  AdminSegmentedControl,
} from './AdminMotionPrimitives';

interface SiteControlsEditorProps {
  profile: CmsProfileData;
  supabaseConfigured: boolean;
  onProfileSaved: (updated: CmsProfileData) => void;
  onAuthExpired: () => void;
}

type ControlsSubTab =
  | 'general'
  | 'hero'
  | 'architecture'
  | 'motion'
  | 'micro'
  | 'snapshots';

const SECTION_LABELS: Readonly<
  Record<HomepageSectionId, { readonly title: string; readonly hint: string; readonly boolKey: keyof CmsSiteControlsConfig['sections'] }>
> = {
  selectedWork: {
    title: 'Selected Work',
    hint: 'Main projects & Studio Monitor showcase.',
    boolKey: 'showSelectedWork',
  },
  currentlyBuilding: {
    title: 'Currently Building (WIP)',
    hint: 'Opt-in active workshop builds.',
    boolKey: 'showCurrentlyBuilding',
  },
  designEditorial: {
    title: 'Design & Editorial',
    hint: 'Print monograph & Figma prototype archive.',
    boolKey: 'showDesignEditorial',
  },
  workflow: {
    title: 'Bio & Workflow',
    hint: 'Avatar portrait, skills, tools & approach.',
    boolKey: 'showWorkflow',
  },
  github: {
    title: 'GitHub Activity Matrix',
    hint: 'Standalone 52-week contribution heatmap.',
    boolKey: 'showGitHubActivity',
  },
  certificates: {
    title: 'Certificates',
    hint: 'E-certificate vault & PDF downloads.',
    boolKey: 'showCertificates',
  },
  notes: {
    title: 'Workbench Notes',
    hint: '3D thermal-printed guestbook wall.',
    boolKey: 'showWorkbenchNotes',
  },
};

const HERO_SCENE_CARDS: readonly {
  readonly id: HeroSceneId;
  readonly name: string;
  readonly secret: string;
  readonly desc: string;
}[] = [
  {
    id: 'workbench',
    name: 'Classic Workbench',
    secret: '3-Tap AquaFlask',
    desc: 'Retro CRT monitor, upright floppy disk rack & cozy desk collectibles.',
  },
  {
    id: 'signal-lab',
    name: 'Modular Signal Lab',
    secret: '3-Tap Calibrate Port',
    desc: 'Anodized Dieter Rams deck, patch cables, rotary knobs & OLED oscilloscope.',
  },
  {
    id: 'gachapon',
    name: 'Gachapon Turntable',
    secret: '3-Tap Coin Return',
    desc: 'Museum inertia turntable, acrylic capsule dispenser & backlit plinth.',
  },
  {
    id: 'potting-bench',
    name: 'Sunlit Potting Bench',
    secret: '3-Tap Brass Thermometer',
    desc: 'Timber conservatory table, copper watering can, terrarium & field tablet.',
  },
];

export default function SiteControlsEditor({
  profile,
  supabaseConfigured,
  onProfileSaved,
  onAuthExpired,
}: SiteControlsEditorProps) {
  const [subTab, setSubTab] = useState<ControlsSubTab>('general');
  const [draft, setDraft] = useState<CmsSiteControlsConfig>(() =>
    structuredClone(profile.siteControls),
  );
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [snapshotName, setSnapshotName] = useState('');
  const [copiedCleanLink, setCopiedCleanLink] = useState(false);

  const persistControls = useCallback(
    async (
      nextControls: CmsSiteControlsConfig,
      themePresetOverride?: CmsProfileData['themeAndParticles']['theme']['preset'],
      successMessage = 'Owner site controls published live.',
    ) => {
      if (saving || !supabaseConfigured) return;
      setSaving(true);
      setNotice(null);
      setError(null);
      try {
        const payload: Record<string, unknown> = { siteControls: nextControls };
        if (themePresetOverride) {
          payload.themeAndParticles = {
            ...profile.themeAndParticles,
            theme: {
              ...profile.themeAndParticles.theme,
              preset: themePresetOverride,
            },
          };
        }
        const res = await fetch('/api/admin/profile', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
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
        setDraft(structuredClone(data.profile.siteControls));
        onProfileSaved(data.profile);
        setNotice(successMessage);
      } catch {
        setError('Network error while saving site controls.');
      } finally {
        setSaving(false);
      }
    },
    [
      onAuthExpired,
      onProfileSaved,
      profile.themeAndParticles,
      saving,
      supabaseConfigured,
    ],
  );

  const handleSave = useCallback(() => {
    void persistControls(draft);
  }, [draft, persistControls]);

  const moveSection = useCallback((idx: number, delta: -1 | 1) => {
    setDraft((prev) => {
      const next = [...prev.layout.sectionOrder];
      const target = idx + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return {
        ...prev,
        layout: {
          ...prev.layout,
          sectionOrder: next,
        },
      };
    });
  }, []);

  const setSectionVisibility = useCallback(
    (sectionId: HomepageSectionId, state: SectionVisibilityState) => {
      const boolKey = SECTION_LABELS[sectionId].boolKey;
      setDraft((prev) => ({
        ...prev,
        sections: {
          ...prev.sections,
          [boolKey]: state !== 'hidden',
        },
        layout: {
          ...prev.layout,
          sectionVisibility: {
            ...prev.layout.sectionVisibility,
            [sectionId]: state,
          },
        },
      }));
    },
    [],
  );

  const handleApplyBuiltInSnapshot = useCallback(
    (snapshotId: BuiltInStudioSnapshotId) => {
      const { experience, themePreset } = applyBuiltInSnapshotToExperience(
        snapshotId,
        {
          hero: draft.hero,
          layout: draft.layout,
          motion: draft.motion,
          microControls: draft.microControls,
          atmosphere: draft.atmosphere,
          notePrinter: draft.notePrinter,
          customSnapshots: draft.customSnapshots,
        },
      );
      const next: CmsSiteControlsConfig = {
        ...draft,
        ...experience,
      };
      setDraft(next);
      const meta = BUILT_IN_STUDIO_SNAPSHOTS.find((s) => s.id === snapshotId);
      void persistControls(
        next,
        themePreset,
        `Applied "${meta?.name ?? snapshotId}" studio snapshot live.`,
      );
    },
    [draft, persistControls],
  );

  const handleSaveCustomSnapshot = useCallback(() => {
    const clean = snapshotName.trim().slice(0, 48);
    if (!clean) {
      setError('Enter a name for your custom snapshot.');
      return;
    }
    const newSnap: CustomStudioSnapshot = {
      id: `snap_${Date.now()}`,
      name: clean,
      createdAt: new Date().toISOString(),
      hero: structuredClone(draft.hero),
      layout: structuredClone(draft.layout),
      motion: structuredClone(draft.motion),
      microControls: structuredClone(draft.microControls),
      atmosphere: structuredClone(draft.atmosphere),
      notePrinter: structuredClone(draft.notePrinter),
      themePreset: profile.themeAndParticles.theme.preset,
    };
    const nextSnaps = [newSnap, ...draft.customSnapshots].slice(0, 6);
    const next: CmsSiteControlsConfig = {
      ...draft,
      customSnapshots: nextSnaps,
    };
    setSnapshotName('');
    setDraft(next);
    void persistControls(next, undefined, `Saved custom snapshot "${clean}".`);
  }, [draft, persistControls, profile.themeAndParticles.theme.preset, snapshotName]);

  const handleApplyCustomSnapshot = useCallback(
    (snap: CustomStudioSnapshot) => {
      const next: CmsSiteControlsConfig = {
        ...draft,
        hero: structuredClone(snap.hero),
        layout: structuredClone(snap.layout),
        motion: structuredClone(snap.motion),
        microControls: structuredClone(snap.microControls),
        atmosphere: {
          ...structuredClone(snap.atmosphere),
          activeSnapshot: snap.id,
        },
        notePrinter: structuredClone(snap.notePrinter),
      };
      setDraft(next);
      void persistControls(
        next,
        snap.themePreset,
        `Applied custom snapshot "${snap.name}".`,
      );
    },
    [draft, persistControls],
  );

  const handleDeleteCustomSnapshot = useCallback(
    (snapId: string) => {
      const next: CmsSiteControlsConfig = {
        ...draft,
        customSnapshots: draft.customSnapshots.filter((s) => s.id !== snapId),
      };
      setDraft(next);
      void persistControls(next, undefined, 'Deleted custom snapshot.');
    },
    [draft, persistControls],
  );

  const handleCopyCleanUrl = useCallback(async () => {
    try {
      const url = `${window.location.origin}/?mode=clean`;
      await navigator.clipboard.writeText(url);
      setCopiedCleanLink(true);
      window.setTimeout(() => setCopiedCleanLink(false), 1800);
    } catch {
      setError('Could not copy link automatically.');
    }
  }, []);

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
          {saving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          <span>{saving ? 'Saving...' : 'Save Controls'}</span>
        </button>
      </div>

      <AdminAnimatedNotice
        variant="status"
        message={notice}
        onDismiss={() => setNotice(null)}
      />
      <AdminAnimatedNotice
        variant="error"
        message={error}
        onDismiss={() => setError(null)}
      />

      <div className="overflow-x-auto pb-1">
        <AdminSegmentedControl
          ariaLabel="Site control studio tabs"
          layoutId="site-controls-subtab-pill"
          options={[
            { id: 'general', label: 'General' },
            { id: 'hero', label: '3D Hero Stage' },
            { id: 'architecture', label: 'Architecture' },
            { id: 'motion', label: 'Motion' },
            { id: 'micro', label: 'Micro-Controls' },
            { id: 'snapshots', label: 'Snapshots' },
          ]}
          value={subTab}
          onChange={setSubTab}
        />
      </div>

      {subTab === 'general' && (
        <div className="space-y-4">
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
                        availability: {
                          ...prev.availability,
                          visible: e.target.checked,
                        },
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
                      availability: {
                        ...prev.availability,
                        label: e.target.value,
                      },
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
                    seasonal: {
                      winterMode: e.target.value as SeasonalWinterOverride,
                    },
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
                      announcement: {
                        ...prev.announcement,
                        enabled: e.target.checked,
                      },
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
      )}

      {subTab === 'hero' && (
        <div className="space-y-4">
          <AdminElevatedCard className="space-y-4 p-5">
            <p className="font-mono text-xs font-medium text-[#09090B] dark:text-white">
              Active Interactive 3D Hero Scene (Lazy Code-Split)
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {HERO_SCENE_CARDS.map((card) => {
                const selected = draft.hero.activeScene === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        hero: { ...prev.hero, activeScene: card.id },
                      }))
                    }
                    className={`cursor-pointer rounded-xl border p-4 text-left transition-colors ${
                      selected
                        ? 'border-[#09090B] bg-[#09090B] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
                        : 'border-zinc-900/12 bg-[#F4F3EF]/70 text-[#18181B] hover:border-[#09090B] dark:border-white/10 dark:bg-[#0D0D11] dark:text-[#E4E4E7] dark:hover:border-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold">
                        {card.name}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.08em] ${
                          selected
                            ? 'bg-white/20 text-white dark:bg-[#09090B]/15 dark:text-[#09090B]'
                            : 'bg-white text-[#71717A] dark:bg-[#17171C] dark:text-[#A1A1AA]'
                        }`}
                      >
                        {card.secret}
                      </span>
                    </div>
                    <p
                      className={`mt-1.5 text-[11px] leading-relaxed ${
                        selected
                          ? 'text-white/80 dark:text-[#09090B]/75'
                          : 'text-[#52525B] dark:text-[#A1A1AA]'
                      }`}
                    >
                      {card.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </AdminElevatedCard>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <AdminElevatedCard className="space-y-3 p-5">
              <p className="font-mono text-xs font-medium text-[#09090B] dark:text-white">
                Stage Framing, Lighting &amp; Audio Bed
              </p>
              <label className="block space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
                  Stage Composition
                </span>
                <select
                  value={draft.hero.stageComposition}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      hero: {
                        ...prev.hero,
                        stageComposition: e.target.value as HeroStageComposition,
                      },
                    }))
                  }
                  className={ADMIN_INPUT_CLASS}
                >
                  <option value="full-bleed">Full Bleed (Default)</option>
                  <option value="editorial-split">Editorial Split (2-Column)</option>
                  <option value="blueprint-frame">Blueprint Frame (CAD Border)</option>
                  <option value="compact-banner">Compact Banner</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
                  Time of Day Lighting
                </span>
                <select
                  value={draft.hero.timeOfDay}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      hero: {
                        ...prev.hero,
                        timeOfDay: e.target.value as HeroTimeOfDay,
                      },
                    }))
                  }
                  className={ADMIN_INPUT_CLASS}
                >
                  <option value="morning">Morning Studio</option>
                  <option value="golden-hour">Golden Hour (Default)</option>
                  <option value="rainy-twilight">Rainy Twilight</option>
                  <option value="auto-local">Auto (Visitor Local Time)</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
                  Procedural Ambient Audio Bed (Muted Until Unmuted)
                </span>
                <select
                  value={draft.hero.ambientAudioBed}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      hero: {
                        ...prev.hero,
                        ambientAudioBed: e.target.value as AmbientAudioBed,
                      },
                    }))
                  }
                  className={ADMIN_INPUT_CLASS}
                >
                  <option value="none">None</option>
                  <option value="rain">Soft Rain</option>
                  <option value="vinyl">Vinyl Crackle</option>
                  <option value="cafe">Ambient Café Murmur</option>
                </select>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 pt-1 font-mono text-xs text-[#18181B] dark:text-[#E4E4E7]">
                <input
                  type="checkbox"
                  checked={draft.hero.companionCameo}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      hero: { ...prev.hero, companionCameo: e.target.checked },
                    }))
                  }
                  className="accent-[#09090B] dark:accent-white"
                />
                <span>Show 3D AI Companion Cameo Inside Hero Scene</span>
              </label>
            </AdminElevatedCard>

            <AdminElevatedCard className="space-y-3 p-5">
              <div className="flex items-center gap-2 font-mono text-xs font-medium text-[#09090B] dark:text-white">
                <ShieldCheck className="h-4 w-4" />
                <span>Secret Admin Tap Trigger</span>
              </div>
              <label className="block space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
                  Required Taps: {draft.hero.secretTrigger.requiredTaps}
                </span>
                <input
                  type="range"
                  min={3}
                  max={5}
                  step={1}
                  value={draft.hero.secretTrigger.requiredTaps}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      hero: {
                        ...prev.hero,
                        secretTrigger: {
                          ...prev.hero.secretTrigger,
                          requiredTaps: Number(e.target.value),
                        },
                      },
                    }))
                  }
                  className="w-full accent-[#09090B] dark:accent-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
                  Tap Window: {draft.hero.secretTrigger.windowMs}ms
                </span>
                <input
                  type="range"
                  min={800}
                  max={2500}
                  step={100}
                  value={draft.hero.secretTrigger.windowMs}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      hero: {
                        ...prev.hero,
                        secretTrigger: {
                          ...prev.hero.secretTrigger,
                          windowMs: Number(e.target.value),
                        },
                      },
                    }))
                  }
                  className="w-full accent-[#09090B] dark:accent-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
                  Feedback Mode
                </span>
                <select
                  value={draft.hero.secretTrigger.feedbackMode}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      hero: {
                        ...prev.hero,
                        secretTrigger: {
                          ...prev.hero.secretTrigger,
                          feedbackMode: e.target.value as 'stealth' | 'tactile',
                        },
                      },
                    }))
                  }
                  className={ADMIN_INPUT_CLASS}
                >
                  <option value="stealth">Stealth (Silent until unlock)</option>
                  <option value="tactile">Tactile (Progressive audio/visual cues)</option>
                </select>
              </label>
            </AdminElevatedCard>
          </div>
        </div>
      )}

      {subTab === 'architecture' && (
        <div className="space-y-4">
          <AdminElevatedCard className="space-y-4 p-5">
            <p className="font-mono text-xs font-medium text-[#09090B] dark:text-white">
              Section Order &amp; Tri-State Visibility (7 Sections)
            </p>
            <div className="space-y-2">
              {draft.layout.sectionOrder.map((sectionId, idx) => {
                const meta = SECTION_LABELS[sectionId];
                const vis = draft.layout.sectionVisibility[sectionId];
                return (
                  <div
                    key={sectionId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-900/10 bg-[#F4F3EF]/70 px-3.5 py-2.5 dark:border-white/10 dark:bg-[#0D0D11]"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[11px] tabular-nums text-[#71717A]">
                        {String(idx + 2).padStart(2, '0')}.
                      </span>
                      <div>
                        <p className="font-mono text-xs font-medium text-[#09090B] dark:text-white">
                          {meta.title}
                        </p>
                        <p className="text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                          {meta.hint}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={vis}
                        onChange={(e) =>
                          setSectionVisibility(
                            sectionId,
                            e.target.value as SectionVisibilityState,
                          )
                        }
                        className="h-8 rounded-lg border border-zinc-900/12 bg-white px-2 font-mono text-[11px] text-[#09090B] dark:border-white/12 dark:bg-[#141418] dark:text-white"
                      >
                        <option value="visible">Visible</option>
                        <option value="collapsed">Collapsed</option>
                        <option value="hidden">Hidden</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => moveSection(idx, -1)}
                        disabled={idx === 0}
                        aria-label={`Move ${meta.title} up`}
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-zinc-900/12 bg-white text-[#18181B] disabled:opacity-35 dark:border-white/12 dark:bg-[#141418] dark:text-white"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(idx, 1)}
                        disabled={idx === draft.layout.sectionOrder.length - 1}
                        aria-label={`Move ${meta.title} down`}
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-zinc-900/12 bg-white text-[#18181B] disabled:opacity-35 dark:border-white/12 dark:bg-[#141418] dark:text-white"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </AdminElevatedCard>

          <AdminElevatedCard className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-3">
            <label className="block space-y-1">
              <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
                Archive Density
              </span>
              <select
                value={draft.layout.archiveDensity}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    layout: {
                      ...prev.layout,
                      archiveDensity: e.target.value as ArchiveDensityMode,
                    },
                  }))
                }
                className={ADMIN_INPUT_CLASS}
              >
                <option value="editorial">Editorial (Showcase Studio)</option>
                <option value="magazine-bento">Magazine Bento</option>
                <option value="swiss-table">Swiss Spec Table</option>
                <option value="contact-sheet">Contact Sheet</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
                Navigation Shell
              </span>
              <select
                value={draft.layout.navigationShell}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    layout: {
                      ...prev.layout,
                      navigationShell: e.target.value as NavigationShellMode,
                    },
                  }))
                }
                className={ADMIN_INPUT_CLASS}
              >
                <option value="editorial-bar">Editorial Bar (Default)</option>
                <option value="floating-pill">Floating Pill</option>
                <option value="side-rail">Vertical Side Rail (xl+)</option>
                <option value="auto-hide">Auto-Hide on Scroll Down</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
                Case Study Drawer
              </span>
              <select
                value={draft.layout.drawerPresentation}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    layout: {
                      ...prev.layout,
                      drawerPresentation: e.target.value as DrawerPresentationMode,
                    },
                  }))
                }
                className={ADMIN_INPUT_CLASS}
              >
                <option value="slide-over">Slide-Over (Default)</option>
                <option value="full-reader">Full Reader Modal</option>
                <option value="split-sticky">Split Sticky Viewer</option>
              </select>
            </label>
          </AdminElevatedCard>
        </div>
      )}

      {subTab === 'motion' && (
        <AdminElevatedCard className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
              Section Reveal Preset
            </span>
            <select
              value={draft.motion.revealPreset}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  motion: {
                    ...prev.motion,
                    revealPreset: e.target.value as MotionRevealPreset,
                  },
                }))
              }
              className={ADMIN_INPUT_CLASS}
            >
              <option value="clip-mask">Clip Mask (Default)</option>
              <option value="spring-lift">Spring Lift</option>
              <option value="rack-focus">Rack Focus (Blur → Sharp)</option>
              <option value="terminal-decode">Terminal Decode</option>
              <option value="instant">Instant (No Reveal Motion)</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
              Scroll Physics
            </span>
            <select
              value={draft.motion.scrollPhysics}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  motion: {
                    ...prev.motion,
                    scrollPhysics: e.target.value as ScrollPhysicsMode,
                  },
                }))
              }
              className={ADMIN_INPUT_CLASS}
            >
              <option value="native">Native Browser Scroll</option>
              <option value="smooth-inertia">Smooth Inertia (Desktop)</option>
              <option value="proximity-snap">Proximity Snap</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
              Scroll-to-Top Toy
            </span>
            <select
              value={draft.motion.scrollTopToy}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  motion: {
                    ...prev.motion,
                    scrollTopToy: e.target.value as ScrollTopToyMode,
                  },
                }))
              }
              className={ADMIN_INPUT_CLASS}
            >
              <option value="rocket">3D Capsule Rocket (Default)</option>
              <option value="cassette-spool">Cassette Spool</option>
              <option value="elevator-dial">Elevator Dial</option>
              <option value="thermal-feed">Thermal Feed Tab</option>
              <option value="progress-ring">Minimal Progress Ring</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
              3D Hero Scroll Camera Scrub: {draft.motion.scrollCameraScrub}%
            </span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={draft.motion.scrollCameraScrub}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  motion: {
                    ...prev.motion,
                    scrollCameraScrub: Number(e.target.value),
                  },
                }))
              }
              className="w-full accent-[#09090B] dark:accent-white"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
              Reveal Stagger: {draft.motion.staggerMs}ms
            </span>
            <input
              type="range"
              min={20}
              max={120}
              step={10}
              value={draft.motion.staggerMs}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  motion: {
                    ...prev.motion,
                    staggerMs: Number(e.target.value),
                  },
                }))
              }
              className="w-full accent-[#09090B] dark:accent-white"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
              Trigger Threshold: {draft.motion.triggerThreshold.toFixed(2)}
            </span>
            <input
              type="range"
              min={0.1}
              max={0.35}
              step={0.05}
              value={draft.motion.triggerThreshold}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  motion: {
                    ...prev.motion,
                    triggerThreshold: Number(e.target.value),
                  },
                }))
              }
              className="w-full accent-[#09090B] dark:accent-white"
            />
          </label>

          <label className="inline-flex cursor-pointer items-center gap-2 sm:col-span-2 font-mono text-xs text-[#18181B] dark:text-[#E4E4E7]">
            <input
              type="checkbox"
              checked={draft.motion.mobileLiteAutoThrottle}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  motion: {
                    ...prev.motion,
                    mobileLiteAutoThrottle: e.target.checked,
                  },
                }))
              }
              className="accent-[#09090B] dark:accent-white"
            />
            <span>Auto-throttle blur, post-FX &amp; DPR on mobile / low-memory devices</span>
          </label>
        </AdminElevatedCard>
      )}

      {subTab === 'micro' && (
        <AdminElevatedCard className="space-y-4 p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
                Pointer Physics
              </span>
              <select
                value={draft.microControls.pointerPhysics}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    microControls: {
                      ...prev.microControls,
                      pointerPhysics: e.target.value as PointerPhysicsMode,
                    },
                  }))
                }
                className={ADMIN_INPUT_CLASS}
              >
                <option value="system">System Default</option>
                <option value="magnetic-cta">Magnetic CTAs (Default)</option>
                <option value="spotlight-border">Spotlight Card Border</option>
                <option value="card-tilt">Subtle 3D Card Tilt</option>
                <option value="cad-crosshair">CAD Crosshair Reticle</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
                Procedural UI Soundscape
              </span>
              <select
                value={draft.microControls.uiSoundscape}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    microControls: {
                      ...prev.microControls,
                      uiSoundscape: e.target.value as UiSoundscapeMode,
                    },
                  }))
                }
                className={ADMIN_INPUT_CLASS}
              >
                <option value="silent">Silent (Default)</option>
                <option value="mechanical">Mechanical Switch</option>
                <option value="analog-clicks">Analog Detent Clicks</option>
                <option value="crt-chirps">CRT Terminal Chirps</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
                Section Divider Style
              </span>
              <select
                value={draft.microControls.sectionDivider}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    microControls: {
                      ...prev.microControls,
                      sectionDivider: e.target.value as SectionDividerMode,
                    },
                  }))
                }
                className={ADMIN_INPUT_CLASS}
              >
                <option value="hairline">Hairline Rule (Default)</option>
                <option value="receipt-tear">Receipt Tear Edge</option>
                <option value="status-marquee">Status Marquee Ribbon</option>
                <option value="ruler-ticks">Drafting Ruler Ticks</option>
                <option value="open">Open Whitespace</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
                Utility Dock Placement
              </span>
              <select
                value={draft.microControls.utilityDockMode}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    microControls: {
                      ...prev.microControls,
                      utilityDockMode: e.target.value as UtilityDockMode,
                    },
                  }))
                }
                className={ADMIN_INPUT_CLASS}
              >
                <option value="header-integrated">Header Integrated (Default)</option>
                <option value="unified-dock">Unified Bottom Dock</option>
                <option value="scattered">Scattered Corners</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
              Marquee Divider Text
            </span>
            <input
              type="text"
              maxLength={140}
              value={draft.microControls.marqueeText}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  microControls: {
                    ...prev.microControls,
                    marqueeText: e.target.value,
                  },
                }))
              }
              className={ADMIN_INPUT_CLASS}
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-900/10 bg-[#F4F3EF]/70 p-4 dark:border-white/10 dark:bg-[#0D0D11]">
            <label className="inline-flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={draft.microControls.recruiterCleanMode}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    microControls: {
                      ...prev.microControls,
                      recruiterCleanMode: e.target.checked,
                    },
                  }))
                }
                className="h-4 w-4 accent-[#09090B] dark:accent-white"
              />
              <div>
                <p className="font-mono text-xs font-medium text-[#09090B] dark:text-white">
                  Recruiter Clean Mode
                </p>
                <p className="text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                  Hides floating companion, witty easter eggs, banners, and heavy post-FX.
                </p>
              </div>
            </label>
            <button
              type="button"
              onClick={handleCopyCleanUrl}
              className={ADMIN_SECONDARY_BTN_CLASS}
            >
              {copiedCleanLink ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>
                {copiedCleanLink ? 'Copied!' : 'Copy ?mode=clean Link'}
              </span>
            </button>
          </div>
        </AdminElevatedCard>
      )}

      {subTab === 'snapshots' && (
        <div className="space-y-4">
          <AdminElevatedCard className="space-y-4 p-5">
            <div className="flex items-center gap-2 font-mono text-xs font-medium text-[#09090B] dark:text-white">
              <Sparkles className="h-4 w-4" />
              <span>Built-In Studio Snapshots (One-Click Live Apply)</span>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {BUILT_IN_STUDIO_SNAPSHOTS.map((snap) => {
                const isActive = draft.atmosphere.activeSnapshot === snap.id;
                return (
                  <div
                    key={snap.id}
                    className={`flex flex-col justify-between gap-3 rounded-xl border p-4 ${
                      isActive
                        ? 'border-[#09090B] bg-[#09090B]/[0.04] dark:border-white dark:bg-white/[0.06]'
                        : 'border-zinc-900/10 bg-[#F4F3EF]/60 dark:border-white/10 dark:bg-[#0D0D11]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-mono text-xs font-semibold text-[#09090B] dark:text-white">
                          {snap.name}
                        </p>
                        {isActive && (
                          <span className="rounded-full bg-[#09090B] px-2 py-0.5 font-mono text-[9px] uppercase text-white dark:bg-white dark:text-[#09090B]">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                        {snap.tagline}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={saving || !supabaseConfigured}
                      onClick={() => handleApplyBuiltInSnapshot(snap.id)}
                      className={ADMIN_SECONDARY_BTN_CLASS}
                    >
                      Apply Snapshot
                    </button>
                  </div>
                );
              })}
            </div>
          </AdminElevatedCard>

          <AdminElevatedCard className="space-y-4 p-5">
            <div className="flex items-center gap-2 font-mono text-xs font-medium text-[#09090B] dark:text-white">
              <BookmarkPlus className="h-4 w-4" />
              <span>Custom Saved Snapshots ({draft.customSnapshots.length}/6)</span>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                maxLength={48}
                value={snapshotName}
                onChange={(e) => setSnapshotName(e.target.value)}
                placeholder="Name current studio configuration..."
                className={ADMIN_INPUT_CLASS}
              />
              <button
                type="button"
                disabled={saving || !supabaseConfigured || draft.customSnapshots.length >= 6}
                onClick={handleSaveCustomSnapshot}
                className={ADMIN_PRIMARY_BTN_CLASS}
              >
                Save Slot
              </button>
            </div>
            {draft.customSnapshots.length > 0 && (
              <div className="space-y-2">
                {draft.customSnapshots.map((snap) => (
                  <div
                    key={snap.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-900/10 bg-[#F4F3EF]/60 px-3.5 py-2.5 dark:border-white/10 dark:bg-[#0D0D11]"
                  >
                    <div>
                      <p className="font-mono text-xs font-medium text-[#09090B] dark:text-white">
                        {snap.name}
                      </p>
                      <p className="font-mono text-[10px] text-[#71717A]">
                        {snap.hero.activeScene} · {snap.atmosphere.typographyPair} · {snap.notePrinter.receiptTemplate}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={saving || !supabaseConfigured}
                        onClick={() => handleApplyCustomSnapshot(snap)}
                        className={ADMIN_SECONDARY_BTN_CLASS}
                      >
                        Apply
                      </button>
                      <button
                        type="button"
                        disabled={saving || !supabaseConfigured}
                        onClick={() => handleDeleteCustomSnapshot(snap.id)}
                        aria-label={`Delete ${snap.name}`}
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-zinc-900/12 text-[#71717A] hover:border-[#09090B] hover:text-[#09090B] dark:border-white/12 dark:hover:border-white dark:hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </AdminElevatedCard>
        </div>
      )}
    </div>
  );
}
