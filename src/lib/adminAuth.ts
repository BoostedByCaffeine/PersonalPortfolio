import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  advanceAquaFlaskClickWindow,
  AQUAFLASK_CLICK_WINDOW_MS,
  AQUAFLASK_REQUIRED_CLICKS,
  type AquaFlaskTriggerResult,
} from './aquaFlaskTrigger';
import { parseSupabaseConfig, resolveSupabaseEnv } from './supabaseServer';

export {
  advanceAquaFlaskClickWindow,
  AQUAFLASK_CLICK_WINDOW_MS,
  AQUAFLASK_REQUIRED_CLICKS,
  type AquaFlaskTriggerResult,
};

export const ADMIN_SESSION_COOKIE_NAME = 'av_admin_session';
export const ADMIN_CHALLENGE_TTL_MS = 5 * 60 * 1000; // 5 minutes
export const ADMIN_SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
export const ADMIN_SESSION_MAX_AGE_SECONDS = 24 * 60 * 60;
export const ADMIN_MIN_SECRET_LENGTH = 32;
export const ADMIN_OTP_RESEND_COOLDOWN_SECONDS = 60;

export type AdminTokenPurpose = 'otp_challenge' | 'admin_session';

interface AdminTokenPayload {
  purpose: AdminTokenPurpose;
  sub: string;
  iat: number;
  exp: number;
  nonce: string;
}

export interface AdminAuthConfig {
  readonly configured: true;
  readonly adminEmail: string;
  readonly sessionSecret: string;
}

export interface AdminAuthUnconfigured {
  readonly configured: false;
  readonly missing: readonly ('ADMIN_EMAIL' | 'ADMIN_SESSION_SECRET')[];
}

export type AdminAuthConfigResult = AdminAuthConfig | AdminAuthUnconfigured;

const SIMPLE_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PLACEHOLDER_PATTERN = /^(my_|your_|replace_|example|placeholder|<.*>)/i;
const OTP_CODE_PATTERN = /^\d{6,8}$/;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function stripWrappingQuotes(value: string | undefined): string {
  const trimmed = (value ?? '').trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function normalizeEmail(value: string | null | undefined): string {
  return stripWrappingQuotes(value ?? '').toLowerCase();
}

export function isValidOtpCode(value: unknown): value is string {
  return typeof value === 'string' && OTP_CODE_PATTERN.test(value.trim());
}

export const isValidSixDigitOtp = isValidOtpCode;

export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value.trim());
}

/**
 * Reads and validates ADMIN_EMAIL and ADMIN_SESSION_SECRET from environment variables.
 * Never throws when unconfigured so deployments can return clean 503 diagnostics.
 */
export function readAdminAuthConfig(
  env: Record<string, string | undefined> = process.env,
): AdminAuthConfigResult {
  const adminEmail = normalizeEmail(env.ADMIN_EMAIL);
  const sessionSecret = stripWrappingQuotes(env.ADMIN_SESSION_SECRET);

  const missing: ('ADMIN_EMAIL' | 'ADMIN_SESSION_SECRET')[] = [];

  if (
    !adminEmail ||
    !SIMPLE_EMAIL_PATTERN.test(adminEmail) ||
    PLACEHOLDER_PATTERN.test(adminEmail)
  ) {
    missing.push('ADMIN_EMAIL');
  }

  if (
    !sessionSecret ||
    sessionSecret.length < ADMIN_MIN_SECRET_LENGTH ||
    PLACEHOLDER_PATTERN.test(sessionSecret)
  ) {
    missing.push('ADMIN_SESSION_SECRET');
  }

  if (missing.length > 0) {
    return { configured: false, missing };
  }

  return {
    configured: true,
    adminEmail,
    sessionSecret,
  };
}

/**
 * Constant-time, case-insensitive comparison against the configured owner ADMIN_EMAIL.
 */
