import { createHash, randomBytes } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;
let cachedConfigKey = '';
let ephemeralSalt: string | null = null;

const BARE_SUPABASE_HOST_PATTERN = /^[a-z0-9-]+\.supabase\.(co|in|red)$/i;
const PLACEHOLDER_VALUE_PATTERN =
  /^(my_|your_|replace_|example$|placeholder|<.*>)/i;

function stripWrappingQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

/**
 * Validates and normalizes server-side Supabase credentials.
 * Returns null if missing, quoted-empty, placeholder text, or not a valid HTTP/HTTPS URL.
 */
export function parseSupabaseConfig(
  rawUrl: string | undefined,
  rawServiceRoleKey: string | undefined,
): { url: string; serviceRoleKey: string } | null {
  const cleanedUrl = stripWrappingQuotes(rawUrl ?? '');
  const serviceRoleKey = stripWrappingQuotes(rawServiceRoleKey ?? '');

  if (
    !cleanedUrl ||
    !serviceRoleKey ||
    PLACEHOLDER_VALUE_PATTERN.test(cleanedUrl) ||
    PLACEHOLDER_VALUE_PATTERN.test(serviceRoleKey)
  ) {
    return null;
  }

  const candidateUrl = BARE_SUPABASE_HOST_PATTERN.test(cleanedUrl)
    ? `https://${cleanedUrl}`
    : cleanedUrl;

  let parsed: URL;
  try {
    parsed = new URL(candidateUrl);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'your-project.supabase.co' ||
    host === 'example.supabase.co' ||
    (!host.includes('.') && host !== 'localhost')
  ) {
    return null;
  }

  const normalizedUrl = parsed.toString().replace(/\/+$/, '');
  return { url: normalizedUrl, serviceRoleKey };
}

export type SupabaseKeyKind = 'service_role' | 'anon' | 'unknown';

/**
 * Classifies a Supabase API key without ever logging or returning secret material.
 * Distinguishes modern `sb_secret_*` vs `sb_publishable_*` keys as well as legacy
 * JWT `service_role` vs `anon` tokens so server diagnostics catch mismatched Vercel keys.
 */
export function detectSupabaseKeyKind(
  rawKey: string | undefined,
): SupabaseKeyKind {
  const cleaned = stripWrappingQuotes(rawKey ?? '');
  if (!cleaned) return 'unknown';

  if (cleaned.startsWith('sb_secret_')) {
    return 'service_role';
  }
  if (cleaned.startsWith('sb_publishable_')) {
    return 'anon';
  }

  const parts = cleaned.split('.');
  if (parts.length === 3 && parts[1]) {
    try {
      const normalizedB64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = normalizedB64.padEnd(
        Math.ceil(normalizedB64.length / 4) * 4,
        '=',
      );
      const decoded = Buffer.from(padded, 'base64').toString('utf8');
      const payload = JSON.parse(decoded) as { role?: unknown };
      if (payload.role === 'service_role') return 'service_role';
      if (payload.role === 'anon' || payload.role === 'authenticated') {
        return 'anon';
      }
    } catch {
      return 'unknown';
    }
  }

  return 'unknown';
}

const SUPABASE_URL_ENV_CANDIDATES = [
  'SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_URL',
] as const;

const SUPABASE_KEY_ENV_CANDIDATES = [
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_SECRET_KEY',
  'SUPABASE_ANON_KEY',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
] as const;

/**
 * Resolves server-side Supabase URL and API key across both manual env naming and
 * the official Vercel–Supabase Marketplace integration aliases.
 */
export function resolveSupabaseEnv(
  env: Record<string, string | undefined> = process.env,
): {
  rawUrl: string | undefined;
  rawKey: string | undefined;
  urlSource: string | null;
  keySource: string | null;
} {
  let rawUrl: string | undefined;
  let urlSource: string | null = null;
  for (const name of SUPABASE_URL_ENV_CANDIDATES) {
    const val = env[name];
    if (typeof val === 'string' && stripWrappingQuotes(val).length > 0) {
      rawUrl = val;
      urlSource = name;
      break;
    }
  }

  let rawKey: string | undefined;
  let keySource: string | null = null;
  for (const name of SUPABASE_KEY_ENV_CANDIDATES) {
    const val = env[name];
    if (typeof val === 'string' && stripWrappingQuotes(val).length > 0) {
      rawKey = val;
      keySource = name;
      break;
    }
  }

  return { rawUrl, rawKey, urlSource, keySource };
}

function readSupabaseConfig(): { url: string; serviceRoleKey: string } | null {
  const { rawUrl, rawKey } = resolveSupabaseEnv(process.env);
  return parseSupabaseConfig(rawUrl, rawKey);
}

export function getSupabaseKeyKind(): SupabaseKeyKind {
  const { rawKey } = resolveSupabaseEnv(process.env);
  return detectSupabaseKeyKind(rawKey);
}

export function isSupabaseConfigured(): boolean {
  return readSupabaseConfig() !== null;
}

/**
 * Returns a server-only Supabase admin client using SUPABASE_SERVICE_ROLE_KEY
 * (supports both modern `sb_secret_...` secret keys and legacy JWT `service_role` keys).
 * Returns null gracefully when environment variables are missing or invalid so
 * local dev and preview environments never crash.
 */
