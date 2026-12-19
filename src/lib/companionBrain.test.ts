import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decryptSecretValue,
  encryptSecretValue,
  isPlausibleGeminiApiKey,
  maskSecretHint,
} from './adminSecretsServer';
import { resolvePortfolioCmsDataFromRows } from './cmsValidation';
import {
  buildPortfolioGroundingContext,
  matchSmartFaq,
  parseAssistantResponse,
} from './companionBrain';

test('AES-256-GCM secret wrapper round-trips cleanly and rejects tampered ciphertext', () => {
  const key = 'test-secret-material-with-enough-length-32chars';
  const plaintext = 'AIzaSyFakeTestKey1234567890abcdef';
  const encrypted = encryptSecretValue(plaintext, key);
  assert.notEqual(encrypted.ciphertext, plaintext);
  assert.equal(decryptSecretValue(encrypted, key), plaintext);

  // Tamper ciphertext -> must throw
  assert.throws(() =>
    decryptSecretValue(
      { ...encrypted, ciphertext: encrypted.ciphertext.slice(0, -2) + 'AA' },
      key,
    ),
  );
  assert.equal(maskSecretHint(plaintext), 'AIza••••cdef');
  assert.equal(isPlausibleGeminiApiKey('short'), false);
  assert.equal(isPlausibleGeminiApiKey(plaintext), true);
});

test('grounding context excludes hidden work disks in Arcade-Only Mode', () => {
  const cms = resolvePortfolioCmsDataFromRows({
    profileRow: { data: { workbench: { workDisksEnabled: false } } },
    projectRows: [],
    certificateRows: [],
  });
  const ctx = buildPortfolioGroundingContext(cms);
  assert.ok(ctx.includes('ARCADE-ONLY MODE'));
  assert.ok(!ctx.includes('CRT disk: bloomhub-pos'));
});

test('Smart FAQ matcher answers BloomHub questions with open-project action chip', () => {
  const cms = resolvePortfolioCmsDataFromRows({
    profileRow: null,
    projectRows: [],
    certificateRows: [],
  });
  const reply = matchSmartFaq('Tell me about BloomHub POS', cms);
  assert.equal(reply.mode, 'faq_fallback');
  assert.ok(reply.reply.toLowerCase().includes('bloomhub'));
  assert.ok(reply.actions.some((a) => a.type === 'open-project' && a.target === 'bloomhub'));
});

test('parseAssistantResponse whitelists action targets and blocks arbitrary schemes/slugs', () => {
  const cms = resolvePortfolioCmsDataFromRows({
    profileRow: { data: { workbench: { workDisksEnabled: false } } },
    projectRows: [],
    certificateRows: [],
  });
  const raw = JSON.stringify({
    reply: 'Check out BloomHub!',
    actions: [
      { type: 'open-project', label: 'BloomHub', target: 'bloomhub' },
      { type: 'boot-disk', label: 'Hidden Disk', target: 'bloomhub-pos' },
      { type: 'open-url', label: 'Bad', target: 'javascript:alert(1)' },
      { type: 'open-project', label: 'Fake', target: 'nonexistent-slug' },
    ],
  });
  const parsed = parseAssistantResponse(raw, cms);
  assert.equal(parsed.reply, 'Check out BloomHub!');
  assert.equal(parsed.actions.length, 1);
  assert.equal(parsed.actions[0].target, 'bloomhub');
});
