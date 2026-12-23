import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { AdminVisitorNote } from '../api/admin/notes/route';
import AdminConsole, {
  type AdminConfigDiagnostics,
} from '../../src/components/admin/AdminConsole';
import {
  createEphemeralSupabaseAuthClient,
  readAdminAuthConfig,
} from '../../src/lib/adminAuth';
import { getServerAdminSession } from '../../src/lib/adminSessionServer';
import { getAdminCmsSnapshot } from '../../src/lib/cmsData';
import {
  getSupabaseKeyKind,
  getSupabaseServerClient,
  isSupabaseConfigured,
  logSupabaseError,
} from '../../src/lib/supabaseServer';

const isStaticExport =
  process.env.STATIC_EXPORT === 'true' ||
  process.env.GITHUB_PAGES === 'true' ||
  process.env.GITHUB_ACTIONS === 'true';

// Keep generic 404 metadata so unauthenticated responses never leak console existence
export const metadata: Metadata = {
  title: '404 · Page Not Found',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default async function AdminPage() {
  // In GitHub Pages static-export mode, /admin is permanently a 404 without calling cookies()
  if (isStaticExport) {
    notFound();
  }

  const session = await getServerAdminSession();
  if (!session.authenticated) {
    notFound();
  }

  const adminConfig = readAdminAuthConfig();
  const supabase = getSupabaseServerClient();
  const supabaseConfigured = isSupabaseConfigured();
  const supabaseKeyKind = getSupabaseKeyKind();
  const authClientReady = createEphemeralSupabaseAuthClient() !== null;

  let initialVisits: number | null = null;
  let initialNotes: AdminVisitorNote[] = [];
  let notesCountLoaded = false;

  const initialCms = await getAdminCmsSnapshot();

  if (supabase) {
    try {
      const [visitsRes, notesRes] = await Promise.all([
        supabase
          .from('site_metrics')
          .select('count')
          .eq('key', 'portfolio_visits')
          .maybeSingle(),
        supabase
          .from('visitor_notes')
          .select(
            'id, author_name, author_role, message, is_visible, created_at, stamp_id, paper_stock, owner_reply, owner_reply_at',
          )
          .order('created_at', { ascending: false })
          .limit(100),
      ]);

      if (visitsRes.error) {
        logSupabaseError('admin/page', 'Read site_metrics failed', visitsRes.error);
      } else if (visitsRes.data && typeof visitsRes.data.count !== 'undefined') {
        const parsed = Number(visitsRes.data.count);
        initialVisits = Number.isFinite(parsed) ? parsed : null;
      }

      let finalNotesData: unknown = notesRes.data;
      let finalNotesError = notesRes.error;
      if (
        finalNotesError &&
        (finalNotesError.code === '42703' ||
          finalNotesError.code === 'PGRST204' ||
          finalNotesError.message?.toLowerCase().includes('does not exist'))
      ) {
        const legacyNotes = await supabase
          .from('visitor_notes')
          .select('id, author_name, author_role, message, is_visible, created_at')
          .order('created_at', { ascending: false })
          .limit(100);
        finalNotesData = legacyNotes.data;
        finalNotesError = legacyNotes.error;
      }

      if (finalNotesError) {
        logSupabaseError('admin/page', 'Read visitor_notes failed', finalNotesError);
      } else {
        initialNotes = (finalNotesData ?? []) as AdminVisitorNote[];
        notesCountLoaded = true;
      }
    } catch (err) {
      logSupabaseError('admin/page', 'Unexpected admin data load failure', err);
    }
  }

  const diagnostics: AdminConfigDiagnostics = {
    adminAuthConfigured: adminConfig.configured,
    supabaseConfigured,
    supabaseKeyKind,
    authClientReady,
    notesCountLoaded,
    cmsTablesReady: initialCms.cmsTablesReady,
  };

  return (
    <AdminConsole
      adminEmail={session.email}
      initialVisits={initialVisits}
      initialNotes={initialNotes}
      initialCms={initialCms}
      diagnostics={diagnostics}
    />
  );
}
