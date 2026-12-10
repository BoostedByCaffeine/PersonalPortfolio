import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  ADMIN_SESSION_COOKIE_NAME,
  readAdminAuthConfig,
  verifyAdminSessionToken,
} from './adminAuth';

export type ServerAdminSession =
  | { readonly authenticated: true; readonly email: string }
  | { readonly authenticated: false };

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};

/**
 * Verifies the httpOnly av_admin_session cookie inside Next.js Server Components
 * and Route Handlers. Always returns { authenticated: false } if unconfigured,
 * missing, tampered, expired, or rotated.
 */
export async function getServerAdminSession(): Promise<ServerAdminSession> {
  // Always read cookies() first so Next.js marks /admin as dynamic (ƒ) even when
  // ADMIN_EMAIL / ADMIN_SESSION_SECRET are not present during build-time prerender.
  const cookieStore = await cookies();
  const config = readAdminAuthConfig();
  if (!config.configured) {
    return { authenticated: false };
  }

  const rawToken = cookieStore.get(ADMIN_SESSION_COOKIE_NAME)?.value;
  if (!rawToken) {
    return { authenticated: false };
  }

  const verified = verifyAdminSessionToken(
    rawToken,
    config.sessionSecret,
    config.adminEmail,
  );
  if (!verified.valid) {
    return { authenticated: false };
  }

  return {
    authenticated: true,
    email: verified.email,
  };
}

/**
 * Guard helper for protected `/api/admin/*` endpoints.
 */
export async function requireAdminSession(): Promise<
  | { readonly ok: true; readonly email: string }
  | { readonly ok: false; readonly response: NextResponse }
> {
  const session = await getServerAdminSession();
  if (!session.authenticated) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Unauthorized.' },
        { status: 401, headers: NO_STORE_HEADERS },
      ),
    };
  }
  return { ok: true, email: session.email };
}
