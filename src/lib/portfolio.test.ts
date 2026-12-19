import test from 'node:test';
import assert from 'node:assert/strict';
import { PROFILE } from '../data/profile';
import { PROJECTS } from '../data/projects';
import {
  countDesignProjectsByCategory,
  filterDesignProjects,
  formatProjectRoute,
  getAdjacentProjects,
  getDesignCategoryLabel,
  getPlaceholderToneStyles,
  getProjectBySlug,
  getProjectsByTier,
  getProjectTierLabel,
  isLiveEmbedUrl,
} from './portfolio';

test('PROFILE uses the optimized WebP 3D avatar portrait asset', () => {
  assert.equal(PROFILE.portraitSrc, '/assets/aistudio/anton3d_f11190e6.webp');
  assert.equal(
    PROFILE.portraitNoEyesSrc,
    '/assets/aistudio/anton3dnoeyes_e29dd453.webp',
  );
  assert.equal(
    PROFILE.portraitWackyNoEyesSrc,
    '/assets/aistudio/anton3dwackynoeyes_7dae0735.webp',
  );
});

test('PROJECTS contains 10 entries (1 major, 4 hobbyist, 5 design & editorial) with section-reset 01 numbering and unique slugs', () => {
  assert.equal(PROJECTS.length, 10);
  assert.deepEqual(
    PROJECTS.map((p) => p.index),
    ['01', '01', '02', '03', '04', '01', '02', '03', '04', '05'],
  );
  assert.deepEqual(
    PROJECTS.map((p) => p.slug),
    [
      'bloomhub',
      'kuryentipid',
      'klasik-3d',
      'lilos-garden',
      'aseet',
      'school-magazine-editorial',
      'figma-uiux-template-01',
      'figma-uiux-template-02',
      'figma-uiux-template-03',
      'frontend-prototype-study',
    ],
  );
});

test('getProjectsByTier separates major, hobbyist, and design & editorial entries cleanly', () => {
  const major = getProjectsByTier(PROJECTS, 'major');
  const hobbyist = getProjectsByTier(PROJECTS, 'hobbyist');
  const design = getProjectsByTier(PROJECTS, 'design');

  assert.equal(major.length, 1);
  assert.equal(major[0].slug, 'bloomhub');
  assert.equal(hobbyist.length, 4);
  assert.deepEqual(
    hobbyist.map((p) => p.slug),
    ['kuryentipid', 'klasik-3d', 'lilos-garden', 'aseet'],
  );
  assert.equal(design.length, 5);
});

test('filterDesignProjects and countDesignProjectsByCategory handle 1 print, 3 figma, and 1 frontend prototype', () => {
  const counts = countDesignProjectsByCategory(PROJECTS);
  assert.deepEqual(counts, {
    all: 5,
    'editorial-print': 1,
    'figma-uiux': 3,
    'frontend-prototype': 1,
  });

  assert.equal(filterDesignProjects(PROJECTS, 'all').length, 5);
  assert.deepEqual(
    filterDesignProjects(PROJECTS, 'editorial-print').map((p) => p.slug),
    ['school-magazine-editorial'],
  );
  assert.deepEqual(
    filterDesignProjects(PROJECTS, 'figma-uiux').map((p) => p.slug),
    [
      'figma-uiux-template-01',
      'figma-uiux-template-02',
      'figma-uiux-template-03',
    ],
  );
  assert.deepEqual(
    filterDesignProjects(PROJECTS, 'frontend-prototype').map((p) => p.slug),
    ['frontend-prototype-study'],
  );

  assert.equal(getDesignCategoryLabel('editorial-print'), 'Editorial Print');
  assert.equal(getDesignCategoryLabel('figma-uiux'), 'UI/UX & Figma');
  assert.equal(
    getDesignCategoryLabel('frontend-prototype'),
    'Frontend Prototype',
  );
});

