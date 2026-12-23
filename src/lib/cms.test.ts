import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { CERTIFICATES } from '../data/certificates';
import { SKILL_ITEMS } from '../data/profile';
import { PROJECTS } from '../data/projects';
import {
  CMS_UPLOAD_MAX_BYTES,
  classifySkillGroup,
  computeMissingSeedCounts,
  getDefaultCmsProfile,
  getDefaultSeedCertificates,
  getDefaultSeedProjects,
  isBuiltInCertificateId,
  isBuiltInProjectId,
  isSafeMediaOrLinkUrl,
  mergeCertificatesWithDefaults,
  mergeCmsProfile,
  mergeProjectsWithDefaults,
  resolvePortfolioCmsDataFromRows,
  resolveSkillFieldNote,
  sanitizeCertificatePayload,
  sanitizeProfilePayload,
  sanitizeProjectPayload,
  sanitizeUploadFolder,
  validateUploadFile,
} from './cmsValidation';
import { buildStudioMonitorChannels } from './studioMonitor';
import {
  DEFAULT_SITE_CONTROLS_CONFIG,
  mergeSiteControlsConfig,
} from './siteControls';
import {
  BUILT_IN_STUDIO_SNAPSHOTS,
  DEFAULT_SECTION_ORDER,
  applyBuiltInSnapshotToExperience,
} from './siteExperience';
import { SKILL_QUIPS } from './witty';

test('resolvePortfolioCmsDataFromRows falls back cleanly when all tables are empty', () => {
  const result = resolvePortfolioCmsDataFromRows({
    profileRow: null,
    projectRows: [],
    certificateRows: [],
  });

  assert.equal(result.sources.profile, 'fallback');
  assert.equal(result.sources.projects, 'fallback');
  assert.equal(result.sources.certificates, 'fallback');
  assert.equal(result.profile.fullName, getDefaultCmsProfile().fullName);
  assert.equal(result.projects.length, PROJECTS.length);
  assert.equal(result.certificates.length, CERTIFICATES.length);
  assert.equal(result.profile.avatar.mode, 'interactive_3d');
  assert.equal(result.profile.avatar.showSantaHatOnCustomPhoto, false);
  assert.equal(
    result.profile.showcaseLayout.selectedWorkLayout,
    'miniature-carousel',
  );
  assert.equal(
    result.profile.showcaseLayout.designEditorialLayout,
    'miniature-rail',
  );
});

test('mergeCmsProfile and sanitizeProfilePayload preserve valid showcaseLayout and reject non-object payloads', () => {
  const merged = mergeCmsProfile({
    fullName: 'Anton Valois',
    showcaseLayout: {
      selectedWorkLayout: 'contact-filmstrip',
      designEditorialLayout: 'light-table',
      frameStyle: 'frameless-hairline',
      motionProfile: 'minimal',
      showScreenStrip: false,
      showNavigationRail: true,
    },
  });
  assert.equal(merged.showcaseLayout.selectedWorkLayout, 'contact-filmstrip');
  assert.equal(merged.showcaseLayout.designEditorialLayout, 'light-table');
  assert.equal(merged.showcaseLayout.frameStyle, 'frameless-hairline');
  assert.equal(merged.showcaseLayout.motionProfile, 'minimal');
  assert.equal(merged.showcaseLayout.showScreenStrip, false);
  assert.equal(merged.showcaseLayout.showNavigationRail, true);

  const invalid = sanitizeProfilePayload({
    fullName: 'Anton Valois',
    showcaseLayout: ['invalid'],
  });
  assert.equal(invalid.ok, false);
});

test('resolvePortfolioCmsDataFromRows preserves all built-in projects and certificates when Supabase only contains a single hidden custom entry', () => {
  const result = resolvePortfolioCmsDataFromRows({
    profileRow: null,
    projectRows: [
      {
        id: 'proj-custom-hidden',
        section: 'client',
        sort_order: 0,
        is_visible: false,
        data: {
          title: 'Hidden New Project',
          slug: 'hidden-new-project',
          summary: 'Added in Admin and temporarily hidden.',
        },
      },
    ],
    certificateRows: [
      {
        id: 'cert-custom-hidden',
        sort_order: 0,
        is_visible: false,
        data: {
          title: 'Hidden New Certificate',
          issuer: 'Workshop',
          previewSrc: '/assets/certificates/hidden.webp',
          pdfSrc: '/assets/certificates/hidden.pdf',
        },
      },
    ],
  });

  assert.equal(result.sources.projects, 'supabase');
  assert.equal(result.sources.certificates, 'supabase');
  assert.equal(result.projects.length, PROJECTS.length);
  assert.equal(
    result.projects.some((p) => p.slug === 'figma-uiux-template-01'),
    true,
  );
  assert.equal(
    result.projects.some((p) => p.slug === 'bloomhub'),
    true,
  );
  assert.equal(result.certificates.length, CERTIFICATES.length);
});