export function getSupabaseServerClient(): SupabaseClient | null {
  const config = readSupabaseConfig();
  if (!config) {
    cachedClient = null;
    cachedConfigKey = '';
    return null;
  }

  const keyDigest = createHash('sha256')
    .update(config.serviceRoleKey)
    .digest('hex')
    .slice(0, 16);
  const key = `${config.url}::${keyDigest}`;
  if (cachedClient && cachedConfigKey === key) {
    return cachedClient;
  }

  try {
    cachedClient = createClient(config.url, config.serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    cachedConfigKey = key;
    return cachedClient;
  } catch {
    cachedClient = null;
    cachedConfigKey = '';
    return null;
  }
}

export type SupabaseDiagnosticCode =
  | 'ERR_AUTH_KEY'
  | 'ERR_RLS_PERMISSION'
  | 'ERR_ANON_KEY_RLS'
  | 'ERR_RATE_LIMIT'
  | 'ERR_SCHEMA'
  | 'ERR_DB';

export interface SupabaseErrorLike {
  code?: string | null;
  message?: string | null;
  details?: string | null;
  hint?: string | null;
  status?: number | null;
}

function extractSupabaseErrorMeta(error: unknown): {
  code: string | null;
  message: string;
  details: string | null;
  hint: string | null;
  status: number | null;
} {
  if (error instanceof Error) {
    const withFields = error as Error & SupabaseErrorLike;
    return {
      code: typeof withFields.code === 'string' ? withFields.code : null,
      message: error.message || 'Unknown error',
      details: typeof withFields.details === 'string' ? withFields.details : null,
      hint: typeof withFields.hint === 'string' ? withFields.hint : null,
      status: typeof withFields.status === 'number' ? withFields.status : null,
    };
  }
  if (error && typeof error === 'object') {
    const record = error as SupabaseErrorLike;
    return {
      code: typeof record.code === 'string' ? record.code : null,
      message:
        typeof record.message === 'string' && record.message.trim().length > 0
          ? record.message
          : 'Unknown database error',
      details: typeof record.details === 'string' ? record.details : null,
      hint: typeof record.hint === 'string' ? record.hint : null,
      status: typeof record.status === 'number' ? record.status : null,
    };
  }
  return {
    code: null,
    message: typeof error === 'string' && error.trim().length > 0 ? error : 'Unknown error',
    details: null,
    hint: null,
    status: null,
  };
}

/**
 * Maps PostgREST / PostgreSQL / Supabase client errors into safe diagnostic codes
 * so server logs capture root cause while client payloads never leak schema or secrets.
 */
export function classifySupabaseError(
  error: unknown,
  keyKind: SupabaseKeyKind = 'unknown',
): SupabaseDiagnosticCode {
  const meta = extractSupabaseErrorMeta(error);
  const code = (meta.code ?? '').toUpperCase();
  const combined = `${meta.message} ${meta.details ?? ''} ${meta.hint ?? ''}`.toLowerCase();

  if (code === 'P0429' || /rate limit reached/i.test(combined)) {
    return 'ERR_RATE_LIMIT';
  }

  if (
    meta.status === 401 ||
    code === 'PGRST301' ||
    code === 'PGRST302' ||
    code === '28P01' ||
    /invalid api key|no api key|jwt|unauthorized|invalid.*secret.*key|invalid.*service_role/i.test(
      combined,
    )
  ) {
    return 'ERR_AUTH_KEY';
  }

  if (
    meta.status === 403 ||
    code === '42501' ||
    /permission denied|row-level security|insufficient privilege|not allowed|must be owner/i.test(
      combined,
    )
  ) {
    return keyKind === 'anon' ? 'ERR_ANON_KEY_RLS' : 'ERR_RLS_PERMISSION';
  }

  if (
    code === '42P01' ||
    code === '42703' ||
    code === '42883' ||
    code === 'PGRST202' ||
    code === 'PGRST204' ||
    code === 'PGRST205' ||
    /does not exist|schema cache|could not find the (table|function)|undefined_table|undefined_function/i.test(
      combined,
    )
  ) {
    return 'ERR_SCHEMA';
  }

  return 'ERR_DB';
}

/**
 * Logs structured Supabase error fields to server logs (never logging env keys or URLs)
 * and returns a safe diagnostic code for API responses.
 */
export function logSupabaseError(
  route: string,
  action: string,
  error: unknown,
): SupabaseDiagnosticCode {
  const meta = extractSupabaseErrorMeta(error);
  const keyKind = getSupabaseKeyKind();
  const diagnosticCode = classifySupabaseError(error, keyKind);
  console.error(`[${route}] ${action} (${diagnosticCode}):`, {
    code: meta.code,
    message: meta.message,
    details: meta.details,
    hint: meta.hint,
    status: meta.status,
    keyKind,
  });
  return diagnosticCode;
}

function getNotesIpSalt(): string {
  const configured = (process.env.NOTES_IP_SALT ?? '').trim();
  if (configured.length > 0) {
    return configured;
  }
  if (!ephemeralSalt) {
    ephemeralSalt = randomBytes(32).toString('hex');
  }
  return ephemeralSalt;
}

/**
 * Extracts the requester IP from standard proxy headers and hashes it with
 * SHA-256 + server-only salt so raw client IPs are never persisted.
 */
export function hashRequesterIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for') ?? '';
  const firstHop = forwarded.split(',')[0]?.trim();
  const realIp = headers.get('x-real-ip')?.trim();
  const cfIp = headers.get('cf-connecting-ip')?.trim();
  const rawIp = firstHop || realIp || cfIp || 'unknown-client';

  return createHash('sha256')
    .update(`${getNotesIpSalt()}:${rawIp}`)
    .digest('hex');
}
