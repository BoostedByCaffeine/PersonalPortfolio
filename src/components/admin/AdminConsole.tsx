'use client';

import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Bot,
  Check,
  Clock,
  Database,
  Disc3,
  Eye,
  EyeOff,
  FolderKanban,
  LayoutDashboard,
  LayoutPanelTop,
  Loader2,
  LogOut,
  MessageSquareText,
  Palette,
  Printer,
  RefreshCw,
  Reply,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserRound,
  Wrench,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AdminCmsSnapshot,
  CmsCertificateRecord,
  CmsProfileData,
  CmsProjectRecord,
  CurrentWorkItem,
} from '../../lib/cmsTypes';
import { formatEditorialNoteDate } from '../../lib/notesValidation';
import {
  getDesignEditorialLayoutMeta,
  getSelectedWorkLayoutMeta,
} from '../../lib/showcaseLayout';
import { formatEditorialVisitCount } from '../../lib/telemetry';
import { useSafeReducedMotion } from '../../lib/useSafeReducedMotion';
import type { AdminVisitorNote } from '../../../app/api/admin/notes/route';
import ThemeToggle from '../ThemeToggle';
import {
  ADMIN_PRIMARY_BTN_CLASS,
  ADMIN_SECONDARY_BTN_CLASS,
  ADMIN_SPRING,
  AdminAnimatedNotice,
  AdminElevatedCard,
  AdminSegmentedControl,
  AdminSyncProgressBar,
  AdminTabStage,
} from './AdminMotionPrimitives';
import AiAutomationEditor from './AiAutomationEditor';
import BioAvatarEditor from './BioAvatarEditor';
import CertificatesEditor from './CertificatesEditor';
import CompanionStudioEditor from './CompanionStudioEditor';
import CurrentWorkEditor from './CurrentWorkEditor';
import ProjectsEditorialEditor from './ProjectsEditorialEditor';
import NotePrinterStudioEditor from './NotePrinterStudioEditor';
import ShowcaseStudioEditor from './ShowcaseStudioEditor';
import SiteControlsEditor from './SiteControlsEditor';
import ThemeParticlesEditor from './ThemeParticlesEditor';
import WorkbenchGamesEditor from './WorkbenchGamesEditor';

export interface AdminConfigDiagnostics {
  readonly adminAuthConfigured: boolean;
  readonly supabaseConfigured: boolean;
  readonly supabaseKeyKind: 'service_role' | 'anon' | 'unknown';
  readonly authClientReady: boolean;
  readonly notesCountLoaded: boolean;
  readonly cmsTablesReady: boolean;
}

export interface AdminConsoleProps {
  readonly adminEmail: string;
  readonly initialVisits: number | null;
  readonly initialNotes: readonly AdminVisitorNote[];
  readonly initialCms: AdminCmsSnapshot;
  readonly diagnostics: AdminConfigDiagnostics;
}

type AdminTabId =
  | 'overview'
  | 'showcase'
  | 'workbench'
  | 'theme'
  | 'companion'
  | 'ai-jobs'
  | 'site-controls'
  | 'note-printer'
  | 'notes'
  | 'bio'
  | 'projects'
  | 'current-work'
  | 'certificates';

type NotesFilter = 'all' | 'visible' | 'hidden';

const NAV_ITEMS: readonly {
  readonly id: AdminTabId;
  readonly index: string;
  readonly label: string;
  readonly badge?: string;
}[] = [
  { id: 'overview', index: '00', label: 'Overview' },
  { id: 'showcase', index: '01', label: 'Showcase Studio' },
  { id: 'workbench', index: '02', label: 'CRT & Games', badge: '13' },
  { id: 'theme', index: '03', label: 'Theme & Particles', badge: 'NEW' },
  { id: 'companion', index: '04', label: '3D AI Companion', badge: 'AI' },
  { id: 'ai-jobs', index: '05', label: 'AI Jobs & Cron', badge: 'CRON' },
  { id: 'site-controls', index: '06', label: 'Site Controls' },
  { id: 'note-printer', index: '07', label: 'Note Printer Studio', badge: '3D' },
  { id: 'notes', index: '08', label: 'Notes Moderation', badge: 'LIVE' },
  { id: 'bio', index: '09', label: 'Bio & Avatar', badge: 'LIVE' },
  { id: 'projects', index: '10', label: 'Projects & Editorial', badge: 'LIVE' },
  { id: 'current-work', index: '11', label: 'Current Work', badge: 'WIP' },
  { id: 'certificates', index: '12', label: 'Certificates', badge: 'LIVE' },
];

