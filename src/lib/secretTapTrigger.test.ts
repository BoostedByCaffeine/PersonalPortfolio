import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AQUAFLASK_CLICK_WINDOW_MS,
  AQUAFLASK_REQUIRED_CLICKS,
  advanceAquaFlaskClickWindow,
} from './aquaFlaskTrigger';
import {
  DEFAULT_SECRET_TRIGGER_CONFIG,
  advanceSecretTapWindow,
  createSecretTapTrigger,
} from './secretTapTrigger';

test('advanceSecretTapWindow tracks rolling taps, steps, and resets cleanly on unlock or expiry', () => {
  assert.equal(DEFAULT_SECRET_TRIGGER_CONFIG.requiredTaps, 3);

  const s1 = advanceSecretTapWindow([], 1000, { requiredTaps: 3, windowMs: 1500 });
  assert.equal(s1.triggered, false);
  assert.equal(s1.step, 1);
  assert.equal(s1.count, 1);

  const s2 = advanceSecretTapWindow(s1.nextTimestamps, 1800, {
    requiredTaps: 3,
    windowMs: 1500,
  });
  assert.equal(s2.triggered, false);
  assert.equal(s2.step, 2);

  // Tap outside window drops earlier tap
  const expired = advanceSecretTapWindow(s2.nextTimestamps, 4000, {
    requiredTaps: 3,
    windowMs: 1500,
  });
  assert.equal(expired.triggered, false);
  assert.equal(expired.step, 1);

  const s2b = advanceSecretTapWindow(expired.nextTimestamps, 4300, {
    requiredTaps: 3,
    windowMs: 1500,
  });
  const s3 = advanceSecretTapWindow(s2b.nextTimestamps, 4600, {
    requiredTaps: 3,
    windowMs: 1500,
  });
  assert.equal(s3.triggered, true);
  assert.equal(s3.step, 3);
  assert.equal(s3.count, 0);
  assert.deepEqual(s3.nextTimestamps, []);
});

test('createSecretTapTrigger emits step feedback and fires onUnlock for custom tap counts', () => {
  const steps: Array<{ step: number; mode: string }> = [];
  let unlocks = 0;

  const ctrl = createSecretTapTrigger({
    requiredTaps: 4,
    windowMs: 2000,
    feedbackMode: 'tactile',
    onStep: (step, mode) => steps.push({ step, mode }),
    onUnlock: () => {
      unlocks += 1;
    },
  });

  ctrl.tap(1000);
  ctrl.tap(1200);
  ctrl.tap(1400);
  assert.equal(unlocks, 0);
  ctrl.tap(1600);
  assert.equal(unlocks, 1);
  assert.deepEqual(steps, [
    { step: 1, mode: 'tactile' },
    { step: 2, mode: 'tactile' },
    { step: 3, mode: 'tactile' },
    { step: 4, mode: 'tactile' },
  ]);
});

test('advanceAquaFlaskClickWindow remains backward compatible with 3 clicks in 4000ms', () => {
  assert.equal(AQUAFLASK_CLICK_WINDOW_MS, 4000);
  assert.equal(AQUAFLASK_REQUIRED_CLICKS, 3);
  let res = advanceAquaFlaskClickWindow([], 100);
  res = advanceAquaFlaskClickWindow(res.nextTimestamps, 1500);
  assert.equal(res.triggered, false);
  assert.equal(res.count, 2);
  res = advanceAquaFlaskClickWindow(res.nextTimestamps, 3500);
  assert.equal(res.triggered, true);
  assert.equal(res.count, 0);
});
