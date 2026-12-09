import assert from 'node:assert/strict';
import test from 'node:test';
import { getDisksByGroup } from '../components/hero-workbench/data/diskManifest';
import { IdleBiosApp } from '../components/hero-workbench/engine/disks/IdleBiosApp';
import {
  DEFAULT_MOBILE_BIOS_TAB,
  formatBiosTwoDigit,
  getMobileBiosCanvasLayout,
  getMobileBiosCounts,
  getMobileBiosHeaderStatus,
  getMobileBiosPageSlice,
  getMobileBiosRowView,
  hitTestMobileBiosCanvas,
  MOBILE_BIOS_ARCADE_TAB_RECT,
  MOBILE_BIOS_NEXT_RECT,
  MOBILE_BIOS_PREV_RECT,
  MOBILE_BIOS_ROWS_PER_PAGE,
  MOBILE_BIOS_WORK_TAB_RECT,
  selectMobileBiosDisks,
} from './mobileBiosMenu';
import {
  containsBlockedLanguage,
  containsBlockedUrl,
  formatEditorialNoteDate,
  formatLatestDispatchLine,
  isHoneypotTripped,
  validateNoteSubmission,
  VISITOR_NOTE_ROLES,
} from './notesValidation';
import {
  computeRocketIdlePose,
  ROCKET_ESTIMATED_TRIANGLES,
  ROCKET_IGNITION_MS,
  ROCKET_LAUNCH_MS,
  ROCKET_MAX_TRIANGLE_BUDGET,
  ROCKET_ROLL_DURATION_S,
  ROCKET_ROLL_PERIOD_S,
  ROCKET_TOTAL_LIFTOFF_MS,
  SCROLL_RESET_TOP_THRESHOLD,
  SHOW_SCROLL_THRESHOLD,
} from './rocketScroll';
import {
  formatBiosSessionReadout,
  formatBiosSessionTag,
  formatEditorialVisitCount,
  formatOdometerDigits,
  isLikelyBotUserAgent,
  markVisitLoggedForSession,
  ODOMETER_MIN_DIGITS,
  shouldLogVisitForSession,
  VISIT_SESSION_STORAGE_KEY,
} from './telemetry';
import {
  classifySupabaseError,
  detectSupabaseKeyKind,
  getSupabaseDiagnosticHint,
  getSupabaseServerClient,
  parseSupabaseConfig,
  resolveSupabaseEnv,
} from './supabaseServer';

test('notesValidation accepts clean notes and rejects invalid lengths, unknown roles, URLs, profanity, and honeypot', () => {
  assert.deepEqual(VISITOR_NOTE_ROLES, [
    'Visitor',
    'Designer',
    'Developer',
    'Collaborator',
    'Recruiter',
  ]);

  const valid = validateNoteSubmission({
    author_name: '  Maya   Lin  ',
    author_role: 'Designer',
    message: 'Loved the monochrome 3D CRT workbench and BloomHub case study.',
  });
  assert.equal(valid.status, 'valid');
  if (valid.status === 'valid') {
    assert.equal(valid.data.author_name, 'Maya Lin');
    assert.equal(valid.data.author_role, 'Designer');
  }

  // Length guards
  assert.equal(
    validateNoteSubmission({
      author_name: 'A',
      author_role: 'Visitor',
      message: 'Nice work!',
    }).status,
    'invalid',
  );
  assert.equal(
    validateNoteSubmission({
      author_name: 'A'.repeat(33),
      author_role: 'Visitor',
      message: 'Nice work!',
    }).status,
    'invalid',
  );
  assert.equal(
    validateNoteSubmission({
      author_name: 'Maya',
      author_role: 'Visitor',
      message: 'Hi!',
    }).status,
    'invalid',
  );
  assert.equal(
    validateNoteSubmission({
      author_name: 'Maya',
      author_role: 'Visitor',
      message: 'x'.repeat(181),
    }).status,
    'invalid',
  );

  // Strict role whitelist
  assert.equal(
    validateNoteSubmission({
      author_name: 'Maya',
      author_role: 'Admin',
      message: 'Great portfolio build!',
    }).status,
    'invalid',
  );

  // URL / domain spam blocking
  assert.equal(containsBlockedUrl('Check https://spam.example now'), true);
  assert.equal(containsBlockedUrl('Visit www.example.com'), true);
  assert.equal(containsBlockedUrl('Buy links at promo.io'), true);
  assert.equal(containsBlockedUrl('Loved v2.6 BIOS and BloomHub POS'), false);
  assert.equal(
    validateNoteSubmission({
      author_name: 'Maya',
      author_role: 'Visitor',
      message: 'Check out https://evil.test for free clicks',
    }).status,
    'invalid',
  );

  // Basic profanity filter
  assert.equal(containsBlockedLanguage('Great minimalist typography'), false);
  assert.equal(containsBlockedLanguage('What a shitty template'), true);

  // Honeypot trap
  assert.equal(isHoneypotTripped(''), false);
  assert.equal(isHoneypotTripped('   '), false);
  assert.equal(isHoneypotTripped('https://bot.example'), true);
  assert.equal(
    validateNoteSubmission({
      author_name: 'Bot',
      author_role: 'Visitor',
      message: 'Hello world',
      website: 'https://bot.example',
    }).status,
    'honeypot',
  );
});

