import { createHash, randomBytes } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;
let cachedConfigKey = '';
let ephemeralSalt: string | null = null;

function readSupabaseConfig(): { url: string; serviceRoleKey: string } | null {
  const url = (process.env.SUPABASE_URL ?? '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();
  if (!url || !serviceRoleKey) {
    return null;
  }
  return { url, serviceRoleKey };
}

export function isSupabaseConfigured(): boolean {
  return readSupabaseConfig() !== null;
}

/**
 * Returns a server-only Supabase admin client using SUPABASE_SERVICE_ROLE_KEY.
 * Returns null gracefully when environment variables are not configured so
 * local dev and preview environments never crash.
 */
export function getSupabaseServerClient(): SupabaseClient | null {
  const config = readSupabaseConfig();
  if (!config) {
    return null;
  }

  const key = `${config.url}::${config.serviceRoleKey.length}`;
  if (cachedClient && cachedConfigKey === key) {
    return cachedClient;
  }

  cachedClient = createClient(config.url, config.serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  cachedConfigKey = key;
  return cachedClient;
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
