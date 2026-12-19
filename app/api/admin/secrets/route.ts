import { NextRequest, NextResponse } from 'next/server';
import {
  deleteStoredGeminiApiKey,
  getGeminiSecretStatus,
  saveGeminiApiKey,
  testGeminiConnection,
} from '@/src/lib/adminSecretsServer';
import { requireAdminSession } from '@/src/lib/adminSessionServer';
import { GEMINI_MODEL_OPTIONS, type GeminiModelId } from '@/src/lib/companionConfig';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};

const VALID_MODELS = new Set<string>(GEMINI_MODEL_OPTIONS.map((m) => m.id));

export async function GET() {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  const status = await getGeminiSecretStatus();
  return NextResponse.json({ gemini: status }, { status: 200, headers: NO_STORE_HEADERS });
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const rawKey =
    body && typeof body === 'object'
      ? (body as Record<string, unknown>).apiKey
      : undefined;

  if (typeof rawKey !== 'string') {
    return NextResponse.json(
      { error: 'Provide an "apiKey" string.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const saved = await saveGeminiApiKey(rawKey);
  if (!saved.ok) {
    return NextResponse.json(
      { error: saved.error },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const status = await getGeminiSecretStatus();
  return NextResponse.json(
    { ok: true, keyHint: saved.keyHint, gemini: status },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }

  const model: GeminiModelId =
    typeof body.model === 'string' && VALID_MODELS.has(body.model)
      ? (body.model as GeminiModelId)
      : 'gemini-2.5-flash';

  const result = await testGeminiConnection(model);
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const status = await getGeminiSecretStatus();
  return NextResponse.json(
    {
      ok: true,
      latencyMs: result.latencyMs,
      model: result.model,
      source: result.source,
      gemini: status,
    },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}

export async function DELETE() {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  const result = await deleteStoredGeminiApiKey();
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  const status = await getGeminiSecretStatus();
  return NextResponse.json(
    { ok: true, gemini: status },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