test('notesValidation formats editorial dates and CRT latest dispatch lines cleanly', () => {
  assert.equal(formatEditorialNoteDate('2026-12-09T08:15:00.000Z'), '2026.12.09');
  assert.equal(formatEditorialNoteDate('not-a-date'), '----.--.--');

  assert.equal(formatLatestDispatchLine(null), null);
  const shortLine = formatLatestDispatchLine({
    author_name: 'Maya',
    message: 'Clean CRT desk!',
  });
  assert.equal(shortLine, 'MAYA: "Clean CRT desk!"');

  const longLine = formatLatestDispatchLine(
    {
      author_name: 'Alexander',
      message:
        'This is a very long dispatch message meant to test clean ellipsis truncation on the 640px CRT canvas.',
    },
    44,
  );
  assert.ok(longLine !== null && longLine.length <= 45 && longLine.endsWith('…"'));
});

test('telemetry formats editorial visit counts, BIOS session tags, bot detection, and sessionStorage deduplication', () => {
  assert.equal(formatEditorialVisitCount(null), '—');
  assert.equal(formatEditorialVisitCount(0), '00,000');
  assert.equal(formatEditorialVisitCount(418), '00,418');
  assert.equal(formatEditorialVisitCount(12450), '12,450');
  assert.equal(formatEditorialVisitCount(123456), '123,456');

  assert.equal(formatBiosSessionTag(null), null);
  assert.equal(formatBiosSessionTag(418), 'SESSION #00418');
  assert.equal(formatBiosSessionTag(123456), 'SESSION #123456');

  // CRT BIOS always-present readout replaces 00000 with real zero-padded visit count
  assert.equal(formatBiosSessionReadout(null), 'SESSION #00000');
  assert.equal(formatBiosSessionReadout(418), 'SESSION #00418');

  // 5-tile Split-Flap / Odometer digit array formatting
  assert.equal(ODOMETER_MIN_DIGITS, 5);
  assert.deepEqual(formatOdometerDigits(null, { loading: true }), [
    '0',
    '0',
    '0',
    '0',
    '0',
  ]);
  assert.deepEqual(formatOdometerDigits(null, { loading: false }), [
    '-',
    '-',
    '-',
    '-',
    '-',
  ]);
  assert.deepEqual(formatOdometerDigits(418), ['0', '0', '4', '1', '8']);
  assert.deepEqual(formatOdometerDigits(123456), [
    '1',
    '2',
    '3',
    '4',
    '5',
    '6',
  ]);

  assert.equal(
    isLikelyBotUserAgent('Mozilla/5.0 (compatible; Googlebot/2.1)'),
    true,
  );
  assert.equal(isLikelyBotUserAgent('curl/8.4.0'), true);
  assert.equal(
    isLikelyBotUserAgent(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
    ),
    false,
  );

  // Session deduplication via sessionStorage key
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
  assert.equal(shouldLogVisitForSession(mockStorage), true);
  markVisitLoggedForSession(mockStorage);
  assert.equal(store.get(VISIT_SESSION_STORAGE_KEY), '1');
  assert.equal(shouldLogVisitForSession(mockStorage), false);
});