test('resolvePortfolioCmsDataFromRows merges partial Supabase tables, overlays edits, and filters hidden built-in or custom records', () => {
  const defaultProjects = getDefaultSeedProjects();
  const bloomhubDefault = defaultProjects.find(
    (item) => item.id === 'project-bloomhub',
  );
  const figmaDefault = defaultProjects.find(
    (item) => item.id === 'design-figma-01',
  );
  assert.ok(bloomhubDefault && figmaDefault);

  const defaultCerts = getDefaultSeedCertificates();
  const firstCertDefault = defaultCerts[0];
  const secondCertDefault = defaultCerts[1];

  const result = resolvePortfolioCmsDataFromRows({
    profileRow: {
      data: {
        fullName: 'Anton Valois Live',
        avatar: {
          mode: 'custom_photo',
          customAvatarUrl:
            'https://example.supabase.co/storage/v1/object/public/portfolio-media/avatar/studio.webp',
          showSantaHatOnCustomPhoto: true,
        },
      },
    },
    projectRows: [
      {
        id: 'proj-hidden',
        section: 'client',
        sort_order: 0,
        is_visible: false,
        data: {
          title: 'Hidden Client Work',
          slug: 'hidden-work',
          summary: 'Should be hidden from public.',
        },
      },
      {
        id: bloomhubDefault.id,
        section: 'client',
        sort_order: 0,
        is_visible: true,
        data: {
          ...bloomhubDefault.data,
          title: 'BloomHub POS Live',
        },
      },
      {
        id: figmaDefault.id,
        section: 'editorial',
        sort_order: figmaDefault.sort_order,
        is_visible: false,
        data: figmaDefault.data,
      },
      {
        id: 'proj-custom-visible',
        section: 'client',
        sort_order: 20,
        is_visible: true,
        data: {
          title: 'Custom Visible Build',
          slug: 'custom-visible-build',
          summary: 'Added alongside built-in defaults.',
        },
      },
    ],
    certificateRows: [
      {
        id: firstCertDefault.id,
        sort_order: 0,
        is_visible: true,
        data: {
          ...firstCertDefault.data,
          title: 'Updated Built-in Certificate',
        },
      },
      {
        id: secondCertDefault.id,
        sort_order: 1,
        is_visible: false,
        data: secondCertDefault.data,
      },
      {
        id: 'cert-custom-visible',
        sort_order: 25,
        is_visible: true,
        data: {
          title: 'Custom Live Certificate',
          issuer: 'Studio Guild',
          previewSrc: '/assets/certificates/custom.webp',
          pdfSrc: '/assets/certificates/custom.pdf',
        },
      },
    ],
  });

  assert.equal(result.sources.profile, 'supabase');
  assert.equal(result.sources.projects, 'supabase');
  assert.equal(result.sources.certificates, 'supabase');
  assert.equal(result.profile.fullName, 'Anton Valois Live');
  assert.equal(result.profile.avatar.mode, 'custom_photo');
  assert.equal(result.profile.avatar.showSantaHatOnCustomPhoto, true);

  // All built-ins minus 1 explicitly hidden built-in + 1 custom visible project
  assert.equal(result.projects.length, PROJECTS.length - 1 + 1);
  assert.equal(result.projects[0].title, 'BloomHub POS Live');
  assert.equal(result.projects[0].index, '01');
  assert.equal(
    result.projects.some((p) => p.slug === 'figma-uiux-template-01'),
    false,
  );
  assert.equal(
    result.projects.some((p) => p.slug === 'custom-visible-build'),
    true,
  );
  assert.equal(
    result.projects.some((p) => p.slug === 'hidden-work'),
    false,
  );

  // Editorial designIndex remains cleanly renumbered from 01 without gaps
  const editorialProjects = result.projects.filter(
    (p) => p.tier === 'design',
  );
  assert.equal(editorialProjects[0].designIndex, '01');

  // Certificates: all built-ins minus 1 explicitly hidden built-in + 1 custom visible
  assert.equal(result.certificates.length, CERTIFICATES.length - 1 + 1);
  assert.equal(result.certificates[0].title, 'Updated Built-in Certificate');
  assert.equal(
    result.certificates.some((c) => c.id === secondCertDefault.id),
    false,
  );
  assert.equal(
    result.certificates.some((c) => c.id === 'cert-custom-visible'),
    true,
  );
});

