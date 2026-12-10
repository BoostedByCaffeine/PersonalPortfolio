import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { requireAdminSession } from '@/src/lib/adminSessionServer';
import { getAdminCmsSnapshot } from '@/src/lib/cmsData';
import {
  getDefaultCmsProfile,
  getDefaultSeedCertificates,
  getDefaultSeedProjects,
} from '@/src/lib/cmsValidation';
import {
  getSupabaseDiagnosticHint,
  getSupabaseServerClient,
  logSupabaseError,
} from '@/src/lib/supabaseServer';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};

/**
 * Idempotent one-click importer: inserts ONLY missing default records from
 * src/data/*.ts into Supabase Postgres and NEVER overwrites existing edits.
 */
export async function POST() {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase is not configured.' },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const [profileRes, projectsRes, certsRes] = await Promise.all([
      supabase
        .from('portfolio_profile')
        .select('id')
        .eq('id', 'main')
        .maybeSingle(),
      supabase.from('portfolio_projects').select('id'),
      supabase.from('portfolio_certificates').select('id'),
    ]);

    const firstReadErr =
      profileRes.error ?? projectsRes.error ?? certsRes.error;
    if (firstReadErr) {
      const code = logSupabaseError(
        'api/admin/seed',
        'Pre-seed check failed',
        firstReadErr,
      );
      return NextResponse.json(
        {
          code,
          hint: getSupabaseDiagnosticHint(code),
          error:
            'Could not read CMS tables. Run supabase/schema.sql in Supabase first.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    const now = new Date().toISOString();
    let insertedProfile = 0;
    let insertedProjects = 0;
    let insertedCertificates = 0;

    // 1. Profile (insert only if 'main' row does not exist)
    if (!profileRes.data) {
      const { error } = await supabase.from('portfolio_profile').upsert(
        [
          {
            id: 'main',
            data: getDefaultCmsProfile(),
            updated_at: now,
          },
        ],
        { onConflict: 'id', ignoreDuplicates: true },
      );

      if (error) {
        const code = logSupabaseError(
          'api/admin/seed',
          'Seed portfolio_profile failed',
          error,
        );
        return NextResponse.json(
          {
            code,
            hint: getSupabaseDiagnosticHint(code),
            error: 'Could not import default profile.',
          },
          { status: 500, headers: NO_STORE_HEADERS },
        );
      }
      insertedProfile = 1;
    }

    // 2. Projects & Editorial (insert only missing IDs)
    const existingProjectIds = new Set(
      ((projectsRes.data ?? []) as { id: string }[]).map((row) => row.id),
    );
    const missingProjects = getDefaultSeedProjects().filter(
      (item) => !existingProjectIds.has(item.id),
    );

    if (missingProjects.length > 0) {
      const { error } = await supabase.from('portfolio_projects').upsert(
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

      if (error) {
        const code = logSupabaseError(
          'api/admin/seed',
          'Seed portfolio_projects failed',
          error,
        );
        return NextResponse.json(
          {
            code,
            hint: getSupabaseDiagnosticHint(code),
            error: 'Could not import missing projects.',
          },
          { status: 500, headers: NO_STORE_HEADERS },
        );
      }
      insertedProjects = missingProjects.length;
    }

    // 3. Certificates (insert only missing IDs)
    const existingCertificateIds = new Set(
      ((certsRes.data ?? []) as { id: string }[]).map((row) => row.id),
    );
    const missingCertificates = getDefaultSeedCertificates().filter(
      (item) => !existingCertificateIds.has(item.id),
    );

    if (missingCertificates.length > 0) {
      const { error } = await supabase.from('portfolio_certificates').upsert(
        missingCertificates.map((item) => ({
          id: item.id,
          sort_order: item.sort_order,
          is_visible: item.is_visible,
          data: item.data,
          updated_at: now,
        })),
        { onConflict: 'id', ignoreDuplicates: true },
      );

      if (error) {
        const code = logSupabaseError(
          'api/admin/seed',
          'Seed portfolio_certificates failed',
          error,
        );
        return NextResponse.json(
          {
            code,
            hint: getSupabaseDiagnosticHint(code),
            error: 'Could not import missing certificates.',
          },
          { status: 500, headers: NO_STORE_HEADERS },
        );
      }
      insertedCertificates = missingCertificates.length;
    }

    revalidatePath('/');
    revalidatePath('/admin');

    const snapshot = await getAdminCmsSnapshot();

    return NextResponse.json(
      {
        ok: true,
        inserted: {
          profile: insertedProfile,
          projects: insertedProjects,
          certificates: insertedCertificates,
        },
        snapshot,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    const code = logSupabaseError(
      'api/admin/seed',
      'Unexpected POST seed failure',
      err,
    );
    return NextResponse.json(
      {
        code,
        hint: getSupabaseDiagnosticHint(code),
        error: 'Unable to import default portfolio data.',
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