export function isAllowedAdminEmail(
  candidateEmail: string | null | undefined,
  configuredAdminEmail: string | null | undefined,
): boolean {
  const a = normalizeEmail(candidateEmail);
  const b = normalizeEmail(configuredAdminEmail);
  if (!a || !b || !SIMPLE_EMAIL_PATTERN.test(a) || !SIMPLE_EMAIL_PATTERN.test(b)) {
    return false;
  }
  const digestA = createHash('sha256').update(a).digest();
  const digestB = createHash('sha256').update(b).digest();
  return timingSafeEqual(digestA, digestB);
}

function signToken(
  purpose: AdminTokenPurpose,
  email: string,
  secret: string,
  ttlMs: number,
  nowMs = Date.now(),
): string {
  const payload: AdminTokenPayload = {
    purpose,
    sub: normalizeEmail(email),
    iat: Math.floor(nowMs),
    exp: Math.floor(nowMs + ttlMs),
    nonce: randomBytes(12).toString('hex'),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url',
  );
  const signatureB64 = createHmac('sha256', secret)
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${signatureB64}`;
}

export interface VerifiedAdminToken {
  readonly valid: true;
  readonly email: string;
  readonly expiresAt: number;
}

export interface InvalidAdminToken {
  readonly valid: false;
  readonly reason:
    | 'malformed'
    | 'invalid_signature'
    | 'wrong_purpose'
    | 'expired'
    | 'email_mismatch';
}

export type AdminTokenVerificationResult =
  | VerifiedAdminToken
  | InvalidAdminToken;

function verifyToken(
  token: string | null | undefined,
  expectedPurpose: AdminTokenPurpose,
  secret: string,
  expectedAdminEmail: string,
  nowMs = Date.now(),
): AdminTokenVerificationResult {
  if (!token || typeof token !== 'string' || !secret) {
    return { valid: false, reason: 'malformed' };
  }

  const parts = token.trim().split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valid: false, reason: 'malformed' };
  }

  const [payloadB64, providedSigB64] = parts;
  const expectedSigBuf = createHmac('sha256', secret)
    .update(payloadB64)
    .digest();

  let providedSigBuf: Buffer;
  try {
    providedSigBuf = Buffer.from(providedSigB64, 'base64url');
  } catch {
    return { valid: false, reason: 'invalid_signature' };
  }

  if (
    providedSigBuf.length !== expectedSigBuf.length ||
    !timingSafeEqual(providedSigBuf, expectedSigBuf)
  ) {
    return { valid: false, reason: 'invalid_signature' };
  }

  let parsed: Partial<AdminTokenPayload>;
  try {
    parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8'),
    ) as Partial<AdminTokenPayload>;
  } catch {
    return { valid: false, reason: 'malformed' };
  }

  if (parsed.purpose !== expectedPurpose) {
    return { valid: false, reason: 'wrong_purpose' };
  }

  if (
    typeof parsed.exp !== 'number' ||
    !Number.isFinite(parsed.exp) ||
    parsed.exp <= nowMs
  ) {
    return { valid: false, reason: 'expired' };
  }

  if (
    typeof parsed.sub !== 'string' ||
    !isAllowedAdminEmail(parsed.sub, expectedAdminEmail)
  ) {
    return { valid: false, reason: 'email_mismatch' };
  }

  return {
    valid: true,
    email: normalizeEmail(parsed.sub),
    expiresAt: parsed.exp,
  };
}

/**
 * Signs a short-lived (5-minute) Factor-1 challenge token authorizing Factor-2 Email OTP verification.
 */
export function signAdminChallengeToken(
  email: string,
  secret: string,
  nowMs = Date.now(),
): string {
  return signToken(
    'otp_challenge',
    email,
    secret,
    ADMIN_CHALLENGE_TTL_MS,
    nowMs,
  );
}

/**
 * Verifies a Factor-1 challenge token (rejects expired tokens, tampered signatures,
 * wrong email subjects, or admin session tokens substituted for challenges).
 */
export function verifyAdminChallengeToken(
  token: string | null | undefined,
  secret: string,
  expectedAdminEmail: string,
  nowMs = Date.now(),
): AdminTokenVerificationResult {
  return verifyToken(
    token,
    'otp_challenge',
    secret,
    expectedAdminEmail,
    nowMs,
  );
}

/**
 * Signs a 24-hour authenticated admin session token stored inside the httpOnly av_admin_session cookie.
 */
export function signAdminSessionToken(
  email: string,
  secret: string,
  nowMs = Date.now(),
): string {
  return signToken(
    'admin_session',
    email,
    secret,
    ADMIN_SESSION_TTL_MS,
    nowMs,
  );
}

/**
 * Verifies the av_admin_session cookie token (rejects expired tokens, tampered signatures,
 * email mismatches, or Factor-1 challenge tokens substituted for sessions).
 */
export function verifyAdminSessionToken(
  token: string | null | undefined,
  secret: string,
  expectedAdminEmail: string,
  nowMs = Date.now(),
): AdminTokenVerificationResult {
  return verifyToken(
    token,
    'admin_session',
    secret,
    expectedAdminEmail,
    nowMs,
  );
}

export function buildAdminSessionCookieOptions(
  maxAgeSeconds = ADMIN_SESSION_MAX_AGE_SECONDS,
) {
  return {
    name: ADMIN_SESSION_COOKIE_NAME,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: maxAgeSeconds,
  };
}

// ============================================================================
// LIGHTWEIGHT SLIDING-WINDOW RATE LIMITER FOR AUTH ENDPOINTS
// ============================================================================

const RATE_LIMIT_MAX_BUCKETS = 512;
const rateLimitStore = new Map<string, number[]>();

export interface RateLimitCheckResult {
  readonly allowed: boolean;
  readonly remaining: number;
  readonly retryAfterSeconds: number;
}

/**
 * In-memory per-instance sliding-window rate limiter keyed by salted IP hash + action.
 * Protects login, OTP verification, and OTP resend endpoints against brute-force spikes.
 */
export function checkAdminRateLimit(
  bucketKey: string,
  maxAttempts: number,
  windowMs: number,
  nowMs = Date.now(),
): RateLimitCheckResult {
  const cutoff = nowMs - windowMs;
  const existing = rateLimitStore.get(bucketKey) ?? [];
  const active = existing.filter((ts) => ts > cutoff && ts <= nowMs);

  if (active.length >= maxAttempts) {
    const oldest = active[0] ?? nowMs;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - nowMs) / 1000),
    );
    rateLimitStore.set(bucketKey, active);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  active.push(nowMs);
  rateLimitStore.set(bucketKey, active);

  // Evict oldest keys if map grows beyond bounded cap
  if (rateLimitStore.size > RATE_LIMIT_MAX_BUCKETS) {
    for (const [key, timestamps] of rateLimitStore.entries()) {
      if (timestamps.length === 0 || timestamps[timestamps.length - 1] <= cutoff) {
        rateLimitStore.delete(key);
      }
      if (rateLimitStore.size <= RATE_LIMIT_MAX_BUCKETS * 0.75) {
        break;
      }
    }
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxAttempts - active.length),
    retryAfterSeconds: 0,
  };
}

export function resetAdminRateLimitForTests(): void {
  rateLimitStore.clear();
}

// ============================================================================
// ISOLATED EPHEMERAL SUPABASE AUTH CLIENT
// ============================================================================

const SUPABASE_AUTH_KEY_CANDIDATES = [
  'SUPABASE_ANON_KEY',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_SECRET_KEY',
] as const;

/**
 * Creates a fresh, non-persisted Supabase Auth client for password / OTP verification.
 * Intentionally NOT cached so user sign-in tokens never pollute the shared singleton
 * service_role database client returned by getSupabaseServerClient().
 */
export function createEphemeralSupabaseAuthClient(
  env: Record<string, string | undefined> = process.env,
): SupabaseClient | null {
  const { rawUrl } = resolveSupabaseEnv(env);
  let authKey: string | undefined;
  for (const name of SUPABASE_AUTH_KEY_CANDIDATES) {
    const val = stripWrappingQuotes(env[name]);
    if (val.length > 0) {
      authKey = val;
      break;
    }
  }

  const config = parseSupabaseConfig(rawUrl, authKey);
  if (!config) return null;

  try {
    return createClient(config.url, config.serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  } catch {
    return null;
  }
}
