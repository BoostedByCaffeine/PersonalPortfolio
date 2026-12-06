import test from 'node:test';
import assert from 'node:assert/strict';
import { PROJECTS } from '../data/projects';
import {
  formatProjectRoute,
  getAdjacentProjects,
  getPlaceholderToneStyles,
  getProjectBySlug,
  getProjectsByTier,
  getProjectTierLabel,
} from './portfolio';

test('PROJECTS contains exactly 4 entries with required indices and tiers', () => {
  assert.equal(PROJECTS.length, 4);
  assert.deepEqual(
    PROJECTS.map((p) => p.index),
    ['01', '02', '03', '04'],
  );
  assert.deepEqual(
    PROJECTS.map((p) => p.slug),
    ['bloomhub', 'klasik-3d', 'lilos-garden', 'aseet'],
  );
});

test('getProjectsByTier separates major client work from creative lab projects', () => {
  const major = getProjectsByTier(PROJECTS, 'major');
  const hobbyist = getProjectsByTier(PROJECTS, 'hobbyist');

  assert.equal(major.length, 1);
  assert.equal(major[0].slug, 'bloomhub');
  assert.equal(hobbyist.length, 3);
  assert.deepEqual(
    hobbyist.map((p) => p.slug),
    ['klasik-3d', 'lilos-garden', 'aseet'],
  );
});

test('getProjectBySlug resolves valid slugs and returns null for unknown or empty slugs', () => {
  assert.equal(getProjectBySlug(PROJECTS, 'aseet')?.title, 'aSEEt');
  assert.equal(getProjectBySlug(PROJECTS, 'nonexistent'), null);
  assert.equal(getProjectBySlug(PROJECTS, null), null);
});

test('getAdjacentProjects wraps cleanly at start and end of project list', () => {
  const fromFirst = getAdjacentProjects(PROJECTS, 'bloomhub');
  assert.equal(fromFirst.previous?.slug, 'aseet');
  assert.equal(fromFirst.next?.slug, 'klasik-3d');

  const fromLast = getAdjacentProjects(PROJECTS, 'aseet');
  assert.equal(fromLast.previous?.slug, 'lilos-garden');
  assert.equal(fromLast.next?.slug, 'bloomhub');

  const fromMissing = getAdjacentProjects(PROJECTS, 'unknown');
  assert.equal(fromMissing.previous, null);
  assert.equal(fromMissing.next, null);
});

test('getProjectTierLabel and formatProjectRoute format labels and Next.js routes cleanly', () => {
  assert.equal(getProjectTierLabel(PROJECTS[0]), '01. Client Case Study');
  assert.equal(getProjectTierLabel(PROJECTS[1]), '02. Creative Lab');
  assert.equal(formatProjectRoute('bloomhub'), '/work/bloomhub');
});

test('getPlaceholderToneStyles marks dark-graphite tone as dark with light ink', () => {
  const dark = getPlaceholderToneStyles('dark-graphite');
  assert.equal(dark.isDark, true);
  assert.ok(dark.containerBg.includes('bg-[#27272A]'));

  const light = getPlaceholderToneStyles('light-gray');
  assert.equal(light.isDark, false);
  assert.ok(light.containerBg.includes('bg-[#EAEAEA]'));
});
