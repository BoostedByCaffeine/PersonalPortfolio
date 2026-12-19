import type { PortfolioCmsData } from './cmsTypes';
import type { CompanionActionType, CustomFaqEntry } from './companionConfig';
import {
  isDiskBootable,
  isValidWorkbenchDiskId,
  isWorkDiskId,
} from './workbenchConfig';

export interface CompanionChatAction {
  type: Exclude<CompanionActionType, 'none'>;
  label: string;
  target: string;
}

export interface CompanionChatReply {
  reply: string;
  actions: CompanionChatAction[];
  mode: 'gemini' | 'faq_fallback';
  model?: string;
}

/**
 * Builds a concise, factual grounding context from live CMS data so Gemini
 * strictly answers based on Anton's real portfolio and never recommends hidden disks/projects.
 */
export function buildPortfolioGroundingContext(cms: PortfolioCmsData): string {
  const { profile, projects, currentWork, certificates } = cms;
  const wb = profile.workbench;

  const projectLines = projects.map((p) => {
    const bootable =
      p.crtDiskId && isDiskBootable(p.crtDiskId, 'work', wb)
        ? ` | CRT disk: ${p.crtDiskId}`
        : '';
    const live = p.liveUrl ? ` | Live: ${p.liveUrl}` : '';
    return `- [${p.slug}] ${p.title} (${p.tier}): ${p.summary} Stack: ${p.stack.slice(0, 6).join(', ')}.${live}${bootable}`;
  });

  const wipLines = currentWork.map(
    (w) =>
      `- ${w.title} [${w.stage}]: ${w.summary} Focus: ${w.current_focus}. Stack: ${w.stack.join(', ')}.`,
  );

  const faqLines = profile.companion.customFaqs.map(
    (f) => `Q: ${f.question}\nA: ${f.answer}`,
  );

  const certLines = certificates
    .slice(0, 8)
    .map((c) => `- ${c.shortTitle} (${c.issuer}, ${c.dateIssued})`);

  const activeWorkDisks = wb.workDisksEnabled
    ? [
        'bloomhub-pos',
        'kuryentipid',
        'lilo-garden',
        'klasik-3d',
        'aseet-view',
        'brewing-bad',
      ].filter((id) => isDiskBootable(id, 'work', wb))
    : [];

  const activeArcadeDisks = wb.arcadeDisksEnabled
    ? [
        'super-tonio',
        'faith-87',
        't-rex',
        'snake',
        'swarm',
        'maze',
        'tank90',
      ].filter((id) => isDiskBootable(id, 'arcade', wb))
    : [];

  return [
    `OWNER PROFILE:`,
    `Name: ${profile.fullName} ("${profile.shortName}"), Age ${profile.age}`,
    `Education: ${profile.degree} (${profile.degreeShort}) at ${profile.university}`,
    `Role: ${profile.role}`,
    `Bio: ${profile.bio}`,
    `Email: ${profile.email} | GitHub: @${profile.githubUsername}`,
    `Availability: ${profile.siteControls.availability.visible ? `${profile.siteControls.availability.status} (${profile.siteControls.availability.label})` : 'Not specified'}`,
    '',
    `PROJECTS (${projects.length}):`,
    ...projectLines,
    '',
    `CURRENTLY BUILDING / WIP (${currentWork.length}):`,
    ...(wipLines.length > 0 ? wipLines : ['- None listed publicly right now.']),
    '',
    `CERTIFICATES:`,
    ...certLines,
    '',
    `SKILLS: ${profile.skills.map((s) => `${s.label} (${s.category})`).join(', ')}`,
    `TOOLS: ${profile.tools.map((t) => t.label).join(', ')}`,
    '',
    `ACTIVE 3D CRT DISKS:`,
    `Work Disks (${wb.workDisksEnabled ? 'ENABLED' : 'ARCADE-ONLY MODE'}): ${activeWorkDisks.join(', ') || 'none'}`,
    `Arcade Disks: ${activeArcadeDisks.join(', ') || 'none'}`,
    '',
    `OWNER CURATED FAQS:`,
    ...faqLines,
  ].join('\n');
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

/**
 * Pure zero-latency Smart FAQ matcher used on static GitHub Pages exports,
 * when Gemini is unconfigured, or as a graceful fallback if the API fails.
 */
export function matchSmartFaq(
  rawQuery: string,
  cms: Pick<PortfolioCmsData, 'profile' | 'projects' | 'currentWork'>,
): CompanionChatReply {
  const query = rawQuery.trim().toLowerCase();
  const tokens = tokenize(query);
  const { customFaqs } = cms.profile.companion;
  const wb = cms.profile.workbench;

  // 1. Score owner-defined FAQs
  let bestFaq: CustomFaqEntry | null = null;
  let bestFaqScore = 0;
  for (const faq of customFaqs) {
    let score = 0;
    const qLower = faq.question.toLowerCase();
    if (qLower.includes(query) && query.length >= 4) score += 8;
    for (const kw of faq.keywords) {
      if (query.includes(kw.toLowerCase())) score += 4;
    }
    const qTokens = new Set(tokenize(faq.question));
    for (const tok of tokens) {
      if (qTokens.has(tok)) score += 2;
      if (faq.keywords.some((kw) => kw.includes(tok))) score += 1.5;
    }
    if (score > bestFaqScore) {
      bestFaqScore = score;
      bestFaq = faq;
    }
  }

  if (bestFaq && bestFaqScore >= 3) {
    const actions: CompanionChatAction[] = [];
    if (
      cms.profile.companion.allowPortfolioActions &&
      bestFaq.actionType &&
      bestFaq.actionType !== 'none' &&
      bestFaq.actionTarget
    ) {
      actions.push({
        type: bestFaq.actionType,
        label:
          bestFaq.actionType === 'open-project'
            ? `Inspect ${bestFaq.actionTarget}`
            : bestFaq.actionType === 'boot-disk'
              ? `Boot ${bestFaq.actionTarget}`
              : bestFaq.actionType === 'copy-email'
                ? 'Copy Email'
                : bestFaq.actionType === 'open-url'
                  ? 'Open Link'
                  : `Jump to #${bestFaq.actionTarget}`,
        target: bestFaq.actionTarget,
      });
    }
    return {
      reply: bestFaq.answer,
      actions,
      mode: 'faq_fallback',
    };
  }

  // 2. Match against visible projects by title/slug/tags
  for (const project of cms.projects) {
    const titleLower = project.title.toLowerCase();
    const slugLower = project.slug.toLowerCase();
    if (
      (query.length >= 3 && titleLower.includes(query)) ||
      query.includes(slugLower) ||
      tokens.some((tok) => tok.length >= 4 && titleLower.includes(tok))
    ) {
      const actions: CompanionChatAction[] = [];
      if (cms.profile.companion.allowPortfolioActions) {
        actions.push({
          type: 'open-project',
          label: `Open ${project.title}`,
          target: project.slug,
        });
        if (project.crtDiskId && isDiskBootable(project.crtDiskId, 'work', wb)) {
          actions.push({
            type: 'boot-disk',
            label: `Boot CRT Demo`,
            target: project.crtDiskId,
          });
        }
      }
      return {
        reply: `${project.title} — ${project.summary}`,
        actions,
        mode: 'faq_fallback',
      };
    }
  }

  // 3. Match against Currently Building (WIP) items
  if (
    cms.currentWork.length > 0 &&
    (query.includes('wip') ||
      query.includes('building') ||
      query.includes('working on') ||
      query.includes('current'))
  ) {
    const titles = cms.currentWork.map((w) => `${w.title} (${w.stage})`).join(', ');
    return {
      reply: `Right now Anton is building: ${titles}.`,
      actions: cms.profile.companion.allowPortfolioActions
        ? [
            {
              type: 'jump-section',
              label: 'View Currently Building',
              target: 'currently-building-heading',
            },
          ]
        : [],
      mode: 'faq_fallback',
    };
  }

  // 4. Polite guided fallback
  const suggested = cms.profile.companion.quickPrompts.slice(0, 3).join(' · ');
  return {
    reply: `I’m currently running in offline Smart FAQ mode! I can tell you about Anton’s projects (like BloomHub, KuryenTipid, Klasik 3D, Lilo’s Garden, or aSEEt), his AI-assisted workflow, the 3D workbench games, or how to reach him (${cms.profile.email}). Try asking: ${suggested}.`,
    actions: cms.profile.companion.allowPortfolioActions
      ? [
          { type: 'jump-section', label: 'Inspect Work', target: 'work' },
          {
            type: 'copy-email',
            label: 'Copy Email',
            target: cms.profile.email,
          },
        ]
      : [],
    mode: 'faq_fallback',
  };
}

/**
 * Validates and parses structured JSON replies returned by Gemini,
 * enforcing strict whitelists on action types and portfolio targets.
 */
export function parseAssistantResponse(
  rawText: string,
  cms: Pick<PortfolioCmsData, 'profile' | 'projects'>,
): { reply: string; actions: CompanionChatAction[] } {
  const validSlugs = new Set(cms.projects.map((p) => p.slug));
  const validSections = new Set([
    'top',
    'work',
    'design',
    'bio',
    'certificates',
    'notes',
    'contact',
    'currently-building-heading',
  ]);
  const allowActions = cms.profile.companion.allowPortfolioActions;
  const wb = cms.profile.workbench;

  const trimmed = rawText.trim();
  const jsonCandidate = trimmed
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(jsonCandidate) as {
      reply?: unknown;
      actions?: unknown;
    };
    if (typeof parsed.reply === 'string' && parsed.reply.trim().length > 0) {
      const safeActions: CompanionChatAction[] = [];
      if (allowActions && Array.isArray(parsed.actions)) {
        for (const item of parsed.actions.slice(0, 3)) {
          if (!item || typeof item !== 'object') continue;
          const rec = item as Record<string, unknown>;
          const type = String(rec.type ?? '');
          const label =
            typeof rec.label === 'string'
              ? rec.label.trim().slice(0, 42)
              : '';
          const target =
            typeof rec.target === 'string'
              ? rec.target.trim().slice(0, 240)
              : '';
          if (!label || !target) continue;

          if (type === 'open-project' && validSlugs.has(target)) {
            safeActions.push({ type: 'open-project', label, target });
          } else if (
            type === 'boot-disk' &&
            isValidWorkbenchDiskId(target) &&
            isDiskBootable(target, isWorkDiskId(target) ? 'work' : 'arcade', wb)
          ) {
            safeActions.push({ type: 'boot-disk', label, target });
          } else if (type === 'jump-section' && validSections.has(target)) {
            safeActions.push({ type: 'jump-section', label, target });
          } else if (
            type === 'copy-email' &&
            target === cms.profile.email
          ) {
            safeActions.push({ type: 'copy-email', label, target });
          } else if (type === 'open-url' && /^https:\/\//i.test(target)) {
            safeActions.push({ type: 'open-url', label, target });
          }
        }
      }
      return {
        reply: parsed.reply.trim().slice(0, 1800),
        actions: safeActions,
      };
    }
  } catch {
    // Plain text fallback when Gemini doesn't wrap JSON cleanly
  }

  return {
    reply: trimmed.slice(0, 1800) || 'Beep-boop! Could you rephrase that?',
    actions: [],
  };
}