test('mergeProjectsWithDefaults and mergeCertificatesWithDefaults identify built-ins and avoid duplicate slug merges', () => {
  const defaultProjects = getDefaultSeedProjects();
  const defaultCerts = getDefaultSeedCertificates();

  assert.equal(isBuiltInProjectId(defaultProjects[0].id), true);
  assert.equal(isBuiltInProjectId('project-custom-123'), false);
  assert.equal(isBuiltInCertificateId(defaultCerts[0].id), true);
  assert.equal(isBuiltInCertificateId('cert-custom-123'), false);

  const mergedProjects = mergeProjectsWithDefaults([
    {
      id: 'legacy-custom-id-same-slug',
      section: 'client',
      sort_order: 0,
      is_visible: true,
      data: {
        ...defaultProjects[0].data,
        title: 'Slug-Matched BloomHub',
      },
    },
  ]);
  assert.equal(mergedProjects.length, defaultProjects.length);
  assert.equal(
    mergedProjects.find((p) => p.data.slug === defaultProjects[0].data.slug)
      ?.data.title,
    'Slug-Matched BloomHub',
  );

  const mergedCerts = mergeCertificatesWithDefaults([
    {
      id: defaultCerts[0].id,
      sort_order: 0,
      is_visible: false,
      data: defaultCerts[0].data,
    },
  ]);
  assert.equal(mergedCerts.length, defaultCerts.length);
  assert.equal(
    mergedCerts.find((c) => c.id === defaultCerts[0].id)?.is_visible,
    false,
  );
});

test('computeMissingSeedCounts detects missing defaults without counting already imported records', () => {
  const allProjects = getDefaultSeedProjects();
  const allCerts = getDefaultSeedCertificates();

  const empty = computeMissingSeedCounts({
    profileExists: false,
    existingProjectIds: [],
    existingCertificateIds: [],
  });
  assert.equal(empty.hasMissing, true);
  assert.equal(empty.profile, 1);
  assert.equal(empty.projects, allProjects.length);
  assert.equal(empty.certificates, allCerts.length);

  const partial = computeMissingSeedCounts({
    profileExists: true,
    existingProjectIds: [allProjects[0].id, allProjects[1].id],
    existingCertificateIds: [allCerts[0].id],
  });
  assert.equal(partial.hasMissing, true);
  assert.equal(partial.profile, 0);
  assert.equal(partial.projects, allProjects.length - 2);
  assert.equal(partial.certificates, allCerts.length - 1);

  const complete = computeMissingSeedCounts({
    profileExists: true,
    existingProjectIds: allProjects.map((p) => p.id),
    existingCertificateIds: allCerts.map((c) => c.id),
  });
  assert.equal(complete.hasMissing, false);
  assert.equal(complete.profile, 0);
  assert.equal(complete.projects, 0);
  assert.equal(complete.certificates, 0);
});

