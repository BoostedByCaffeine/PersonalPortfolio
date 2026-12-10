import type {
  AdminCmsSnapshot,
  CmsCertificateRecord,
  CmsProjectRecord,
  CmsProjectSection,
  PortfolioCmsData,
} from './cmsTypes';
import {
  computeMissingSeedCounts,
  getDefaultCmsProfile,
  getDefaultSeedCertificates,
  getDefaultSeedProjects,
  isCmsProjectSection,
  mergeCmsProfile,
  normalizeCertificateData,
  normalizeProjectData,
  resolvePortfolioCmsDataFromRows,
} from './cmsValidation';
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
 * Zero-Blank-Page Guarantee: if static export is active, Supabase is unconfigured,
 * tables haven't been migrated yet, or any table is empty, transparently falls back
 * to the typed data in src/data/*.ts.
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

  try {
    const [profileRes, projectsRes, certsRes] = await Promise.all([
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
    ]);

    if (profileRes.error) {
      logSupabaseError('cmsData', 'Read portfolio_profile failed', profileRes.error);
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
  } catch (err) {
    logSupabaseError('cmsData', 'Unexpected CMS load failure', err);
  }

  return resolvePortfolioCmsDataFromRows({
    profileRow,
    projectRows,
    certificateRows,
  });
}

/**
 * Loads full CMS state (including hidden entries and missing-seed counts) for /admin.
 * Must only be called after server-side admin authentication succeeds.
 */
export async function getAdminCmsSnapshot(): Promise<AdminCmsSnapshot> {
  const defaultProfile = getDefaultCmsProfile();
  const defaultMissing = {
    profile: 1,
    projects: getDefaultSeedProjects().length,
    certificates: getDefaultSeedCertificates().length,
  };

  if (isStaticExport) {
    return {
      profile: defaultProfile,
      profileExistsInDb: false,
      projects: [],
      certificates: [],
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
      projects: [],
      certificates: [],
      hasMissingSeedData: true,
      missingCounts: defaultMissing,
      cmsTablesReady: false,
    };
  }

  let profileExistsInDb = false;
  let profile = defaultProfile;
  let projects: CmsProjectRecord[] = [];
  let certificates: CmsCertificateRecord[] = [];
  let cmsTablesReady = true;

  try {
    const [profileRes, projectsRes, certsRes] = await Promise.all([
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

    if (projectsRes.error) {
      cmsTablesReady = false;
      logSupabaseError(
        'admin/cmsSnapshot',
        'Read portfolio_projects failed',
        projectsRes.error,
      );
    } else if (Array.isArray(projectsRes.data)) {
      projects = (projectsRes.data as RawProjectRow[])
        .filter((row) => isCmsProjectSection(row.section))
        .map((row) => {
          const section = row.section as CmsProjectSection;
          return {
            id: row.id,
            section,
            sort_order: Number(row.sort_order) || 0,
            is_visible: Boolean(row.is_visible),
            data: normalizeProjectData(
              row.data,
              section,
              row.id,
              String((Number(row.sort_order) || 0) + 1).padStart(2, '0'),
            ),
            updated_at: row.updated_at,
          };
        });
    }

    if (certsRes.error) {
      cmsTablesReady = false;
      logSupabaseError(
        'admin/cmsSnapshot',
        'Read portfolio_certificates failed',
        certsRes.error,
      );
    } else if (Array.isArray(certsRes.data)) {
      certificates = (certsRes.data as RawCertificateRow[]).map((row, idx) => ({
        id: row.id,
        sort_order: Number(row.sort_order) || 0,
        is_visible: Boolean(row.is_visible),
        data: normalizeCertificateData(
          row.data,
          row.id,
          String(idx + 1).padStart(2, '0'),
        ),
        updated_at: row.updated_at,
      }));
    }
  } catch (err) {
    cmsTablesReady = false;
    logSupabaseError(
      'admin/cmsSnapshot',
      'Unexpected admin CMS snapshot error',
      err,
    );
  }

  const missing = computeMissingSeedCounts({
    profileExists: profileExistsInDb,
    existingProjectIds: projects.map((p) => p.id),
    existingCertificateIds: certificates.map((c) => c.id),
  });

  return {
    profile,
    profileExistsInDb,
    projects,
    certificates,
    hasMissingSeedData: missing.hasMissing,
    missingCounts: {
      profile: missing.profile,
      projects: missing.projects,
      certificates: missing.certificates,
    },
    cmsTablesReady,
  };
}
