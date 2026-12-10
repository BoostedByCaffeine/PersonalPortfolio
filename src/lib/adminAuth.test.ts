import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  ADMIN_CHALLENGE_TTL_MS,
  ADMIN_SESSION_TTL_MS,
  AQUAFLASK_CLICK_WINDOW_MS,
  advanceAquaFlaskClickWindow,
  checkAdminRateLimit,
  isAllowedAdminEmail,
  isValidSixDigitOtp,
  isValidUuid,
  readAdminAuthConfig,
  resetAdminRateLimitForTests,
  signAdminChallengeToken,
  signAdminSessionToken,
  verifyAdminChallengeToken,
  verifyAdminSessionToken,
} from './adminAuth';

const TEST_EMAIL = 'owner@portfolio-anton.dev';
const TEST_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef';
const OTHER_SECRET = 'fedcba9876543210fedcba9876543210fedcba9876543210';

describe('adminAuth configuration and validation helpers', () => {
  it('accepts valid ADMIN_EMAIL and 32+ char ADMIN_SESSION_SECRET', () => {
    const res = readAdminAuthConfig({
      ADMIN_EMAIL: '  Owner@Portfolio-Anton.dev ',
      ADMIN_SESSION_SECRET: `"${TEST_SECRET}"`,
    });
    assert.equal(res.configured, true);
    if (res.configured) {
      assert.equal(res.adminEmail, TEST_EMAIL);
      assert.equal(res.sessionSecret, TEST_SECRET);
    }
  });

  it('rejects missing, placeholder, or short secrets cleanly', () => {
    const missingBoth = readAdminAuthConfig({});
    assert.equal(missingBoth.configured, false);
    if (!missingBoth.configured) {
      assert.deepEqual(missingBoth.missing, [
        'ADMIN_EMAIL',
        'ADMIN_SESSION_SECRET',
      ]);
    }

    const shortSecret = readAdminAuthConfig({
      ADMIN_EMAIL: TEST_EMAIL,
      ADMIN_SESSION_SECRET: 'too-short-secret',
    });
    assert.equal(shortSecret.configured, false);
    if (!shortSecret.configured) {
      assert.deepEqual(shortSecret.missing, ['ADMIN_SESSION_SECRET']);
    }

    const placeholderEmail = readAdminAuthConfig({
      ADMIN_EMAIL: 'your_owner@email.com',
      ADMIN_SESSION_SECRET: TEST_SECRET,
    });
    assert.equal(placeholderEmail.configured, false);
  });

  it('matches allowed admin email case-insensitively and rejects mismatches', () => {
    assert.equal(isAllowedAdminEmail('OWNER@PORTFOLIO-ANTON.DEV', TEST_EMAIL), true);
    assert.equal(isAllowedAdminEmail(`  ${TEST_EMAIL}  `, TEST_EMAIL), true);
    assert.equal(isAllowedAdminEmail('intruder@portfolio-anton.dev', TEST_EMAIL), false);
    assert.equal(isAllowedAdminEmail('', TEST_EMAIL), false);
    assert.equal(isAllowedAdminEmail(null, TEST_EMAIL), false);
  });

  it('validates 6-to-8-digit OTPs and UUIDs strictly', () => {
    assert.equal(isValidSixDigitOtp('482910'), true);
    assert.equal(isValidSixDigitOtp(' 001234 '), true);
    assert.equal(isValidSixDigitOtp('1234567'), true);
    assert.equal(isValidSixDigitOtp('12345678'), true);
    assert.equal(isValidSixDigitOtp('12345'), false);
    assert.equal(isValidSixDigitOtp('123456789'), false);
    assert.equal(isValidSixDigitOtp('12a45678'), false);
    assert.equal(isValidSixDigitOtp(12345678), false);

    assert.equal(isValidUuid('550e8400-e29b-41d4-a716-446655440000'), true);
    assert.equal(isValidUuid('not-a-uuid'), false);
    assert.equal(isValidUuid(null), false);
  });
});

