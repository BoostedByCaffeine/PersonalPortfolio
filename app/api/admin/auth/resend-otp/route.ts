import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_CHALLENGE_TTL_MS,
  ADMIN_OTP_RESEND_COOLDOWN_SECONDS,
  checkAdminRateLimit,
  createEphemeralSupabaseAuthClient,
  readAdminAuthConfig,
  signAdminChallengeToken,
  verifyAdminChallengeToken,
} from '@/src/lib/adminAuth';
import { hashRequesterIp } from '@/src/lib/supabaseServer';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};

const RESEND_RATE_LIMIT_MAX = 3;
const RESEND_RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;

function isSupabaseRateLimitError(error: { status?: number; message?: string }): boolean {
  return (
    error.status === 429 ||
    /rate limit|security purposes|too many|once every/i.test(error.message ?? '')
  );
}

export async function POST(req: NextRequest) {
  const rateCheck = checkAdminRateLimit(
    `resend:${hashRequesterIp(req.headers)}`,
    RESEND_RATE_LIMIT_MAX,
    RESEND_RATE_LIMIT_WINDOW_MS,
  );
  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        error: `Please wait ${rateCheck.retryAfterSeconds}s before requesting another code.`,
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

  const otpClient = createEphemeralSupabaseAuthClient();
  if (!otpClient) {
    return NextResponse.json(
      {
        configured: false,
        error: 'Supabase Auth is not configured.',
      },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const { error: otpError } = await otpClient.auth.signInWithOtp({
      email: verified.email,
      options: {
        shouldCreateUser: false,
      },
    });

    if (otpError) {
      if (isSupabaseRateLimitError(otpError)) {
        return NextResponse.json(
          {
            error:
              'Verification email rate limit reached. Please wait a minute before resending.',
          },
          { status: 429, headers: NO_STORE_HEADERS },
        );
      }

      console.error('[api/admin/auth/resend-otp] signInWithOtp failed:', {
        status: otpError.status ?? null,
        code: otpError.code ?? null,
        message: otpError.message,
      });

      return NextResponse.json(
        { error: 'Could not resend verification code right now.' },
        { status: 502, headers: NO_STORE_HEADERS },
      );
    }

    const refreshedToken = signAdminChallengeToken(
      verified.email,
      config.sessionSecret,
    );

    return NextResponse.json(
      {
        challengeToken: refreshedToken,
        expiresInSeconds: Math.floor(ADMIN_CHALLENGE_TTL_MS / 1000),
        cooldownSeconds: ADMIN_OTP_RESEND_COOLDOWN_SECONDS,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    console.error('[api/admin/auth/resend-otp] Unexpected failure:', {
      message: err instanceof Error ? err.message : 'Unknown error',
    });
    return NextResponse.json(
      { error: 'Unable to resend verification code right now.' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
