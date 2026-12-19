'use client';

import {
  ArrowDown,
  ArrowUp,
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
import type { CurrentWorkItem } from '../../lib/cmsTypes';
import {
  CURRENT_WORK_STAGE_PRESETS,
  formatCurrentWorkAdminStatus,
} from '../../lib/currentWork';
import MediaDropzone from './MediaDropzone';

export interface CurrentWorkEditorProps {
  readonly items: readonly CurrentWorkItem[];
  readonly supabaseConfigured: boolean;
  readonly onItemsChange: (next: CurrentWorkItem[]) => void;
  readonly onAuthExpired: () => void;
}

interface CurrentWorkFormState {
  mode: 'create' | 'edit';
  id: string;
  title: string;
  stage: string;
  summary: string;
  current_focus: string;
  stackText: string;
  preview_image_url: string | null;
  repo_url: string;
  is_visible: boolean;
  sort_order: number;
}

const INPUT_CLASS =
  'h-9.5 w-full rounded-xl border border-zinc-900/12 bg-white px-3.5 text-xs text-[#09090B] placeholder:text-[#A1A1AA] transition-colors focus:border-[#09090B] focus:outline-none dark:border-white/12 dark:bg-[#0E0E12] dark:text-[#FAFAFA] dark:placeholder:text-[#52525B] dark:focus:border-white';

const TEXTAREA_CLASS =
  'w-full rounded-xl border border-zinc-900/12 bg-white px-3.5 py-2.5 text-xs text-[#09090B] placeholder:text-[#A1A1AA] transition-colors focus:border-[#09090B] focus:outline-none dark:border-white/12 dark:bg-[#0E0E12] dark:text-[#FAFAFA] dark:placeholder:text-[#52525B] dark:focus:border-white';

const LABEL_CLASS =
  'block font-mono text-[10px] uppercase tracking-[0.12em] text-[#52525B] dark:text-[#A1A1AA]';

function createEmptyForm(nextSortOrder: number): CurrentWorkFormState {
  return {
    mode: 'create',
    id: '',
    title: '',
    stage: 'In Development',
    summary: '',
    current_focus: '',
    stackText: '',
    preview_image_url: null,
    repo_url: '',
    is_visible: false,
    sort_order: nextSortOrder,
  };
}

function itemToForm(item: CurrentWorkItem): CurrentWorkFormState {
  return {
    mode: 'edit',
    id: item.id,
    title: item.title,
    stage: item.stage,
    summary: item.summary,
    current_focus: item.current_focus,
    stackText: item.stack.join(', '),
    preview_image_url: item.preview_image_url,
    repo_url: item.repo_url ?? '',
    is_visible: item.is_visible,
    sort_order: item.sort_order,
  };
}

export default function CurrentWorkEditor({
  items,
  supabaseConfigured,
  onItemsChange,
  onAuthExpired,
}: CurrentWorkEditorProps) {
  const [drawerForm, setDrawerForm] = useState<CurrentWorkFormState | null>(
    null,
  );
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

  const sortedItems = useMemo(
    () =>
      [...items].sort((a, b) => {
        if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
        return b.updated_at.localeCompare(a.updated_at);
      }),
    [items],
  );

  const visibleCount = useMemo(
    () => items.filter((item) => item.is_visible).length,
    [items],
  );

  const liveStatusText = useMemo(
    () => formatCurrentWorkAdminStatus(items),
    [items],
  );

  const handleToggleVisibility = async (item: CurrentWorkItem) => {
    if (busyId || !supabaseConfigured) return;
    setBusyId(item.id);
    setErrorNotice(null);
    setStatusNotice(null);
    setConfirmDeleteId(null);

    try {
      const res = await fetch('/api/admin/current-work', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'toggle_visibility',
          id: item.id,
          is_visible: !item.is_visible,
        }),
      });

      if (res.status === 401) {
        onAuthExpired();
        return;
      }

      const payload = (await res.json().catch(() => ({}))) as {
        item?: CurrentWorkItem;
        error?: string;
        hint?: string;
      };
      if (!res.ok || !payload.item) {
        setErrorNotice(
          payload.hint
            ? `${payload.error ?? 'Could not update visibility.'} ${payload.hint}`
            : (payload.error ?? 'Could not update visibility.'),
        );
        return;
      }

      const updated = payload.item;
      onItemsChange(
        items.map((existing) => (existing.id === updated.id ? updated : existing)),
      );
      setStatusNotice(
        updated.is_visible
          ? `Published "${updated.title}" to the Currently Building section.`
          : `Hidden "${updated.title}" from the live portfolio.`,
      );
    } catch {
      setErrorNotice('Network error while updating build visibility.');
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
      targetIndex >= sortedItems.length
    ) {
      return;
    }

    const reordered = [...sortedItems];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    const updatedOrders = reordered.map((entry, idx) => ({
      id: entry.id,
      sort_order: idx,
    }));

    setBusyId(moved.id);
    setErrorNotice(null);
    setStatusNotice(null);

    try {
      const res = await fetch('/api/admin/current-work', {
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
        setErrorNotice(payload.error ?? 'Could not save build order.');
        return;
      }

      const orderMap = new Map(updatedOrders.map((u) => [u.id, u.sort_order]));
      onItemsChange(
        items.map((entry) =>
          orderMap.has(entry.id)
            ? { ...entry, sort_order: orderMap.get(entry.id)! }
            : entry,
        ),
      );
      setStatusNotice(`Updated order for "${moved.title}".`);
    } catch {
      setErrorNotice('Network error while reordering builds.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: CurrentWorkItem) => {
    if (busyId || !supabaseConfigured) return;
    setBusyId(item.id);
    setErrorNotice(null);
    setStatusNotice(null);

    try {
      const res = await fetch(
        `/api/admin/current-work?id=${encodeURIComponent(item.id)}`,
        { method: 'DELETE' },
      );

      if (res.status === 401) {
        onAuthExpired();
        return;
      }

      const payload = (await res.json().catch(() => ({}))) as {
        deleted?: boolean;
        error?: string;
      };
      if (!res.ok || !payload.deleted) {
        setErrorNotice(payload.error ?? 'Could not delete build.');
        return;
      }

      onItemsChange(items.filter((entry) => entry.id !== item.id));
      setConfirmDeleteId(null);
      setStatusNotice(`Deleted "${item.title}".`);
    } catch {
      setErrorNotice('Network error while deleting build.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitForm = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!drawerForm || savingForm || !supabaseConfigured) return;

    const trimmedTitle = drawerForm.title.trim();
    if (!trimmedTitle) {
      setErrorNotice('Please enter a build title.');
      return;
    }

    setSavingForm(true);
    setErrorNotice(null);
    setStatusNotice(null);

    const stackList = drawerForm.stackText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payloadBody = {
      ...(drawerForm.mode === 'edit' ? { id: drawerForm.id } : {}),
      title: trimmedTitle,
      stage: drawerForm.stage.trim() || 'In Development',
      summary: drawerForm.summary.trim(),
      current_focus: drawerForm.current_focus.trim(),
      stack: stackList,
      preview_image_url: drawerForm.preview_image_url,
      repo_url: drawerForm.repo_url.trim() || null,
      is_visible: drawerForm.is_visible,
      sort_order: Number.isFinite(drawerForm.sort_order)
        ? Math.max(0, Math.round(drawerForm.sort_order))
        : 0,
    };

    try {
      const res = await fetch('/api/admin/current-work', {
        method: drawerForm.mode === 'create' ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadBody),
      });

      if (res.status === 401) {
        onAuthExpired();
        return;
      }

      const payload = (await res.json().catch(() => ({}))) as {
        item?: CurrentWorkItem;
        error?: string;
        hint?: string;
      };

      if (!res.ok || !payload.item) {
        setErrorNotice(
          payload.hint
            ? `${payload.error ?? 'Could not save build.'} ${payload.hint}`
            : (payload.error ?? 'Could not save build.'),
        );
        return;
      }

      const saved = payload.item;
      if (drawerForm.mode === 'create') {
        onItemsChange([...items, saved]);
        setStatusNotice(`Created "${saved.title}".`);
      } else {
        onItemsChange(
          items.map((existing) => (existing.id === saved.id ? saved : existing)),
        );
        setStatusNotice(`Saved changes to "${saved.title}".`);
      }
      setDrawerForm(null);
    } catch {
      setErrorNotice('Network error while saving build.');
    } finally {
      setSavingForm(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Live/Hidden Status Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E4E4E7] pb-5 dark:border-[#27272A]">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
            IN THE WORKSHOP // AUTO-HIDING WIP SECTION
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-normal tracking-tight text-[#09090B] dark:text-[#FAFAFA]">
            Current Work
          </h1>
          <p className="mt-1 text-xs text-[#71717A] dark:text-[#A1A1AA]">
            Manage active and unfinished builds. The public section stays
            completely hidden until at least one build is marked visible.
          </p>
        </div>

        <button
          type="button"
          disabled={!supabaseConfigured}
          onClick={() => {
            setErrorNotice(null);
            setStatusNotice(null);
            setDrawerForm(createEmptyForm(sortedItems.length));
          }}
          className="inline-flex h-9 cursor-pointer items-center gap-2 border border-[#09090B] bg-[#09090B] px-3.5 font-mono text-xs text-white transition-colors hover:bg-[#27272A] disabled:opacity-50 dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={1.7} />
          <span>Add Build</span>
        </button>
      </div>

      {/* Explicit Visibility Status Line */}
      <div
        data-testid="current-work-admin-status"
        className="admin-elevated-card flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-900/10 bg-white/95 px-4 py-3 dark:border-white/10 dark:bg-[#131317]/95"
      >
        <div className="flex items-center gap-2.5 font-mono text-xs text-[#09090B] dark:text-[#FAFAFA]">
          <span
            aria-hidden="true"
            className={`inline-block h-2 w-2 rounded-full ${
              visibleCount > 0
                ? 'bg-[#09090B] dark:bg-[#FAFAFA]'
                : 'border border-[#A1A1AA] bg-transparent dark:border-[#52525B]'
            }`}
          />
          <span>{liveStatusText}</span>
        </div>
        <span className="font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
          {items.length} total {items.length === 1 ? 'record' : 'records'}
        </span>
      </div>

      {statusNotice ? (
        <p
          role="status"
          className="border border-[#D4D4D8] bg-white px-4 py-2.5 font-mono text-xs text-[#18181B] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#E4E4E7]"
        >
          {statusNotice}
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

      {/* List of Builds */}
      {!supabaseConfigured ? (
        <div className="admin-elevated-card rounded-2xl border border-zinc-900/10 bg-white/95 p-8 text-center dark:border-white/10 dark:bg-[#131317]/95">
          <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#71717A] dark:text-[#A1A1AA]">
            Supabase is not configured in this environment.
          </p>
        </div>
      ) : sortedItems.length === 0 ? (
        <div className="admin-elevated-card rounded-2xl border border-zinc-900/10 bg-white/95 p-10 text-center dark:border-white/10 dark:bg-[#131317]/95">
          <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#71717A] dark:text-[#A1A1AA]">
            No active builds yet — section is hidden on the public portfolio.
          </p>
          <button
            type="button"
            onClick={() => setDrawerForm(createEmptyForm(0))}
            className="mt-4 inline-flex h-9 cursor-pointer items-center gap-2 border border-[#D4D4D8] bg-transparent px-4 font-mono text-xs text-[#09090B] transition-colors hover:border-[#09090B] dark:border-[#27272A] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.6} />
            <span>Create First Build</span>
          </button>
        </div>
      ) : (
        <div className="admin-elevated-card overflow-hidden rounded-2xl divide-y divide-zinc-900/8 border border-zinc-900/10 bg-white/95 dark:divide-white/8 dark:border-white/10 dark:bg-[#131317]/95">
          {sortedItems.map((item, idx) => {
            const isBusy = busyId === item.id;
            const isConfirmingDelete = confirmDeleteId === item.id;

            return (
              <article
                key={item.id}
                className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] tabular-nums text-[#71717A]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span
                      className={`border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] ${
                        item.is_visible
                          ? 'border-[#09090B] bg-[#09090B] text-white dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B]'
                          : 'border-[#D4D4D8] bg-transparent text-[#71717A] dark:border-[#3F3F46] dark:text-[#A1A1AA]'
                      }`}
                    >
                      {item.is_visible ? 'Live' : 'Hidden'}
                    </span>
                    <span className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#52525B] dark:text-[#A1A1AA]">
                      {item.stage}
                    </span>
                  </div>

                  <h2 className="font-serif text-lg font-medium text-[#09090B] dark:text-[#FAFAFA]">
                    {item.title}
                  </h2>

                  {item.summary ? (
                    <p className="text-xs leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                      {item.summary}
                    </p>
                  ) : null}

                  {item.current_focus ? (
                    <p className="font-mono text-[11px] text-[#18181B] dark:text-[#D4D4D8]">
                      <span className="text-[#71717A]">Focus:</span>{' '}
                      {item.current_focus}
                    </p>
                  ) : null}

                  {item.stack.length > 0 ? (
                    <p className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                      {item.stack.join(' · ')}
                    </p>
                  ) : null}
                </div>

                {/* Row Actions */}
                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isBusy || idx === 0}
                    onClick={() => handleReorder(idx, -1)}
                    aria-label={`Move ${item.title} up`}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D4D4D8] text-[#52525B] transition-colors hover:border-[#09090B] hover:text-[#09090B] disabled:opacity-35 dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-[#FAFAFA] dark:hover:text-[#FAFAFA]"
                  >
                    <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.6} />
                  </button>
                  <button
                    type="button"
                    disabled={isBusy || idx === sortedItems.length - 1}
                    onClick={() => handleReorder(idx, 1)}
                    aria-label={`Move ${item.title} down`}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D4D4D8] text-[#52525B] transition-colors hover:border-[#09090B] hover:text-[#09090B] disabled:opacity-35 dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-[#FAFAFA] dark:hover:text-[#FAFAFA]"
                  >
                    <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.6} />
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleToggleVisibility(item)}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-[#D4D4D8] px-2.5 font-mono text-[11px] text-[#18181B] transition-colors hover:border-[#09090B] disabled:opacity-50 dark:border-[#27272A] dark:text-[#E4E4E7] dark:hover:border-[#FAFAFA]"
                  >
                    {isBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.6} />
                    ) : item.is_visible ? (
                      <EyeOff className="h-3.5 w-3.5" strokeWidth={1.6} />
                    ) : (
                      <Eye className="h-3.5 w-3.5" strokeWidth={1.6} />
                    )}
                    <span>{item.is_visible ? 'Hide' : 'Publish'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setErrorNotice(null);
                      setStatusNotice(null);
                      setConfirmDeleteId(null);
                      setDrawerForm(itemToForm(item));
                    }}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-[#D4D4D8] px-2.5 font-mono text-[11px] text-[#18181B] transition-colors hover:border-[#09090B] disabled:opacity-50 dark:border-[#27272A] dark:text-[#E4E4E7] dark:hover:border-[#FAFAFA]"
                  >
                    <Pencil className="h-3.5 w-3.5" strokeWidth={1.6} />
                    <span>Edit</span>
                  </button>

                  {isConfirmingDelete ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(item)}
                        className="inline-flex h-8 cursor-pointer items-center gap-1 border border-[#09090B] bg-[#09090B] px-2.5 font-mono text-[11px] text-white hover:bg-[#27272A] disabled:opacity-50 dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B]"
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
                      onClick={() => setConfirmDeleteId(item.id)}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-[#D4D4D8] px-2.5 font-mono text-[11px] text-[#52525B] transition-colors hover:border-[#09090B] hover:text-[#09090B] disabled:opacity-50 dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-[#FAFAFA] dark:hover:text-[#FAFAFA]"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Slide-Over Form Drawer */}
      {drawerForm ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            drawerForm.mode === 'create'
              ? 'Add Current Work Build'
              : 'Edit Current Work Build'
          }
          className="animate-in fade-in duration-200 fixed inset-0 z-50 flex justify-end bg-[#09090B]/45 backdrop-blur-xs dark:bg-black/70"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingForm) {
              setDrawerForm(null);
            }
          }}
        >
          <form
            onSubmit={handleSubmitForm}
            className="animate-in slide-in-from-right duration-250 flex h-full w-full max-w-xl flex-col border-l border-zinc-900/12 bg-[#FAF9F6] shadow-2xl dark:border-white/12 dark:bg-[#101014]"
          >
            <div className="flex items-center justify-between border-b border-zinc-900/10 bg-white/95 px-5 py-4 dark:border-white/10 dark:bg-[#15151A]/95">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A]">
                  {drawerForm.mode === 'create' ? 'NEW WIP BUILD' : 'EDIT WIP BUILD'}
                </p>
                <h2 className="mt-0.5 font-serif text-xl text-[#09090B] dark:text-[#FAFAFA]">
                  {drawerForm.title.trim() || 'Untitled Build'}
                </h2>
              </div>
              <button
                type="button"
                disabled={savingForm}
                onClick={() => setDrawerForm(null)}
                aria-label="Close editor"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-[#D4D4D8] text-[#52525B] hover:border-[#09090B] hover:text-[#09090B] dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-[#FAFAFA] dark:hover:text-[#FAFAFA]"
              >
                <X className="h-4 w-4" strokeWidth={1.6} />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
              {/* Visibility Toggle */}
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-zinc-900/10 bg-white/95 px-4 py-3 dark:border-white/10 dark:bg-[#15151A]">
                <div>
                  <span className="block font-mono text-xs font-medium text-[#09090B] dark:text-[#FAFAFA]">
                    Visible on Live Site
                  </span>
                  <span className="mt-0.5 block text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                    Turn on to show this build in the public Currently Building
                    section.
                  </span>
                </div>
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
              </label>

              {/* Title */}
              <div>
                <label className={LABEL_CLASS} htmlFor="cw-title">
                  Build Title *
                </label>
                <input
                  id="cw-title"
                  type="text"
                  required
                  maxLength={120}
                  value={drawerForm.title}
                  onChange={(e) =>
                    setDrawerForm((prev) =>
                      prev ? { ...prev, title: e.target.value } : prev,
                    )
                  }
                  placeholder="e.g. Brewing Bad — 3D Coffee Lab Sim"
                  className={`mt-1.5 ${INPUT_CLASS}`}
                />
              </div>

              {/* Stage: Preset Suggestions + Custom Text Input */}
              <div>
                <label className={LABEL_CLASS} htmlFor="cw-stage">
                  Stage (Preset or Custom)
                </label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {CURRENT_WORK_STAGE_PRESETS.map((preset) => {
                    const isSelected =
                      drawerForm.stage.trim().toLowerCase() ===
                      preset.toLowerCase();
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          setDrawerForm((prev) =>
                            prev ? { ...prev, stage: preset } : prev,
                          )
                        }
                        className={`cursor-pointer border px-2 py-1 font-mono text-[10.5px] transition-colors ${
                          isSelected
                            ? 'border-[#09090B] bg-[#09090B] text-white dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B]'
                            : 'border-[#D4D4D8] bg-white text-[#52525B] hover:border-[#09090B] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#A1A1AA] dark:hover:border-[#FAFAFA]'
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
                <input
                  id="cw-stage"
                  type="text"
                  maxLength={48}
                  value={drawerForm.stage}
                  onChange={(e) =>
                    setDrawerForm((prev) =>
                      prev ? { ...prev, stage: e.target.value } : prev,
                    )
                  }
                  placeholder="Or type a custom stage..."
                  className={`mt-2 ${INPUT_CLASS}`}
                />
              </div>

              {/* Summary */}
              <div>
                <label className={LABEL_CLASS} htmlFor="cw-summary">
                  Concise Summary
                </label>
                <textarea
                  id="cw-summary"
                  rows={3}
                  maxLength={600}
                  value={drawerForm.summary}
                  onChange={(e) =>
                    setDrawerForm((prev) =>
                      prev ? { ...prev, summary: e.target.value } : prev,
                    )
                  }
                  placeholder="1–2 sentences describing what you are building and why."
                  className={`mt-1.5 ${TEXTAREA_CLASS}`}
                />
              </div>

              {/* Current Focus */}
              <div>
                <label className={LABEL_CLASS} htmlFor="cw-focus">
                  Current Focus
                </label>
                <input
                  id="cw-focus"
                  type="text"
                  maxLength={240}
                  value={drawerForm.current_focus}
                  onChange={(e) =>
                    setDrawerForm((prev) =>
                      prev ? { ...prev, current_focus: e.target.value } : prev,
                    )
                  }
                  placeholder="e.g. Lighting pass & shader performance tuning"
                  className={`mt-1.5 ${INPUT_CLASS}`}
                />
              </div>

              {/* Stack + Sort Order */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className={LABEL_CLASS} htmlFor="cw-stack">
                    Stack (comma-separated)
                  </label>
                  <input
                    id="cw-stack"
                    type="text"
                    value={drawerForm.stackText}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev ? { ...prev, stackText: e.target.value } : prev,
                      )
                    }
                    placeholder="Next.js, TypeScript, Three.js, Supabase"
                    className={`mt-1.5 ${INPUT_CLASS}`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS} htmlFor="cw-order">
                    Sort Order
                  </label>
                  <input
                    id="cw-order"
                    type="number"
                    min={0}
                    max={9999}
                    value={drawerForm.sort_order}
                    onChange={(e) =>
                      setDrawerForm((prev) =>
                        prev
                          ? {
                              ...prev,
                              sort_order: Number.parseInt(e.target.value, 10) || 0,
                            }
                          : prev,
                      )
                    }
                    className={`mt-1.5 ${INPUT_CLASS}`}
                  />
                </div>
              </div>

              {/* Optional Repo URL */}
              <div>
                <label className={LABEL_CLASS} htmlFor="cw-repo">
                  Repository URL (Optional)
                </label>
                <input
                  id="cw-repo"
                  type="url"
                  value={drawerForm.repo_url}
                  onChange={(e) =>
                    setDrawerForm((prev) =>
                      prev ? { ...prev, repo_url: e.target.value } : prev,
                    )
                  }
                  placeholder="https://github.com/..."
                  className={`mt-1.5 ${INPUT_CLASS}`}
                />
              </div>

              {/* Optional Preview Image Upload (portfolio-media bucket) */}
              <MediaDropzone
                label="Preview Image (Optional · 16:10)"
                folder="projects"
                accept="image"
                previewAspect="landscape"
                value={drawerForm.preview_image_url}
                onChange={(nextUrl) =>
                  setDrawerForm((prev) =>
                    prev ? { ...prev, preview_image_url: nextUrl } : prev,
                  )
                }
                onAuthExpired={onAuthExpired}
                helperText="Uploads to portfolio-media bucket (WebP/PNG/JPG, up to 5 MB)."
                disabled={savingForm}
              />
            </div>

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
                disabled={savingForm}
                className="inline-flex h-9 cursor-pointer items-center gap-2 border border-[#09090B] bg-[#09090B] px-4 font-mono text-xs text-white transition-colors hover:bg-[#27272A] disabled:opacity-50 dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
              >
                {savingForm ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.7} />
                ) : (
                  <Save className="h-3.5 w-3.5" strokeWidth={1.7} />
                )}
                <span>{savingForm ? 'Saving...' : 'Save Build'}</span>
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