describe('adminAuth HMAC challenge & session tokens', () => {
  const baseNow = 1_750_000_000_000;

  it('signs and verifies a valid Factor-1 challenge token', () => {
    const token = signAdminChallengeToken(TEST_EMAIL, TEST_SECRET, baseNow);
    const verified = verifyAdminChallengeToken(
      token,
      TEST_SECRET,
      TEST_EMAIL,
      baseNow + 30_000,
    );
    assert.equal(verified.valid, true);
    if (verified.valid) {
      assert.equal(verified.email, TEST_EMAIL);
      assert.equal(verified.expiresAt, baseNow + ADMIN_CHALLENGE_TTL_MS);
    }
  });

  it('rejects expired challenge tokens', () => {
    const token = signAdminChallengeToken(TEST_EMAIL, TEST_SECRET, baseNow);
    const expired = verifyAdminChallengeToken(
      token,
      TEST_SECRET,
      TEST_EMAIL,
      baseNow + ADMIN_CHALLENGE_TTL_MS + 1,
    );
    assert.equal(expired.valid, false);
    if (!expired.valid) {
      assert.equal(expired.reason, 'expired');
    }
  });

  it('signs and verifies a valid 24h admin session token and rejects expiry', () => {
    const token = signAdminSessionToken(TEST_EMAIL, TEST_SECRET, baseNow);
    const valid = verifyAdminSessionToken(
      token,
      TEST_SECRET,
      TEST_EMAIL,
      baseNow + ADMIN_SESSION_TTL_MS - 1_000,
    );
    assert.equal(valid.valid, true);

    const expired = verifyAdminSessionToken(
      token,
      TEST_SECRET,
      TEST_EMAIL,
      baseNow + ADMIN_SESSION_TTL_MS + 1,
    );
    assert.equal(expired.valid, false);
    if (!expired.valid) {
      assert.equal(expired.reason, 'expired');
    }
  });

  it('rejects tampered payloads, wrong secrets, email mismatches, and cross-purpose tokens', () => {
    const challenge = signAdminChallengeToken(TEST_EMAIL, TEST_SECRET, baseNow);
    const session = signAdminSessionToken(TEST_EMAIL, TEST_SECRET, baseNow);

    // Tampered signature
    const [payloadB64, sigB64] = session.split('.');
    const flippedSig =
      (sigB64[0] === 'A' ? 'B' : 'A') + sigB64.slice(1);
    const tampered = verifyAdminSessionToken(
      `${payloadB64}.${flippedSig}`,
      TEST_SECRET,
      TEST_EMAIL,
      baseNow + 1000,
    );
    assert.equal(tampered.valid, false);
    if (!tampered.valid) {
      assert.equal(tampered.reason, 'invalid_signature');
    }

    // Wrong signing secret
    const wrongSecret = verifyAdminSessionToken(
      session,
      OTHER_SECRET,
      TEST_EMAIL,
      baseNow + 1000,
    );
    assert.equal(wrongSecret.valid, false);
    if (!wrongSecret.valid) {
      assert.equal(wrongSecret.reason, 'invalid_signature');
    }

    // Email mismatch (e.g. rotated ADMIN_EMAIL)
    const emailMismatch = verifyAdminSessionToken(
      session,
      TEST_SECRET,
      'different-owner@portfolio-anton.dev',
      baseNow + 1000,
    );
    assert.equal(emailMismatch.valid, false);
    if (!emailMismatch.valid) {
      assert.equal(emailMismatch.reason, 'email_mismatch');
    }

    // Challenge token cannot be substituted for session cookie
    const challengeAsSession = verifyAdminSessionToken(
      challenge,
      TEST_SECRET,
      TEST_EMAIL,
      baseNow + 1000,
    );
    assert.equal(challengeAsSession.valid, false);
    if (!challengeAsSession.valid) {
      assert.equal(challengeAsSession.reason, 'wrong_purpose');
    }

    // Session token cannot be substituted for challenge token
    const sessionAsChallenge = verifyAdminChallengeToken(
      session,
      TEST_SECRET,
      TEST_EMAIL,
      baseNow + 1000,
    );
    assert.equal(sessionAsChallenge.valid, false);
    if (!sessionAsChallenge.valid) {
      assert.equal(sessionAsChallenge.reason, 'wrong_purpose');
    }
  });
});

describe('checkAdminRateLimit', () => {
  beforeEach(() => {
    resetAdminRateLimitForTests();
  });

  it('enforces max attempts per sliding window and recovers after expiry', () => {
    const t0 = 1_750_000_000_000;
    const windowMs = 60_000;

    const r1 = checkAdminRateLimit('login:ip1', 2, windowMs, t0);
    assert.equal(r1.allowed, true);
    assert.equal(r1.remaining, 1);

    const r2 = checkAdminRateLimit('login:ip1', 2, windowMs, t0 + 10_000);
    assert.equal(r2.allowed, true);
    assert.equal(r2.remaining, 0);

    const r3 = checkAdminRateLimit('login:ip1', 2, windowMs, t0 + 20_000);
    assert.equal(r3.allowed, false);
    assert.equal(r3.retryAfterSeconds, 40);

    // After first attempt falls out of 60s window
    const r4 = checkAdminRateLimit('login:ip1', 2, windowMs, t0 + 61_000);
    assert.equal(r4.allowed, true);
  });
});

describe('advanceAquaFlaskClickWindow (hidden 3-click trigger)', () => {
  it('triggers on 3 clicks within 4000ms and resets the counter cleanly', () => {
    const first = advanceAquaFlaskClickWindow([], 1000);
    assert.equal(first.triggered, false);
    assert.equal(first.count, 1);
    assert.deepEqual(first.nextTimestamps, [1000]);

    const second = advanceAquaFlaskClickWindow(first.nextTimestamps, 2200);
    assert.equal(second.triggered, false);
    assert.equal(second.count, 2);
    assert.deepEqual(second.nextTimestamps, [1000, 2200]);

    const third = advanceAquaFlaskClickWindow(second.nextTimestamps, 4900);
    assert.equal(third.triggered, true);
    assert.equal(third.count, 0);
    assert.deepEqual(third.nextTimestamps, []);

    // Subsequent click starts a brand new window at count = 1
    const fourth = advanceAquaFlaskClickWindow(third.nextTimestamps, 5100);
    assert.equal(fourth.triggered, false);
    assert.equal(fourth.count, 1);
    assert.deepEqual(fourth.nextTimestamps, [5100]);
  });

  it('prunes clicks older than the 4000ms rolling window', () => {
    const first = advanceAquaFlaskClickWindow([], 1000);
    const second = advanceAquaFlaskClickWindow(first.nextTimestamps, 2500);
    // Click 3 arrives after click 1 is expired (> 4000ms after 1000)
    const third = advanceAquaFlaskClickWindow(
      second.nextTimestamps,
      1000 + AQUAFLASK_CLICK_WINDOW_MS + 100,
    );
    assert.equal(third.triggered, false);
    assert.equal(third.count, 2);
    assert.deepEqual(third.nextTimestamps, [
      2500,
      1000 + AQUAFLASK_CLICK_WINDOW_MS + 100,
    ]);

    // A quick next click completes 3 clicks within the window of [2500, 5100, 6200]
    const fourth = advanceAquaFlaskClickWindow(third.nextTimestamps, 6200);
    assert.equal(fourth.triggered, true);
    assert.deepEqual(fourth.nextTimestamps, []);
  });
});