test('validateUploadFile accepts valid WebP, PNG, JPEG, and PDF magic bytes and rejects spoofed or oversized files', () => {
  const validPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
  const pngRes = validateUploadFile({
    name: '../../weird folder/My Portrait!.PNG',
    mimeType: 'image/png',
    size: validPng.byteLength,
    bytes: validPng,
  });
  assert.equal(pngRes.ok, true);
  if (pngRes.ok) {
    assert.equal(pngRes.file.extension, 'png');
    assert.equal(pngRes.file.contentType, 'image/png');
    assert.equal(pngRes.file.safeBaseName, 'my-portrait');
  }

  const validWebp = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
  ]);
  assert.equal(
    validateUploadFile({
      name: 'cover.webp',
      mimeType: 'image/webp',
      size: validWebp.byteLength,
      bytes: validWebp,
    }).ok,
    true,
  );

  const validJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  assert.equal(
    validateUploadFile({
      name: 'photo.jpg',
      mimeType: 'image/jpeg',
      size: validJpeg.byteLength,
      bytes: validJpeg,
    }).ok,
    true,
  );

  const validPdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
  assert.equal(
    validateUploadFile({
      name: 'cert.pdf',
      mimeType: 'application/pdf',
      size: validPdf.byteLength,
      bytes: validPdf,
    }).ok,
    true,
  );

  // Spoofed HTML disguised as PNG
  const spoofed = new TextEncoder().encode('<script>alert(1)</script>');
  assert.equal(
    validateUploadFile({
      name: 'evil.png',
      mimeType: 'image/png',
      size: spoofed.byteLength,
      bytes: spoofed,
    }).ok,
    false,
  );

  // Disallowed SVG MIME
  assert.equal(
    validateUploadFile({
      name: 'vector.svg',
      mimeType: 'image/svg+xml',
      size: spoofed.byteLength,
      bytes: spoofed,
    }).ok,
    false,
  );

  // Exceeds 5 MB cap
  assert.equal(
    validateUploadFile({
      name: 'huge.png',
      mimeType: 'image/png',
      size: CMS_UPLOAD_MAX_BYTES + 1,
      bytes: validPng,
    }).ok,
    false,
  );

  // Folder sanitization blocks traversal
  assert.equal(sanitizeUploadFolder('avatar'), 'avatar');
  assert.equal(sanitizeUploadFolder('../etc'), 'media');
  assert.equal(sanitizeUploadFolder('projects'), 'projects');
});

test('isSafeMediaOrLinkUrl allows safe http(s) and root-relative paths while blocking XSS schemes', () => {
  assert.equal(isSafeMediaOrLinkUrl('https://example.com/file.webp'), true);
  assert.equal(isSafeMediaOrLinkUrl('/assets/images/portrait.webp'), true);
  assert.equal(isSafeMediaOrLinkUrl('javascript:alert(1)'), false);
  assert.equal(isSafeMediaOrLinkUrl('data:text/html;base64,PHNjcmlwdD4='), false);
  assert.equal(isSafeMediaOrLinkUrl('//evil.com/payload.png'), false);
  assert.equal(isSafeMediaOrLinkUrl('/assets/../secret.txt'), false);
  assert.equal(
    isSafeMediaOrLinkUrl('/assets/local.png', { allowRelative: false }),
    false,
  );
});

test('payload sanitizers reject unsafe URLs and invalid metadata', () => {
  const badProfile = sanitizeProfilePayload({
    email: 'not-an-email',
  });
  assert.equal(badProfile.ok, false);

  const badAvatarUrl = sanitizeProfilePayload({
    avatar: {
      mode: 'custom_photo',
      customAvatarUrl: 'javascript:alert(1)',
    },
  });
  assert.equal(badAvatarUrl.ok, false);

  const badProject = sanitizeProjectPayload({
    section: 'unknown',
    data: { title: 'Test', summary: 'Long enough summary here.' },
  });
  assert.equal(badProject.ok, false);

  const goodProject = sanitizeProjectPayload({
    section: 'client',
    sort_order: 3,
    is_visible: true,
    data: {
      title: 'Custom Studio Build',
      summary: 'A complete custom project created from the live CMS console.',
      liveUrl: 'https://example.com',
      crtDiskId: null,
    },
  });
  assert.equal(goodProject.ok, true);

  const goodCert = sanitizeCertificatePayload({
    data: {
      title: 'Systems Architecture Workshop',
      issuer: 'University Tech Institute',
      previewSrc: 'https://example.supabase.co/storage/v1/object/public/portfolio-media/certificates/sample.webp',
      pdfSrc: 'https://example.supabase.co/storage/v1/object/public/portfolio-media/certificates/sample.pdf',
    },
  });
  assert.equal(goodCert.ok, true);
});

test('buildStudioMonitorChannels dynamically includes CMS projects and omits CRT disk boot when unlinked', () => {
  const defaultProjects = getDefaultSeedProjects().map((p) => p.data);
  const customProject = {
    ...defaultProjects[0],
    id: 'project-new-cms',
    slug: 'new-cms-project',
    title: 'New CMS Project',
    tier: 'hobbyist' as const,
    crtDiskId: null,
  };

  const channels = buildStudioMonitorChannels([defaultProjects[0], customProject]);
  assert.equal(channels.length, 2);
  assert.equal(channels[0].heroDiskId, 'bloomhub-pos');
  assert.equal(channels[1].heroDiskId, null);
});