test('isLiveEmbedUrl distinguishes real HTTPS embed URLs from placeholder tokens', () => {
  assert.equal(isLiveEmbedUrl('[FIGMA_EMBED_URL]'), false);
  assert.equal(isLiveEmbedUrl('[FRONTEND_PROTOTYPE_URL]'), false);
  assert.equal(isLiveEmbedUrl(''), false);
  assert.equal(isLiveEmbedUrl(undefined), false);
  assert.equal(isLiveEmbedUrl('http://insecure.example.com'), false);
  assert.equal(
    isLiveEmbedUrl(
      'https://www.figma.com/embed?embed_host=share&url=https://www.figma.com/proto/abc123',
    ),
    true,
  );
});

test('getProjectBySlug resolves valid slugs and returns null for unknown or empty slugs', () => {
  assert.equal(getProjectBySlug(PROJECTS, 'aseet')?.title, 'aSEEt');
  assert.equal(
    getProjectBySlug(PROJECTS, 'school-magazine-editorial')?.designCategory,
    'editorial-print',
  );
  assert.equal(getProjectBySlug(PROJECTS, 'nonexistent'), null);
  assert.equal(getProjectBySlug(PROJECTS, null), null);
});

test('getAdjacentProjects wraps cleanly at start and end of project list', () => {
  const fromFirst = getAdjacentProjects(PROJECTS, 'bloomhub');
  assert.equal(fromFirst.previous?.slug, 'frontend-prototype-study');
  assert.equal(fromFirst.next?.slug, 'kuryentipid');

  const fromLast = getAdjacentProjects(PROJECTS, 'frontend-prototype-study');
  assert.equal(fromLast.previous?.slug, 'figma-uiux-template-03');
  assert.equal(fromLast.next?.slug, 'bloomhub');

  const fromMissing = getAdjacentProjects(PROJECTS, 'unknown');
  assert.equal(fromMissing.previous, null);
  assert.equal(fromMissing.next, null);
});

