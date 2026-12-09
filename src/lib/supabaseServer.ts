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

function readSupabaseConfig(): { url: string; serviceRoleKey: string } | null {
  return parseSupabaseConfig(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

export function isSupabaseConfigured(): boolean {
  return readSupabaseConfig() !== null;
}

/**
 * Returns a server-only Supabase admin client using SUPABASE_SERVICE_ROLE_KEY.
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
