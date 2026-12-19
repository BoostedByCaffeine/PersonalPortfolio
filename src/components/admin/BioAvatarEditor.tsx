'use client';

import {
  ArrowDown,
  ArrowUp,
  Check,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import type { ContactLinkItem, SkillItem, ToolItem } from '../../data/profile';
import type { CmsProfileData } from '../../lib/cmsTypes';
import {
  SKILL_GROUP_OPTIONS,
  VALID_SKILL_ICON_KEYS,
  VALID_TOOL_ICON_KEYS,
  classifySkillGroup,
  slugifyIdentifier,
} from '../../lib/cmsValidation';
import { SKILL_QUIPS } from '../../lib/witty';
import MediaDropzone from './MediaDropzone';

export interface BioAvatarEditorProps {
  readonly profile: CmsProfileData;
  readonly profileExistsInDb: boolean;
  readonly supabaseConfigured: boolean;
  readonly onSaved: (updated: CmsProfileData) => void;
  readonly onAuthExpired: () => void;
}

const INPUT_CLASS =
  'h-9.5 w-full rounded-xl border border-zinc-900/12 bg-white px-3.5 text-xs text-[#09090B] placeholder:text-[#A1A1AA] transition-colors focus:border-[#09090B] focus:outline-none dark:border-white/12 dark:bg-[#0E0E12] dark:text-[#FAFAFA] dark:placeholder:text-[#52525B] dark:focus:border-white';

const TEXTAREA_CLASS =
  'w-full rounded-xl border border-zinc-900/12 bg-white p-3.5 text-xs leading-relaxed text-[#09090B] placeholder:text-[#A1A1AA] transition-colors focus:border-[#09090B] focus:outline-none dark:border-white/12 dark:bg-[#0E0E12] dark:text-[#FAFAFA] dark:placeholder:text-[#52525B] dark:focus:border-white';

const LABEL_CLASS =
  'block font-mono text-[10px] uppercase tracking-[0.12em] text-[#52525B] dark:text-[#A1A1AA]';

function cloneProfile(profile: CmsProfileData): CmsProfileData {
  return {
    ...profile,
    avatar: { ...profile.avatar },
    showcaseLayout: { ...profile.showcaseLayout },
    skills: profile.skills.map((item) => ({ ...item })),
    tools: profile.tools.map((item) => ({ ...item })),
    contactLinks: profile.contactLinks.map((item) => ({ ...item })),
  };
}

export default function BioAvatarEditor({
  profile,
  profileExistsInDb,
  supabaseConfigured,
  onSaved,
  onAuthExpired,
}: BioAvatarEditorProps) {
  const [draft, setDraft] = useState<CmsProfileData>(() => cloneProfile(profile));
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isDirty = JSON.stringify(draft) !== JSON.stringify(profile);

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving || !supabaseConfigured) return;

    setSaving(true);
    setStatusMessage(null);
    setErrorMessage(null);

    try {
      const res = await fetch('/api/admin/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });

      if (res.status === 401) {
        onAuthExpired();
        return;
      }

      const payload = (await res.json().catch(() => ({}))) as {
        profile?: CmsProfileData;
        error?: string;
        hint?: string;
      };

      if (!res.ok || !payload.profile) {
        setErrorMessage(
          payload.hint
            ? `${payload.error ?? 'Could not save profile.'} ${payload.hint}`
            : (payload.error ?? 'Could not save profile.'),
        );
        return;
      }

      onSaved(payload.profile);
      setDraft(cloneProfile(payload.profile));
      setStatusMessage('Bio, avatar, and studio metadata saved to Supabase.');
    } catch {
      setErrorMessage('Network error while saving profile.');
    } finally {
      setSaving(false);
    }
  };

  const moveItem = <T,>(list: T[], from: number, to: number): T[] => {
    if (to < 0 || to >= list.length) return list;
    const copy = [...list];
    const [removed] = copy.splice(from, 1);
    copy.splice(to, 0, removed);
    return copy;
  };

  const previewAvatarSrc =
    draft.avatar.mode === 'custom_photo' && draft.avatar.customAvatarUrl
      ? draft.avatar.customAvatarUrl
      : draft.portraitSrc;

  return (
    <form onSubmit={handleSave} className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E4E4E7] pb-5 dark:border-[#27272A]">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
            02 // LIVE PROFILE &amp; AVATAR CMS
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-normal tracking-tight text-[#09090B] dark:text-[#FAFAFA]">
            Bio &amp; Avatar
          </h1>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#71717A] dark:text-[#A1A1AA]">
            Edit hero copy, interactive eye-rig vs. custom photo avatar mode,
            bio narrative, workflow text, skills, tools, and footer contact links.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="border border-[#D4D4D8] bg-white px-2.5 py-1.5 font-mono text-[10.5px] text-[#52525B] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#A1A1AA]">
            {profileExistsInDb ? 'Source: Supabase Live' : 'Source: Static Fallback'}
          </span>

          {isDirty ? (
            <button
              type="button"
              onClick={() => {
                setDraft(cloneProfile(profile));
                setErrorMessage(null);
                setStatusMessage(null);
              }}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-[#D4D4D8] bg-white px-3 font-mono text-xs text-[#52525B] transition-colors hover:border-[#09090B] hover:text-[#09090B] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#A1A1AA] dark:hover:border-[#FAFAFA] dark:hover:text-[#FAFAFA]"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>Discard</span>
            </button>
          ) : null}

          <button
            type="submit"
            disabled={saving || !supabaseConfigured}
            className="inline-flex h-9 cursor-pointer items-center gap-2 border border-[#09090B] bg-[#09090B] px-4 font-mono text-xs font-medium text-white transition-colors hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.7} />
            ) : (
              <Save className="h-3.5 w-3.5" strokeWidth={1.7} />
            )}
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      {statusMessage ? (
        <p
          role="status"
          className="flex items-center gap-2 border border-[#D4D4D8] bg-white px-4 py-2.5 font-mono text-xs text-[#18181B] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#E4E4E7]"
        >
          <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
          <span>{statusMessage}</span>
        </p>
      ) : null}

      {errorMessage ? (
        <p
          role="alert"
          className="border border-[#09090B] bg-[#09090B]/[0.05] px-4 py-2.5 font-mono text-xs text-[#09090B] dark:border-[#FAFAFA] dark:bg-[#FAFAFA]/[0.07] dark:text-[#FAFAFA]"
        >
          {errorMessage}
        </p>
      ) : null}

      {/* Section 1: Avatar Mode & Portrait */}
      <section className="admin-elevated-card rounded-2xl border border-zinc-900/10 bg-white/95 p-5 sm:p-6 dark:border-white/10 dark:bg-[#131317]/95">
        <div className="mb-5 border-b border-[#E4E4E7] pb-3 dark:border-[#27272A]">
          <h2 className="font-mono text-xs uppercase tracking-[0.12em] text-[#09090B] dark:text-[#FAFAFA]">
            01 // Avatar Presentation Mode
          </h2>
          <p className="mt-1 text-xs text-[#71717A] dark:text-[#A1A1AA]">
            Switch between the interactive SVG eye-tracking portrait and a clean
            custom uploaded studio photograph.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-[180px_1fr]">
          {/* Studio Preview Frame */}
          <div className="space-y-2">
            <div className="relative aspect-square w-full max-w-[180px] overflow-hidden border border-[#27272A] bg-[#101012]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewAvatarSrc}
                alt={draft.portraitAlt}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-top"
              />
            </div>
            <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#71717A] dark:text-[#A1A1AA]">
              {draft.avatar.mode === 'custom_photo' && draft.avatar.customAvatarUrl
                ? 'Custom Photo Active'
                : 'Interactive Eye-Rig'}
            </p>
          </div>

          <div className="space-y-5">
            <div>
              <span className={LABEL_CLASS}>Display Mode</span>
              <div className="mt-2 inline-flex border border-[#D4D4D8] bg-[#F6F5F2] p-0.5 dark:border-[#27272A] dark:bg-[#101012]">
                {(
                  [
                    { id: 'interactive_3d', label: 'Interactive 3D Eye-Rig' },
                    { id: 'custom_photo', label: 'Custom Photo' },
                  ] as const
                ).map((option) => {
                  const active = draft.avatar.mode === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          avatar: { ...prev.avatar, mode: option.id },
                        }))
                      }
                      className={`cursor-pointer px-3.5 py-1.5 font-mono text-[11px] transition-colors ${
                        active
                          ? 'bg-[#09090B] text-white dark:bg-[#FAFAFA] dark:text-[#09090B]'
                          : 'text-[#52525B] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {draft.avatar.mode === 'custom_photo' ? (
              <div className="space-y-4">
                <MediaDropzone
                  label="Custom Portrait Photo (WebP / PNG / JPG)"
                  folder="avatar"
                  accept="image"
                  previewAspect="square"
                  value={draft.avatar.customAvatarUrl}
                  onChange={(url) =>
                    setDraft((prev) => ({
                      ...prev,
                      avatar: { ...prev.avatar, customAvatarUrl: url },
                    }))
                  }
                  onAuthExpired={onAuthExpired}
                  helperText="Square crop recommended · Renders without floating eye overlay"
                />

                <label className="flex cursor-pointer items-start gap-2.5 border border-[#E4E4E7] bg-[#FAFAFA] p-3 dark:border-[#27272A] dark:bg-[#101012]">
                  <input
                    type="checkbox"
                    checked={draft.avatar.showSantaHatOnCustomPhoto}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        avatar: {
                          ...prev.avatar,
                          showSantaHatOnCustomPhoto: e.target.checked,
                        },
                      }))
                    }
                    className="mt-0.5 h-4 w-4 accent-[#09090B] dark:accent-[#FAFAFA]"
                  />
                  <div>
                    <span className="block font-mono text-[11px] text-[#09090B] dark:text-[#FAFAFA]">
                      Show Winter Santa hat on custom photo
                    </span>
                    <span className="block text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                      Off by default so custom portraits remain uncropped and
                      clean in Winter Mode.
                    </span>
                  </div>
                </label>
              </div>
            ) : (
              <p className="border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 text-xs leading-relaxed text-[#52525B] dark:border-[#27272A] dark:bg-[#101012] dark:text-[#A1A1AA]">
                Interactive Eye-Rig mode preserves the cursor-tracking SVG eyes,
                wacky face toggle, and Winter Mode Santa hat on your studio
                portrait.
              </p>
            )}

            <div>
              <label htmlFor="cms-portrait-alt" className={LABEL_CLASS}>
                Portrait Alt Text
              </label>
              <input
                id="cms-portrait-alt"
                type="text"
                value={draft.portraitAlt}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, portraitAlt: e.target.value }))
                }
                className={`mt-1.5 ${INPUT_CLASS}`}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Identity & Hero Copy */}
      <section className="admin-elevated-card rounded-2xl border border-zinc-900/10 bg-white/95 p-5 sm:p-6 dark:border-white/10 dark:bg-[#131317]/95">
        <div className="mb-5 border-b border-[#E4E4E7] pb-3 dark:border-[#27272A]">
          <h2 className="font-mono text-xs uppercase tracking-[0.12em] text-[#09090B] dark:text-[#FAFAFA]">
            02 // Identity &amp; Hero Copy
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="cms-full-name" className={LABEL_CLASS}>
              Full Name
            </label>
            <input
              id="cms-full-name"
              type="text"
              value={draft.fullName}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, fullName: e.target.value }))
              }
              className={`mt-1.5 ${INPUT_CLASS}`}
            />
          </div>

          <div>
            <label htmlFor="cms-short-name" className={LABEL_CLASS}>
              Short Name
            </label>
            <input
              id="cms-short-name"
              type="text"
              value={draft.shortName}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, shortName: e.target.value }))
              }
              className={`mt-1.5 ${INPUT_CLASS}`}
            />
          </div>

          <div>
            <label htmlFor="cms-age" className={LABEL_CLASS}>
              Age
            </label>
            <input
              id="cms-age"
              type="number"
              min={14}
              max={120}
              value={draft.age}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  age: Number(e.target.value) || prev.age,
                }))
              }
              className={`mt-1.5 font-mono tabular-nums ${INPUT_CLASS}`}
            />
          </div>

          <div>
            <label htmlFor="cms-degree-short" className={LABEL_CLASS}>
              Degree (Short)
            </label>
            <input
              id="cms-degree-short"
              type="text"
              value={draft.degreeShort}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, degreeShort: e.target.value }))
              }
              className={`mt-1.5 ${INPUT_CLASS}`}
            />
          </div>

          <div>
            <label htmlFor="cms-uni-short" className={LABEL_CLASS}>
              University (Short)
            </label>
            <input
              id="cms-uni-short"
              type="text"
              value={draft.universityShort}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  universityShort: e.target.value,
                }))
              }
              className={`mt-1.5 ${INPUT_CLASS}`}
            />
          </div>

          <div>
            <label htmlFor="cms-github-user" className={LABEL_CLASS}>
              GitHub Username
            </label>
            <input
              id="cms-github-user"
              type="text"
              value={draft.githubUsername}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  githubUsername: e.target.value,
                }))
              }
              className={`mt-1.5 font-mono ${INPUT_CLASS}`}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="cms-role" className={LABEL_CLASS}>
              Primary Role
            </label>
            <input
              id="cms-role"
              type="text"
              value={draft.role}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, role: e.target.value }))
              }
              className={`mt-1.5 ${INPUT_CLASS}`}
            />
          </div>

          <div>
            <label htmlFor="cms-email" className={LABEL_CLASS}>
              Public Contact Email
            </label>
            <input
              id="cms-email"
              type="email"
              value={draft.email}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, email: e.target.value }))
              }
              className={`mt-1.5 font-mono ${INPUT_CLASS}`}
            />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[#E4E4E7] pt-5 sm:grid-cols-3 dark:border-[#27272A]">
          <div>
            <label htmlFor="cms-hero-prefix" className={LABEL_CLASS}>
              Hero Headline Prefix
            </label>
            <input
              id="cms-hero-prefix"
              type="text"
              value={draft.heroHeadlinePrefix}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  heroHeadlinePrefix: e.target.value,
                }))
              }
              className={`mt-1.5 ${INPUT_CLASS}`}
            />
          </div>

          <div>
            <label htmlFor="cms-hero-emphasis" className={LABEL_CLASS}>
              Italic Emphasis Word
            </label>
            <input
              id="cms-hero-emphasis"
              type="text"
              value={draft.heroHeadlineEmphasis}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  heroHeadlineEmphasis: e.target.value,
                }))
              }
              className={`mt-1.5 italic ${INPUT_CLASS}`}
            />
          </div>

          <div>
            <label htmlFor="cms-hero-suffix" className={LABEL_CLASS}>
              Hero Headline Suffix
            </label>
            <input
              id="cms-hero-suffix"
              type="text"
              value={draft.heroHeadlineSuffix}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  heroHeadlineSuffix: e.target.value,
                }))
              }
              className={`mt-1.5 ${INPUT_CLASS}`}
            />
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="cms-hero-focus" className={LABEL_CLASS}>
              Hero Focus Strip
            </label>
            <input
              id="cms-hero-focus"
              type="text"
              value={draft.heroFocusSummary}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  heroFocusSummary: e.target.value,
                }))
              }
              className={`mt-1.5 ${INPUT_CLASS}`}
            />
          </div>
        </div>
      </section>

      {/* Section 3: Bio, Workflow & Philosophy */}
      <section className="admin-elevated-card rounded-2xl border border-zinc-900/10 bg-white/95 p-5 sm:p-6 dark:border-white/10 dark:bg-[#131317]/95">
        <div className="mb-5 border-b border-[#E4E4E7] pb-3 dark:border-[#27272A]">
          <h2 className="font-mono text-xs uppercase tracking-[0.12em] text-[#09090B] dark:text-[#FAFAFA]">
            03 // Bio, Workflow &amp; Contact Copy
          </h2>
        </div>

        <div className="space-y-4">
          <div>
            <label htmlFor="cms-bio-headline" className={LABEL_CLASS}>
              About Section Headline
            </label>
            <input
              id="cms-bio-headline"
              type="text"
              value={draft.bioHeadline}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, bioHeadline: e.target.value }))
              }
              className={`mt-1.5 ${INPUT_CLASS}`}
            />
          </div>

          <div>
            <label htmlFor="cms-bio" className={LABEL_CLASS}>
              Bio Statement
            </label>
            <textarea
              id="cms-bio"
              rows={4}
              value={draft.bio}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, bio: e.target.value }))
              }
              className={`mt-1.5 ${TEXTAREA_CLASS}`}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="cms-workflow-heading" className={LABEL_CLASS}>
                Workflow Heading
              </label>
              <input
                id="cms-workflow-heading"
                type="text"
                value={draft.workflowHeading}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    workflowHeading: e.target.value,
                  }))
                }
                className={INPUT_CLASS}
              />
              <textarea
                rows={4}
                value={draft.workflowCopy}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    workflowCopy: e.target.value,
                  }))
                }
                className={TEXTAREA_CLASS}
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="cms-philosophy-heading" className={LABEL_CLASS}>
                Philosophy Heading
              </label>
              <input
                id="cms-philosophy-heading"
                type="text"
                value={draft.philosophyHeading}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    philosophyHeading: e.target.value,
                  }))
                }
                className={INPUT_CLASS}
              />
              <textarea
                rows={4}
                value={draft.philosophyCopy}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    philosophyCopy: e.target.value,
                  }))
                }
                className={TEXTAREA_CLASS}
              />
            </div>
          </div>

          <div>
            <label htmlFor="cms-contact-headline" className={LABEL_CLASS}>
              Footer Contact Headline
            </label>
            <input
              id="cms-contact-headline"
              type="text"
              value={draft.contactHeadline}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  contactHeadline: e.target.value,
                }))
              }
              className={`mt-1.5 ${INPUT_CLASS}`}
            />
          </div>
        </div>
      </section>

      {/* Section 4: Design, Systems & Shipped Stack */}
      <section className="admin-elevated-card rounded-2xl border border-zinc-900/10 bg-white/95 p-5 sm:p-6 dark:border-white/10 dark:bg-[#131317]/95">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] pb-3 dark:border-[#27272A]">
          <div>
            <h2 className="font-mono text-xs uppercase tracking-[0.12em] text-[#09090B] dark:text-[#FAFAFA]">
              04 // Design, Systems &amp; Shipped Stack ({draft.skills.length})
            </h2>
            <p className="mt-1 text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
              Assign each item to Direct Craft (Hands-On) or Production Stack
              (Agentic-Assisted), with an optional hover/tap field note.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setDraft((prev) => ({
                ...prev,
                skills: [
                  ...prev.skills,
                  {
                    id: `skill-${Date.now()}`,
                    label: 'New Capability',
                    iconKey: 'uiux',
                    category: 'craft',
                    note: '',
                  },
                ],
              }))
            }
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-[#D4D4D8] bg-white px-2.5 font-mono text-[11px] text-[#18181B] hover:border-[#09090B] dark:border-[#27272A] dark:bg-[#101012] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.7} />
            <span>Add Skill</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {draft.skills.map((skill, idx) => {
            const groupValue = classifySkillGroup(
              skill.category,
              skill.id,
              skill.label,
            );
            const builtInNote = SKILL_QUIPS[skill.id];
            return (
              <div
                key={`${skill.id}-${idx}`}
                className="space-y-2 border border-[#E4E4E7] bg-[#FAFAFA] p-2.5 dark:border-[#27272A] dark:bg-[#101012]"
              >
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_130px_230px_auto] sm:items-center">
                  <input
                    type="text"
                    value={skill.label}
                    aria-label="Skill label"
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft((prev) => ({
                        ...prev,
                        skills: prev.skills.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                label: val,
                                id: slugifyIdentifier(val, item.id),
                              }
                            : item,
                        ),
                      }));
                    }}
                    className={INPUT_CLASS}
                  />

                  <select
                    value={skill.iconKey}
                    aria-label="Skill icon"
                    onChange={(e) => {
                      const val = e.target.value as SkillItem['iconKey'];
                      setDraft((prev) => ({
                        ...prev,
                        skills: prev.skills.map((item, i) =>
                          i === idx ? { ...item, iconKey: val } : item,
                        ),
                      }));
                    }}
                    className={`font-mono ${INPUT_CLASS}`}
                  >
                    {VALID_SKILL_ICON_KEYS.map((key) => (
                      <option key={key} value={key}>
                        {key}
                      </option>
                    ))}
                  </select>

                  <select
                    value={groupValue}
                    aria-label="Skill group"
                    onChange={(e) => {
                      const val = e.target.value as SkillItem['category'];
                      setDraft((prev) => ({
                        ...prev,
                        skills: prev.skills.map((item, i) =>
                          i === idx ? { ...item, category: val } : item,
                        ),
                      }));
                    }}
                    className={INPUT_CLASS}
                  >
                    {SKILL_GROUP_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          skills: moveItem(prev.skills, idx, idx - 1),
                        }))
                      }
                      aria-label="Move skill up"
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D4D4D8] bg-white text-[#52525B] hover:border-[#09090B] hover:text-[#09090B] disabled:opacity-35 dark:border-[#27272A] dark:bg-[#141417] dark:text-[#A1A1AA]"
                    >
                      <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.6} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === draft.skills.length - 1}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          skills: moveItem(prev.skills, idx, idx + 1),
                        }))
                      }
                      aria-label="Move skill down"
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D4D4D8] bg-white text-[#52525B] hover:border-[#09090B] hover:text-[#09090B] disabled:opacity-35 dark:border-[#27272A] dark:bg-[#141417] dark:text-[#A1A1AA]"
                    >
                      <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.6} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          skills: prev.skills.filter((_, i) => i !== idx),
                        }))
                      }
                      aria-label="Remove skill"
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D4D4D8] bg-white text-[#52525B] hover:border-[#09090B] hover:text-[#09090B] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#A1A1AA]"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                    </button>
                  </div>
                </div>

                <div>
                  <input
                    type="text"
                    maxLength={220}
                    value={skill.note ?? ''}
                    aria-label="Skill field note"
                    placeholder={
                      builtInNote
                        ? `Default field note: ${builtInNote}`
                        : 'Optional hover/tap field note (shown when inspecting this item)...'
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraft((prev) => ({
                        ...prev,
                        skills: prev.skills.map((item, i) =>
                          i === idx ? { ...item, note: val } : item,
                        ),
                      }));
                    }}
                    className={`${INPUT_CLASS} h-8 font-mono text-[11px]`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 5: Tools & Platforms */}
      <section className="admin-elevated-card rounded-2xl border border-zinc-900/10 bg-white/95 p-5 sm:p-6 dark:border-white/10 dark:bg-[#131317]/95">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] pb-3 dark:border-[#27272A]">
          <h2 className="font-mono text-xs uppercase tracking-[0.12em] text-[#09090B] dark:text-[#FAFAFA]">
            05 // Tools &amp; Platforms ({draft.tools.length})
          </h2>
          <button
            type="button"
            onClick={() =>
              setDraft((prev) => ({
                ...prev,
                tools: [
                  ...prev.tools,
                  {
                    id: `tool-${Date.now()}`,
                    label: 'New Tool',
                    iconKey: 'vscode',
                    role: 'Studio Workflow',
                  },
                ],
              }))
            }
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-[#D4D4D8] bg-white px-2.5 font-mono text-[11px] text-[#18181B] hover:border-[#09090B] dark:border-[#27272A] dark:bg-[#101012] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.7} />
            <span>Add Tool</span>
          </button>
        </div>

        <div className="space-y-2">
          {draft.tools.map((tool, idx) => (
            <div
              key={`${tool.id}-${idx}`}
              className="grid grid-cols-1 gap-2 border border-[#E4E4E7] bg-[#FAFAFA] p-2.5 sm:grid-cols-[1fr_150px_1.2fr_auto] sm:items-center dark:border-[#27272A] dark:bg-[#101012]"
            >
              <input
                type="text"
                value={tool.label}
                aria-label="Tool label"
                onChange={(e) => {
                  const val = e.target.value;
                  setDraft((prev) => ({
                    ...prev,
                    tools: prev.tools.map((item, i) =>
                      i === idx
                        ? {
                            ...item,
                            label: val,
                            id: slugifyIdentifier(`tool-${val}`, item.id),
                          }
                        : item,
                    ),
                  }));
                }}
                className={INPUT_CLASS}
              />

              <select
                value={tool.iconKey}
                aria-label="Tool icon"
                onChange={(e) => {
                  const val = e.target.value as ToolItem['iconKey'];
                  setDraft((prev) => ({
                    ...prev,
                    tools: prev.tools.map((item, i) =>
                      i === idx ? { ...item, iconKey: val } : item,
                    ),
                  }));
                }}
                className={`font-mono ${INPUT_CLASS}`}
              >
                {VALID_TOOL_ICON_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {key}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={tool.role}
                aria-label="Tool role"
                onChange={(e) => {
                  const val = e.target.value;
                  setDraft((prev) => ({
                    ...prev,
                    tools: prev.tools.map((item, i) =>
                      i === idx ? { ...item, role: val } : item,
                    ),
                  }));
                }}
                className={INPUT_CLASS}
              />

              <div className="flex items-center justify-end gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      tools: moveItem(prev.tools, idx, idx - 1),
                    }))
                  }
                  aria-label="Move tool up"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D4D4D8] bg-white text-[#52525B] hover:border-[#09090B] hover:text-[#09090B] disabled:opacity-35 dark:border-[#27272A] dark:bg-[#141417] dark:text-[#A1A1AA]"
                >
                  <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.6} />
                </button>
                <button
                  type="button"
                  disabled={idx === draft.tools.length - 1}
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      tools: moveItem(prev.tools, idx, idx + 1),
                    }))
                  }
                  aria-label="Move tool down"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D4D4D8] bg-white text-[#52525B] hover:border-[#09090B] hover:text-[#09090B] disabled:opacity-35 dark:border-[#27272A] dark:bg-[#141417] dark:text-[#A1A1AA]"
                >
                  <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.6} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      tools: prev.tools.filter((_, i) => i !== idx),
                    }))
                  }
                  aria-label="Remove tool"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D4D4D8] bg-white text-[#52525B] hover:border-[#09090B] hover:text-[#09090B] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#A1A1AA]"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 6: Social & Contact Links */}
      <section className="admin-elevated-card rounded-2xl border border-zinc-900/10 bg-white/95 p-5 sm:p-6 dark:border-white/10 dark:bg-[#131317]/95">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7] pb-3 dark:border-[#27272A]">
          <h2 className="font-mono text-xs uppercase tracking-[0.12em] text-[#09090B] dark:text-[#FAFAFA]">
            06 // Social &amp; Footer Links ({draft.contactLinks.length})
          </h2>
          <button
            type="button"
            onClick={() =>
              setDraft((prev) => ({
                ...prev,
                contactLinks: [
                  ...prev.contactLinks,
                  {
                    id: `link-${Date.now()}`,
                    label: 'Platform',
                    handle: '@handle',
                    href: 'https://',
                  },
                ],
              }))
            }
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-[#D4D4D8] bg-white px-2.5 font-mono text-[11px] text-[#18181B] hover:border-[#09090B] dark:border-[#27272A] dark:bg-[#101012] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.7} />
            <span>Add Link</span>
          </button>
        </div>

        <div className="space-y-2">
          {draft.contactLinks.map((link: ContactLinkItem, idx: number) => (
            <div
              key={`${link.id}-${idx}`}
              className="grid grid-cols-1 gap-2 border border-[#E4E4E7] bg-[#FAFAFA] p-2.5 sm:grid-cols-[140px_180px_1fr_auto] sm:items-center dark:border-[#27272A] dark:bg-[#101012]"
            >
              <input
                type="text"
                value={link.label}
                placeholder="Label (e.g. GitHub)"
                onChange={(e) => {
                  const val = e.target.value;
                  setDraft((prev) => ({
                    ...prev,
                    contactLinks: prev.contactLinks.map((item, i) =>
                      i === idx
                        ? {
                            ...item,
                            label: val,
                            id: slugifyIdentifier(val, item.id),
                          }
                        : item,
                    ),
                  }));
                }}
                className={INPUT_CLASS}
              />
              <input
                type="text"
                value={link.handle}
                placeholder="Handle"
                onChange={(e) => {
                  const val = e.target.value;
                  setDraft((prev) => ({
                    ...prev,
                    contactLinks: prev.contactLinks.map((item, i) =>
                      i === idx ? { ...item, handle: val } : item,
                    ),
                  }));
                }}
                className={`font-mono ${INPUT_CLASS}`}
              />
              <input
                type="url"
                value={link.href}
                placeholder="https://..."
                onChange={(e) => {
                  const val = e.target.value;
                  setDraft((prev) => ({
                    ...prev,
                    contactLinks: prev.contactLinks.map((item, i) =>
                      i === idx ? { ...item, href: val } : item,
                    ),
                  }));
                }}
                className={`font-mono ${INPUT_CLASS}`}
              />
              <button
                type="button"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    contactLinks: prev.contactLinks.filter((_, i) => i !== idx),
                  }))
                }
                aria-label="Remove social link"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D4D4D8] bg-white text-[#52525B] hover:border-[#09090B] hover:text-[#09090B] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#A1A1AA]"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom Save Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E4E7] pt-5 dark:border-[#27272A]">
        <p className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
          {isDirty
            ? 'Unsaved profile changes pending.'
            : 'Profile editor is in sync.'}
        </p>
        <button
          type="submit"
          disabled={saving || !supabaseConfigured}
          className="inline-flex h-9 cursor-pointer items-center gap-2 border border-[#09090B] bg-[#09090B] px-5 font-mono text-xs font-medium text-white transition-colors hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
        >
          {saving ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.7} />
          ) : (
            <Save className="h-3.5 w-3.5" strokeWidth={1.7} />
          )}
          <span>{saving ? 'Saving...' : 'Save Profile Changes'}</span>
        </button>
      </div>
    </form>
  );
}
