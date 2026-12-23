import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeCurlDisplacement,
  computeFeedCadenceProgress,
  cycleNotePaperStock,
  formatNoteTimestamp,
  normalizeNotePaperStockId,
  partitionNotesBySlipCap,
} from './notePrinter';
import { encodeBarcode1D, generateQrMatrix } from './qrMatrix';
import {
  DEFAULT_NOTE_PRINTER_CONFIG,
  HERO_TO_PRINTER_SYNC_MAP,
  resolveHeroSyncedNotePrinter,
} from './siteExperience';

test('normalizeNotePaperStockId maps legacy stocks and cycles all 5 curated stocks', () => {
  assert.equal(normalizeNotePaperStockId('vellum'), 'thermal-white');
  assert.equal(normalizeNotePaperStockId('cream'), 'archive-cream');
  assert.equal(normalizeNotePaperStockId('slate'), 'blueprint-grid');
  assert.equal(normalizeNotePaperStockId('charcoal'), 'inverted-carbon');
  assert.equal(normalizeNotePaperStockId('botanical-kraft'), 'botanical-kraft');
  assert.equal(normalizeNotePaperStockId('unknown', 'archive-cream'), 'archive-cream');

  assert.equal(cycleNotePaperStock('thermal-white'), 'archive-cream');
  assert.equal(cycleNotePaperStock('archive-cream'), 'blueprint-grid');
  assert.equal(cycleNotePaperStock('blueprint-grid'), 'botanical-kraft');
  assert.equal(cycleNotePaperStock('botanical-kraft'), 'inverted-carbon');
  assert.equal(cycleNotePaperStock('inverted-carbon'), 'thermal-white');
});

test('resolveHeroSyncedNotePrinter maps all 4 hero scenes when autoSyncWithHero is true', () => {
  const base = { ...DEFAULT_NOTE_PRINTER_CONFIG, autoSyncWithHero: true };
  for (const sceneId of ['workbench', 'signal-lab', 'gachapon', 'potting-bench'] as const) {
    const resolved = resolveHeroSyncedNotePrinter(base, sceneId);
    assert.equal(resolved.chassisFinish, HERO_TO_PRINTER_SYNC_MAP[sceneId].chassisFinish);
    assert.equal(resolved.paperStock, HERO_TO_PRINTER_SYNC_MAP[sceneId].paperStock);
    assert.equal(resolved.inkTone, HERO_TO_PRINTER_SYNC_MAP[sceneId].inkTone);
  }

  const manual = {
    ...DEFAULT_NOTE_PRINTER_CONFIG,
    autoSyncWithHero: false,
    chassisFinish: 'matte-obsidian' as const,
  };
  assert.equal(
    resolveHeroSyncedNotePrinter(manual, 'potting-bench').chassisFinish,
    'matte-obsidian',
  );
});

test('partitionNotesBySlipCap, formatNoteTimestamp, feed cadence & curl helpers behave cleanly', () => {
  const sample = Array.from({ length: 20 }, (_, i) => ({ id: i + 1 }));
  const split = partitionNotesBySlipCap(sample, 6);
  assert.equal(split.visible.length, 6);
  assert.equal(split.archived.length, 14);

  const now = Date.parse('2026-12-23T12:00:00.000Z');
  assert.equal(formatNoteTimestamp('2026-12-23T11:46:00.000Z', 'relative', now), '14m ago');
  assert.equal(formatNoteTimestamp('2026-12-23T11:46:00.000Z', 'exact', now), '2026.12.23 11:46');
  assert.equal(formatNoteTimestamp('2026-12-23T11:59:45.000Z', 'relative', now), 'just now');
  assert.equal(formatNoteTimestamp('invalid', 'relative', now), '----.--.--');

  assert.equal(computeFeedCadenceProgress(0.2, 'instant'), 1);
  assert.equal(computeFeedCadenceProgress(0, 'smooth-thermal'), 0);
  assert.equal(computeFeedCadenceProgress(1, 'smooth-thermal'), 1);
  assert.ok(computeFeedCadenceProgress(0.5, 'dot-matrix') > 0.3);

  const flat = computeCurlDisplacement(0, 80);
  assert.equal(flat.z, 0);
  const curled = computeCurlDisplacement(1, 100);
  assert.ok(curled.z < 0 && curled.yDrop > 0);
});

test('qrMatrix generates valid scannable QR sizes and encodeBarcode1D produces deterministic bar widths', () => {
  const qr1 = generateQrMatrix('https://github.com/boostedbycaffeine');
  assert.ok(qr1.size >= 21 && (qr1.size - 21) % 4 === 0);
  assert.equal(qr1.modules.length, qr1.size * qr1.size);
  // Top-left finder corner module (0,0) must be dark (1)
  assert.equal(qr1.modules[0], 1);
  // Dark module at (size - 8, 8)
  assert.equal(qr1.modules[(qr1.size - 8) * qr1.size + 8], 1);

  const b1 = encodeBarcode1D('AV-NOTE-01');
  const b2 = encodeBarcode1D('AV-NOTE-01');
  assert.deepEqual(b1, b2);
  assert.ok(b1.length > 10);
});
