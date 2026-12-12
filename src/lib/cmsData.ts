import type {
  AdminCmsSnapshot,
  CmsCertificateRecord,
  CmsProjectRecord,
  CurrentWorkItem,
  PortfolioCmsData,
} from './cmsTypes';
import {
  computeMissingSeedCounts,
  getDefaultCmsProfile,
  getDefaultSeedCertificates,
  getDefaultSeedProjects,
  mergeCertificatesWithDefaults,
  mergeCmsProfile,
  mergeProjectsWithDefaults,
  resolvePortfolioCmsDataFromRows,
} from './cmsValidation';
import {
  normalizeCurrentWorkRow,
  type RawCurrentWorkRow,
} from './currentWork';
import { getSupabaseServerClient, logSupabaseError } from './supabaseServer';

const isStaticExport =
  process.env.STATIC_EXPORT === 'true' ||
  process.env.GITHUB_PAGES === 'true' ||
  process.env.GITHUB_ACTIONS === 'true';

interface RawProfileRow {
  id: string;
  data: unknown;
  updated_at?: string;
}

interface RawProjectRow {
  id: string;
  section: string;
  sort_order: number;
  is_visible: boolean;
  data: unknown;
  updated_at?: string;
}

interface RawCertificateRow {
  id: string;
  sort_order: number;
  is_visible: boolean;
  data: unknown;
  updated_at?: string;
}

/**
 * Loads live CMS data (profile, visible projects, visible certificates) on the server.
 * Zero-Blank-Page Guarantee: always merges typed defaults in src/data/*.ts with live
 * Supabase rows so partial or empty tables never cause built-in work to disappear.
 */
export async function getPortfolioCmsData(): Promise<PortfolioCmsData> {
  if (isStaticExport) {
    return resolvePortfolioCmsDataFromRows({
      profileRow: null,
      projectRows: [],
      certificateRows: [],
    });
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return resolvePortfolioCmsDataFromRows({
      profileRow: null,
      projectRows: [],
      certificateRows: [],
    });
  }

  let profileRow: RawProfileRow | null = null;
  let projectRows: RawProjectRow[] = [];
  let certificateRows: RawCertificateRow[] = [];
  let currentWorkRows: CurrentWorkItem[] = [];

  try {
    const [profileRes, projectsRes, certsRes, currentWorkRes] =
      await Promise.all([
        supabase
          .from('portfolio_profile')
          .select('id, data, updated_at')
          .eq('id', 'main')
          .maybeSingle(),
        supabase
          .from('portfolio_projects')
          .select('id, section, sort_order, is_visible, data, updated_at')
          .order('sort_order', { ascending: true }),
        supabase
          .from('portfolio_certificates')
          .select('id, sort_order, is_visible, data, updated_at')
          .order('sort_order', { ascending: true }),
        supabase
          .from('current_work')
          .select(
            'id, title, stage, summary, current_focus, stack, preview_image_url, repo_url, is_visible, sort_order, updated_at',
          )
          .eq('is_visible', true)
          .order('sort_order', { ascending: true })
          .order('updated_at', { ascending: false }),
      ]);

    if (profileRes.error) {
      logSupabaseError(
        'cmsData',
        'Read portfolio_profile failed',
        profileRes.error,
      );
    } else if (profileRes.data) {
      profileRow = profileRes.data as RawProfileRow;
    }

    if (projectsRes.error) {
      logSupabaseError(
        'cmsData',
        'Read portfolio_projects failed',
        projectsRes.error,
      );
    } else if (Array.isArray(projectsRes.data)) {
      projectRows = projectsRes.data as RawProjectRow[];
    }

    if (certsRes.error) {
      logSupabaseError(
        'cmsData',
        'Read portfolio_certificates failed',
        certsRes.error,
      );
    } else if (Array.isArray(certsRes.data)) {
      certificateRows = certsRes.data as RawCertificateRow[];
    }

    // Strict auto-hide: never seed fallbacks if current_work is empty or unavailable
    if (currentWorkRes.error) {
      logSupabaseError(
        'cmsData',
        'Read current_work failed',
        currentWorkRes.error,
      );
    } else if (Array.isArray(currentWorkRes.data)) {
      currentWorkRows = (currentWorkRes.data as RawCurrentWorkRow[])
        .map(normalizeCurrentWorkRow)
        .filter((item): item is CurrentWorkItem => item !== null && item.is_visible);
    }
  } catch (err) {
    logSupabaseError('cmsData', 'Unexpected CMS load failure', err);
  }

  return resolvePortfolioCmsDataFromRows({
    profileRow,
    projectRows,
    certificateRows,
    currentWorkRows,
  });
}

/**
 * Loads full CMS state (including hidden entries and missing-seed counts) for /admin.
 * Non-destructively auto-syncs missing built-in projects & certificates into Supabase
 * (ignoreDuplicates: true) and always returns the merged built-in + custom catalog.
 * Must only be called after server-side admin authentication succeeds.
 */
