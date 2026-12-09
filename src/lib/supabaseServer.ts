import { createHash, randomBytes } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;
let cachedConfigKey = '';
let ephemeralSalt: string | null = null;

const BARE_SUPABASE_HOST_PATTERN = /^(?:db\.)?[a-z0-9-]+\.supabase\.(co|in|red)$/i;
const DIRECT_DB_SUPABASE_HOST_PATTERN = /^db\.([a-z0-9-]+\.supabase\.(?:co|in|red))$/i;
const DASHBOARD_PROJECT_REF_PATTERN = /^\/(?:dashboard\/)?project\/([a-z0-9]{10,40})(?:\/|$)/i;
const SUPABASE_API_PATH_SUFFIX_PATTERN = /\/(?:rest|auth|storage|realtime|functions)\/v1(?:\/.*)?$/i;
const ENV_URL_PREFIX_PATTERN = /^(?:NEXT_PUBLIC_)?SUPABASE_URL\s*=\s*/i;
const ENV_KEY_PREFIX_PATTERN =
  /^(?:NEXT_PUBLIC_)?SUPABASE_(?:SERVICE_ROLE_KEY|SECRET_KEY|ANON_KEY|PUBLISHABLE_KEY)\s*=\s*/i;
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

function cleanSupabaseKeyInput(rawKey: string | undefined): string {
  const withoutQuotes = stripWrappingQuotes(rawKey ?? '');
  const withoutEnvName = stripWrappingQuotes(
    withoutQuotes.replace(ENV_KEY_PREFIX_PATTERN, ''),
  );
  const withoutBearer = withoutEnvName.replace(/^Bearer\s+/i, '');
  return withoutBearer.replace(/[\r\n\s]+/g, '');
}

/**
 * Validates and normalizes server-side Supabase credentials.
 * Auto-heals common Vercel dashboard copy-paste mistakes:
 * - Dashboard URLs (`https://supabase.com/dashboard/project/<ref>`) -> `https://<ref>.supabase.co`
 * - Direct DB host (`https://db.<ref>.supabase.co`) -> `https://<ref>.supabase.co`
 * - Trailing `/rest/v1` or `/auth/v1` API paths -> clean origin
 * - Accidental `Bearer `, `KEY=`, wrapping quotes, or embedded newlines/spaces in keys
 * Returns null if missing, quoted-empty, placeholder text, or not a valid HTTP/HTTPS URL.
 */
export function parseSupabaseConfig(
  rawUrl: string | undefined,
  rawServiceRoleKey: string | undefined,
): { url: string; serviceRoleKey: string } | null {
  const cleanedUrl = stripWrappingQuotes(
    stripWrappingQuotes(rawUrl ?? '').replace(ENV_URL_PREFIX_PATTERN, ''),
  );
  const serviceRoleKey = cleanSupabaseKeyInput(rawServiceRoleKey);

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

  if (parsed.username || parsed.password) {
    return null;
  }

  let host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'your-project.supabase.co' ||
    host === 'example.supabase.co' ||
    (!host.includes('.') && host !== 'localhost')
  ) {
    return null;
  }

  // Auto-heal Supabase Dashboard URLs: https://supabase.com/dashboard/project/<ref>/...
  if (host === 'supabase.com' || host === 'app.supabase.com') {
    const match = parsed.pathname.match(DASHBOARD_PROJECT_REF_PATTERN);
    if (!match?.[1]) {
      return null;
    }
    return {
      url: `https://${match[1].toLowerCase()}.supabase.co`,
      serviceRoleKey,
    };
  }

  if (parsed.search || parsed.hash) {
    return null;
  }

  // Auto-heal direct Postgres hostname: https://db.<ref>.supabase.co -> https://<ref>.supabase.co
  const dbHostMatch = host.match(DIRECT_DB_SUPABASE_HOST_PATTERN);
  if (dbHostMatch?.[1]) {
    host = dbHostMatch[1].toLowerCase();
    parsed.hostname = host;
  }

  // Strip accidental `/rest/v1` / `/auth/v1` API path suffixes
  const cleanedPath = parsed.pathname
    .replace(SUPABASE_API_PATH_SUFFIX_PATTERN, '')
    .replace(/\/+$/, '');
  const portSegment = parsed.port ? `:${parsed.port}` : '';
  const normalizedUrl = `${parsed.protocol}//${host}${portSegment}${cleanedPath}`;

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
  const cleaned = cleanSupabaseKeyInput(rawKey);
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
  | 'ERR_CHECK_CONSTRAINT'
  | 'ERR_INVALID_KEY_HEADER'
  | 'ERR_PROJECT_PAUSED'
  | 'ERR_INVALID_URL_TARGET'
  | 'ERR_NETWORK_FETCH'
  | 'ERR_DB';