test('mobileBiosMenu derives live counts, Arcade-first default, 4-row pagination, and deterministic CRT canvas hit-testing', () => {
  const workDisks = getDisksByGroup('work');
  const arcadeDisks = getDisksByGroup('arcade');

  assert.equal(DEFAULT_MOBILE_BIOS_TAB, 'arcade');
  assert.equal(MOBILE_BIOS_ROWS_PER_PAGE, 4);
  assert.equal(formatBiosTwoDigit(4), '04');
  assert.equal(formatBiosTwoDigit(11), '11');

  const counts = getMobileBiosCounts(workDisks, arcadeDisks);
  assert.equal(counts.work, 4);
  assert.equal(counts.arcade, 7);
  assert.equal(counts.workLabel, '[WORK 04]');
  assert.equal(counts.arcadeLabel, '[ARCADE 07]');

  assert.equal(selectMobileBiosDisks('work', workDisks, arcadeDisks).length, 4);
  assert.equal(selectMobileBiosDisks('arcade', workDisks, arcadeDisks).length, 7);

  assert.equal(getMobileBiosHeaderStatus('IDLE', null), 'READY');
  assert.equal(getMobileBiosHeaderStatus('INSERTING', null), 'BOOTING');
  assert.equal(getMobileBiosHeaderStatus('PLAYING', 'super-tonio'), 'BOOTING');

  const idleRow = getMobileBiosRowView(0, 'super-tonio', null, 'IDLE', null);
  assert.deepEqual(idleRow, {
    indexLabel: '01',
    isRunning: false,
    isBooting: false,
    actionLabel: '[BOOT]',
  });

  const bootingRow = getMobileBiosRowView(
    0,
    'super-tonio',
    'super-tonio',
    'PLAYING',
    'super-tonio',
  );
  assert.equal(bootingRow.isBooting, true);
  assert.equal(bootingRow.actionLabel, 'BOOTING...');

  const runningRow = getMobileBiosRowView(
    0,
    'super-tonio',
    'super-tonio',
    'PLAYING',
    null,
  );
  assert.equal(runningRow.isRunning, true);
  assert.equal(runningRow.actionLabel, '> RUNNING');

  // Pagination: Arcade (7 disks) splits cleanly into PAGE 1/2 (4 rows) and PAGE 2/2 (3 rows)
  const arcadePage1 = getMobileBiosPageSlice('arcade', 0, workDisks, arcadeDisks);
  assert.equal(arcadePage1.disks.length, 4);
  assert.equal(arcadePage1.totalPages, 2);
  assert.equal(arcadePage1.hasPrev, false);
  assert.equal(arcadePage1.hasNext, true);
  assert.equal(arcadePage1.pageReadout, 'PAGE 1/2');

  const arcadePage2 = getMobileBiosPageSlice('arcade', 99, workDisks, arcadeDisks);
  assert.equal(arcadePage2.pageIndex, 1);
  assert.equal(arcadePage2.disks.length, 3);
  assert.equal(arcadePage2.hasPrev, true);
  assert.equal(arcadePage2.hasNext, false);
  assert.equal(arcadePage2.pageReadout, 'PAGE 2/2');

  // Work (4 disks) stays on a single page with no prev/next active
  const workPage = getMobileBiosPageSlice('work', 0, workDisks, arcadeDisks);
  assert.equal(workPage.totalPages, 1);
  assert.equal(workPage.disks.length, 4);
  assert.equal(workPage.hasPrev, false);
  assert.equal(workPage.hasNext, false);
  assert.equal(workPage.pageReadout, 'PAGE 1/1');

  // Native CRT canvas hit-testing (640x480 logical space)
  const layoutP1 = getMobileBiosCanvasLayout('arcade', 0, workDisks, arcadeDisks);
  assert.deepEqual(
    hitTestMobileBiosCanvas(
      MOBILE_BIOS_WORK_TAB_RECT.x + 12,
      MOBILE_BIOS_WORK_TAB_RECT.y + 12,
      layoutP1,
    ),
    { kind: 'tab', tab: 'work' },
  );
  assert.deepEqual(
    hitTestMobileBiosCanvas(
      MOBILE_BIOS_ARCADE_TAB_RECT.x + 12,
      MOBILE_BIOS_ARCADE_TAB_RECT.y + 12,
      layoutP1,
    ),
    { kind: 'tab', tab: 'arcade' },
  );
  const firstRow = layoutP1.rows[0];
  assert.deepEqual(
    hitTestMobileBiosCanvas(
      firstRow.rect.x + 40,
      firstRow.rect.y + 20,
      layoutP1,
    ),
    { kind: 'disk', diskId: firstRow.disk.id, rowIndex: 0 },
  );
  // Prev inactive on Page 1, Next active on Page 1
  assert.equal(
    hitTestMobileBiosCanvas(
      MOBILE_BIOS_PREV_RECT.x + 20,
      MOBILE_BIOS_PREV_RECT.y + 16,
      layoutP1,
    ),
    null,
  );
  assert.deepEqual(
    hitTestMobileBiosCanvas(
      MOBILE_BIOS_NEXT_RECT.x + 20,
      MOBILE_BIOS_NEXT_RECT.y + 16,
      layoutP1,
    ),
    { kind: 'next' },
  );

  // Page 2 enables Prev and disables Next
  const layoutP2 = getMobileBiosCanvasLayout('arcade', 1, workDisks, arcadeDisks);
  assert.deepEqual(
    hitTestMobileBiosCanvas(
      MOBILE_BIOS_PREV_RECT.x + 20,
      MOBILE_BIOS_PREV_RECT.y + 16,
      layoutP2,
    ),
    { kind: 'prev' },
  );
  assert.equal(
    hitTestMobileBiosCanvas(
      MOBILE_BIOS_NEXT_RECT.x + 20,
      MOBILE_BIOS_NEXT_RECT.y + 16,
      layoutP2,
    ),
    null,
  );
  assert.equal(hitTestMobileBiosCanvas(4, 4, layoutP1), null);
  assert.equal(hitTestMobileBiosCanvas(Number.NaN, 100, layoutP1), null);
});

