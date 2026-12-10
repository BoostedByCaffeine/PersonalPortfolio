'use client';

import {
  ArrowUpRight,
  Award,
  Check,
  Eye,
  EyeOff,
  FileText,
  FolderKanban,
  LayoutDashboard,
  Loader2,
  LogOut,
  MessageSquareText,
  Palette,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CERTIFICATES } from '../../data/certificates';
import { PROFILE, SKILL_ITEMS, TOOL_ITEMS } from '../../data/profile';
import { PROJECTS } from '../../data/projects';
import { formatEditorialNoteDate } from '../../lib/notesValidation';
import { formatEditorialVisitCount } from '../../lib/telemetry';
import type { AdminVisitorNote } from '../../../app/api/admin/notes/route';
import ThemeToggle from '../ThemeToggle';

export interface AdminConfigDiagnostics {
  readonly adminAuthConfigured: boolean;
  readonly supabaseConfigured: boolean;
  readonly supabaseKeyKind: 'service_role' | 'anon' | 'unknown';
  readonly authClientReady: boolean;
  readonly notesCountLoaded: boolean;
}

export interface AdminConsoleProps {
  readonly adminEmail: string;
  readonly initialVisits: number | null;
  readonly initialNotes: readonly AdminVisitorNote[];
  readonly diagnostics: AdminConfigDiagnostics;
}

type AdminTabId =
  | 'overview'
  | 'bio'
  | 'projects'
  | 'design'
  | 'certificates'
  | 'notes';

type NotesFilter = 'all' | 'visible' | 'hidden';

const NAV_ITEMS: readonly {
  readonly id: AdminTabId;
  readonly label: string;
  readonly badge?: string;
}[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'notes', label: 'Notes Moderation', badge: 'LIVE' },
  { id: 'bio', label: 'Bio & Avatar', badge: 'P2' },
  { id: 'projects', label: 'Projects', badge: 'P2' },
  { id: 'design', label: 'Design & Editorial', badge: 'P2' },
  { id: 'certificates', label: 'Certificates', badge: 'P2' },
];

function renderNavIcon(id: AdminTabId) {
  switch (id) {
    case 'overview':
      return <LayoutDashboard className="h-4 w-4 shrink-0" strokeWidth={1.6} />;
    case 'bio':
      return <UserRound className="h-4 w-4 shrink-0" strokeWidth={1.6} />;
    case 'projects':
      return <FolderKanban className="h-4 w-4 shrink-0" strokeWidth={1.6} />;
    case 'design':
      return <Palette className="h-4 w-4 shrink-0" strokeWidth={1.6} />;
    case 'certificates':
      return <Award className="h-4 w-4 shrink-0" strokeWidth={1.6} />;
    case 'notes':
      return (
        <MessageSquareText className="h-4 w-4 shrink-0" strokeWidth={1.6} />
      );
  }
}

