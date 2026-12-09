import test from 'node:test';
import assert from 'node:assert/strict';
import { CERTIFICATES } from '../data/certificates';
import { CONTACT_LINKS, PROFILE, SKILL_ITEMS, TOOL_ITEMS } from '../data/profile';
import {
  formatCertificateMetaLine,
  getAdjacentCertificates,
  getCertificateById,
  getTotalTrainingHours,
  resolveCertificatePdfHref,
} from './certificates';

test('CERTIFICATES contains all 3 verified DICT certificates in reverse chronological order', () => {
  assert.equal(CERTIFICATES.length, 3);
  assert.deepEqual(
    CERTIFICATES.map((c) => c.index),
    ['01', '02', '03'],
  );
  assert.deepEqual(
    CERTIFICATES.map((c) => c.isoDate),
    ['2025-02-08', '2024-03-21', '2024-03-14'],
  );
  assert.equal(CERTIFICATES[1].certificateNo, '2024-TPWEB2223');
  assert.equal(CERTIFICATES[2].certificateNo, '2024-TPWEB1186');
});

test('getCertificateById and getAdjacentCertificates resolve and wrap cleanly', () => {
  const first = getCertificateById(
    CERTIFICATES,
    'dict-upskilling-data-privacy-2025',
  );
  assert.ok(first);
  assert.equal(first.issuer, 'DICT Region 2');
  assert.equal(getCertificateById(CERTIFICATES, 'missing'), null);
  assert.equal(getCertificateById(CERTIFICATES, null), null);

  const aroundFirst = getAdjacentCertificates(CERTIFICATES, first.id);
  assert.equal(aroundFirst.previous?.id, 'dict-figma-101-part-1-2024');
  assert.equal(aroundFirst.next?.id, 'dict-figma-101-part-2-2024');

  const aroundLast = getAdjacentCertificates(
    CERTIFICATES,
    'dict-figma-101-part-1-2024',
  );
  assert.equal(aroundLast.previous?.id, 'dict-figma-101-part-2-2024');
  assert.equal(aroundLast.next?.id, 'dict-upskilling-data-privacy-2025');
});

test('getTotalTrainingHours, formatCertificateMetaLine, and resolveCertificatePdfHref work across base paths', () => {
  assert.equal(getTotalTrainingHours(CERTIFICATES), 8);
  assert.equal(
    formatCertificateMetaLine(CERTIFICATES[0]),
    'DICT Region 2 · February 8, 2025 · 4 Hours',
  );
  assert.equal(
    resolveCertificatePdfHref(CERTIFICATES[0], '/PersonalPortfolio'),
    '/PersonalPortfolio/assets/aistudio/Upskilling_in_21st_Century_and_Data_Privacy_Valois__8bc2ee0c.pdf',
  );
  assert.equal(
    resolveCertificatePdfHref(CERTIFICATES[1], ''),
    '/assets/aistudio/FigmaPart2Cert_Valois_a29f3f57.pdf',
  );
  assert.equal(
    resolveCertificatePdfHref(CERTIFICATES[2], 'PersonalPortfolio'),
    '/PersonalPortfolio/assets/aistudio/FigmaPart1Cert_Valois_6c369ebb.pdf',
  );
});

test('PROFILE, SKILL_ITEMS (12 skills), TOOL_ITEMS (6 tools), and CONTACT_LINKS reflect requested bio, stack, tools, and channels', () => {
  assert.equal(PROFILE.fullName, 'Dominique Anton E. Valois');
  assert.equal(PROFILE.age, 21);
  assert.equal(PROFILE.degreeShort, '4th-Year BSIT');
  assert.ok(
    PROFILE.bio.includes(
      'Central Bicol State University of Agriculture – Sipocot',
    ),
  );
  assert.ok(PROFILE.bio.includes('agentic builder'));
  assert.equal(PROFILE.email, '2nioqty@gmail.com');

  assert.equal(SKILL_ITEMS.length, 12);
  const labels = SKILL_ITEMS.map((s) => s.label);
  for (const required of [
    'HTML',
    'CSS',
    'JavaScript',
    'Bootstrap 5',
    'Tailwind CSS',
    'Figma',
    'UI/UX Systems',
    'Next.js',
    'Three.js',
    'WebGL2 / WebGPU Exploration',
    'PHP/MySQL',
    'Supabase',
  ]) {
    assert.ok(labels.includes(required), `Missing skill: ${required}`);
  }

  assert.deepEqual(
    TOOL_ITEMS.map((t) => t.label),
    ['Figma', 'Google AI Studio', 'Antigravity', 'VS Code', 'Vercel', 'Hostinger'],
  );

  assert.deepEqual(
    CONTACT_LINKS.map((c) => c.label),
    ['GitHub', 'Facebook', 'Instagram'],
  );
  assert.equal(
    CONTACT_LINKS.find((c) => c.id === 'facebook')?.handle,
    'Anton Ecalner',
  );
  assert.equal(
    CONTACT_LINKS.find((c) => c.id === 'instagram')?.handle,
    '@tonionringz',
  );
});