test('IdleBiosApp invalidates render signature cleanly when telemetry visits or latest dispatch updates', () => {
  const bios = new IdleBiosApp();
  bios.setChristmasOverride(false);
  const sigInitial = bios.getRenderSignature();

  assert.equal(bios.setTelemetry(418, null), true);
  const sigVisits = bios.getRenderSignature();
  assert.notEqual(sigVisits, sigInitial);
  assert.ok(sigVisits.includes('|s:418'));

  // No-op update returns false
  assert.equal(bios.setTelemetry(418, null), false);

  // Dispatch update invalidates signature
  assert.equal(bios.setTelemetry(418, 'MAYA: "Clean workbench!"'), true);
  const sigDispatch = bios.getRenderSignature();
  assert.notEqual(sigDispatch, sigVisits);
  assert.ok(sigDispatch.includes('MAYA: "Clean workbench!"'));
});

test('rocketScroll constants, <4000 high-craft capsule budget, and zero-G idle/hover choreography behave deterministically', () => {
  assert.equal(SHOW_SCROLL_THRESHOLD, 400);
  assert.equal(SCROLL_RESET_TOP_THRESHOLD, 80);
  assert.equal(ROCKET_IGNITION_MS, 160);
  assert.equal(ROCKET_LAUNCH_MS, 680);
  assert.equal(ROCKET_TOTAL_LIFTOFF_MS, 840);
  assert.equal(ROCKET_MAX_TRIANGLE_BUDGET, 4000);
  assert.ok(ROCKET_ESTIMATED_TRIANGLES < ROCKET_MAX_TRIANGLE_BUDGET);

  // Calm zero-G idle keeps porthole front-facing (|rotY| <= 0.40 rad) between 12s rolls
  const calmIdle = computeRocketIdlePose(2.4, false);
  assert.equal(calmIdle.isRolling, false);
  assert.ok(Math.abs(calmIdle.rotY) <= 0.4);
  assert.ok(calmIdle.pilotGlow > 0.15 && calmIdle.pilotGlow < 0.45);

  // Mid-roll inside the periodic 12s window advances through a full 360° telemetry spin
  const midRollTime = ROCKET_ROLL_PERIOD_S - ROCKET_ROLL_DURATION_S * 0.5;
  const rolling = computeRocketIdlePose(midRollTime, false);
  assert.equal(rolling.isRolling, true);
  assert.ok(rolling.rotY > Math.PI * 0.6 && rolling.rotY < Math.PI * 1.4);

  // Hover snaps to upright launch attitude with elevated pre-ignition pilot glow
  const hoveredPose = computeRocketIdlePose(midRollTime, true);
  assert.equal(hoveredPose.isRolling, false);
  assert.equal(hoveredPose.rotY, 0);
  assert.ok(hoveredPose.pilotGlow >= 0.6);
});

