import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdminSession } from '@/src/lib/adminSessionServer';
import {
  CMS_GLB_UPLOAD_MAX_BYTES,
  CMS_UPLOAD_MAX_BYTES,
  PORTFOLIO_MEDIA_BUCKET,
  sanitizeUploadFolder,
  validateUploadFile,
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
 * Authenticated media upload to Supabase Storage (`portfolio-media` bucket).
 * Validates file size (<= 5 MB), declared MIME allowlist, and binary magic bytes
 * before writing with server-side service_role credentials.
 */
export async function POST(req: NextRequest) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase is not configured.' },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json(
      { error: 'Upload request must be multipart/form-data.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const rawFile = formData.get('file');
  if (!(rawFile instanceof File)) {
    return NextResponse.json(
      { error: 'No file attached. Include a "file" field in form data.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (rawFile.size <= 0) {
    return NextResponse.json(
      { error: 'Uploaded file is empty.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const folder = sanitizeUploadFolder(formData.get('folder'));
  const allowGlb = folder === 'companion-models';
  const maxBytes = allowGlb ? CMS_GLB_UPLOAD_MAX_BYTES : CMS_UPLOAD_MAX_BYTES;

  if (rawFile.size > maxBytes) {
    return NextResponse.json(
      {
        error: allowGlb
          ? 'GLB model exceeds the 10 MB upload limit.'
          : 'File exceeds the 5 MB upload limit.',
      },
      { status: 413, headers: NO_STORE_HEADERS },
    );
  }

  const bytes = new Uint8Array(await rawFile.arrayBuffer());
  const validation = validateUploadFile({
    name: rawFile.name || 'asset',
    mimeType: rawFile.type || '',
    size: rawFile.size,
    bytes,
    allowGlb,
  });

  if (!validation.ok) {
    return NextResponse.json(
      { error: validation.error },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const objectPath = `${folder}/${Date.now()}-${randomUUID().slice(0, 8)}-${validation.file.safeBaseName}.${validation.file.extension}`;

  try {
    const { error: uploadError } = await supabase.storage
      .from(PORTFOLIO_MEDIA_BUCKET)
      .upload(objectPath, bytes, {
        contentType: validation.file.contentType,
        upsert: false,
        cacheControl: '31536000',
      });

    if (uploadError) {
      const code = logSupabaseError(
        'api/admin/upload',
        'Supabase Storage upload failed',
        uploadError,
      );
      const isBucketMissing = /bucket/i.test(uploadError.message ?? '');
      return NextResponse.json(
        {
          code,
          hint: isBucketMissing
            ? 'Create the public "portfolio-media" Storage bucket in Supabase (see supabase/schema.sql).'
            : getSupabaseDiagnosticHint(code),
          error: isBucketMissing
            ? 'Storage bucket "portfolio-media" not found.'
            : 'Upload to Supabase Storage failed.',
        },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    const { data: publicUrlData } = supabase.storage
      .from(PORTFOLIO_MEDIA_BUCKET)
      .getPublicUrl(objectPath);

    return NextResponse.json(
      {
        ok: true,
        url: publicUrlData.publicUrl,
        path: objectPath,
        contentType: validation.file.contentType,
        size: bytes.byteLength,
      },
      { status: 201, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    const code = logSupabaseError(
      'api/admin/upload',
      'Unexpected Storage upload failure',
      err,
    );
    return NextResponse.json(
      {
        code,
        hint: getSupabaseDiagnosticHint(code),
        error: 'Upload to Supabase Storage failed.',
      },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