test('all Pass 2 admin CMS API routes enforce requireAdminSession and no-store cache headers', () => {
  const routeFiles = [
    'app/api/admin/seed/route.ts',
    'app/api/admin/profile/route.ts',
    'app/api/admin/projects/route.ts',
    'app/api/admin/certificates/route.ts',
    'app/api/admin/upload/route.ts',
  ];

  for (const relPath of routeFiles) {
    const content = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
    assert.ok(
      content.includes('requireAdminSession'),
      `${relPath} must call requireAdminSession()`,
    );
    assert.ok(
      content.includes('no-store'),
      `${relPath} must include no-store Cache-Control headers`,
    );
  }
});

test('SKILL_ITEMS splits cleanly into 6 Direct Craft and 6 Production Stack capabilities in exact order', () => {
  const craft = SKILL_ITEMS.filter((s) => s.category === 'craft').map(
    (s) => s.label,
  );
  const stack = SKILL_ITEMS.filter((s) => s.category === 'stack').map(
    (s) => s.label,
  );

  assert.deepEqual(craft, [
    'HTML',
    'CSS',
    'Bootstrap 5',
    'Figma',
    'UI/UX Systems',
    'JavaScript',
  ]);
  assert.deepEqual(stack, [
    'Tailwind CSS',
    'Next.js',
    'Three.js',
    'WebGL2 / WebGPU Exploration',
    'PHP/MySQL',
    'Supabase',
  ]);
});

test('classifySkillGroup upgrades legacy Supabase categories and resolveSkillFieldNote prioritizes custom notes', () => {
  assert.equal(classifySkillGroup('craft', 'custom-a', 'Design Tokens'), 'craft');
  assert.equal(classifySkillGroup('stack', 'custom-b', 'Edge Functions'), 'stack');

  // Legacy Supabase rows map accurately by skill name/id even when old categories shared 'Styling' or 'Web Foundations'
  assert.equal(classifySkillGroup('Styling', 'bootstrap', 'Bootstrap 5'), 'craft');
  assert.equal(classifySkillGroup('Styling', 'tailwind', 'Tailwind CSS'), 'stack');
  assert.equal(classifySkillGroup('Web Foundations', 'javascript', 'JavaScript'), 'craft');
  assert.equal(classifySkillGroup('Frameworks & 3D', 'nextjs', 'Next.js'), 'stack');
  assert.equal(classifySkillGroup('Backend', 'supabase', 'Supabase'), 'stack');

  // Custom profile merge preserves trimmed custom field notes and upgrades legacy categories
  const merged = mergeCmsProfile({
    skills: [
      {
        id: 'bootstrap',
        label: 'Bootstrap 5',
        iconKey: 'bootstrap',
        category: 'Styling',
        note: '  Custom Bootstrap field note.  ',
      },
      {
        id: 'framer',
        label: 'Framer Motion',
        iconKey: 'uiux',
        category: 'stack',
      },
    ],
  });

  assert.equal(merged.skills.length, 2);
  assert.equal(merged.skills[0].category, 'craft');
  assert.equal(merged.skills[0].note, 'Custom Bootstrap field note.');
  assert.equal(
    resolveSkillFieldNote(merged.skills[0], SKILL_QUIPS),
    'Custom Bootstrap field note.',
  );

  // Falls back to built-in SKILL_QUIPS when custom note is absent
  assert.equal(
    resolveSkillFieldNote(
      { id: 'figma', label: 'Figma', category: 'craft' },
      SKILL_QUIPS,
    ),
    SKILL_QUIPS.figma,
  );

  // Clean fallback for newly added custom skills without a custom note
  assert.equal(
    resolveSkillFieldNote(merged.skills[1], SKILL_QUIPS),
    'Shipped in production through agentic-assisted builds.',
  );
});