function renderNavIcon(id: AdminTabId) {
  switch (id) {
    case 'overview':
      return <LayoutDashboard className="h-4 w-4 shrink-0" strokeWidth={1.6} />;
    case 'showcase':
      return <LayoutPanelTop className="h-4 w-4 shrink-0" strokeWidth={1.6} />;
    case 'workbench':
      return <Disc3 className="h-4 w-4 shrink-0" strokeWidth={1.6} />;
    case 'theme':
      return <Palette className="h-4 w-4 shrink-0" strokeWidth={1.6} />;
    case 'companion':
      return <Bot className="h-4 w-4 shrink-0" strokeWidth={1.6} />;
    case 'ai-jobs':
      return <Clock className="h-4 w-4 shrink-0" strokeWidth={1.6} />;
    case 'site-controls':
      return <SlidersHorizontal className="h-4 w-4 shrink-0" strokeWidth={1.6} />;
    case 'note-printer':
      return <Printer className="h-4 w-4 shrink-0" strokeWidth={1.6} />;
    case 'bio':
      return <UserRound className="h-4 w-4 shrink-0" strokeWidth={1.6} />;
    case 'projects':
      return <FolderKanban className="h-4 w-4 shrink-0" strokeWidth={1.6} />;
    case 'current-work':
      return <Wrench className="h-4 w-4 shrink-0" strokeWidth={1.6} />;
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
  initialCms,
  diagnostics,
}: AdminConsoleProps) {
  const router = useRouter();
  const prefersReducedMotion = useSafeReducedMotion();
  const [activeTab, setActiveTab] = useState<AdminTabId>('overview');
  const [cms, setCms] = useState<AdminCmsSnapshot>(() => initialCms);
  const [seeding, setSeeding] = useState(false);
  const [seedNotice, setSeedNotice] = useState<string | null>(null);
  const [seedError, setSeedError] = useState<string | null>(null);
  const [notes, setNotes] = useState<AdminVisitorNote[]>(() => [
    ...initialNotes,
  ]);
  const [notesFilter, setNotesFilter] = useState<NotesFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshingNotes, setRefreshingNotes] = useState(false);
  const [busyNoteId, setBusyNoteId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [replyingNoteId, setReplyingNoteId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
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

  const cmsCatalogStats = useMemo(() => {
    const clientCount = cms.projects.filter((p) => p.section === 'client').length;
    const hobbyistCount = cms.projects.filter((p) => p.section === 'hobbyist').length;
    const editorialCount = cms.projects.filter((p) => p.section === 'editorial').length;
    const visibleProjects = cms.projects.filter((p) => p.is_visible).length;
    const totalProjects = cms.projects.length;
    const totalCerts = cms.certificates.length;
    const visibleCerts = cms.certificates.filter((c) => c.is_visible).length;

    return {
      projectsSynced: cms.missingCounts.projects === 0,
      certsSynced: cms.missingCounts.certificates === 0,
      totalProjects,
      visibleProjects,
      monitorCount: clientCount + hobbyistCount,
      editorialCount,
      totalCerts,
      visibleCerts,
    };
  }, [
    cms.certificates,
    cms.missingCounts.certificates,
    cms.missingCounts.projects,
    cms.projects,
  ]);

  const handleAuthExpired = useCallback(() => {
    router.push('/');
    router.refresh();
  }, [router]);

  const handleProfileSaved = useCallback((updatedProfile: CmsProfileData) => {
    setCms((prev) => {
      const nextMissing = {
        ...prev.missingCounts,
        profile: 0,
      };
      return {
        ...prev,
        profile: updatedProfile,
        profileExistsInDb: true,
        cmsTablesReady: true,
        missingCounts: nextMissing,
        hasMissingSeedData:
          nextMissing.profile > 0 ||
          nextMissing.projects > 0 ||
          nextMissing.certificates > 0,
      };
    });
  }, []);

  const handleProjectsChange = useCallback(
    (nextProjects: CmsProjectRecord[], syncedDefaults = false) => {
      setCms((prev) => {
        const nextMissing = {
          ...prev.missingCounts,
          projects: syncedDefaults ? 0 : prev.missingCounts.projects,
        };
        return {
          ...prev,
          projects: nextProjects,
          cmsTablesReady: true,
          missingCounts: nextMissing,
          hasMissingSeedData:
            nextMissing.profile > 0 ||
            nextMissing.projects > 0 ||
            nextMissing.certificates > 0,
        };
      });
    },
    [],
  );

  const handleCertificatesChange = useCallback(
    (nextCertificates: CmsCertificateRecord[], syncedDefaults = false) => {
      setCms((prev) => {
        const nextMissing = {
          ...prev.missingCounts,
          certificates: syncedDefaults ? 0 : prev.missingCounts.certificates,
        };
        return {
          ...prev,
          certificates: nextCertificates,
          cmsTablesReady: true,
          missingCounts: nextMissing,
          hasMissingSeedData:
            nextMissing.profile > 0 ||
            nextMissing.projects > 0 ||
            nextMissing.certificates > 0,
        };
      });
    },
    [],
  );

  const handleCurrentWorkChange = useCallback(
    (nextItems: CurrentWorkItem[]) => {
      setCms((prev) => ({
        ...prev,
        currentWork: nextItems,
      }));
    },
    [],
  );

  const handleSeedPortfolio = useCallback(async () => {
    if (seeding || !diagnostics.supabaseConfigured) return;
    setSeeding(true);
    setSeedNotice(null);
    setSeedError(null);

    try {
      const res = await fetch('/api/admin/seed', {
        method: 'POST',
      });

      if (res.status === 401) {
        handleAuthExpired();
        return;
      }

      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        inserted?: { profile: number; projects: number; certificates: number };
        snapshot?: AdminCmsSnapshot;
        error?: string;
        hint?: string;
      };

      if (!res.ok || !payload.ok) {
        setSeedError(
          payload.hint
            ? `${payload.error ?? 'Import failed.'} ${payload.hint}`
            : (payload.error ?? 'Import failed.'),
        );
        return;
      }

      if (payload.snapshot) {
        setCms(payload.snapshot);
      }

      const ins = payload.inserted ?? {
        profile: 0,
        projects: 0,
        certificates: 0,
      };
      const totalInserted = ins.profile + ins.projects + ins.certificates;
      setSeedNotice(
        totalInserted > 0
          ? `Imported ${ins.profile} profile, ${ins.projects} projects, and ${ins.certificates} certificates into Supabase (existing edits preserved).`
          : 'All default portfolio records are already present in Supabase.',
      );
    } catch {
      setSeedError('Network error while importing portfolio data.');
    } finally {
      setSeeding(false);
    }
  }, [diagnostics.supabaseConfigured, handleAuthExpired, seeding]);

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

  const handleSaveOwnerReply = useCallback(
    async (note: AdminVisitorNote, replyText: string | null) => {
      if (busyNoteId) return;
      setBusyNoteId(note.id);
      setErrorNotice(null);
      setStatusNotice(null);
      try {
        const res = await fetch('/api/admin/notes', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: note.id,
            owner_reply: replyText,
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
          setErrorNotice(data.error ?? 'Could not save owner reply.');
          return;
        }
        const updated = data.note;
        setNotes((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item)),
        );
        setReplyingNoteId(null);
        setReplyDraft('');
        setStatusNotice(
          updated.owner_reply
            ? `Saved owner reply on ${updated.author_name}'s slip.`
            : `Removed owner reply from ${updated.author_name}'s slip.`,
        );
      } catch {
        setErrorNotice('Network error while saving owner reply.');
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
    {
      label: 'Pass 2 CMS Tables (portfolio_profile, projects, certificates)',
      ok: cms.cmsTablesReady,
      detail: cms.cmsTablesReady
        ? cms.hasMissingSeedData
          ? 'Ready (Unseeded defaults available)'
          : 'Ready & Synced'
        : 'Run supabase/schema.sql',
    },
  ];

  const activeWorkLayoutMeta = getSelectedWorkLayoutMeta(
    cms.profile.showcaseLayout.selectedWorkLayout,
  );
  const activeEditorialLayoutMeta = getDesignEditorialLayoutMeta(
    cms.profile.showcaseLayout.designEditorialLayout,
  );
  const activeNavMeta =
    NAV_ITEMS.find((item) => item.id === activeTab) ?? NAV_ITEMS[0];
  const syncHealthyCount = configRows.filter((r) => r.ok).length;

  return (
    <div className="admin-studio-canvas min-h-screen text-[#09090B] dark:text-[#FAFAFA]">
      {/* Elevated Frosted Top Studio Bar */}
      <header className="admin-glass-surface sticky top-0 z-30 border-b border-zinc-900/10 bg-[#F3F2EE]/80 dark:border-white/10 dark:bg-[#09090C]/80">
        <div className="mx-auto flex h-15 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-zinc-900/12 bg-white/85 px-3 py-1 font-mono text-[11px] font-medium tracking-[0.1em] uppercase text-[#09090B] shadow-2xs dark:border-white/12 dark:bg-[#141418]/90 dark:text-[#FAFAFA]">
              <span
                aria-hidden="true"
                className="inline-block h-1.5 w-1.5 rounded-full bg-[#09090B] animate-pulse motion-reduce:animate-none dark:bg-white"
              />
              <span>AV // STUDIO</span>
            </span>

            <span className="hidden h-4 w-px bg-zinc-900/12 dark:bg-white/12 md:inline-block" />

            <span className="hidden items-center gap-1.5 font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA] md:inline-flex">
              <span className="opacity-60">{activeNavMeta.index}</span>
              <span>/</span>
              <span className="text-[#09090B] dark:text-white">
                {activeNavMeta.label}
              </span>
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-zinc-900/10 bg-white/75 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-[#52525B] dark:border-white/10 dark:bg-[#141418]/80 dark:text-[#A1A1AA] xl:inline-flex">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  diagnostics.supabaseConfigured
                    ? 'bg-[#09090B] dark:bg-white'
                    : 'bg-zinc-400'
                }`}
              />
              <span>
                {diagnostics.supabaseConfigured ? 'DB Synced' : 'Offline Mode'}
              </span>
            </span>

            <span className="hidden max-w-[190px] truncate font-mono text-[10.5px] text-[#71717A] dark:text-[#A1A1AA] lg:inline">
              {adminEmail}
            </span>

            <ThemeToggle />

            <Link href="/" className={ADMIN_SECONDARY_BTN_CLASS}>
              <span className="hidden sm:inline">View Site</span>
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.6} />
            </Link>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className={ADMIN_PRIMARY_BTN_CLASS}
            >
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span className="hidden sm:inline">
                {signingOut ? 'Exiting...' : 'Sign Out'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Elevated Split Workspace */}
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[252px_minmax(0,1fr)] lg:px-8">
        {/* Left Navigation Dock (Desktop) / Elevated Horizontal Rail (Mobile) */}
        <aside className="lg:sticky lg:top-[5.25rem] lg:self-start">
          <div className="admin-elevated-card rounded-2xl border border-zinc-900/10 bg-white/90 p-2.5 dark:border-white/10 dark:bg-[#121216]/90 lg:p-3">
            <div className="hidden border-b border-zinc-900/8 px-2.5 pb-3 pt-1.5 dark:border-white/8 lg:block">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
                OWNER PANEL // V2
              </p>
              <p className="mt-1 font-mono text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                2FA Verified · Zero-3D Mode
              </p>
            </div>

            <nav
              aria-label="Admin console sections"
              className="showcase-scroll-rail flex gap-1 overflow-x-auto lg:mt-2.5 lg:flex-col lg:gap-1"
            >
              {NAV_ITEMS.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`relative inline-flex shrink-0 cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left font-mono text-[11.5px] transition-colors lg:w-full ${
                      isActive
                        ? 'text-white dark:text-[#09090B]'
                        : 'text-[#52525B] hover:bg-zinc-900/[0.04] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:bg-white/[0.06] dark:hover:text-[#FAFAFA]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="admin-sidebar-active-pill"
                        transition={
                          prefersReducedMotion ? { duration: 0 } : ADMIN_SPRING
                        }
                        aria-hidden="true"
                        className="absolute inset-0 rounded-xl bg-[#09090B] shadow-sm dark:bg-[#FAFAFA]"
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-2.5">
                      {renderNavIcon(item.id)}
                      <span>{item.label}</span>
                    </span>
                    {item.badge ? (
                      <span
                        className={`relative z-10 rounded-full border px-1.5 py-0.5 text-[9px] uppercase tracking-[0.08em] ${
                          isActive
                            ? 'border-white/30 text-white/90 dark:border-[#09090B]/30 dark:text-[#09090B]/85'
                            : 'border-zinc-900/12 text-[#71717A] dark:border-white/12 dark:text-[#71717A]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>

            <div className="mt-3 hidden border-t border-zinc-900/8 px-2.5 pt-3 pb-1 dark:border-white/8 lg:block">
              <AdminSyncProgressBar
                label="System Health"
                completed={syncHealthyCount}
                total={configRows.length}
              />
            </div>
          </div>
        </aside>

        {/* Active Panel Content with Fluid AnimatePresence Transitions */}
        <main className="min-w-0 pb-12">
          <AdminTabStage tabKey={activeTab}>
          {activeTab === 'overview' ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-900/10 pb-5 dark:border-white/10">
                <div>
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
                    00 // STUDIO TELEMETRY &amp; STATUS
                  </p>
                  <h1 className="mt-1.5 font-serif text-3xl font-normal tracking-tight text-[#09090B] dark:text-[#FAFAFA]">
                    Console Overview
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('showcase')}
                    className={ADMIN_SECONDARY_BTN_CLASS}
                  >
                    <Sparkles className="h-3.5 w-3.5" strokeWidth={1.7} />
                    <span>Customize Layouts</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('notes')}
                    className={ADMIN_PRIMARY_BTN_CLASS}
                  >
                    <MessageSquareText className="h-3.5 w-3.5" strokeWidth={1.7} />
                    <span>Moderate Notes ({noteCounts.total})</span>
                  </button>
                </div>
              </div>

              {/* Active Showcase Layout Summary Banner */}
              <AdminElevatedCard className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#09090B] dark:text-[#FAFAFA]">
                    <LayoutPanelTop className="h-3.5 w-3.5" strokeWidth={1.7} />
                    <span>Active Showcase Layouts</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <span className="rounded-lg border border-zinc-900/10 bg-[#F4F3EF] px-2.5 py-1 font-mono text-[11px] text-[#18181B] dark:border-white/10 dark:bg-[#0E0E12] dark:text-[#E4E4E7]">
                      02. Selected Work:{' '}
                      <strong>{activeWorkLayoutMeta.shortLabel}</strong>
                    </span>
                    <span className="rounded-lg border border-zinc-900/10 bg-[#F4F3EF] px-2.5 py-1 font-mono text-[11px] text-[#18181B] dark:border-white/10 dark:bg-[#0E0E12] dark:text-[#E4E4E7]">
                      03. Editorial:{' '}
                      <strong>{activeEditorialLayoutMeta.shortLabel}</strong>
                    </span>
                    <span className="rounded-lg border border-zinc-900/10 bg-white px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[#71717A] dark:border-white/10 dark:bg-[#17171C] dark:text-[#A1A1AA]">
                      {cms.profile.showcaseLayout.frameStyle === 'window-chrome'
                        ? 'Window Chrome'
                        : 'Frameless'}{' '}
                      · {cms.profile.showcaseLayout.motionProfile}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('showcase')}
                  className={ADMIN_PRIMARY_BTN_CLASS}
                >
                  <span>Open Showcase Studio</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.7} />
                </button>
              </AdminElevatedCard>

              {/* One-Click Portfolio Data Importer Banner (Insert Missing Only) */}
              {diagnostics.supabaseConfigured && cms.hasMissingSeedData ? (
                <AdminElevatedCard className="flex flex-col gap-4 border-[#09090B]/30 p-5 sm:flex-row sm:items-center sm:justify-between dark:border-white/30">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#09090B] dark:text-[#FAFAFA]">
                      <Database className="h-3.5 w-3.5" strokeWidth={1.7} />
                      <span>One-Click Portfolio Seeder</span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                      Missing default records detected ({cms.missingCounts.profile}{' '}
                      profile, {cms.missingCounts.projects} projects,{' '}
                      {cms.missingCounts.certificates} certificates). Importing
                      inserts missing records only and never overwrites existing
                      edits.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleSeedPortfolio}
                    disabled={seeding}
                    className={ADMIN_PRIMARY_BTN_CLASS}
                  >
                    {seeding ? (
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        strokeWidth={1.7}
                      />
                    ) : (
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.7} />
                    )}
                    <span>
                      {seeding
                        ? 'Importing...'
                        : 'Import Current Portfolio Data'}
                    </span>
                  </button>
                </AdminElevatedCard>
              ) : null}

              <AdminAnimatedNotice
                variant="status"
                message={seedNotice}
                onDismiss={() => setSeedNotice(null)}
              />
              <AdminAnimatedNotice
                variant="error"
                message={seedError}
                onDismiss={() => setSeedError(null)}
              />

              {/* Clickable Elevated KPI Grid */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <AdminElevatedCard delay={0.02} className="p-5">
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
                </AdminElevatedCard>

                <AdminElevatedCard
                  delay={0.05}
                  onClick={() => setActiveTab('notes')}
                  className="p-5"
                >
                  <div className="flex items-center justify-between">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
                      Workbench Notes
                    </p>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#71717A]" strokeWidth={1.6} />
                  </div>
                  <p className="mt-3 font-mono text-3xl font-medium tabular-nums text-[#09090B] dark:text-[#FAFAFA]">
                    {noteCounts.total}
                  </p>
                  <p className="mt-2 font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                    {noteCounts.visible} visible · {noteCounts.hidden} hidden
                  </p>
                </AdminElevatedCard>

                <AdminElevatedCard
                  delay={0.08}
                  onClick={() => setActiveTab('projects')}
                  className="p-5"
                >
                  <div className="flex items-center justify-between">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
                      Portfolio Catalog
                    </p>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#71717A]" strokeWidth={1.6} />
                  </div>
                  <p className="mt-3 font-mono text-3xl font-medium tabular-nums text-[#09090B] dark:text-[#FAFAFA]">
                    {cmsCatalogStats.totalProjects}
                  </p>
                  <p className="mt-2 font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                    {cmsCatalogStats.visibleProjects} visible ·{' '}
                    {cmsCatalogStats.monitorCount} monitor ·{' '}
                    {cmsCatalogStats.editorialCount} editorial
                  </p>
                </AdminElevatedCard>

                <AdminElevatedCard
                  delay={0.11}
                  onClick={() => setActiveTab('certificates')}
                  className="p-5"
                >
                  <div className="flex items-center justify-between">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
                      E-Certificates
                    </p>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#71717A]" strokeWidth={1.6} />
                  </div>
                  <p className="mt-3 font-mono text-3xl font-medium tabular-nums text-[#09090B] dark:text-[#FAFAFA]">
                    {cmsCatalogStats.totalCerts}
                  </p>
                  <p className="mt-2 font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                    {cmsCatalogStats.visibleCerts} visible ·{' '}
                    {cms.profile.skills.length} skills · {cms.profile.tools.length}{' '}
                    tools
                  </p>
                </AdminElevatedCard>
              </div>

              {/* System Configuration Ledger */}
              <AdminElevatedCard delay={0.14} className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-900/10 px-5 py-4 dark:border-white/10">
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
                    {syncHealthyCount}/{configRows.length} checks passing · Zero secrets exposed
                  </span>
                </div>

                <ul className="divide-y divide-zinc-900/8 dark:divide-white/8">
                  {configRows.map((row) => (
                    <li
                      key={row.label}
                      className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 transition-colors hover:bg-zinc-900/[0.015] dark:hover:bg-white/[0.02]"
                    >
                      <span className="text-xs text-[#18181B] dark:text-[#E4E4E7]">
                        {row.label}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-900/10 bg-[#F4F3EF] px-2.5 py-0.5 font-mono text-[10.5px] text-[#52525B] dark:border-white/10 dark:bg-[#0D0D11] dark:text-[#A1A1AA]">
                        {row.ok ? (
                          <Check className="h-3 w-3 text-[#09090B] dark:text-[#FAFAFA]" strokeWidth={2.2} />
                        ) : (
                          <X className="h-3 w-3 text-[#71717A]" strokeWidth={2.2} />
                        )}
                        <span>{row.detail}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </AdminElevatedCard>
            </div>
          ) : activeTab === 'showcase' ? (
            <ShowcaseStudioEditor
              layout={cms.profile.showcaseLayout}
              projects={cms.projects}
              supabaseConfigured={diagnostics.supabaseConfigured}
              onSaved={handleProfileSaved}
              onAuthExpired={handleAuthExpired}
            />
          ) : activeTab === 'notes' ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-900/10 pb-5 dark:border-white/10">
                <div>
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#71717A] dark:text-[#A1A1AA]">
                    02 // LIVE SUPABASE MODERATION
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
                  className={ADMIN_SECONDARY_BTN_CLASS}
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${refreshingNotes ? 'animate-spin' : ''}`}
                    strokeWidth={1.6}
                  />
                  <span>{refreshingNotes ? 'Syncing...' : 'Refresh'}</span>
                </button>
              </div>

              {/* Animated Segmented Filter & Search Bar */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <AdminSegmentedControl
                  ariaLabel="Filter visitor notes"
                  layoutId="admin-notes-filter-pill"
                  options={[
                    { id: 'all', label: `All (${noteCounts.total})` },
                    { id: 'visible', label: `Visible (${noteCounts.visible})` },
                    { id: 'hidden', label: `Hidden (${noteCounts.hidden})` },
                  ]}
                  value={notesFilter}
                  onChange={setNotesFilter}
                />

                <div className="relative w-full sm:max-w-xs">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[#71717A]"
                    strokeWidth={1.6}
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter by author, role, or note..."
                    className="h-9.5 w-full rounded-xl border border-zinc-900/12 bg-white pr-3 pl-9 font-mono text-xs text-[#09090B] placeholder:text-[#A1A1AA] focus:border-[#09090B] focus:outline-none dark:border-white/12 dark:bg-[#131317] dark:text-[#FAFAFA] dark:placeholder:text-[#52525B] dark:focus:border-white"
                  />
                </div>
              </div>

              <AdminAnimatedNotice
                variant="status"
                message={statusNotice}
                onDismiss={() => setStatusNotice(null)}
              />
              <AdminAnimatedNotice
                variant="error"
                message={errorNotice}
                onDismiss={() => setErrorNotice(null)}
              />

              {!diagnostics.supabaseConfigured ? (
                <AdminElevatedCard className="p-8 text-center">
                  <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#71717A] dark:text-[#A1A1AA]">
                    Supabase is not configured in this environment.
                  </p>
                </AdminElevatedCard>
              ) : filteredNotes.length === 0 ? (
                <AdminElevatedCard className="p-8 text-center">
                  <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#71717A] dark:text-[#A1A1AA]">
                    No visitor notes match this filter.
                  </p>
                </AdminElevatedCard>
              ) : (
                <div className="space-y-3">
                  <AnimatePresence initial={false}>
                  {filteredNotes.map((note) => {
                    const isBusy = busyNoteId === note.id;
                    const isConfirmingDelete = confirmDeleteId === note.id;
                    return (
                      <motion.article
                        key={note.id}
                        layout
                        initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.98 }}
                        transition={prefersReducedMotion ? { duration: 0 } : ADMIN_SPRING}
                        className="admin-elevated-card flex flex-col gap-4 rounded-2xl border border-zinc-900/10 bg-white/95 p-5 sm:flex-row sm:items-start sm:justify-between dark:border-white/10 dark:bg-[#131317]/95"
                      >
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-full border px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.1em] ${
                                note.is_visible
                                  ? 'border-[#09090B] bg-[#09090B] text-white dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B]'
                                  : 'border-zinc-900/15 bg-transparent text-[#71717A] dark:border-white/20 dark:text-[#A1A1AA]'
                              }`}
                            >
                              {note.is_visible ? 'Visible' : 'Hidden'}
                            </span>

                            <span className="font-medium text-sm text-[#09090B] dark:text-[#FAFAFA]">
                              {note.author_name}
                            </span>

                            <span className="rounded-md border border-zinc-900/10 bg-[#F4F3EF] px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#52525B] dark:border-white/10 dark:bg-[#0D0D11] dark:text-[#A1A1AA]">
                              {note.author_role}
                            </span>

                            <span className="font-mono text-[11px] tabular-nums text-[#71717A]">
                              {formatEditorialNoteDate(note.created_at)}
                            </span>

                            {note.stamp_id ? (
                              <span className="rounded-md border border-zinc-900/12 bg-white px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#52525B] dark:border-white/12 dark:bg-[#17171C] dark:text-[#A1A1AA]">
                                STAMP: {note.stamp_id}
                              </span>
                            ) : null}
                          </div>

                          <p className="text-sm leading-relaxed whitespace-pre-wrap text-[#18181B] dark:text-[#E4E4E7]">
                            {note.message}
                          </p>

                          {note.owner_reply && replyingNoteId !== note.id ? (
                            <div className="mt-2 rounded-lg border-l-2 border-[#09090B] bg-[#F4F3EF]/80 px-3 py-2 text-xs text-[#18181B] dark:border-white dark:bg-[#19191F] dark:text-[#E4E4E7]">
                              <span className="mr-2 font-mono text-[10px] uppercase tracking-[0.08em] text-[#71717A]">
                                Owner Reply:
                              </span>
                              {note.owner_reply}
                            </div>
                          ) : null}

                          {replyingNoteId === note.id ? (
                            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                              <input
                                type="text"
                                maxLength={220}
                                value={replyDraft}
                                onChange={(e) => setReplyDraft(e.target.value)}
                                placeholder="Write a short owner reply slip (max 220 chars)..."
                                className="h-9 flex-1 rounded-xl border border-zinc-900/15 bg-white px-3 text-xs text-[#09090B] focus:border-[#09090B] focus:outline-none dark:border-white/15 dark:bg-[#0E0E12] dark:text-white dark:focus:border-white"
                              />
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleSaveOwnerReply(note, replyDraft.trim() || null)
                                  }
                                  className={ADMIN_PRIMARY_BTN_CLASS}
                                >
                                  Save
                                </button>
                                {note.owner_reply ? (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleSaveOwnerReply(note, null)}
                                    className={ADMIN_SECONDARY_BTN_CLASS}
                                  >
                                    Clear
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReplyingNoteId(null);
                                    setReplyDraft('');
                                  }}
                                  className={ADMIN_SECONDARY_BTN_CLASS}
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : null}
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setReplyingNoteId(
                                replyingNoteId === note.id ? null : note.id,
                              );
                              setReplyDraft(note.owner_reply ?? '');
                            }}
                            disabled={isBusy}
                            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-900/14 bg-transparent px-3 font-mono text-[11px] text-[#18181B] transition-colors hover:border-[#09090B] disabled:opacity-50 dark:border-white/12 dark:text-[#E4E4E7] dark:hover:border-white"
                          >
                            <Reply className="h-3.5 w-3.5" strokeWidth={1.6} />
                            <span>{note.owner_reply ? 'Edit Reply' : 'Reply'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleNoteVisibility(note)}
                            disabled={isBusy}
                            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-900/14 bg-transparent px-3 font-mono text-[11px] text-[#18181B] transition-colors hover:border-[#09090B] disabled:opacity-50 dark:border-white/12 dark:text-[#E4E4E7] dark:hover:border-white"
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
                                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-[#09090B] bg-[#09090B] px-3 font-mono text-[11px] font-medium text-white transition-colors hover:bg-[#27272A] disabled:opacity-50 dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7]"
                              >
                                <Trash2 className="h-3 w-3" strokeWidth={1.7} />
                                <span>Confirm</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                disabled={isBusy}
                                className="inline-flex h-8 cursor-pointer items-center rounded-xl border border-zinc-900/14 px-2.5 font-mono text-[11px] text-[#52525B] hover:border-[#09090B] hover:text-[#09090B] dark:border-white/12 dark:text-[#A1A1AA] dark:hover:border-white dark:hover:text-white"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(note.id)}
                              disabled={isBusy}
                              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-900/14 bg-transparent px-3 font-mono text-[11px] text-[#52525B] transition-colors hover:border-[#09090B] hover:text-[#09090B] disabled:opacity-50 dark:border-white/12 dark:text-[#A1A1AA] dark:hover:border-white dark:hover:text-white"
                            >
                              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.6} />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </motion.article>
                    );
                  })}
                  </AnimatePresence>
                </div>
              )}
            </div>
          ) : activeTab === 'workbench' ? (
            <WorkbenchGamesEditor
              profile={cms.profile}
              supabaseConfigured={diagnostics.supabaseConfigured}
              onProfileSaved={handleProfileSaved}
              onAuthExpired={handleAuthExpired}
            />
          ) : activeTab === 'theme' ? (
            <ThemeParticlesEditor
              profile={cms.profile}
              supabaseConfigured={diagnostics.supabaseConfigured}
              onProfileSaved={handleProfileSaved}
              onAuthExpired={handleAuthExpired}
            />
          ) : activeTab === 'companion' ? (
            <CompanionStudioEditor
              profile={cms.profile}
              supabaseConfigured={diagnostics.supabaseConfigured}
              onProfileSaved={handleProfileSaved}
              onAuthExpired={handleAuthExpired}
            />
          ) : activeTab === 'ai-jobs' ? (
            <AiAutomationEditor onAuthExpired={handleAuthExpired} />
          ) : activeTab === 'site-controls' ? (
            <SiteControlsEditor
              profile={cms.profile}
              supabaseConfigured={diagnostics.supabaseConfigured}
              onProfileSaved={handleProfileSaved}
              onAuthExpired={handleAuthExpired}
            />
          ) : activeTab === 'note-printer' ? (
            <NotePrinterStudioEditor
              profile={cms.profile}
              supabaseConfigured={diagnostics.supabaseConfigured}
              onProfileSaved={handleProfileSaved}
              onAuthExpired={handleAuthExpired}
            />
          ) : activeTab === 'bio' ? (
            <BioAvatarEditor
              key={cms.profileExistsInDb ? 'profile-live' : 'profile-fallback'}
              profile={cms.profile}
              profileExistsInDb={cms.profileExistsInDb}
              supabaseConfigured={diagnostics.supabaseConfigured}
              onSaved={handleProfileSaved}
              onAuthExpired={handleAuthExpired}
            />
          ) : activeTab === 'projects' ? (
            <ProjectsEditorialEditor
              projects={cms.projects}
              supabaseConfigured={diagnostics.supabaseConfigured}
              missingDefaultCount={cms.missingCounts.projects}
              seedingDefaults={seeding}
              onRestoreDefaults={handleSeedPortfolio}
              onProjectsChange={handleProjectsChange}
              onAuthExpired={handleAuthExpired}
            />
          ) : activeTab === 'current-work' ? (
            <CurrentWorkEditor
              items={cms.currentWork}
              supabaseConfigured={diagnostics.supabaseConfigured}
              onItemsChange={handleCurrentWorkChange}
              onAuthExpired={handleAuthExpired}
            />
          ) : (
            <CertificatesEditor
              certificates={cms.certificates}
              supabaseConfigured={diagnostics.supabaseConfigured}
              missingDefaultCount={cms.missingCounts.certificates}
              seedingDefaults={seeding}
              onRestoreDefaults={handleSeedPortfolio}
              onCertificatesChange={handleCertificatesChange}
              onAuthExpired={handleAuthExpired}
            />
          )}
          </AdminTabStage>
        </main>
      </div>
    </div>
  );
}
