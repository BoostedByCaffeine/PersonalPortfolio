import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import type { GeminiModelId } from './companionConfig';
import { getSupabaseServerClient, logSupabaseError } from './supabaseServer';

export const GEMINI_SECRET_KEY = 'gemini_api_key';

const HKDF_SALT = 'av-portfolio-admin-secrets-v1';
const HKDF_INFO = 'aes-256-gcm-secret-wrapping';
const MIN_SECRET_MATERIAL_LEN = 16;

export interface EncryptedSecretRecord {
  ciphertext: string; // base64
  iv: string; // base64 (12 bytes)
  authTag: string; // base64 (16 bytes)
}

export interface SecretStatusSummary {
  configured: boolean;
  source: 'admin_panel' | 'env' | 'none';
  keyHint: string;
  verifiedAt: string | null;
  updatedAt: string | null;
  encryptionReady: boolean;
}

function resolveWrappingKeyMaterial(
  env: Record<string, string | undefined> = process.env,
): string | null {
  const dedicated = (env.ADMIN_SECRETS_KEY ?? '').trim();
  if (dedicated.length >= MIN_SECRET_MATERIAL_LEN) return dedicated;
  const fallback = (env.ADMIN_SESSION_SECRET ?? '').trim();
  if (fallback.length >= MIN_SECRET_MATERIAL_LEN) return fallback;
  return null;
}

function deriveAesKey(material: string): Buffer {
  return Buffer.from(
    hkdfSync(
      'sha256',
      Buffer.from(material, 'utf8'),
      Buffer.from(HKDF_SALT, 'utf8'),
      Buffer.from(HKDF_INFO, 'utf8'),
      32,
    ),
  );
}

/**
 * Pure AES-256-GCM encryption helper for storing sensitive owner credentials
 * (such as imported Gemini API keys) in private `service_role`-only tables.
 */
export function encryptSecretValue(
  plaintext: string,
  keyMaterial: string,
): EncryptedSecretRecord {
  if (!plaintext) {
    throw new Error('Cannot encrypt an empty secret.');
  }
  const key = deriveAesKey(keyMaterial);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return {
    ciphertext: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
  };
}

/**
 * Pure AES-256-GCM decryption helper. Throws on tampered ciphertext, IV, tag, or wrong key.
 */
export function decryptSecretValue(
  record: EncryptedSecretRecord,
  keyMaterial: string,
): string {
  const key = deriveAesKey(keyMaterial);
  const iv = Buffer.from(record.iv, 'base64');
  const authTag = Buffer.from(record.authTag, 'base64');
  const ciphertext = Buffer.from(record.ciphertext, 'base64');
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function maskSecretHint(secret: string): string {
  const cleaned = secret.trim();
  if (cleaned.length <= 6) return '••••••';
  return `${cleaned.slice(0, 4)}••••${cleaned.slice(-4)}`;
}

export function isPlausibleGeminiApiKey(raw: string): boolean {
  const trimmed = raw.trim();
  return (
    trimmed.length >= 20 &&
    trimmed.length <= 256 &&
    !/\s/.test(trimmed) &&
    !/^my_|^your_|^placeholder/i.test(trimmed)
  );
}

/**
 * Returns non-secret status metadata for the Gemini API key in /admin.
 * NEVER returns plaintext secret material.
 */
export async function getGeminiSecretStatus(): Promise<SecretStatusSummary> {
  const encryptionReady = resolveWrappingKeyMaterial() !== null;
  const envKey = (process.env.GEMINI_API_KEY ?? '').trim();
  const hasValidEnv = isPlausibleGeminiApiKey(envKey);

  const supabase = getSupabaseServerClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('admin_secrets')
        .select('key, key_hint, verified_at, updated_at')
        .eq('key', GEMINI_SECRET_KEY)
        .maybeSingle();

      if (!error && data) {
        return {
          configured: true,
          source: 'admin_panel',
          keyHint: typeof data.key_hint === 'string' ? data.key_hint : '••••',
          verifiedAt:
            typeof data.verified_at === 'string' ? data.verified_at : null,
          updatedAt:
            typeof data.updated_at === 'string' ? data.updated_at : null,
          encryptionReady,
        };
      }
      if (error) {
        logSupabaseError(
          'adminSecretsServer',
          'Read admin_secrets status failed',
          error,
        );
      }
    } catch (err) {
      logSupabaseError(
        'adminSecretsServer',
        'Unexpected admin_secrets status error',
        err,
      );
    }
  }

  if (hasValidEnv) {
    return {
      configured: true,
      source: 'env',
      keyHint: maskSecretHint(envKey),
      verifiedAt: null,
      updatedAt: null,
      encryptionReady,
    };
  }

  return {
    configured: false,
    source: 'none',
    keyHint: '',
    verifiedAt: null,
    updatedAt: null,
    encryptionReady,
  };
}