test('admin POST/PUT/DELETE routes auto-sync missing defaults and merge built-ins safely', () => {
  const projectsRoute = fs.readFileSync(
    path.resolve(process.cwd(), 'app/api/admin/projects/route.ts'),
    'utf8',
  );
  assert.ok(
    projectsRoute.includes('getDefaultSeedProjects'),
    'app/api/admin/projects/route.ts must auto-sync built-in defaults',
  );
  assert.ok(
    projectsRoute.includes('mergeProjectsWithDefaults'),
    'app/api/admin/projects/route.ts must return merged built-in + custom projects',
  );
  assert.ok(
    projectsRoute.includes('isBuiltInProjectId'),
    'app/api/admin/projects/route.ts must protect built-in projects from destructive delete',
  );
  assert.ok(
    projectsRoute.includes('ignoreDuplicates: true'),
    'app/api/admin/projects/route.ts must use ignoreDuplicates: true when auto-syncing',
  );

  const certsRoute = fs.readFileSync(
    path.resolve(process.cwd(), 'app/api/admin/certificates/route.ts'),
    'utf8',
  );
  assert.ok(
    certsRoute.includes('getDefaultSeedCertificates'),
    'app/api/admin/certificates/route.ts must auto-sync built-in defaults',
  );
  assert.ok(
    certsRoute.includes('mergeCertificatesWithDefaults'),
    'app/api/admin/certificates/route.ts must return merged built-in + custom certificates',
  );
  assert.ok(
    certsRoute.includes('isBuiltInCertificateId'),
    'app/api/admin/certificates/route.ts must protect built-in certificates from destructive delete',
  );
  assert.ok(
    certsRoute.includes('ignoreDuplicates: true'),
    'app/api/admin/certificates/route.ts must use ignoreDuplicates: true when auto-syncing',
  );

  const heroWorkbench = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/hero-workbench/HeroWorkbench.tsx'),
    'utf8',
  );
  assert.ok(
    heroWorkbench.includes('projectsRef.current'),
    'HeroWorkbench must validate wall frames and drawer suspension against live CMS projects',
  );
});

test('mergeSiteControlsConfig deep-merges partial studio patches, clamps ranges, and syncs section visibility', () => {
  const customBase = mergeSiteControlsConfig({
    hero: { activeScene: 'signal-lab', timeOfDay: 'rainy-twilight' },
    notePrinter: { chassisFinish: 'smoked-acrylic', visibleSlipCap: 12 },
  });
  // Partial patch touching only atmosphere must NOT wipe hero or notePrinter
  const patched = mergeSiteControlsConfig(
    {
      atmosphere: { filmGrainOpacity: 99, typographyPair: 'invalid-pair' },
      motion: { staggerMs: 5, triggerThreshold: 0.9, scrollCameraScrub: 150 },
      layout: {
        sectionOrder: ['notes', 'selectedWork', 'notes'],
        sectionVisibility: { github: 'collapsed', certificates: 'hidden' },
      },
    },
    customBase,
  );

  assert.equal(patched.hero.activeScene, 'signal-lab');
  assert.equal(patched.notePrinter.chassisFinish, 'smoked-acrylic');
  assert.equal(patched.notePrinter.visibleSlipCap, 12);
  assert.equal(patched.atmosphere.filmGrainOpacity, 12);
  assert.equal(patched.atmosphere.typographyPair, DEFAULT_SITE_CONTROLS_CONFIG.atmosphere.typographyPair);
  assert.equal(patched.motion.staggerMs, 20);
  assert.equal(patched.motion.triggerThreshold, 0.35);
  assert.equal(patched.motion.scrollCameraScrub, 100);
  assert.equal(patched.layout.sectionOrder[0], 'notes');
  assert.equal(patched.layout.sectionOrder[1], 'selectedWork');
  assert.equal(patched.layout.sectionOrder.length, DEFAULT_SECTION_ORDER.length);
  assert.equal(patched.layout.sectionVisibility.github, 'collapsed');
  assert.equal(patched.sections.showGitHubActivity, true);
  assert.equal(patched.layout.sectionVisibility.certificates, 'hidden');
  assert.equal(patched.sections.showCertificates, false);
});

test('BUILT_IN_STUDIO_SNAPSHOTS exposes 5 presets and applies coherently', () => {
  assert.equal(BUILT_IN_STUDIO_SNAPSHOTS.length, 5);
  const { experience, themePreset } = applyBuiltInSnapshotToExperience(
    'recruiter-crisp',
    DEFAULT_SITE_CONTROLS_CONFIG,
  );
  assert.equal(experience.microControls.recruiterCleanMode, true);
  assert.equal(experience.motion.scrollTopToy, 'progress-ring');
  assert.equal(experience.layout.archiveDensity, 'swiss-table');
  assert.equal(themePreset, 'monochrome');
});