/**
 * Returns a concise, zero-secret remediation hint for a diagnostic code so operators
 * can diagnose paused projects, wrong URL targets, or missing SQL migrations immediately.
 */
export function getSupabaseDiagnosticHint(
  code: SupabaseDiagnosticCode,
): string {
  switch (code) {
    case 'ERR_AUTH_KEY':
      return 'Supabase rejected the API key (HTTP 401). Verify SUPABASE_SERVICE_ROLE_KEY in Vercel.';
    case 'ERR_ANON_KEY_RLS':
      return 'Anon/publishable key blocked by RLS. Run supabase/schema.sql in Supabase SQL Editor or set SUPABASE_SERVICE_ROLE_KEY to your sb_secret_*/service_role key.';
    case 'ERR_RLS_PERMISSION':
      return 'Database RLS or table privilege denied the request. Re-run supabase/schema.sql.';
    case 'ERR_RATE_LIMIT':
      return 'Hourly posting limit reached for this client.';
    case 'ERR_SCHEMA':
      return 'Database table or RPC is missing. Run supabase/schema.sql in Supabase SQL Editor.';
    case 'ERR_CHECK_CONSTRAINT':
      return 'Database column constraint rejected the entry. Re-run supabase/schema.sql to align constraints.';
    case 'ERR_INVALID_KEY_HEADER':
      return 'Supabase API key contains invalid characters. Re-copy SUPABASE_SERVICE_ROLE_KEY in Vercel.';
    case 'ERR_PROJECT_PAUSED':
      return 'Supabase project appears paused or temporarily unavailable (HTTP 52x/540/503). Restore it in Supabase Dashboard.';
    case 'ERR_INVALID_URL_TARGET':
      return 'Supabase URL returned 404 or HTML instead of PostgREST JSON. Verify SUPABASE_URL is https://<project-ref>.supabase.co.';
    case 'ERR_NETWORK_FETCH':
      return 'Could not reach Supabase host (DNS/TLS/network failure — check if the project is paused or SUPABASE_URL has a typo).';
    case 'ERR_DB':
    default:
      return 'Unexpected Supabase database error. Check Vercel Function Logs for the exact PostgREST message.';
  }
}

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
    /bytestring|invalid header|header value|invalid character in header/i.test(
      combined,
    )
  ) {
    return 'ERR_INVALID_KEY_HEADER';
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

  if (
    code === '23514' ||
    code === '23502' ||
    code === '22023' ||
    /check constraint|violates not-null/i.test(combined)
  ) {
    return 'ERR_CHECK_CONSTRAINT';
  }

  if (
    meta.status === 540 ||
    meta.status === 521 ||
    meta.status === 522 ||
    meta.status === 523 ||
    meta.status === 503 ||
    /project.*paused|paused|540|service unavailable/i.test(combined)
  ) {
    return 'ERR_PROJECT_PAUSED';
  }

  if (
    meta.status === 404 ||
    /<!doctype|<html|unexpected token <|not valid json/i.test(combined)
  ) {
    return 'ERR_INVALID_URL_TARGET';
  }

  if (
    /fetch failed|enotfound|econnrefused|econnreset|etimedout|getaddrinfo|certificate|self-signed|networkerror|dns/i.test(
      combined,
    )
  ) {
    return 'ERR_NETWORK_FETCH';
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
  const { urlSource, keySource } = resolveSupabaseEnv(process.env);
  const config = readSupabaseConfig();
  const keyKind = getSupabaseKeyKind();
  const diagnosticCode = classifySupabaseError(error, keyKind);
  const urlHostKind = !config
    ? 'unconfigured'
    : /\.supabase\.(?:co|in|red)$/i.test(new URL(config.url).hostname)
      ? 'supabase-managed'
      : 'custom-host';

  console.error(`[${route}] ${action} (${diagnosticCode}):`, {
    code: meta.code,
    message: meta.message,
    details: meta.details,
    hint: meta.hint,
    status: meta.status,
    keyKind,
    urlSource,
    keySource,
    urlHostKind,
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
