import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeNextRunAt,
  parseCronExpression,
  sanitizeAiProposalDraft,
} from './aiCronEngine';

test('parseCronExpression accepts valid 5-field cron expressions and rejects malformed input', () => {
  const daily = parseCronExpression('0 8 * * *');
  assert.ok(daily);
  assert.ok(daily.minutes.has(0));
  assert.ok(daily.hours.has(8));
  assert.equal(daily.daysOfWeek.size, 7);

  const step = parseCronExpression('0 */6 * * 1,3,5');
  assert.ok(step);
  assert.deepEqual(Array.from(step.hours), [0, 6, 12, 18]);
  assert.deepEqual(Array.from(step.daysOfWeek), [1, 3, 5]);

  assert.equal(parseCronExpression('0 8 * *'), null);
  assert.equal(parseCronExpression('99 8 * * *'), null);
  assert.equal(parseCronExpression('invalid'), null);
});

test('computeNextRunAt finds a future timestamp strictly after fromDate', () => {
  const base = new Date('2026-12-19T12:00:00Z');
  const next = computeNextRunAt('30 * * * *', base, 'UTC');
  assert.ok(next);
  assert.ok(next.getTime() > base.getTime());
  assert.equal(next.getUTCMinutes(), 30);
});

test('sanitizeAiProposalDraft trims fields safely and rejects empty titles', () => {
  assert.equal(sanitizeAiProposalDraft({ title: 'x' }), null);
  const draft = sanitizeAiProposalDraft({
    title: '  Add KuryenTipid FAQ  ',
    rationale: 'Visitors asked 4 times.',
    payload: { question: 'What is KuryenTipid?' },
  });
  assert.ok(draft);
  assert.equal(draft.title, 'Add KuryenTipid FAQ');
  assert.equal(draft.payload.question, 'What is KuryenTipid?');
});