/**
 * Resolves the active Gemini API key strictly on the server:
 * 1) Encrypted `admin_secrets['gemini_api_key']` (imported via /admin)
 * 2) Fallback to `process.env.GEMINI_API_KEY`
 */
export async function resolveActiveGeminiApiKey(): Promise<{
  apiKey: string;
  source: 'admin_panel' | 'env';
} | null> {
  const supabase = getSupabaseServerClient();
  const wrappingKey = resolveWrappingKeyMaterial();

  if (supabase && wrappingKey) {
    try {
      const { data, error } = await supabase
        .from('admin_secrets')
        .select('ciphertext, iv, auth_tag')
        .eq('key', GEMINI_SECRET_KEY)
        .maybeSingle();

      if (!error && data?.ciphertext && data?.iv && data?.auth_tag) {
        const decrypted = decryptSecretValue(
          {
            ciphertext: String(data.ciphertext),
            iv: String(data.iv),
            authTag: String(data.auth_tag),
          },
          wrappingKey,
        );
        if (isPlausibleGeminiApiKey(decrypted)) {
          return { apiKey: decrypted.trim(), source: 'admin_panel' };
        }
      }
    } catch (err) {
      logSupabaseError(
        'adminSecretsServer',
        'Decrypt admin_secrets gemini_api_key failed',
        err,
      );
    }
  }

  const envKey = (process.env.GEMINI_API_KEY ?? '').trim();
  if (isPlausibleGeminiApiKey(envKey)) {
    return { apiKey: envKey, source: 'env' };
  }

  return null;
}

export async function saveGeminiApiKey(
  rawApiKey: string,
): Promise<{ ok: true; keyHint: string } | { ok: false; error: string }> {
  const cleaned = rawApiKey.trim();
  if (!isPlausibleGeminiApiKey(cleaned)) {
    return {
      ok: false,
      error: 'Please enter a valid Gemini API key (no spaces or placeholder text).',
    };
  }

  const wrappingKey = resolveWrappingKeyMaterial();
  if (!wrappingKey) {
    return {
      ok: false,
      error:
        'Missing encryption secret. Set ADMIN_SECRETS_KEY or ADMIN_SESSION_SECRET (32+ chars) in Vercel.',
    };
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return { ok: false, error: 'Supabase is not configured.' };
  }

  const encrypted = encryptSecretValue(cleaned, wrappingKey);
  const keyHint = maskSecretHint(cleaned);
  const now = new Date().toISOString();

  const { error } = await supabase.from('admin_secrets').upsert(
    {
      key: GEMINI_SECRET_KEY,
      ciphertext: encrypted.ciphertext,
      iv: encrypted.iv,
      auth_tag: encrypted.authTag,
      key_hint: keyHint,
      verified_at: null,
      updated_at: now,
    },
    { onConflict: 'key' },
  );

  if (error) {
    logSupabaseError('adminSecretsServer', 'Upsert gemini_api_key failed', error);
    return {
      ok: false,
      error: 'Could not save encrypted key. Verify supabase/schema.sql Pass 3 has been applied.',
    };
  }

  return { ok: true, keyHint };
}

export async function deleteStoredGeminiApiKey(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return { ok: false, error: 'Supabase is not configured.' };
  }

  const { error } = await supabase
    .from('admin_secrets')
    .delete()
    .eq('key', GEMINI_SECRET_KEY);

  if (error) {
    logSupabaseError('adminSecretsServer', 'Delete gemini_api_key failed', error);
    return { ok: false, error: 'Could not remove stored API key.' };
  }

  return { ok: true };
}

export async function testGeminiConnection(
  model: GeminiModelId = 'gemini-2.5-flash',
): Promise<
  | { ok: true; latencyMs: number; model: string; source: 'admin_panel' | 'env' }
  | { ok: false; error: string }
> {
  const resolved = await resolveActiveGeminiApiKey();
  if (!resolved) {
    return {
      ok: false,
      error: 'No Gemini API key configured in /admin or environment.',
    };
  }

  const startedAt = Date.now();
  try {
    const ai = new GoogleGenAI({ apiKey: resolved.apiKey });
    const response = await ai.models.generateContent({
      model,
      contents: 'Reply with exactly: OK',
      config: {
        maxOutputTokens: 8,
        temperature: 0,
      },
    });
    const text = (response.text ?? '').trim();
    if (!text) {
      return { ok: false, error: 'Gemini responded with empty output.' };
    }

    const latencyMs = Date.now() - startedAt;

    if (resolved.source === 'admin_panel') {
      const supabase = getSupabaseServerClient();
      if (supabase) {
        await supabase
          .from('admin_secrets')
          .update({ verified_at: new Date().toISOString() })
          .eq('key', GEMINI_SECRET_KEY);
      }
    }

    return {
      ok: true,
      latencyMs,
      model,
      source: resolved.source,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Gemini connection failed.';
    return {
      ok: false,
      error: message.slice(0, 240),
    };
  }
}