export default function AdminConsole({
  adminEmail,
  initialVisits,
  initialNotes,
  diagnostics,
}: AdminConsoleProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTabId>('overview');
  const [notes, setNotes] = useState<AdminVisitorNote[]>(() => [
    ...initialNotes,
  ]);
  const [notesFilter, setNotesFilter] = useState<NotesFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshingNotes, setRefreshingNotes] = useState(false);
  const [busyNoteId, setBusyNoteId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  // Set console document title only after server-verified authentication mounts
  useEffect(() => {
    document.title = 'AV // Admin Console';
  }, []);

  const noteCounts = useMemo(() => {
    const visible = notes.filter((n) => n.is_visible).length;
    return {
      total: notes.length,
      visible,
      hidden: notes.length - visible,
    };
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((note) => {
      if (notesFilter === 'visible' && !note.is_visible) return false;
      if (notesFilter === 'hidden' && note.is_visible) return false;
      if (!q) return true;
      return (
        note.author_name.toLowerCase().includes(q) ||
        note.author_role.toLowerCase().includes(q) ||
        note.message.toLowerCase().includes(q)
      );
    });
  }, [notes, notesFilter, searchQuery]);

  const featuredAndLabProjects = useMemo(
    () => PROJECTS.filter((p) => p.tier === 'major' || p.tier === 'hobbyist'),
    [],
  );

  const designProjects = useMemo(
    () => PROJECTS.filter((p) => p.tier === 'design'),
    [],
  );

  const handleSignOut = useCallback(async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await fetch('/api/admin/auth/logout', { method: 'POST' });
    } catch {
      // Redirect regardless so the session UI clears cleanly
    } finally {
      router.push('/');
      router.refresh();
    }
  }, [router, signingOut]);

  const handleRefreshNotes = useCallback(async () => {
    if (refreshingNotes) return;
    setRefreshingNotes(true);
    setErrorNotice(null);
    setStatusNotice(null);
    try {
      const res = await fetch('/api/admin/notes', {
        method: 'GET',
        cache: 'no-store',
      });
      if (res.status === 401) {
        router.push('/');
        router.refresh();
        return;
      }
      const data = (await res.json()) as {
        notes?: AdminVisitorNote[];
        error?: string;
      };
      if (!res.ok) {
        setErrorNotice(data.error ?? 'Failed to refresh notes.');
        return;
      }
      setNotes(data.notes ?? []);
      setStatusNotice('Notes synced with Supabase.');
    } catch {
      setErrorNotice('Network error while refreshing notes.');
    } finally {
      setRefreshingNotes(false);
    }
  }, [refreshingNotes, router]);

  const handleToggleNoteVisibility = useCallback(
    async (note: AdminVisitorNote) => {
      if (busyNoteId) return;
      setBusyNoteId(note.id);
      setErrorNotice(null);
      setStatusNotice(null);
      setConfirmDeleteId(null);

      try {
        const res = await fetch('/api/admin/notes', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: note.id,
            is_visible: !note.is_visible,
          }),
        });

        if (res.status === 401) {
          router.push('/');
          router.refresh();
          return;
        }

        const data = (await res.json().catch(() => ({}))) as {
          note?: AdminVisitorNote;
          error?: string;
        };
        if (!res.ok || !data.note) {
          setErrorNotice(data.error ?? 'Could not update note visibility.');
          return;
        }

        const updated = data.note;
        setNotes((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item)),
        );
        setStatusNotice(
          updated.is_visible
            ? `Restored note from ${updated.author_name} to public pinboard.`
            : `Hidden note from ${updated.author_name} from public pinboard.`,
        );
      } catch {
        setErrorNotice('Network error while updating note visibility.');
      } finally {
        setBusyNoteId(null);
      }
    },
    [busyNoteId, router],
  );

  const handleDeleteNote = useCallback(
    async (note: AdminVisitorNote) => {
      if (busyNoteId) return;
      setBusyNoteId(note.id);
      setErrorNotice(null);
      setStatusNotice(null);

      try {
        const res = await fetch('/api/admin/notes', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: note.id }),
        });

        if (res.status === 401) {
          router.push('/');
          router.refresh();
          return;
        }

        const data = (await res.json().catch(() => ({}))) as {
          deleted?: boolean;
          error?: string;
        };
        if (!res.ok || !data.deleted) {
          setErrorNotice(data.error ?? 'Could not delete note.');
          return;
        }

        setNotes((prev) => prev.filter((item) => item.id !== note.id));
        setConfirmDeleteId(null);
        setStatusNotice(`Permanently deleted note from ${note.author_name}.`);
      } catch {
        setErrorNotice('Network error while deleting note.');
      } finally {
        setBusyNoteId(null);
      }
    },
    [busyNoteId, router],
  );

  const configRows = [
    {
      label: 'Admin 2FA Credentials (ADMIN_EMAIL + ADMIN_SESSION_SECRET)',
      ok: diagnostics.adminAuthConfigured,
      detail: diagnostics.adminAuthConfigured ? 'Configured' : 'Missing',
    },
    {
      label: 'Supabase Project Connection (SUPABASE_URL + API Key)',
      ok: diagnostics.supabaseConfigured,
      detail: diagnostics.supabaseConfigured ? 'Connected' : 'Unconfigured',
    },
    {
      label: 'Server Database Key Privilege',
      ok: diagnostics.supabaseKeyKind === 'service_role',
      detail:
        diagnostics.supabaseKeyKind === 'service_role'
          ? 'service_role / sb_secret'
          : diagnostics.supabaseKeyKind === 'anon'
            ? 'anon / publishable (RLS restricted)'
            : 'unknown',
    },
    {
      label: 'Isolated Supabase Auth Client (Password + Email OTP)',
      ok: diagnostics.authClientReady,
      detail: diagnostics.authClientReady ? 'Ready' : 'Unavailable',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F6F5F2] text-[#09090B] dark:bg-[#0F0F11] dark:text-[#FAFAFA]">
      {/* Top Studio Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E4E4E7] bg-[#F6F5F2]/95 dark:border-[#27272A] dark:bg-[#0F0F11]/95">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex items-center gap-2 font-mono text-xs font-medium tracking-[0.12em] uppercase text-[#09090B] dark:text-[#FAFAFA]">
              <span
                aria-hidden="true"
                className="inline-block h-2 w-2 rounded-full bg-[#09090B] dark:bg-[#FAFAFA]"
              />
              <span>AV // ADMIN CONSOLE</span>
            </span>

            <span className="hidden h-4 w-px bg-[#D4D4D8] dark:bg-[#27272A] sm:inline-block" />

            <span className="hidden truncate font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA] sm:inline">
              {adminEmail}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />

            <Link
              href="/"
              className="inline-flex h-8 items-center gap-1.5 border border-[#D4D4D8] bg-white px-2.5 font-mono text-[11px] text-[#18181B] transition-colors hover:border-[#09090B] dark:border-[#27272A] dark:bg-[#141417] dark:text-[#E4E4E7] dark:hover:border-[#FAFAFA]"
            >
              <span className="hidden sm:inline">View Portfolio</span>
              <span className="sm:hidden">Site</span>
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.6} />
            </Link>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-[#09090B] bg-[#09090B] px-2.5 font-mono text-[11px] font-medium text-white transition-colors hover:bg-[#27272A] disabled:opacity-60 dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
            >
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>{signingOut ? 'Exiting...' : 'Sign Out'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="mx-auto grid max-w-7xl grid-cols-1 lg:grid-cols-[240px_1fr]">
        {/* Left Navigation Rail (Desktop) / Horizontal Tab Bar (Mobile) */}
        <aside className="border-b border-[#E4E4E7] bg-[#F6F5F2] dark:border-[#27272A] dark:bg-[#0F0F11] lg:min-h-[calc(100vh-3.5rem)] lg:border-r lg:border-b-0">
          <div className="hidden border-b border-[#E4E4E7] px-5 py-4 dark:border-[#27272A] lg:block">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
              PASS 01 // CONSOLE SHELL
            </p>
            <p className="mt-1 font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
              2FA Verified · Zero-3D Mode
            </p>
          </div>

          <nav
            aria-label="Admin console sections"
            className="flex gap-1 overflow-x-auto px-3 py-2.5 lg:flex-col lg:gap-1 lg:p-3"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex shrink-0 cursor-pointer items-center justify-between gap-2.5 border px-3 py-2 text-left font-mono text-xs transition-colors lg:w-full ${
                    isActive
                      ? 'border-[#09090B] bg-[#09090B] text-white dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B]'
                      : 'border-transparent text-[#52525B] hover:border-[#D4D4D8] hover:bg-white hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:border-[#27272A] dark:hover:bg-[#141417] dark:hover:text-[#FAFAFA]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {renderNavIcon(item.id)}
                    <span>{item.label}</span>
                  </span>
                  {item.badge ? (
                    <span
                      className={`border px-1.5 py-0.5 text-[9.5px] uppercase tracking-[0.1em] ${
                        isActive
                          ? 'border-white/30 text-white/90 dark:border-[#09090B]/30 dark:text-[#09090B]/85'
                          : 'border-[#D4D4D8] text-[#71717A] dark:border-[#27272A] dark:text-[#71717A]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Active Panel Content */}
        <main className="min-w-0 p-5 sm:p-8">
          {activeTab === 'overview' ? (
            <div className="space-y-8">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E4E4E7] pb-5 dark:border-[#27272A]">
                <div>
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
                    00 // STUDIO TELEMETRY &amp; STATUS
                  </p>
                  <h1 className="mt-1.5 font-serif text-3xl font-normal tracking-tight text-[#09090B] dark:text-[#FAFAFA]">
                    Console Overview
                  </h1>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('notes')}
                  className="inline-flex h-9 cursor-pointer items-center gap-2 border border-[#09090B] bg-[#09090B] px-3.5 font-mono text-xs font-medium text-white transition-colors hover:bg-[#27272A] dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
                >
                  <MessageSquareText className="h-3.5 w-3.5" strokeWidth={1.7} />
                  <span>Moderate Notes ({noteCounts.total})</span>
                </button>
              </div>

              {/* KPI Grid */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="border border-[#E4E4E7] bg-white p-5 dark:border-[#27272A] dark:bg-[#141417]">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
                    Live Visit Counter
                  </p>
                  <p className="mt-3 font-mono text-3xl font-medium tabular-nums text-[#09090B] dark:text-[#FAFAFA]">
                    {initialVisits !== null
                      ? formatEditorialVisitCount(initialVisits)
                      : '—'}
                  </p>
                  <p className="mt-2 font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                    {initialVisits !== null
                      ? 'Supabase site_metrics'
                      : 'Metrics offline / unconfigured'}
                  </p>
                </div>

                <div className="border border-[#E4E4E7] bg-white p-5 dark:border-[#27272A] dark:bg-[#141417]">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
                    Workbench Notes
                  </p>
                  <p className="mt-3 font-mono text-3xl font-medium tabular-nums text-[#09090B] dark:text-[#FAFAFA]">
                    {noteCounts.total}
                  </p>
                  <p className="mt-2 font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                    {noteCounts.visible} visible · {noteCounts.hidden} hidden
                  </p>
                </div>

                <div className="border border-[#E4E4E7] bg-white p-5 dark:border-[#27272A] dark:bg-[#141417]">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
                    Portfolio Catalog
                  </p>
                  <p className="mt-3 font-mono text-3xl font-medium tabular-nums text-[#09090B] dark:text-[#FAFAFA]">
                    {PROJECTS.length}
                  </p>
                  <p className="mt-2 font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                    {featuredAndLabProjects.length} monitor ·{' '}
                    {designProjects.length} editorial
                  </p>
                </div>

                <div className="border border-[#E4E4E7] bg-white p-5 dark:border-[#27272A] dark:bg-[#141417]">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
                    E-Certificates
                  </p>
                  <p className="mt-3 font-mono text-3xl font-medium tabular-nums text-[#09090B] dark:text-[#FAFAFA]">
                    {CERTIFICATES.length}
                  </p>
                  <p className="mt-2 font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                    {SKILL_ITEMS.length} skills · {TOOL_ITEMS.length} tools
                  </p>
                </div>
              </div>

              {/* System Configuration Ledger */}
              <section className="border border-[#E4E4E7] bg-white dark:border-[#27272A] dark:bg-[#141417]">
                <div className="flex items-center justify-between border-b border-[#E4E4E7] px-5 py-3.5 dark:border-[#27272A]">
                  <div className="flex items-center gap-2">
                    <ShieldCheck
                      className="h-4 w-4 text-[#52525B] dark:text-[#A1A1AA]"
                      strokeWidth={1.6}
                    />
                    <h2 className="font-mono text-xs uppercase tracking-[0.12em] text-[#09090B] dark:text-[#FAFAFA]">
                      System Config Check
                    </h2>
                  </div>
                  <span className="font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA]">
                    Zero secrets exposed
                  </span>
                </div>

                <ul className="divide-y divide-[#E4E4E7] dark:divide-[#27272A]">
                  {configRows.map((row) => (
                    <li
                      key={row.label}
                      className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5"
                    >
                      <span className="text-xs text-[#18181B] dark:text-[#E4E4E7]">
                        {row.label}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                        {row.ok ? (
                          <Check className="h-3.5 w-3.5 text-[#09090B] dark:text-[#FAFAFA]" strokeWidth={2} />
                        ) : (
                          <X className="h-3.5 w-3.5 text-[#71717A]" strokeWidth={2} />
                        )}
                        <span>{row.detail}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          ) : activeTab === 'notes' ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E4E4E7] pb-5 dark:border-[#27272A]">
                <div>
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
                    01 // LIVE SUPABASE MODERATION
                  </p>
                  <h1 className="mt-1.5 font-serif text-3xl font-normal tracking-tight text-[#09090B] dark:text-[#FAFAFA]">
                    Notes Moderation
                  </h1>
                  <p className="mt-1 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                    Inspect all visitor notes, toggle pinboard visibility, or
                    permanently delete spam/test entries.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleRefreshNotes}
                  disabled={refreshingNotes}
                  className="inline-flex h-9 cursor-pointer items-center gap-2 border border-[#D4D4D8] bg-white px-3.5 font-mono text-xs text-[#18181B] transition-colors hover:border-[#09090B] disabled:opacity-60 dark:border-[#27272A] dark:bg-[#141417] dark:text-[#FAFAFA] dark:hover:border-[#FAFAFA]"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${refreshingNotes ? 'animate-spin' : ''}`}
                    strokeWidth={1.6}
                  />
                  <span>{refreshingNotes ? 'Syncing...' : 'Refresh'}</span>
                </button>
              </div>

              {/* Filter & Search Bar */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="inline-flex border border-[#D4D4D8] bg-white p-0.5 dark:border-[#27272A] dark:bg-[#141417]">
                  {(
                    [
                      { id: 'all', label: `All (${noteCounts.total})` },
                      { id: 'visible', label: `Visible (${noteCounts.visible})` },
                      { id: 'hidden', label: `Hidden (${noteCounts.hidden})` },
                    ] as const
                  ).map((filterItem) => (
                    <button
                      key={filterItem.id}
                      type="button"
                      onClick={() => setNotesFilter(filterItem.id)}
                      className={`cursor-pointer px-3 py-1.5 font-mono text-[11px] tabular-nums transition-colors ${
                        notesFilter === filterItem.id
                          ? 'bg-[#09090B] text-white dark:bg-[#FAFAFA] dark:text-[#09090B]'
                          : 'text-[#52525B] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#FAFAFA]'
                      }`}
                    >
                      {filterItem.label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:max-w-xs">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]"
                    strokeWidth={1.6}
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter by author, role, or note..."
                    className="h-9 w-full border border-[#D4D4D8] bg-white pr-3 pl-9 font-mono text-xs text-[#09090B] placeholder:text-[#A1A1AA] focus:border-[#09090B] focus:outline-none dark:border-[#27272A] dark:bg-[#141417] dark:text-[#FAFAFA] dark:placeholder:text-[#52525B] dark:focus:border-[#FAFAFA]"
                  />
                </div>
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

              {!diagnostics.supabaseConfigured ? (
                <div className="border border-[#E4E4E7] bg-white p-8 text-center dark:border-[#27272A] dark:bg-[#141417]">
                  <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#71717A] dark:text-[#A1A1AA]">
                    Supabase is not configured in this environment.
                  </p>
                </div>
              ) : filteredNotes.length === 0 ? (
                <div className="border border-[#E4E4E7] bg-white p-8 text-center dark:border-[#27272A] dark:bg-[#141417]">
                  <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#71717A] dark:text-[#A1A1AA]">
                    No visitor notes match this filter.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#E4E4E7] border border-[#E4E4E7] bg-white dark:divide-[#27272A] dark:border-[#27272A] dark:bg-[#141417]">
                  {filteredNotes.map((note) => {
                    const isBusy = busyNoteId === note.id;
                    const isConfirmingDelete = confirmDeleteId === note.id;
                    return (
                      <article
                        key={note.id}
                        className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between"
                      >
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] ${
                                note.is_visible
                                  ? 'border-[#09090B] bg-[#09090B] text-white dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B]'
                                  : 'border-[#D4D4D8] bg-transparent text-[#71717A] dark:border-[#3F3F46] dark:text-[#A1A1AA]'
                              }`}
                            >
                              {note.is_visible ? 'Visible' : 'Hidden'}
                            </span>

                            <span className="font-medium text-sm text-[#09090B] dark:text-[#FAFAFA]">
                              {note.author_name}
                            </span>

                            <span className="border border-[#E4E4E7] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-[#52525B] dark:border-[#27272A] dark:text-[#A1A1AA]">
                              {note.author_role}
                            </span>

                            <span className="font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#71717A]">
                              {formatEditorialNoteDate(note.created_at)}
                            </span>
                          </div>

                          <p className="text-sm leading-relaxed whitespace-pre-wrap text-[#18181B] dark:text-[#E4E4E7]">
                            {note.message}
                          </p>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleNoteVisibility(note)}
                            disabled={isBusy}
                            className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-[#D4D4D8] bg-transparent px-2.5 font-mono text-[11px] text-[#18181B] transition-colors hover:border-[#09090B] disabled:opacity-50 dark:border-[#27272A] dark:text-[#E4E4E7] dark:hover:border-[#FAFAFA]"
                          >
                            {isBusy ? (
                              <Loader2
                                className="h-3.5 w-3.5 animate-spin"
                                strokeWidth={1.6}
                              />
                            ) : note.is_visible ? (
                              <EyeOff className="h-3.5 w-3.5" strokeWidth={1.6} />
                            ) : (
                              <Eye className="h-3.5 w-3.5" strokeWidth={1.6} />
                            )}
                            <span>{note.is_visible ? 'Hide' : 'Show'}</span>
                          </button>

                          {isConfirmingDelete ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDeleteNote(note)}
                                disabled={isBusy}
                                className="inline-flex h-8 cursor-pointer items-center gap-1 border border-[#09090B] bg-[#09090B] px-2.5 font-mono text-[11px] font-medium text-white transition-colors hover:bg-[#27272A] disabled:opacity-50 dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
                              >
                                <Trash2 className="h-3 w-3" strokeWidth={1.7} />
                                <span>Confirm Delete</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                disabled={isBusy}
                                className="inline-flex h-8 cursor-pointer items-center border border-[#D4D4D8] px-2 font-mono text-[11px] text-[#52525B] hover:border-[#09090B] hover:text-[#09090B] dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-[#FAFAFA] dark:hover:text-[#FAFAFA]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(note.id)}
                              disabled={isBusy}
                              className="inline-flex h-8 cursor-pointer items-center gap-1.5 border border-[#D4D4D8] bg-transparent px-2.5 font-mono text-[11px] text-[#52525B] transition-colors hover:border-[#09090B] hover:text-[#09090B] disabled:opacity-50 dark:border-[#27272A] dark:text-[#A1A1AA] dark:hover:border-[#FAFAFA] dark:hover:text-[#FAFAFA]"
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
            </div>
          ) : activeTab === 'bio' ? (
            <PlaceholderSection
              eyebrow="PASS 02 // QUEUED EDITOR"
              title="Bio & Avatar"
              description="Live Supabase profile editing, avatar upload, and stack management will activate in Pass 2. Current static source snapshot:"
            >
              <div className="space-y-4 border border-[#E4E4E7] bg-white p-5 dark:border-[#27272A] dark:bg-[#141417]">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A]">
                    Full Name &amp; Role
                  </p>
                  <p className="mt-1 font-medium text-sm text-[#09090B] dark:text-[#FAFAFA]">
                    {PROFILE.fullName}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-[#52525B] dark:text-[#A1A1AA]">
                    {PROFILE.role}
                  </p>
                </div>
                <div className="border-t border-[#E4E4E7] pt-4 dark:border-[#27272A]">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A]">
                    Current Bio Copy
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                    {PROFILE.bio}
                  </p>
                </div>
              </div>
            </PlaceholderSection>
          ) : activeTab === 'projects' ? (
            <PlaceholderSection
              eyebrow="PASS 02 // QUEUED EDITOR"
              title="Projects"
              description="Full CRUD management for Studio Monitor flagship and hobbyist channels will activate in Pass 2. Active entries:"
            >
              <div className="divide-y divide-[#E4E4E7] border border-[#E4E4E7] bg-white dark:divide-[#27272A] dark:border-[#27272A] dark:bg-[#141417]">
                {featuredAndLabProjects.map((project, idx) => (
                  <div
                    key={project.slug}
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5"
                  >
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A]">
                        CH 0{idx + 1} · {project.tier}
                      </p>
                      <p className="mt-0.5 text-sm font-medium text-[#09090B] dark:text-[#FAFAFA]">
                        {project.title}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                      {project.liveStatusLabel ?? project.slug}
                    </span>
                  </div>
                ))}
              </div>
            </PlaceholderSection>
          ) : activeTab === 'design' ? (
            <PlaceholderSection
              eyebrow="PASS 02 // QUEUED EDITOR"
              title="Design & Editorial"
              description="Archival Light-Table gallery items and contact-sheet metadata editing will activate in Pass 2. Active frames:"
            >
              <div className="divide-y divide-[#E4E4E7] border border-[#E4E4E7] bg-white dark:divide-[#27272A] dark:border-[#27272A] dark:bg-[#141417]">
                {designProjects.map((project, idx) => (
                  <div
                    key={project.slug}
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5"
                  >
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A]">
                        FRAME 0{idx + 1}A · {project.designCategory ?? 'editorial'}
                      </p>
                      <p className="mt-0.5 text-sm font-medium text-[#09090B] dark:text-[#FAFAFA]">
                        {project.title}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                      {project.liveStatusLabel ?? project.slug}
                    </span>
                  </div>
                ))}
              </div>
            </PlaceholderSection>
          ) : (
            <PlaceholderSection
              eyebrow="PASS 02 // QUEUED EDITOR"
              title="Certificates"
              description="E-Certificate PDF/preview uploads and issuer records will activate in Pass 2. Current archived certificates:"
            >
              <div className="divide-y divide-[#E4E4E7] border border-[#E4E4E7] bg-white dark:divide-[#27272A] dark:border-[#27272A] dark:bg-[#141417]">
                {CERTIFICATES.map((cert) => (
                  <div
                    key={cert.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5"
                  >
                    <div className="flex items-start gap-3">
                      <FileText
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#71717A]"
                        strokeWidth={1.6}
                      />
                      <div>
                        <p className="text-sm font-medium text-[#09090B] dark:text-[#FAFAFA]">
                          {cert.shortTitle}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                          {cert.issuer} · {cert.dateIssued}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-[10.5px] text-[#71717A]">
                      #{cert.index}
                    </span>
                  </div>
                ))}
              </div>
            </PlaceholderSection>
          )}
        </main>
      </div>
    </div>
  );
}

function PlaceholderSection({
  eyebrow,
  title,
  description,
  children,
}: {
  readonly eyebrow: string;
  readonly title: string;
  readonly description: string;
  readonly children: React.ReactNode;
}) {
  return (
    <div className="space-y-6">
      <div className="border-b border-[#E4E4E7] pb-5 dark:border-[#27272A]">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
          {eyebrow}
        </p>
        <h1 className="mt-1.5 font-serif text-3xl font-normal tracking-tight text-[#09090B] dark:text-[#FAFAFA]">
          {title}
        </h1>
        <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[#71717A] dark:text-[#A1A1AA]">
          {description}
        </p>
      </div>
      {children}
    </div>
  );
}
