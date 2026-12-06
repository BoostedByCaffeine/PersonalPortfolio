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

test('BloomHub defines distinct light and dark screenshots for Landing Page, POS, and Analytics Dashboard plus verified capstone metadata', () => {
  const bloomhub = getProjectBySlug(PROJECTS, 'bloomhub');
  assert.ok(bloomhub);
  assert.ok(bloomhub.heroMedia);
  assert.equal(bloomhub.heroMedia.lightSrc, '/assets/aistudio/image_7ea5c2e0.webp');
  assert.equal(bloomhub.heroMedia.darkSrc, '/assets/aistudio/image_36279446.webp');

  assert.equal(bloomhub.galleryScreens?.length, 3);
  const screens = bloomhub.galleryScreens!;
  assert.deepEqual(
    screens.map((s) => s.title),
    ['Storefront Landing Page', 'Point of Sale Terminal', 'Owner Analytics Dashboard'],
  );

  // Verify exact light/dark asset pairings (POS light = 86c0ad76, POS dark = 3b3182b9)
  assert.equal(screens[0].lightSrc, '/assets/aistudio/image_7ea5c2e0.webp');
  assert.equal(screens[0].darkSrc, '/assets/aistudio/image_36279446.webp');
  assert.equal(screens[1].lightSrc, '/assets/aistudio/image_86c0ad76.webp');
  assert.equal(screens[1].darkSrc, '/assets/aistudio/image_3b3182b9.webp');
  assert.equal(screens[2].lightSrc, '/assets/aistudio/image_3c189ad7.webp');
  assert.equal(screens[2].darkSrc, '/assets/aistudio/image_2d69d70f.webp');

  // Ensure all 6 screenshot paths are unique
  const uniquePaths = new Set(screens.flatMap((s) => [s.lightSrc, s.darkSrc]));
  assert.equal(uniquePaths.size, 6);

  assert.equal(bloomhub.metrics?.length, 4);
  assert.equal(bloomhub.architectureLayers?.length, 4);
  assert.equal(bloomhub.liveUrl, 'https://bloomhub.shop');
});

test('Klasik 3D defines 7 unique gameplay screenshots, v2.5.0 metrics, architecture layers, and live/repo links', () => {
  const klasik = getProjectBySlug(PROJECTS, 'klasik-3d');
  assert.ok(klasik);
  assert.ok(klasik.heroMedia);
  assert.equal(klasik.heroMedia.lightSrc, '/assets/aistudio/image_6be637b5.webp');
  assert.equal(klasik.heroMedia.darkSrc, '/assets/aistudio/image_6be637b5.webp');

  assert.equal(klasik.galleryScreens?.length, 7);
  const uniqueScreens = new Set(klasik.galleryScreens!.map((s) => s.lightSrc));
  assert.equal(uniqueScreens.size, 7);
  assert.equal(klasik.metrics?.length, 4);
  assert.equal(klasik.architectureLayers?.length, 4);
  assert.equal(klasik.liveUrl, 'https://boostedbycaffeine.github.io/Klasik3D/');
  assert.equal(
    klasik.repoUrl,
    'https://github.com/BoostedByCaffeine/Klasik3D.git',
  );
});

test("Lilo's Garden defines 5 unique screenshots across landscape/square/portrait orientations plus live and repo links", () => {
  const lilo = getProjectBySlug(PROJECTS, 'lilos-garden');
  assert.ok(lilo);
  assert.ok(lilo.heroMedia);
  assert.equal(lilo.heroMedia.lightSrc, '/assets/aistudio/image_5c2426b0.webp');
  assert.equal(lilo.heroMedia.darkSrc, '/assets/aistudio/image_5c2426b0.webp');

  assert.equal(lilo.galleryScreens?.length, 5);
  const uniqueScreens = new Set(lilo.galleryScreens!.map((s) => s.lightSrc));
  assert.equal(uniqueScreens.size, 5);
  assert.deepEqual(
    lilo.galleryScreens!.map((s) => s.orientation),
    ['landscape', 'square', 'portrait', 'portrait', 'portrait'],
  );

  assert.equal(lilo.metrics?.length, 4);
  assert.equal(lilo.architectureLayers?.length, 4);
  assert.equal(
    lilo.liveUrl,
    'https://boostedbycaffeine.github.io/Lilo-s-Garden/',
  );
  assert.equal(
    lilo.repoUrl,
    'https://github.com/BoostedByCaffeine/Lilo-s-Garden.git',
  );
});

test('aSEEt defines 5 unique landscape screenshots, metrics, 4-layer architecture, and live/repo links', () => {
  const aseet = getProjectBySlug(PROJECTS, 'aseet');
  assert.ok(aseet);
  assert.ok(aseet.heroMedia);
  assert.equal(aseet.heroMedia.lightSrc, '/assets/aistudio/image_7f14454e.webp');
  assert.equal(aseet.heroMedia.darkSrc, '/assets/aistudio/image_7f14454e.webp');

  assert.equal(aseet.galleryScreens?.length, 5);
  const uniqueScreens = new Set(aseet.galleryScreens!.map((s) => s.lightSrc));
  assert.equal(uniqueScreens.size, 5);
  assert.deepEqual(
    aseet.galleryScreens!.map((s) => s.orientation),
    ['landscape', 'landscape', 'landscape', 'landscape', 'landscape'],
  );

  assert.equal(aseet.metrics?.length, 4);
  assert.equal(aseet.architectureLayers?.length, 4);
  assert.equal(aseet.liveUrl, 'https://boostedbycaffeine.github.io/aSEEt-/');
  assert.equal(
    aseet.repoUrl,
    'https://github.com/BoostedByCaffeine/aSEEt-.git',
  );
});