test('getProjectTierLabel and formatProjectRoute format section-reset labels across all tiers', () => {
  assert.equal(getProjectTierLabel(PROJECTS[0]), '01. Main Project');
  assert.equal(getProjectTierLabel(PROJECTS[1]), '01. Hobbyist Project');
  assert.equal(getProjectTierLabel(PROJECTS[2]), '02. Hobbyist Project');
  assert.equal(getProjectTierLabel(PROJECTS[3]), '03. Hobbyist Project');
  assert.equal(getProjectTierLabel(PROJECTS[4]), '04. Hobbyist Project');
  assert.equal(getProjectTierLabel(PROJECTS[5]), '01. Editorial Print');
  assert.equal(getProjectTierLabel(PROJECTS[6]), '02. UI/UX & Figma');
  assert.equal(getProjectTierLabel(PROJECTS[9]), '05. Frontend Prototype');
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

test('BloomHub uses transparent agentic positioning, clarifies 49/52 tests, and retains 6 unique adaptive screenshots', () => {
  const bloomhub = getProjectBySlug(PROJECTS, 'bloomhub');
  assert.ok(bloomhub);
  assert.equal(
    bloomhub.role,
    'Systems Architect, UI/UX Designer & Agentic Builder',
  );
  assert.ok(bloomhub.buildApproach.includes('Agentic AI Implementation'));
  assert.ok(bloomhub.heroMedia);
  assert.equal(bloomhub.heroMedia.lightSrc, '/assets/aistudio/image_7ea5c2e0.webp');
  assert.equal(bloomhub.heroMedia.darkSrc, '/assets/aistudio/image_36279446.webp');

  assert.equal(bloomhub.galleryScreens?.length, 3);
  const screens = bloomhub.galleryScreens!;
  const uniquePaths = new Set(screens.flatMap((s) => [s.lightSrc, s.darkSrc]));
  assert.equal(uniquePaths.size, 6);

  assert.equal(bloomhub.metrics?.length, 4);
  const funcTests = bloomhub.metrics?.find((m) => m.label === 'Functional Tests');
  assert.equal(funcTests?.value, '49 / 52');
  assert.ok(funcTests?.detail?.includes('3 deferred'));
  assert.equal(bloomhub.architectureLayers?.length, 4);
  assert.equal(bloomhub.liveUrl, 'https://bloomhub.shop');
});

test('KuryenTipid leads Hobbyist Lab with theme-aware banners, 10 curated clean Android screens, and GitHub repo link', () => {
  const kuryen = getProjectBySlug(PROJECTS, 'kuryentipid');
  assert.ok(kuryen);
  assert.equal(kuryen.tier, 'hobbyist');
  assert.equal(kuryen.index, '01');
  assert.equal(kuryen.iconType, 'zap');
  assert.equal(kuryen.crtDiskId, 'kuryentipid');
  assert.equal(
    kuryen.repoUrl,
    'https://github.com/BoostedByCaffeine/KuryenTipid-.git',
  );
  assert.equal(
    kuryen.heroMedia?.lightSrc,
    '/assets/aistudio/1797066867578_df0e0a97.jpg',
  );
  assert.equal(
    kuryen.heroMedia?.darkSrc,
    '/assets/aistudio/1797067268718_5e4ce169.jpg',
  );
  assert.equal(kuryen.galleryScreens?.length, 11);
  assert.equal(kuryen.galleryScreens?.[0].orientation, 'landscape');
  assert.equal(
    kuryen.galleryScreens?.slice(1).every((s) => s.orientation === 'portrait'),
    true,
  );
  assert.equal(kuryen.metrics?.length, 4);
  assert.equal(kuryen.architectureLayers?.length, 4);
});

test('Hobbyist projects disclose agentic building, align stacks, and set aSEEt as Live Web Tool', () => {
  const klasik = getProjectBySlug(PROJECTS, 'klasik-3d');
  const lilo = getProjectBySlug(PROJECTS, 'lilos-garden');
  const aseet = getProjectBySlug(PROJECTS, 'aseet');

  assert.ok(klasik && lilo && aseet);
  for (const project of [klasik, lilo, aseet]) {
    assert.ok(project.role.includes('Agentic Builder'));
    assert.ok(project.buildApproach.includes('Agentic AI Implementation'));
  }
  assert.equal(aseet.liveStatusLabel, 'Live Web Tool');
  assert.equal(klasik.metrics?.[1].value, '19 Craft Items');
  assert.equal(klasik.metrics?.[2].value, '12 Cats · 25 Gear');
});

test('INFLUENCE Magazine — Issue No. 6 includes 3 visual spreads, Drive link, and editorial specs', () => {
  const mag = getProjectBySlug(PROJECTS, 'school-magazine-editorial');
  assert.ok(mag);
  assert.equal(mag.title, 'INFLUENCE Magazine — Issue No. 6');
  assert.equal(mag.spreads?.length, 3);
  assert.equal(mag.spreads?.[0].label, 'Cover');
  assert.ok(mag.spreads?.every((s) => Boolean(s.imageSrc)));
  assert.ok(mag.liveUrl?.includes('drive.google.com/drive/folders/'));
  assert.ok(mag.editorialSpecs?.role);
  assert.ok(mag.editorialSpecs?.tooling);
  assert.ok(mag.editorialSpecs?.gridTypography);
  assert.ok(mag.editorialSpecs?.publicationContext);

  const carousel = getProjectBySlug(PROJECTS, 'figma-uiux-template-01');
  assert.equal(carousel?.title, 'Philippine Landmarks — Carousel Study (2024)');
});

test('Figma projects & GNAILED prototype have live URLs/repos and real attached screenshots', () => {
  const figmaSlugs = [
    'figma-uiux-template-01',
    'figma-uiux-template-02',
    'figma-uiux-template-03',
  ];
  for (const slug of figmaSlugs) {
    const item = getProjectBySlug(PROJECTS, slug);
    assert.ok(item);
    assert.ok(item.heroMedia?.lightSrc.startsWith('/assets/aistudio/image_'));
    assert.ok((item.galleryScreens?.length ?? 0) >= 2);
    assert.equal(isLiveEmbedUrl(item.prototype?.embedUrl), true);
    assert.ok(item.liveUrl?.startsWith('https://www.figma.com/proto/'));
  }

  const gnailed = getProjectBySlug(PROJECTS, 'frontend-prototype-study');
  assert.ok(gnailed);
  assert.equal(gnailed.title, 'GNAILED (Grailed-Inspired Prototype)');
  assert.equal(gnailed.galleryScreens?.length, 4);
  assert.equal(
    gnailed.repoUrl,
    'https://github.com/BoostedByCaffeine/GNAILED.git',
  );
});
