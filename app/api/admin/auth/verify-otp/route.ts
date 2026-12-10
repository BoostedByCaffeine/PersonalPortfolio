import { NextRequest, NextResponse } from 'next/server';
import {
  buildAdminSessionCookieOptions,
  checkAdminRateLimit,
  createEphemeralSupabaseAuthClient,
  isValidSixDigitOtp,
  readAdminAuthConfig,
  signAdminSessionToken,
  verifyAdminChallengeToken,
} from '@/src/lib/adminAuth';
import { hashRequesterIp } from '@/src/lib/supabaseServer';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};

const VERIFY_RATE_LIMIT_MAX = 6;
const VERIFY_RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;

export async function POST(req: NextRequest) {
  const rateCheck = checkAdminRateLimit(
    `verify:${hashRequesterIp(req.headers)}`,
    VERIFY_RATE_LIMIT_MAX,
    VERIFY_RATE_LIMIT_WINDOW_MS,
  );
  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        error: `Too many verification attempts. Please wait ${rateCheck.retryAfterSeconds}s and try again.`,
      },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          'Retry-After': String(rateCheck.retryAfterSeconds),
        },
      },
    );
  }

  const config = readAdminAuthConfig();
  if (!config.configured) {
    return NextResponse.json(
      {
        configured: false,
        error: 'Admin authentication is not configured yet.',
      },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json(
        { error: 'Invalid request payload.' },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON request body.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const challengeToken =
    typeof body.challengeToken === 'string' ? body.challengeToken : '';
  const cleanOtp =
    typeof body.otp === 'string' || typeof body.otp === 'number'
      ? String(body.otp).replace(/\s+/g, '').trim()
      : '';

  const verified = verifyAdminChallengeToken(
    challengeToken,
    config.sessionSecret,
    config.adminEmail,
  );
  if (!verified.valid) {
    return NextResponse.json(
      { error: 'Verification challenge expired. Please sign in again.' },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  if (!isValidSixDigitOtp(cleanOtp)) {
    return NextResponse.json(
      { error: 'Enter the 6-digit verification code from your email.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const authClient = createEphemeralSupabaseAuthClient();
  if (!authClient) {
    return NextResponse.json(
      {
        configured: false,
        error: 'Supabase Auth is not configured.',
      },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  try {
    let verifyResult = await authClient.auth.verifyOtp({
      email: verified.email,
      token: cleanOtp,
      type: 'email',
    });

    if (verifyResult.error || !verifyResult.data?.user) {
      if (verifyResult.error) {
        console.error('[api/admin/auth/verify-otp] verifyOtp(type="email") failed:', {
          message: verifyResult.error.message,
          status: verifyResult.error.status,
          code: verifyResult.error.code,
        });
      }

      const fallbackResult = await authClient.auth.verifyOtp({
        email: verified.email,
        token: cleanOtp,
        type: 'magiclink',
      });

      if (fallbackResult.error) {
        console.error(
          '[api/admin/auth/verify-otp] verifyOtp(type="magiclink") failed:',
          {
            message: fallbackResult.error.message,
            status: fallbackResult.error.status,
            code: fallbackResult.error.code,
          },
        );
      }

      verifyResult = fallbackResult;
    }

    if (verifyResult.error || !verifyResult.data?.user) {
      return NextResponse.json(
        { error: 'Invalid or expired verification code.' },
        { status: 401, headers: NO_STORE_HEADERS },
      );
    }

    const sessionToken = signAdminSessionToken(
      verified.email,
      config.sessionSecret,
    );

    const response = NextResponse.json(
      { authenticated: true },
      { status: 200, headers: NO_STORE_HEADERS },
    );
    response.cookies.set({
      ...buildAdminSessionCookieOptions(),
      value: sessionToken,
    });
    return response;
  } catch (err) {
    console.error('[api/admin/auth/verify-otp] Unexpected failure:', {
      message: err instanceof Error ? err.message : 'Unknown error',
    });
    return NextResponse.json(
      { error: 'Unable to verify code right now. Please try again.' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
