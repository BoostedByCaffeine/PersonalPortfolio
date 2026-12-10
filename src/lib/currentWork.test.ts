import assert from 'node:assert/strict';
import test from 'node:test';
import type { CurrentWorkItem } from './cmsTypes';
import { resolvePortfolioCmsDataFromRows } from './cmsValidation';
import {
  CURRENT_WORK_STAGE_PRESETS,
  formatCurrentWorkAdminStatus,
  isValidCurrentWorkId,
  normalizeCurrentWorkRow,
  sanitizeCurrentWorkPayload,
} from './currentWork';

test('isValidCurrentWorkId accepts safe identifiers and rejects unsafe characters', () => {
  assert.equal(isValidCurrentWorkId('wip-bloomhub-v2'), true);
  assert.equal(isValidCurrentWorkId('build_01'), true);
  assert.equal(isValidCurrentWorkId(''), false);
  assert.equal(isValidCurrentWorkId('   '), false);
  assert.equal(isValidCurrentWorkId('../etc/passwd'), false);
  assert.equal(isValidCurrentWorkId('bad id with spaces'), false);
});

test('sanitizeCurrentWorkPayload validates, trims, parses stack, and defaults stage', () => {
  const result = sanitizeCurrentWorkPayload({
    title: '  Spatial Audio Sequencer  ',
    stage: '   ',
    summary: 'Browser-native step sequencer with WebAudio synthesis.',
    current_focus: 'Wiring MIDI clock jitter compensation.',
    stack: 'TypeScript, WebAudio, Canvas 2D, typescript',
    preview_image_url: 'https://example.supabase.co/storage/v1/object/public/portfolio-media/projects/wip.webp',
    repo_url: 'https://github.com/antonvalois/sequencer',
    is_visible: true,
    sort_order: 2,
  });

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.record.id, 'wip-spatial-audio-sequencer');
    assert.equal(result.record.title, 'Spatial Audio Sequencer');
    assert.equal(result.record.stage, 'In Development');
    assert.deepEqual(result.record.stack, ['TypeScript', 'WebAudio', 'Canvas 2D']);
    assert.equal(result.record.is_visible, true);
    assert.equal(result.record.sort_order, 2);
  }
});

test('sanitizeCurrentWorkPayload rejects missing title and unsafe URL schemes', () => {
  const missingTitle = sanitizeCurrentWorkPayload({ title: '   ' });
  assert.equal(missingTitle.ok, false);

  const badPreview = sanitizeCurrentWorkPayload({
    title: 'Prototype',
    preview_image_url: 'javascript:alert(1)',
  });
  assert.equal(badPreview.ok, false);

  const badRepo = sanitizeCurrentWorkPayload({
    title: 'Prototype',
    repo_url: 'data:text/html,<script>alert(1)</script>',
  });
  assert.equal(badRepo.ok, false);

  const relativeRepo = sanitizeCurrentWorkPayload({
    title: 'Prototype',
    repo_url: '/local-path',
  });
  assert.equal(relativeRepo.ok, false);
});

test('normalizeCurrentWorkRow strips unsafe URLs and preserves valid custom stages', () => {
  assert.equal(CURRENT_WORK_STAGE_PRESETS.includes('Prototyping'), true);

  const normalized = normalizeCurrentWorkRow({
    id: 'wip-shader-lab',
    title: 'Monochrome Shader Lab',
    stage: 'Field Testing',
    summary: 'Custom GLSL halftone study.',
    current_focus: 'Benchmarking mobile frame times.',
    stack: ['Three.js', 'GLSL'],
    preview_image_url: 'javascript:void(0)',
    repo_url: 'https://github.com/antonvalois/shader-lab',
    is_visible: true,
    sort_order: 1,
    updated_at: '2026-06-01T10:00:00.000Z',
  });

  assert.ok(normalized);
  assert.equal(normalized.stage, 'Field Testing');
  assert.equal(normalized.preview_image_url, null);
  assert.equal(normalized.repo_url, 'https://github.com/antonvalois/shader-lab');
});

test('formatCurrentWorkAdminStatus reflects hidden vs live counts', () => {
  assert.equal(
    formatCurrentWorkAdminStatus([]),
    'Hidden on live portfolio (0 visible builds)',
  );
  assert.equal(
    formatCurrentWorkAdminStatus([{ is_visible: false }, { is_visible: false }]),
    'Hidden on live portfolio (0 visible builds)',
  );
  assert.equal(
    formatCurrentWorkAdminStatus([{ is_visible: true }, { is_visible: false }]),
    'Live on portfolio (1 visible)',
  );
  assert.equal(
    formatCurrentWorkAdminStatus([{ is_visible: true }, { is_visible: true }]),
    'Live on portfolio (2 visible)',
  );
});

test('resolvePortfolioCmsDataFromRows returns empty currentWork by default and filters/sorts visible items', () => {
  const emptyCms = resolvePortfolioCmsDataFromRows({
    profileRow: null,
    projectRows: [],
    certificateRows: [],
  });
  assert.deepEqual(emptyCms.currentWork, []);

  const rows: CurrentWorkItem[] = [
    {
      id: 'wip-hidden',
      title: 'Hidden Draft',
      stage: 'Scoping',
      summary: 'Not ready yet.',
      current_focus: 'Sketching architecture.',
      stack: ['Next.js'],
      preview_image_url: null,
      repo_url: null,
      is_visible: false,
      sort_order: 0,
      updated_at: '2026-06-03T10:00:00.000Z',
    },
    {
      id: 'wip-second',
      title: 'Second Visible',
      stage: 'Polishing',
      summary: 'Second in order.',
      current_focus: 'QA pass.',
      stack: ['React'],
      preview_image_url: null,
      repo_url: null,
      is_visible: true,
      sort_order: 2,
      updated_at: '2026-06-04T10:00:00.000Z',
    },
    {
      id: 'wip-first',
      title: 'First Visible',
      stage: 'Prototyping',
      summary: 'First in order.',
      current_focus: 'Core loop.',
      stack: ['TypeScript'],
      preview_image_url: null,
      repo_url: null,
      is_visible: true,
      sort_order: 1,
      updated_at: '2026-06-02T10:00:00.000Z',
    },
  ];

  const resolved = resolvePortfolioCmsDataFromRows({
    profileRow: null,
    projectRows: [],
    certificateRows: [],
    currentWorkRows: rows,
  });

  assert.deepEqual(
    resolved.currentWork.map((item) => item.id),
    ['wip-first', 'wip-second'],
  );
});