test('parseSupabaseConfig, getSupabaseServerClient, and classifySupabaseError handle keys and diagnostic codes safely', () => {
  assert.equal(parseSupabaseConfig('', 'secret-key'), null);
  assert.equal(parseSupabaseConfig('""', '""'), null);
  assert.equal(parseSupabaseConfig('MY_SUPABASE_URL', 'secret-key'), null);
  assert.equal(
    parseSupabaseConfig('https://xyz.supabase.co', 'MY_SUPABASE_SERVICE_ROLE_KEY'),
    null,
  );
  assert.equal(
    parseSupabaseConfig('not-a-valid-url', 'secret-key'),
    null,
  );
  assert.equal(
    parseSupabaseConfig('ftp://xyz.supabase.co', 'secret-key'),
    null,
  );
  assert.equal(
    parseSupabaseConfig('javascript:alert(1)', 'secret-key'),
    null,
  );
  assert.equal(
    parseSupabaseConfig('https://your-project.supabase.co', 'secret-key'),
    null,
  );

  // Accepts modern sb_secret_* keys and legacy JWT service_role keys, stripping quotes & trailing slash
  assert.deepEqual(
    parseSupabaseConfig(
      '"https://proj123.supabase.co/"',
      '"sb_secret_live_example_key_12345"',
    ),
    {
      url: 'https://proj123.supabase.co',
      serviceRoleKey: 'sb_secret_live_example_key_12345',
    },
  );
  assert.deepEqual(
    parseSupabaseConfig(
      'proj123.supabase.co',
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.payload.sig',
    ),
    {
      url: 'https://proj123.supabase.co',
      serviceRoleKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.payload.sig',
    },
  );

  // Auto-heals common Vercel dashboard copy-paste mistakes (Dashboard URL, db. host, /rest/v1, Bearer/newlines)
  assert.deepEqual(
    parseSupabaseConfig(
      'https://supabase.com/dashboard/project/abcdefghijkl/settings/api',
      'Bearer sb_secret_clean_123\n',
    ),
    {
      url: 'https://abcdefghijkl.supabase.co',
      serviceRoleKey: 'sb_secret_clean_123',
    },
  );
  assert.deepEqual(
    parseSupabaseConfig(
      'https://db.proj123.supabase.co/rest/v1/',
      'SUPABASE_SERVICE_ROLE_KEY="sb_secret_trimmed_456"',
    ),
    {
      url: 'https://proj123.supabase.co',
      serviceRoleKey: 'sb_secret_trimmed_456',
    },
  );
  assert.equal(
    parseSupabaseConfig('https://supabase.com/dashboard', 'sb_secret_123'),
    null,
  );

  // Diagnostic error classification never leaks secrets and distinguishes root causes
  assert.equal(
    classifySupabaseError({ status: 401, message: 'Invalid API key' }),
    'ERR_AUTH_KEY',
  );
  assert.equal(
    classifySupabaseError({ code: 'PGRST301', message: 'JWT expired' }),
    'ERR_AUTH_KEY',
  );
  assert.equal(
    classifySupabaseError({
      code: '42501',
      message: 'permission denied for table visitor_notes',
    }),
    'ERR_RLS_PERMISSION',
  );
  assert.equal(
    classifySupabaseError({
      code: 'PGRST202',
      message: 'Could not find the function public.increment_site_visits in the schema cache',
    }),
    'ERR_SCHEMA',
  );
  assert.equal(
    classifySupabaseError({
      code: '42P01',
      message: 'relation "public.visitor_notes" does not exist',
    }),
    'ERR_SCHEMA',
  );
  assert.equal(
    classifySupabaseError({ code: '57014', message: 'statement timeout' }),
    'ERR_DB',
  );
  assert.equal(
    classifySupabaseError({ message: 'TypeError: fetch failed (ENOTFOUND)' }),
    'ERR_NETWORK_FETCH',
  );
  assert.equal(
    classifySupabaseError({ status: 540, message: 'Project is paused' }),
    'ERR_PROJECT_PAUSED',
  );
  assert.equal(
    classifySupabaseError({ status: 404, message: '<!doctype html>Not Found' }),
    'ERR_INVALID_URL_TARGET',
  );
  assert.equal(
    classifySupabaseError({
      message: 'TypeError: Cannot convert argument to a ByteString',
    }),
    'ERR_INVALID_KEY_HEADER',
  );
  assert.equal(
    classifySupabaseError({
      code: '23514',
      message: 'new row violates check constraint',
    }),
    'ERR_CHECK_CONSTRAINT',
  );
  assert.ok(getSupabaseDiagnosticHint('ERR_PROJECT_PAUSED').includes('paused'));
  assert.ok(getSupabaseDiagnosticHint('ERR_NETWORK_FETCH').includes('SUPABASE_URL'));
  assert.equal(
    classifySupabaseError({ code: 'P0429', message: 'Rate limit reached' }),
    'ERR_RATE_LIMIT',
  );
  assert.equal(
    classifySupabaseError(
      { code: '42501', message: 'new row violates row-level security policy' },
      'anon',
    ),
    'ERR_ANON_KEY_RLS',
  );

  // Key kind classification distinguishes service_role/secret vs anon/publishable safely
  const anonJwtPayload = Buffer.from(JSON.stringify({ role: 'anon' })).toString('base64url');
  const serviceJwtPayload = Buffer.from(JSON.stringify({ role: 'service_role' })).toString('base64url');
  assert.equal(detectSupabaseKeyKind('sb_secret_abc123'), 'service_role');
  assert.equal(detectSupabaseKeyKind('sb_publishable_abc123'), 'anon');
  assert.equal(detectSupabaseKeyKind(`hdr.${anonJwtPayload}.sig`), 'anon');
  assert.equal(detectSupabaseKeyKind(`hdr.${serviceJwtPayload}.sig`), 'service_role');
  assert.equal(detectSupabaseKeyKind(''), 'unknown');

  // Env resolution supports both manual names and Vercel-Supabase Marketplace integration aliases
  const vercelResolved = resolveSupabaseEnv({
    NEXT_PUBLIC_SUPABASE_URL: 'https://vercel-proj.supabase.co',
    SUPABASE_SECRET_KEY: 'sb_secret_from_vercel',
  });
  assert.equal(vercelResolved.urlSource, 'NEXT_PUBLIC_SUPABASE_URL');
  assert.equal(vercelResolved.keySource, 'SUPABASE_SECRET_KEY');
  assert.deepEqual(
    parseSupabaseConfig(vercelResolved.rawUrl, vercelResolved.rawKey),
    {
      url: 'https://vercel-proj.supabase.co',
      serviceRoleKey: 'sb_secret_from_vercel',
    },
  );

  // Runtime guard: invalid env values must return null instead of throwing "Invalid supabaseUrl"
  const prevUrl = process.env.SUPABASE_URL;
  const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  try {
    process.env.SUPABASE_URL = 'invalid-url-value';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'some-key';
    assert.equal(getSupabaseServerClient(), null);
  } finally {
    if (prevUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = prevUrl;
    if (prevKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;
  }
});