export async function getAdminCmsSnapshot(): Promise<AdminCmsSnapshot> {
  const defaultProfile = getDefaultCmsProfile();
  const defaultProjects = getDefaultSeedProjects();
  const defaultCertificates = getDefaultSeedCertificates();
  const defaultMissing = {
    profile: 1,
    projects: defaultProjects.length,
    certificates: defaultCertificates.length,
  };

  if (isStaticExport) {
    return {
      profile: defaultProfile,
      profileExistsInDb: false,
      projects: defaultProjects,
      certificates: defaultCertificates,
      currentWork: [],
      hasMissingSeedData: true,
      missingCounts: defaultMissing,
      cmsTablesReady: false,
    };
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return {
      profile: defaultProfile,
      profileExistsInDb: false,
      projects: defaultProjects,
      certificates: defaultCertificates,
      currentWork: [],
      hasMissingSeedData: true,
      missingCounts: defaultMissing,
      cmsTablesReady: false,
    };
  }

  let profileExistsInDb = false;
  let profile = defaultProfile;
  let rawProjectRows: RawProjectRow[] = [];
  let rawCertificateRows: RawCertificateRow[] = [];
  let persistedProjectIds: string[] = [];
  let persistedCertificateIds: string[] = [];
  let currentWork: CurrentWorkItem[] = [];
  let cmsTablesReady = true;

  try {
    const [profileRes, projectsRes, certsRes, currentWorkRes] =
      await Promise.all([
        supabase
          .from('portfolio_profile')
          .select('id, data, updated_at')
          .eq('id', 'main')
          .maybeSingle(),
        supabase
          .from('portfolio_projects')
          .select('id, section, sort_order, is_visible, data, updated_at')
          .order('sort_order', { ascending: true }),
        supabase
          .from('portfolio_certificates')
          .select('id, sort_order, is_visible, data, updated_at')
          .order('sort_order', { ascending: true }),
        supabase
          .from('current_work')
          .select(
            'id, title, stage, summary, current_focus, stack, preview_image_url, repo_url, is_visible, sort_order, updated_at',
          )
          .order('sort_order', { ascending: true })
          .order('updated_at', { ascending: false }),
      ]);

    if (profileRes.error) {
      cmsTablesReady = false;
      logSupabaseError(
        'admin/cmsSnapshot',
        'Read portfolio_profile failed',
        profileRes.error,
      );
    } else if (profileRes.data?.data) {
      profileExistsInDb = true;
      profile = mergeCmsProfile(profileRes.data.data);
    }

    const now = new Date().toISOString();

    if (projectsRes.error) {
      cmsTablesReady = false;
      logSupabaseError(
        'admin/cmsSnapshot',
        'Read portfolio_projects failed',
        projectsRes.error,
      );
    } else if (Array.isArray(projectsRes.data)) {
      rawProjectRows = projectsRes.data as RawProjectRow[];
      const existingIds = new Set(rawProjectRows.map((row) => row.id));
      persistedProjectIds = Array.from(existingIds);

      const missingProjects = defaultProjects.filter(
        (item) => !existingIds.has(item.id),
      );
      if (missingProjects.length > 0) {
        const { error: autoSyncProjErr } = await supabase
          .from('portfolio_projects')
          .upsert(
            missingProjects.map((item) => ({
              id: item.id,
              section: item.section,
              sort_order: item.sort_order,
              is_visible: item.is_visible,
              data: item.data,
              updated_at: now,
            })),
            { onConflict: 'id', ignoreDuplicates: true },
          );

        if (autoSyncProjErr) {
          logSupabaseError(
            'admin/cmsSnapshot',
            'Auto-sync missing built-in projects failed',
            autoSyncProjErr,
          );
        } else {
          for (const item of missingProjects) {
            persistedProjectIds.push(item.id);
          }
        }
      }
    }

    if (certsRes.error) {
      cmsTablesReady = false;
      logSupabaseError(
        'admin/cmsSnapshot',
        'Read portfolio_certificates failed',
        certsRes.error,
      );
    } else if (Array.isArray(certsRes.data)) {
      rawCertificateRows = certsRes.data as RawCertificateRow[];
      const existingCertIds = new Set(rawCertificateRows.map((row) => row.id));
      persistedCertificateIds = Array.from(existingCertIds);

      const missingCertificates = defaultCertificates.filter(
        (item) => !existingCertIds.has(item.id),
      );
      if (missingCertificates.length > 0) {
        const { error: autoSyncCertErr } = await supabase
          .from('portfolio_certificates')
          .upsert(
            missingCertificates.map((item) => ({
              id: item.id,
              sort_order: item.sort_order,
              is_visible: item.is_visible,
              data: item.data,
              updated_at: now,
            })),
            { onConflict: 'id', ignoreDuplicates: true },
          );

        if (autoSyncCertErr) {
          logSupabaseError(
            'admin/cmsSnapshot',
            'Auto-sync missing built-in certificates failed',
            autoSyncCertErr,
          );
        } else {
          for (const item of missingCertificates) {
            persistedCertificateIds.push(item.id);
          }
        }
      }
    }

    if (currentWorkRes.error) {
      logSupabaseError(
        'admin/cmsSnapshot',
        'Read current_work failed',
        currentWorkRes.error,
      );
    } else if (Array.isArray(currentWorkRes.data)) {
      currentWork = (currentWorkRes.data as RawCurrentWorkRow[])
        .map(normalizeCurrentWorkRow)
        .filter((item): item is CurrentWorkItem => item !== null);
    }
  } catch (err) {
    cmsTablesReady = false;
    logSupabaseError(
      'admin/cmsSnapshot',
      'Unexpected admin CMS snapshot error',
      err,
    );
  }

  const projects: CmsProjectRecord[] = mergeProjectsWithDefaults(rawProjectRows);
  const certificates: CmsCertificateRecord[] =
    mergeCertificatesWithDefaults(rawCertificateRows);

  const missing = computeMissingSeedCounts({
    profileExists: profileExistsInDb,
    existingProjectIds: persistedProjectIds,
    existingCertificateIds: persistedCertificateIds,
  });

  return {
    profile,
    profileExistsInDb,
    projects,
    certificates,
    currentWork,
    hasMissingSeedData: missing.hasMissing,
    missingCounts: {
      profile: missing.profile,
      projects: missing.projects,
      certificates: missing.certificates,
    },
    cmsTablesReady,
  };
}
