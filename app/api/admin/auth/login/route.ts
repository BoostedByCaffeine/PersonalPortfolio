import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_CHALLENGE_TTL_MS,
  ADMIN_OTP_RESEND_COOLDOWN_SECONDS,
  checkAdminRateLimit,
  createEphemeralSupabaseAuthClient,
  isAllowedAdminEmail,
  readAdminAuthConfig,
  signAdminChallengeToken,
} from '@/src/lib/adminAuth';
import { hashRequesterIp } from '@/src/lib/supabaseServer';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};

const LOGIN_RATE_LIMIT_MAX = 5;
const LOGIN_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

function isSupabaseRateLimitError(error: { status?: number; message?: string }): boolean {
  return (
    error.status === 429 ||
    /rate limit|security purposes|too many|once every/i.test(error.message ?? '')
  );
}

export async function POST(req: NextRequest) {
  const rateCheck = checkAdminRateLimit(
    `login:${hashRequesterIp(req.headers)}`,
    LOGIN_RATE_LIMIT_MAX,
    LOGIN_RATE_LIMIT_WINDOW_MS,
  );
  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        error: `Too many sign-in attempts. Please wait ${rateCheck.retryAfterSeconds}s and try again.`,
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
        error:
          'Admin authentication is not configured yet. Set ADMIN_EMAIL and ADMIN_SESSION_SECRET in environment variables.',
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

  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!email || !password) {
    return NextResponse.json(
      { error: 'Email and password are required.' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  // Strictly match configured owner email without leaking whether an email exists
  if (!isAllowedAdminEmail(email, config.adminEmail)) {
    return NextResponse.json(
      { error: 'Invalid credentials.' },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  const authClient = createEphemeralSupabaseAuthClient();
  if (!authClient) {
    return NextResponse.json(
      {
        configured: false,
        error:
          'Supabase Auth is not configured. Verify SUPABASE_URL and SUPABASE_ANON_KEY (or SUPABASE_SERVICE_ROLE_KEY).',
      },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const { data: signInData, error: signInError } =
      await authClient.auth.signInWithPassword({
        email: config.adminEmail,
        password,
      });

    if (signInError || !signInData?.user) {
      return NextResponse.json(
        { error: 'Invalid credentials.' },
        { status: 401, headers: NO_STORE_HEADERS },
      );
    }

    // Use a separate clean ephemeral client to dispatch the Factor 2 email OTP
    const otpClient = createEphemeralSupabaseAuthClient();
    if (!otpClient) {
      return NextResponse.json(
        {
          configured: false,
          error: 'Supabase Auth client could not be initialized for OTP dispatch.',
        },
        { status: 503, headers: NO_STORE_HEADERS },
      );
    }

    const { error: otpError } = await otpClient.auth.signInWithOtp({
      email: config.adminEmail,
      options: {
        shouldCreateUser: false,
      },
    });

    if (otpError) {
      if (isSupabaseRateLimitError(otpError)) {
        return NextResponse.json(
          {
            error:
              'Verification email rate limit reached. Please wait a minute before requesting another code.',
          },
          { status: 429, headers: NO_STORE_HEADERS },
        );
      }

      console.error('[api/admin/auth/login] signInWithOtp failed:', {
        status: otpError.status ?? null,
        code: otpError.code ?? null,
        message: otpError.message,
      });

      return NextResponse.json(
        {
          error:
            'Credentials verified, but the verification code could not be emailed. Check Supabase Auth SMTP/email settings.',
        },
        { status: 502, headers: NO_STORE_HEADERS },
      );
    }

    const challengeToken = signAdminChallengeToken(
      config.adminEmail,
      config.sessionSecret,
    );

    return NextResponse.json(
      {
        challengeToken,
        expiresInSeconds: Math.floor(ADMIN_CHALLENGE_TTL_MS / 1000),
        cooldownSeconds: ADMIN_OTP_RESEND_COOLDOWN_SECONDS,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    console.error('[api/admin/auth/login] Unexpected failure:', {
      message: err instanceof Error ? err.message : 'Unknown error',
    });
    return NextResponse.json(
      { error: 'Unable to process sign-in right now. Please try again.' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
