'use client';

import {
  ArrowDown,
  ArrowUp,
  Check,
  Database,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type {
  DesignCategory,
  ProjectMetricItem,
  ProjectScreenItem,
  ProjectSpreadItem,
} from '../../data/projects';
import type { CmsProjectRecord, CmsProjectSection } from '../../lib/cmsTypes';
import {
  VALID_DESIGN_CATEGORIES,
  VALID_PROJECT_CRT_DISKS,
  isBuiltInProjectId,
  sectionToTier,
  slugifyIdentifier,
} from '../../lib/cmsValidation';
import MediaDropzone from './MediaDropzone';

export interface ProjectsEditorialEditorProps {
  readonly projects: readonly CmsProjectRecord[];
  readonly supabaseConfigured: boolean;
  readonly missingDefaultCount?: number;
  readonly seedingDefaults?: boolean;
  readonly onRestoreDefaults?: () => Promise<void> | void;
  readonly onProjectsChange: (
    next: CmsProjectRecord[],
    syncedDefaults?: boolean,
  ) => void;
  readonly onAuthExpired: () => void;
}

interface ProjectFormState {
  mode: 'create' | 'edit';
  id: string;
  section: CmsProjectSection;
  sort_order: number;
  is_visible: boolean;
  title: string;
  slug: string;
  designCategory: DesignCategory;
  clientOrContext: string;
  role: string;
  buildApproach: string;
  summary: string;
  problemStatement: string;
  stackText: string;
  tagsText: string;
  uxDecisionsText: string;
  liveUrl: string;
  liveLabel: string;
  liveStatusLabel: string;
  repoUrl: string;
  crtDiskId: string;
  heroLightSrc: string | null;
  heroDarkSrc: string | null;
  heroCaption: string;
  galleryScreens: ProjectScreenItem[];
  spreads: ProjectSpreadItem[];
  metrics: ProjectMetricItem[];
  editorialRole: string;
  editorialTooling: string;
  editorialGrid: string;
  editorialPublication: string;
}

const INPUT_CLASS =
  'h-9.5 w-full rounded-xl border border-zinc-900/12 bg-white px-3.5 text-xs text-[#09090B] placeholder:text-[#A1A1AA] transition-colors focus:border-[#09090B] focus:outline-none dark:border-white/12 dark:bg-[#0E0E12] dark:text-[#FAFAFA] dark:placeholder:text-[#52525B] dark:focus:border-white';

const TEXTAREA_CLASS =
  'w-full rounded-xl border border-zinc-900/12 bg-white p-3.5 text-xs leading-relaxed text-[#09090B] placeholder:text-[#A1A1AA] transition-colors focus:border-[#09090B] focus:outline-none dark:border-white/12 dark:bg-[#0E0E12] dark:text-[#FAFAFA] dark:placeholder:text-[#52525B] dark:focus:border-white';

const LABEL_CLASS =
  'block font-mono text-[10px] uppercase tracking-[0.12em] text-[#52525B] dark:text-[#A1A1AA]';

const SECTION_TABS: readonly { id: CmsProjectSection; label: string }[] = [
  { id: 'client', label: 'Client' },
  { id: 'hobbyist', label: 'Hobbyist' },
  { id: 'editorial', label: 'Editorial' },
];

function createEmptyForm(
  section: CmsProjectSection,
  nextSortOrder: number,
): ProjectFormState {
  return {
    mode: 'create',
    id: '',
    section,
    sort_order: nextSortOrder,
    is_visible: true,
    title: '',
    slug: '',
    designCategory: 'figma-uiux',
    clientOrContext:
      section === 'client'
        ? 'Client Project'
        : section === 'hobbyist'
          ? 'Hobbyist Lab Build'
          : 'Editorial & Design Study',
    role: 'UI/UX Designer & Agentic Builder',
    buildApproach: 'Human-led UI/UX & System Design · Agentic AI Implementation',
    summary: '',
    problemStatement: '',
    stackText: '',
    tagsText: '',
    uxDecisionsText: '',
    liveUrl: '',
    liveLabel: 'Live Site',
    liveStatusLabel: 'Live',
    repoUrl: '',
    crtDiskId: '',
    heroLightSrc: null,
    heroDarkSrc: null,
    heroCaption: '',
    galleryScreens: [],
    spreads: [],
    metrics: [],
    editorialRole: 'Editorial Designer',
    editorialTooling: 'Figma · Editorial Layout',
    editorialGrid: 'Modular 12-column editorial grid',
    editorialPublication: '',
  };
}

function recordToForm(record: CmsProjectRecord): ProjectFormState {
  const d = record.data;
  return {
    mode: 'edit',
    id: record.id,
    section: record.section,
    sort_order: record.sort_order,
    is_visible: record.is_visible,
    title: d.title,
    slug: d.slug,
    designCategory: d.designCategory ?? 'figma-uiux',
    clientOrContext: d.clientOrContext,
    role: d.role,
    buildApproach: d.buildApproach,
    summary: d.summary,
    problemStatement: d.problemStatement,
    stackText: d.stack.join(', '),
    tagsText: d.tags.join(', '),
    uxDecisionsText: d.uxDecisions.join('\n'),
    liveUrl: d.liveUrl ?? '',
    liveLabel: d.liveLabel ?? '',
    liveStatusLabel: d.liveStatusLabel ?? '',
    repoUrl: d.repoUrl ?? '',
    crtDiskId: d.crtDiskId ?? '',
    heroLightSrc: d.heroMedia?.lightSrc ?? null,
    heroDarkSrc: d.heroMedia?.darkSrc ?? null,
    heroCaption: d.heroMedia?.caption ?? '',
    galleryScreens: (d.galleryScreens ?? []).map((s) => ({ ...s })),
    spreads: (d.spreads ?? []).map((s) => ({ ...s })),
    metrics: (d.metrics ?? []).map((m) => ({ ...m })),
    editorialRole: d.editorialSpecs?.role ?? 'Editorial Designer',
    editorialTooling: d.editorialSpecs?.tooling ?? '',
    editorialGrid: d.editorialSpecs?.gridTypography ?? '',
    editorialPublication: d.editorialSpecs?.publicationContext ?? '',
  };
}

function parseCommaList(text: string): string[] {
  return text
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseLineList(text: string): string[] {
  return text
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function ProjectsEditorialEditor({
  projects,
  supabaseConfigured,
  missingDefaultCount = 0,
  seedingDefaults = false,
  onRestoreDefaults,
  onProjectsChange,
  onAuthExpired,
}: ProjectsEditorialEditorProps) {
  const [activeSection, setActiveSection] = useState<CmsProjectSection>('client');
  const [drawerForm, setDrawerForm] = useState<ProjectFormState | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savingForm, setSavingForm] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!drawerForm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !savingForm) {
        setDrawerForm(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerForm, savingForm]);

  const countsBySection = useMemo(() => {
    return {
      client: projects.filter((p) => p.section === 'client').length,
      hobbyist: projects.filter((p) => p.section === 'hobbyist').length,
      editorial: projects.filter((p) => p.section === 'editorial').length,
    };
  }, [projects]);

  const visibleSectionProjects = useMemo(
    () =>
      projects
        .filter((p) => p.section === activeSection)
        .sort((a, b) => a.sort_order - b.sort_order),
    [activeSection, projects],
  );

  const handleToggleVisibility = async (record: CmsProjectRecord) => {
    if (busyId || !supabaseConfigured) return;
    setBusyId(record.id);
    setErrorNotice(null);
    setStatusNotice(null);
    setConfirmDeleteId(null);

    try {
      const res = await fetch('/api/admin/projects', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'toggle_visibility',
          id: record.id,
          is_visible: !record.is_visible,
        }),
      });

      if (res.status === 401) {
        onAuthExpired();
        return;
      }

      const payload = (await res.json().catch(() => ({}))) as {
        project?: CmsProjectRecord;
        error?: string;
      };
      if (!res.ok || !payload.project) {
        setErrorNotice(payload.error ?? 'Could not update visibility.');
        return;
      }

      const updated = payload.project;
      onProjectsChange(
        projects.map((item) => (item.id === updated.id ? updated : item)),
      );
      setStatusNotice(
        updated.is_visible
          ? `Published "${updated.data.title}" to the live portfolio.`
          : `Hidden "${updated.data.title}" from the live portfolio.`,
      );
    } catch {
      setErrorNotice('Network error while updating visibility.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReorder = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (
      busyId ||
      !supabaseConfigured ||
      targetIndex < 0 ||
      targetIndex >= visibleSectionProjects.length
    ) {
      return;
    }

    const reordered = [...visibleSectionProjects];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    const updatedOrders = reordered.map((item, idx) => ({
      id: item.id,
      sort_order: idx,
    }));

    setBusyId(moved.id);
    setErrorNotice(null);
    setStatusNotice(null);

    try {
      const res = await fetch('/api/admin/projects', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reorder',
          items: updatedOrders,
        }),
      });

      if (res.status === 401) {
        onAuthExpired();
        return;
      }

      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !payload.ok) {
        setErrorNotice(payload.error ?? 'Could not save new order.');
        return;
      }

      const orderMap = new Map(updatedOrders.map((u) => [u.id, u.sort_order]));
      onProjectsChange(
        projects.map((item) =>
          orderMap.has(item.id)
            ? { ...item, sort_order: orderMap.get(item.id)! }
            : item,
        ),
      );
      setStatusNotice(`Updated order for "${moved.data.title}".`);
    } catch {
      setErrorNotice('Network error while saving order.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (record: CmsProjectRecord) => {
    if (busyId || !supabaseConfigured) return;
    setBusyId(record.id);
    setErrorNotice(null);
    setStatusNotice(null);

    try {
      const res = await fetch('/api/admin/projects', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: record.id }),
      });

      if (res.status === 401) {
        onAuthExpired();
        return;
      }

      const payload = (await res.json().catch(() => ({}))) as {
        deleted?: boolean;
        hiddenBuiltIn?: boolean;
        project?: CmsProjectRecord;
        error?: string;
      };
      if (!res.ok || (!payload.deleted && !payload.hiddenBuiltIn)) {
        setErrorNotice(payload.error ?? 'Could not delete project.');
        return;
      }

      if (payload.hiddenBuiltIn && payload.project) {
        const updated = payload.project;
        onProjectsChange(
          projects.map((item) => (item.id === updated.id ? updated : item)),
        );
        setConfirmDeleteId(null);
        setStatusNotice(
          `Hidden built-in project "${record.data.title}" from the live portfolio.`,
        );
      } else {
        onProjectsChange(projects.filter((item) => item.id !== record.id));
        setConfirmDeleteId(null);
        setStatusNotice(`Deleted "${record.data.title}".`);
      }
    } catch {
      setErrorNotice('Network error while deleting project.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitForm = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!drawerForm || savingForm || !supabaseConfigured) return;

    setSavingForm(true);
    setErrorNotice(null);
    setStatusNotice(null);

    const existing =
      drawerForm.mode === 'edit'
        ? projects.find((p) => p.id === drawerForm.id)
        : undefined;

    const stack = parseCommaList(drawerForm.stackText);
    const tags = parseCommaList(drawerForm.tagsText);
    const uxDecisions = parseLineList(drawerForm.uxDecisionsText);

    const heroMedia = drawerForm.heroLightSrc
      ? {
          ...(existing?.data.heroMedia ?? {}),
          lightSrc: drawerForm.heroLightSrc,
          darkSrc: drawerForm.heroDarkSrc || drawerForm.heroLightSrc,
          alt: `${drawerForm.title || 'Project'} preview`,
          caption: drawerForm.heroCaption || undefined,
        }
      : undefined;

    const editorialSpecs =
      drawerForm.section === 'editorial' &&
      (drawerForm.editorialRole ||
        drawerForm.editorialTooling ||
        drawerForm.editorialGrid ||
        drawerForm.editorialPublication)
        ? {
            role: drawerForm.editorialRole || 'Editorial Designer',
            tooling: drawerForm.editorialTooling || 'Figma',
            gridTypography: drawerForm.editorialGrid || 'Modular editorial grid',
            publicationContext:
              drawerForm.editorialPublication || drawerForm.title,
          }
        : undefined;

    const mergedData = {
      ...(existing?.data ?? {}),
      title: drawerForm.title.trim(),
      slug: slugifyIdentifier(
        drawerForm.slug.trim() || drawerForm.title.trim(),
        'project',
      ),
      tier: sectionToTier(drawerForm.section),
      designCategory:
        drawerForm.section === 'editorial'
          ? drawerForm.designCategory
          : undefined,
      clientOrContext: drawerForm.clientOrContext.trim(),
      role: drawerForm.role.trim(),
      buildApproach: drawerForm.buildApproach.trim(),
      summary: drawerForm.summary.trim(),
      problemStatement:
        drawerForm.problemStatement.trim() || drawerForm.summary.trim(),
      stack,
      tags: tags.length > 0 ? tags : stack.slice(0, 4),
      uxDecisions,
      liveUrl: drawerForm.liveUrl.trim() || undefined,
      liveLabel: drawerForm.liveLabel.trim() || undefined,
      liveStatusLabel: drawerForm.liveStatusLabel.trim() || undefined,
      repoUrl: drawerForm.repoUrl.trim() || undefined,
      crtDiskId: drawerForm.crtDiskId.trim() || null,
      heroMedia,
      galleryScreens:
        drawerForm.galleryScreens.length > 0
          ? drawerForm.galleryScreens
          : undefined,
      spreads:
        drawerForm.section === 'editorial' && drawerForm.spreads.length > 0
          ? drawerForm.spreads
          : existing?.data.spreads,
      metrics: drawerForm.metrics.length > 0 ? drawerForm.metrics : undefined,
      editorialSpecs,
    };

    const requestBody = {
      ...(drawerForm.mode === 'edit' ? { id: drawerForm.id } : {}),
      section: drawerForm.section,
      sort_order: drawerForm.sort_order,
      is_visible: drawerForm.is_visible,
      data: mergedData,
    };

    try {
      const res = await fetch('/api/admin/projects', {
        method: drawerForm.mode === 'create' ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      if (res.status === 401) {
        onAuthExpired();
        return;
      }

      const payload = (await res.json().catch(() => ({}))) as {
        project?: CmsProjectRecord;
        projects?: CmsProjectRecord[];
        autoSeededCount?: number;
        error?: string;
        hint?: string;
      };

      if (!res.ok || !payload.project) {
        setErrorNotice(
          payload.hint
            ? `${payload.error ?? 'Could not save entry.'} ${payload.hint}`
            : (payload.error ?? 'Could not save entry.'),
        );
        return;
      }

      const saved = payload.project;
      if (drawerForm.mode === 'create') {
        const didSync = Boolean(
          payload.autoSeededCount && payload.autoSeededCount > 0,
        );
        if (Array.isArray(payload.projects) && payload.projects.length > 0) {
          onProjectsChange(payload.projects, didSync);
        } else {
          onProjectsChange([...projects, saved], didSync);
        }
        setStatusNotice(
          didSync
            ? `Created "${saved.data.title}" and synced ${payload.autoSeededCount} built-in projects into Supabase.`
            : `Created "${saved.data.title}".`,
        );
      } else {
        onProjectsChange(
          projects.map((item) => (item.id === saved.id ? saved : item)),
        );
        setStatusNotice(`Saved changes to "${saved.data.title}".`);
      }
      setActiveSection(saved.section);
      setDrawerForm(null);
    } catch {
      setErrorNotice('Network error while saving project.');
    } finally {
      setSavingForm(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E4E4E7] pb-5 dark:border-[#27272A]">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
            03 // UNIFIED CATALOG &amp; LIGHT-TABLE CMS
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-normal tracking-tight text-[#09090B] dark:text-[#FAFAFA]">
            Projects &amp; Editorial
          </h1>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#71717A] dark:text-[#A1A1AA]">
            Manage Client flagship work, Hobbyist builds, and Archival
            Light-Table editorial studies from one catalog.
          </p>
        </div>

        <button
          type="button"
          disabled={!supabaseConfigured}
          onClick={() => {
            setErrorNotice(null);
            setDrawerForm(
              createEmptyForm(activeSection, visibleSectionProjects.length),
            );
          }}
          className="inline-flex h-9 cursor-pointer items-center gap-2 border border-[#09090B] bg-[#09090B] px-3.5 font-mono text-xs font-medium text-white transition-colors hover:bg-[#27272A] disabled:opacity-50 dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={1.7} />
          <span>New Entry</span>
        </button>
      </div>

      {/* Inline Restore Built-In Projects Banner */}
      {supabaseConfigured && missingDefaultCount > 0 && onRestoreDefaults ? (
        <div
          data-testid="restore-default-projects-banner"
          className="flex flex-col gap-3 border border-[#09090B] bg-white p-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#FAFAFA] dark:bg-[#141417]"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#09090B] dark:text-[#FAFAFA]">
              <Database className="h-3.5 w-3.5" strokeWidth={1.7} />
              <span>
                {missingDefaultCount} Built-In{' '}
                {missingDefaultCount === 1 ? 'Project' : 'Projects'} Missing
                from Supabase
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
              Restore your built-in portfolio projects now—this inserts missing
              defaults only and never overwrites or removes projects you added.
            </p>
          </div>

          <button
            type="button"
            disabled={seedingDefaults}
            onClick={() => void onRestoreDefaults()}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 border border-[#09090B] bg-[#09090B] px-3.5 font-mono text-xs font-medium text-white transition-colors hover:bg-[#27272A] disabled:opacity-50 dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
          >
            {seedingDefaults ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.7} />
            ) : (
              <Database className="h-3.5 w-3.5" strokeWidth={1.7} />
            )}
            <span>
              {seedingDefaults ? 'Restoring...' : 'Restore Built-In Projects'}
            </span>
          </button>
        </div>
      ) : null}

      {/* Section Segmented Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex border border-[#D4D4D8] bg-white p-0.5 dark:border-[#27272A] dark:bg-[#141417]">
          {SECTION_TABS.map((tab) => {
            const active = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveSection(tab.id);
                  setConfirmDeleteId(null);
                }}
                className={`cursor-pointer px-3.5 py-1.5 font-mono text-[11px] tabular-nums transition-colors ${
                  active
                    ? 'bg-[#09090B] text-white dark:bg-[#FAFAFA] dark:text-[#09090B]'
                    : 'text-[#52525B] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]'
                }`}
              >
                {tab.label} ({countsBySection[tab.id]})
              </button>
            );
          })}
        </div>

        <span className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
          {activeSection === 'editorial'
            ? 'Renders in Archival Light-Table'
            : 'Renders in Studio Monitor & Case-Study Drawer'}
        </span>
      </div>

      {statusNotice ? (
        <p
          role="status"
          className="flex items-center gap-2 border border-[#D4D4D8] bg-white px-4 py-2.5 font-mono text-xs text-[#18181B] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#E4E4E7]"
        >
          <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
          <span>{statusNotice}</span>
        </p>
      ) : null}

      {errorNotice ? (
        <p
          role="alert"
          className="border border-[#09090B] bg-[#09090B]/[0.05] px-4 py-2.5 font-mono text-xs text-[#09090B] dark:border-[#FAFAFA] dark:bg-[#FAFAFA]/[0.07] dark:text-[#FAFAFA]"
        >
          {errorNotice}
        </p>
      ) : null}

      {/* Index Table */}
      {visibleSectionProjects.length === 0 ? (
        <div className="admin-elevated-card rounded-2xl border border-zinc-900/10 bg-white/95 p-8 text-center dark:border-white/10 dark:bg-[#131317]/95">
          <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#71717A] dark:text-[#A1A1AA]">
            No {activeSection} entries in Supabase yet.
          </p>
          <p className="mt-1.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
            Use the one-click importer in Overview or click New Entry above.
          </p>
        </div>
      ) : (
        <div className="admin-elevated-card overflow-hidden rounded-2xl divide-y divide-zinc-900/8 border border-zinc-900/10 bg-white/95 dark:divide-white/8 dark:border-white/10 dark:bg-[#131317]/95">
          {visibleSectionProjects.map((record, idx) => {
            const isBusy = busyId === record.id;
            const isConfirming = confirmDeleteId === record.id;
            const isBuiltIn = isBuiltInProjectId(record.id);
            const thumbSrc =
              record.data.heroMedia?.lightSrc ??
              record.data.galleryScreens?.[0]?.lightSrc ??
              record.data.spreads?.[0]?.imageSrc ??
              null;

            return (
              <div
                key={record.id}
                className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3.5">
                  <span className="w-6 shrink-0 font-mono text-xs tabular-nums text-[#71717A]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>

                  <div className="h-12 w-16 shrink-0 overflow-hidden border border-[#E4E4E7] bg-[#F0F0F0] dark:border-[#27272A] dark:bg-[#101012]">
                    {thumbSrc ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={thumbSrc}
                        alt={record.data.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center font-mono text-[9px] uppercase text-[#71717A]">
                        NO IMG
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`border px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.1em] ${
                          record.is_visible
                            ? 'border-[#09090B] bg-[#09090B] text-white dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B]'
                            : 'border-[#D4D4D8] text-[#71717A] dark:border-[#3F3F46] dark:text-[#A1A1AA]'
                        }`}
                      >
                        {record.is_visible ? 'Visible' : 'Hidden'}
                      </span>

                      {isBuiltIn ? (
                        <span className="border border-[#E4E4E7] px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#52525B] dark:border-[#27272A] dark:text-[#A1A1AA]">
                          Built-in
                        </span>
                      ) : null}

                      <p className="truncate text-sm font-medium text-[#09090B] dark:text-[#FAFAFA]">
                        {record.data.title}
                      </p>

                      {record.data.crtDiskId ? (
                        <span className="border border-[#E4E4E7] px-1.5 py-0.5 font-mono text-[9.5px] text-[#52525B] dark:border-[#27272A] dark:text-[#A1A1AA]">
                          CRT: {record.data.crtDiskId}
                        </span>
                      ) : null}
                    </div>

                    <p className="mt-0.5 truncate font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                      /{record.data.slug} · {record.data.clientOrContext}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isBusy || idx === 0}
                    onClick={() => handleReorder(idx, -1)}
                    aria-label={`Move ${record.data.title} up`}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D4D4D8] text-[#52525B] hover:border-[#09090B] hover:text-[#09090B] disabled:opacity-35 dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-[#FAFAFA] dark:hover:text-[#FAFAFA]"
                  >
                    <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.6} />
                  </button>

                  <button
                    type="button"
                    disabled={
                      isBusy || idx === visibleSectionProjects.length - 1
                    }
                    onClick={() => handleReorder(idx, 1)}
                    aria-label={`Move ${record.data.title} down`}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D4D4D8] text-[#52525B] hover:border-[#09090B] hover:text-[#09090B] disabled:opacity-35 dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-[#FAFAFA] dark:hover:text-[#FAFAFA]"
                  >
                    <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.6} />
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleToggleVisibility(record)}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-[#D4D4D8] px-2.5 font-mono text-[11px] text-[#18181B] hover:border-[#09090B] disabled:opacity-50 dark:border-[#27272A] dark:text-[#E4E4E7] dark:hover:border-[#FAFAFA]"
                  >
                    {isBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.6} />
                    ) : record.is_visible ? (
                      <EyeOff className="h-3.5 w-3.5" strokeWidth={1.6} />
                    ) : (
                      <Eye className="h-3.5 w-3.5" strokeWidth={1.6} />
                    )}
                    <span>{record.is_visible ? 'Hide' : 'Show'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setErrorNotice(null);
                      setConfirmDeleteId(null);
                      setDrawerForm(recordToForm(record));
                    }}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-[#D4D4D8] px-2.5 font-mono text-[11px] text-[#18181B] hover:border-[#09090B] disabled:opacity-50 dark:border-[#27272A] dark:text-[#E4E4E7] dark:hover:border-[#FAFAFA]"
                  >
                    <Pencil className="h-3.5 w-3.5" strokeWidth={1.6} />
                    <span>Edit</span>
                  </button>

                  {!isBuiltIn ? (
                    isConfirming ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDelete(record)}
                          className="inline-flex h-8 cursor-pointer items-center gap-1 border border-[#09090B] bg-[#09090B] px-2.5 font-mono text-[11px] font-medium text-white dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B]"
                        >
                          <Trash2 className="h-3 w-3" strokeWidth={1.7} />
                          <span>Confirm</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                          className="inline-flex h-8 cursor-pointer items-center border border-[#D4D4D8] px-2 font-mono text-[11px] text-[#52525B] dark:border-[#27272A] dark:text-[#A1A1AA]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(record.id)}
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D4D4D8] text-[#52525B] hover:border-[#09090B] hover:text-[#09090B] disabled:opacity-50 dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-[#FAFAFA] dark:hover:text-[#FAFAFA]"
                        aria-label={`Delete ${record.data.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                      </button>
                    )
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Slide-Over Drawer Editor */}
      {drawerForm ? (
        <div
          className="animate-in fade-in duration-200 fixed inset-0 z-50 flex justify-end bg-[#09090B]/45 backdrop-blur-xs dark:bg-black/70"
          role="dialog"
          aria-modal="true"
          aria-label={
            drawerForm.mode === 'create'
              ? 'Create new project entry'
              : `Edit ${drawerForm.title}`
          }
        >
          <div className="animate-in slide-in-from-right duration-250 flex h-full w-full max-w-2xl flex-col border-l border-zinc-900/12 bg-[#FAF9F6] text-[#09090B] shadow-2xl dark:border-white/12 dark:bg-[#101014] dark:text-[#FAFAFA]">
            {/* Drawer Header */}
            <div className="flex items-center justify-between gap-3 border-b border-zinc-900/10 bg-white/95 px-5 py-4 dark:border-white/10 dark:bg-[#15151A]/95">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A]">
                  {drawerForm.mode === 'create'
                    ? 'NEW CATALOG ENTRY'
                    : `EDITING // ${drawerForm.id}`}
                </p>
                <h2 className="mt-0.5 font-serif text-xl font-normal text-[#09090B] dark:text-[#FAFAFA]">
                  {drawerForm.title || 'Untitled Entry'}
                </h2>
              </div>
              <button
                type="button"
                disabled={savingForm}
                onClick={() => setDrawerForm(null)}
                aria-label="Close editor drawer"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D4D4D8] text-[#52525B] hover:border-[#09090B] hover:text-[#09090B] dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-[#FAFAFA] dark:hover:text-[#FAFAFA]"
              >
                <X className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>

            {/* Drawer Body */}
            <form
              id="cms-project-drawer-form"
              onSubmit={handleSubmitForm}
              className="flex-1 space-y-6 overflow-y-auto p-5 sm:p-6"
            >
              {/* Core Fields */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="proj-section" className={LABEL_CLASS}>
                    Catalog Section
                  </label>
                  <select
                    id="proj-section"
                    value={drawerForm.section}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev
                          ? {
                              ...prev,
                              section: e.target.value as CmsProjectSection,
                            }
                          : prev,
                      )
                    }
                    className={`mt-1.5 font-mono ${INPUT_CLASS}`}
                  >
                    <option value="client">Client (Flagship)</option>
                    <option value="hobbyist">Hobbyist (Lab Build)</option>
                    <option value="editorial">Editorial (Light-Table)</option>
                  </select>
                </div>

                {drawerForm.section === 'editorial' ? (
                  <div>
                    <label htmlFor="proj-design-cat" className={LABEL_CLASS}>
                      Editorial Category
                    </label>
                    <select
                      id="proj-design-cat"
                      value={drawerForm.designCategory}
                      onChange={(e) =>
                        setDrawerForm((prev) =>
                          prev
                            ? {
                                ...prev,
                                designCategory: e.target
                                  .value as DesignCategory,
                              }
                            : prev,
                        )
                      }
                      className={`mt-1.5 font-mono ${INPUT_CLASS}`}
                    >
                      {VALID_DESIGN_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label htmlFor="proj-crt-disk" className={LABEL_CLASS}>
                      Optional Hero CRT Floppy Link
                    </label>
                    <select
                      id="proj-crt-disk"
                      value={drawerForm.crtDiskId}
                      onChange={(e) =>
                        setDrawerForm((prev) =>
                          prev
                            ? { ...prev, crtDiskId: e.target.value }
                            : prev,
                        )
                      }
                      className={`mt-1.5 font-mono ${INPUT_CLASS}`}
                    >
                      <option value="">None (No CRT Boot Button)</option>
                      {VALID_PROJECT_CRT_DISKS.map((disk) => (
                        <option key={disk.id} value={disk.id}>
                          {disk.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label htmlFor="proj-title" className={LABEL_CLASS}>
                    Title *
                  </label>
                  <input
                    id="proj-title"
                    type="text"
                    required
                    value={drawerForm.title}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDrawerForm((prev) =>
                        prev
                          ? {
                              ...prev,
                              title: val,
                              slug:
                                prev.mode === 'create'
                                  ? slugifyIdentifier(val, '')
                                  : prev.slug,
                            }
                          : prev,
                      );
                    }}
                    className={`mt-1.5 ${INPUT_CLASS}`}
                  />
                </div>

                <div>
                  <label htmlFor="proj-slug" className={LABEL_CLASS}>
                    URL Slug
                  </label>
                  <input
                    id="proj-slug"
                    type="text"
                    value={drawerForm.slug}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev ? { ...prev, slug: e.target.value } : prev,
                      )
                    }
                    className={`mt-1.5 font-mono ${INPUT_CLASS}`}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="proj-context" className={LABEL_CLASS}>
                    Client or Context Subtitle
                  </label>
                  <input
                    id="proj-context"
                    type="text"
                    value={drawerForm.clientOrContext}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev
                          ? { ...prev, clientOrContext: e.target.value }
                          : prev,
                      )
                    }
                    className={`mt-1.5 ${INPUT_CLASS}`}
                  />
                </div>

                <div>
                  <label htmlFor="proj-role" className={LABEL_CLASS}>
                    Your Role
                  </label>
                  <input
                    id="proj-role"
                    type="text"
                    value={drawerForm.role}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev ? { ...prev, role: e.target.value } : prev,
                      )
                    }
                    className={`mt-1.5 ${INPUT_CLASS}`}
                  />
                </div>

                <div>
                  <label htmlFor="proj-build" className={LABEL_CLASS}>
                    Build Approach
                  </label>
                  <input
                    id="proj-build"
                    type="text"
                    value={drawerForm.buildApproach}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev
                          ? { ...prev, buildApproach: e.target.value }
                          : prev,
                      )
                    }
                    className={`mt-1.5 ${INPUT_CLASS}`}
                  />
                </div>
              </div>

              {/* Copy */}
              <div className="space-y-4 border-t border-[#E4E4E7] pt-5 dark:border-[#27272A]">
                <div>
                  <label htmlFor="proj-summary" className={LABEL_CLASS}>
                    Summary (2–3 Direct Sentences) *
                  </label>
                  <textarea
                    id="proj-summary"
                    required
                    rows={3}
                    value={drawerForm.summary}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev ? { ...prev, summary: e.target.value } : prev,
                      )
                    }
                    className={`mt-1.5 ${TEXTAREA_CLASS}`}
                  />
                </div>

                <div>
                  <label htmlFor="proj-problem" className={LABEL_CLASS}>
                    Problem Statement / Case Study Brief
                  </label>
                  <textarea
                    id="proj-problem"
                    rows={4}
                    value={drawerForm.problemStatement}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev
                          ? { ...prev, problemStatement: e.target.value }
                          : prev,
                      )
                    }
                    className={`mt-1.5 ${TEXTAREA_CLASS}`}
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="proj-stack" className={LABEL_CLASS}>
                      Tech Stack (Comma-Separated)
                    </label>
                    <input
                      id="proj-stack"
                      type="text"
                      placeholder="Next.js, TypeScript, Tailwind CSS"
                      value={drawerForm.stackText}
                      onChange={(e) =>
                        setDrawerForm((prev) =>
                          prev ? { ...prev, stackText: e.target.value } : prev,
                        )
                      }
                      className={`mt-1.5 font-mono ${INPUT_CLASS}`}
                    />
                  </div>

                  <div>
                    <label htmlFor="proj-tags" className={LABEL_CLASS}>
                      Short Tags (Comma-Separated)
                    </label>
                    <input
                      id="proj-tags"
                      type="text"
                      placeholder="UI/UX, Retail POS, Realtime"
                      value={drawerForm.tagsText}
                      onChange={(e) =>
                        setDrawerForm((prev) =>
                          prev ? { ...prev, tagsText: e.target.value } : prev,
                        )
                      }
                      className={`mt-1.5 font-mono ${INPUT_CLASS}`}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="proj-ux" className={LABEL_CLASS}>
                    Key UX / Engineering Decisions (One Per Line)
                  </label>
                  <textarea
                    id="proj-ux"
                    rows={4}
                    value={drawerForm.uxDecisionsText}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev
                          ? { ...prev, uxDecisionsText: e.target.value }
                          : prev,
                      )
                    }
                    className={`mt-1.5 ${TEXTAREA_CLASS}`}
                  />
                </div>
              </div>

              {/* Links */}
              <div className="grid grid-cols-1 gap-4 border-t border-[#E4E4E7] pt-5 sm:grid-cols-2 dark:border-[#27272A]">
                <div>
                  <label htmlFor="proj-live-url" className={LABEL_CLASS}>
                    Live URL (https://)
                  </label>
                  <input
                    id="proj-live-url"
                    type="url"
                    placeholder="https://..."
                    value={drawerForm.liveUrl}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev ? { ...prev, liveUrl: e.target.value } : prev,
                      )
                    }
                    className={`mt-1.5 font-mono ${INPUT_CLASS}`}
                  />
                </div>

                <div>
                  <label htmlFor="proj-repo-url" className={LABEL_CLASS}>
                    GitHub Repository URL
                  </label>
                  <input
                    id="proj-repo-url"
                    type="url"
                    placeholder="https://github.com/..."
                    value={drawerForm.repoUrl}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev ? { ...prev, repoUrl: e.target.value } : prev,
                      )
                    }
                    className={`mt-1.5 font-mono ${INPUT_CLASS}`}
                  />
                </div>

                <div>
                  <label htmlFor="proj-live-label" className={LABEL_CLASS}>
                    Live Button Label
                  </label>
                  <input
                    id="proj-live-label"
                    type="text"
                    placeholder="Live Site / Try Demo"
                    value={drawerForm.liveLabel}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev ? { ...prev, liveLabel: e.target.value } : prev,
                      )
                    }
                    className={`mt-1.5 ${INPUT_CLASS}`}
                  />
                </div>

                <div>
                  <label htmlFor="proj-live-status" className={LABEL_CLASS}>
                    Status Badge Label
                  </label>
                  <input
                    id="proj-live-status"
                    type="text"
                    placeholder="Live / Prototype"
                    value={drawerForm.liveStatusLabel}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev
                          ? { ...prev, liveStatusLabel: e.target.value }
                          : prev,
                      )
                    }
                    className={`mt-1.5 ${INPUT_CLASS}`}
                  />
                </div>
              </div>

              {/* Hero Media Upload */}
              <div className="space-y-4 border-t border-[#E4E4E7] pt-5 dark:border-[#27272A]">
                <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#09090B] dark:text-[#FAFAFA]">
                  Primary Cover Screenshot
                </h3>

                <MediaDropzone
                  label="Hero Cover Image (Light / Default)"
                  folder="projects"
                  accept="image"
                  value={drawerForm.heroLightSrc}
                  onChange={(url) =>
                    setDrawerForm((prev) =>
                      prev ? { ...prev, heroLightSrc: url } : prev,
                    )
                  }
                  onAuthExpired={onAuthExpired}
                />

                <MediaDropzone
                  label="Dark Theme Variant (Optional)"
                  folder="projects"
                  accept="image"
                  value={drawerForm.heroDarkSrc}
                  onChange={(url) =>
                    setDrawerForm((prev) =>
                      prev ? { ...prev, heroDarkSrc: url } : prev,
                    )
                  }
                  onAuthExpired={onAuthExpired}
                  helperText="Leave empty to reuse the primary image in dark mode"
                />

                <div>
                  <label htmlFor="proj-hero-caption" className={LABEL_CLASS}>
                    Cover Caption
                  </label>
                  <input
                    id="proj-hero-caption"
                    type="text"
                    value={drawerForm.heroCaption}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev ? { ...prev, heroCaption: e.target.value } : prev,
                      )
                    }
                    className={`mt-1.5 ${INPUT_CLASS}`}
                  />
                </div>
              </div>

              {/* Gallery Screenshots */}
              <div className="space-y-3 border-t border-[#E4E4E7] pt-5 dark:border-[#27272A]">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#09090B] dark:text-[#FAFAFA]">
                    Case Study Gallery ({drawerForm.galleryScreens.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setDrawerForm((prev) =>
                        prev
                          ? {
                              ...prev,
                              galleryScreens: [
                                ...prev.galleryScreens,
                                {
                                  id: `screen-${Date.now()}`,
                                  index: String(
                                    prev.galleryScreens.length + 1,
                                  ).padStart(2, '0'),
                                  title: `Screen ${prev.galleryScreens.length + 1}`,
                                  subtitle: '',
                                  lightSrc: '',
                                  darkSrc: '',
                                  alt: `${prev.title || 'Project'} screenshot`,
                                  orientation: 'landscape',
                                },
                              ],
                            }
                          : prev,
                      )
                    }
                    className="inline-flex h-7 cursor-pointer items-center gap-1 border border-[#D4D4D8] bg-white px-2.5 font-mono text-[10.5px] text-[#18181B] hover:border-[#09090B] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#FAFAFA]"
                  >
                    <Plus className="h-3 w-3" strokeWidth={1.7} />
                    <span>Add Screenshot</span>
                  </button>
                </div>

                {drawerForm.galleryScreens.map((screen, idx) => (
                  <div
                    key={`${screen.id}-${idx}`}
                    className="space-y-3 rounded-xl border border-zinc-900/10 bg-white/95 p-3.5 dark:border-white/10 dark:bg-[#15151A]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A]">
                        Screen {String(idx + 1).padStart(2, '0')}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setDrawerForm((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  galleryScreens: prev.galleryScreens.filter(
                                    (_, i) => i !== idx,
                                  ),
                                }
                              : prev,
                          )
                        }
                        className="inline-flex cursor-pointer items-center gap-1 font-mono text-[10px] text-[#71717A] hover:text-[#09090B] dark:hover:text-[#FAFAFA]"
                      >
                        <Trash2 className="h-3 w-3" strokeWidth={1.6} />
                        <span>Remove</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <input
                        type="text"
                        placeholder="Screen title"
                        value={screen.title}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDrawerForm((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  galleryScreens: prev.galleryScreens.map(
                                    (s, i) =>
                                      i === idx
                                        ? { ...s, title: val, alt: val }
                                        : s,
                                  ),
                                }
                              : prev,
                          );
                        }}
                        className={INPUT_CLASS}
                      />
                      <select
                        value={screen.orientation ?? 'landscape'}
                        onChange={(e) => {
                          const val = e.target
                            .value as ProjectScreenItem['orientation'];
                          setDrawerForm((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  galleryScreens: prev.galleryScreens.map(
                                    (s, i) =>
                                      i === idx
                                        ? { ...s, orientation: val }
                                        : s,
                                  ),
                                }
                              : prev,
                          );
                        }}
                        className={`font-mono ${INPUT_CLASS}`}
                      >
                        <option value="landscape">Landscape</option>
                        <option value="portrait">Portrait</option>
                        <option value="square">Square</option>
                      </select>
                    </div>

                    <input
                      type="text"
                      placeholder="Short annotation / subtitle"
                      value={screen.subtitle}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDrawerForm((prev) =>
                          prev
                            ? {
                                ...prev,
                                galleryScreens: prev.galleryScreens.map(
                                  (s, i) =>
                                    i === idx ? { ...s, subtitle: val } : s,
                                ),
                              }
                            : prev,
                        );
                      }}
                      className={INPUT_CLASS}
                    />

                    <MediaDropzone
                      label="Screenshot Image"
                      folder="projects"
                      accept="image"
                      value={screen.lightSrc}
                      onChange={(url) =>
                        setDrawerForm((prev) =>
                          prev
                            ? {
                                ...prev,
                                galleryScreens: prev.galleryScreens.map(
                                  (s, i) =>
                                    i === idx
                                      ? {
                                          ...s,
                                          lightSrc: url ?? '',
                                          darkSrc: url ?? '',
                                        }
                                      : s,
                                ),
                              }
                            : prev,
                        )
                      }
                      onAuthExpired={onAuthExpired}
                    />
                  </div>
                ))}
              </div>

              {/* Editorial Specs & Spreads when Editorial */}
              {drawerForm.section === 'editorial' ? (
                <div className="space-y-4 border-t border-[#E4E4E7] pt-5 dark:border-[#27272A]">
                  <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#09090B] dark:text-[#FAFAFA]">
                    Editorial Colophon &amp; Specs
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      placeholder="Editorial Role"
                      value={drawerForm.editorialRole}
                      onChange={(e) =>
                        setDrawerForm((prev) =>
                          prev
                            ? { ...prev, editorialRole: e.target.value }
                            : prev,
                        )
                      }
                      className={INPUT_CLASS}
                    />
                    <input
                      type="text"
                      placeholder="Tooling (e.g. Adobe InDesign, Figma)"
                      value={drawerForm.editorialTooling}
                      onChange={(e) =>
                        setDrawerForm((prev) =>
                          prev
                            ? { ...prev, editorialTooling: e.target.value }
                            : prev,
                        )
                      }
                      className={INPUT_CLASS}
                    />
                    <input
                      type="text"
                      placeholder="Grid & Typography"
                      value={drawerForm.editorialGrid}
                      onChange={(e) =>
                        setDrawerForm((prev) =>
                          prev
                            ? { ...prev, editorialGrid: e.target.value }
                            : prev,
                        )
                      }
                      className={INPUT_CLASS}
                    />
                    <input
                      type="text"
                      placeholder="Publication Context"
                      value={drawerForm.editorialPublication}
                      onChange={(e) =>
                        setDrawerForm((prev) =>
                          prev
                            ? {
                                ...prev,
                                editorialPublication: e.target.value,
                              }
                            : prev,
                        )
                      }
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              ) : null}

              {/* Visibility */}
              <label className="flex cursor-pointer items-center gap-2.5 border-t border-[#E4E4E7] pt-4 dark:border-[#27272A]">
                <input
                  type="checkbox"
                  checked={drawerForm.is_visible}
                  onChange={(e) =>
                    setDrawerForm((prev) =>
                      prev ? { ...prev, is_visible: e.target.checked } : prev,
                    )
                  }
                  className="h-4 w-4 accent-[#09090B] dark:accent-[#FAFAFA]"
                />
                <span className="font-mono text-xs text-[#09090B] dark:text-[#FAFAFA]">
                  Visible on public portfolio
                </span>
              </label>
            </form>

            {/* Drawer Footer */}
            <div className="flex items-center justify-end gap-2 border-t border-zinc-900/10 bg-white/95 px-5 py-3.5 dark:border-white/10 dark:bg-[#15151A]/95">
              <button
                type="button"
                disabled={savingForm}
                onClick={() => setDrawerForm(null)}
                className="inline-flex h-9 cursor-pointer items-center border border-[#D4D4D8] px-3.5 font-mono text-xs text-[#52525B] hover:border-[#09090B] hover:text-[#09090B] dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-[#FAFAFA] dark:hover:text-[#FAFAFA]"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="cms-project-drawer-form"
                disabled={savingForm}
                className="inline-flex h-9 cursor-pointer items-center gap-2 border border-[#09090B] bg-[#09090B] px-4 font-mono text-xs font-medium text-white hover:bg-[#27272A] disabled:opacity-50 dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
              >
                {savingForm ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.7} />
                ) : (
                  <Save className="h-3.5 w-3.5" strokeWidth={1.7} />
                )}
                <span>
                  {savingForm
                    ? 'Saving...'
                    : drawerForm.mode === 'create'
                      ? 'Create Entry'
                      : 'Save Changes'}
                </span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
