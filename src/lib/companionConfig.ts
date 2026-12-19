import { isValidHexColor, normalizeHexColor } from './themeAndParticles';

export type CompanionModelId =
  | 'walle-scout'
  | 'eve-orb'
  | 'crt-buddy'
  | 'servo-drone'
  | 'custom-glb';

export type GeminiModelId =
  | 'gemini-2.5-flash'
  | 'gemini-2.5-flash-lite'
  | 'gemini-2.5-pro';

export type CompanionActionType =
  | 'open-project'
  | 'boot-disk'
  | 'jump-section'
  | 'copy-email'
  | 'open-url'
  | 'none';

export interface CustomFaqEntry {
  id: string;
  question: string;
  keywords: string[];
  answer: string;
  actionType?: CompanionActionType;
  actionTarget?: string;
}

export interface CompanionColorsConfig {
  primary: string;
  secondary: string;
  accent: string;
}

export interface CmsCompanionConfig {
  enabled: boolean;
  showOnWorkbench: boolean;
  showFloatingWidget: boolean;
  botName: string;
  tagline: string;
  modelId: CompanionModelId;
  customGlbUrl: string | null;
  colors: CompanionColorsConfig;
  geminiModel: GeminiModelId;
  temperature: number;
  systemPersona: string;
  greetingMessage: string;
  quickPrompts: string[];
  customFaqs: CustomFaqEntry[];
  allowPortfolioActions: boolean;
  rateLimitPerHour: number;
}

export const COMPANION_MODEL_OPTIONS: readonly {
  readonly id: CompanionModelId;
  readonly label: string;
  readonly description: string;
}[] = [
  {
    id: 'walle-scout',
    label: 'WALL-E Scout',
    description:
      'Industrial beveled cube chassis, articulated binocular eyes, solar meter & twin treads.',
  },
  {
    id: 'eve-orb',
    label: 'EVE / Braun Pod',
    description:
      'Sculpted porcelain-metal hover ovoid with dark recessed visor and glowing eye crescents.',
  },
  {
    id: 'crt-buddy',
    label: 'CRT Desk Buddy',
    description:
      'Mini retro studio CRT monitor head drawing expressive pixel faces with dipole antenna.',
  },
  {
    id: 'servo-drone',
    label: 'Aperture Servo Drone',
    description:
      'Precision studio gimbal sphere with counter-rotating machined rings and optical pupil.',
  },
  {
    id: 'custom-glb',
    label: 'Custom .GLB Model',
    description:
      'Upload your own binary glTF 2.0 (.glb) companion model with automatic scale & pivot fit.',
  },
] as const;

export const GEMINI_MODEL_OPTIONS: readonly {
  readonly id: GeminiModelId;
  readonly label: string;
  readonly description: string;
}[] = [
  {
    id: 'gemini-2.5-flash',
    label: 'Gemini 2.5 Flash',
    description: 'Best balance of speed, reasoning & portfolio grounding.',
  },
  {
    id: 'gemini-2.5-flash-lite',
    label: 'Gemini 2.5 Flash-Lite',
    description: 'Lowest latency & highest free-tier quota for FAQ chat.',
  },
  {
    id: 'gemini-2.5-pro',
    label: 'Gemini 2.5 Pro',
    description: 'Deepest reasoning for complex architecture questions.',
  },
] as const;

export const DEFAULT_COMPANION_FAQS: CustomFaqEntry[] = [
  {
    id: 'faq-about-anton',
    question: 'Who is Anton Valois?',
    keywords: ['who', 'anton', 'valois', 'about', 'bio', 'student', 'cbsua'],
    answer:
      'Dominique Anton E. Valois is a 21-year-old 4th-year BSIT student at CBSUA–Sipocot, UI/UX designer, and agentic builder focused on web systems, interactive prototypes, and Three.js/WebGL2 worlds.',
    actionType: 'jump-section',
    actionTarget: 'bio',
  },
  {
    id: 'faq-flagship-project',
    question: 'What is Anton’s flagship project?',
    keywords: ['bloomhub', 'flagship', 'capstone', 'pos', 'best project', 'client'],
    answer:
      'BloomHub (bloomhub.shop) is Anton’s production multi-branch floral management platform for Annsthetic Flowers & Gift—featuring counter POS, ESC/POS thermal receipt & barcode tagging, Hybrid FEFO/FIFO stock control, and branch profit analytics.',
    actionType: 'open-project',
    actionTarget: 'bloomhub',
  },
  {
    id: 'faq-ai-workflow',
    question: 'How does Anton use AI in his workflow?',
    keywords: ['ai', 'agentic', 'workflow', 'code', 'build', 'antigravity', 'studio'],
    answer:
      'Anton owns the product direction, UI/UX design, relational database schema, and manual QA testing directly, then transparently orchestrates AI coding agents (Google AI Studio, Antigravity, VS Code) to implement, iterate, and test rapidly.',
    actionType: 'jump-section',
    actionTarget: 'bio',
  },
  {
    id: 'faq-crt-games',
    question: 'What can I play on the 3D workbench?',
    keywords: ['game', 'games', 'crt', 'floppy', 'disk', 'arcade', 'play', 'workbench'],
    answer:
      'Click any floppy disk on the 3D Hero Workbench desk to boot arcade classics (Super Tonio, Faith ’87, T-Rex, Snake, Swarm, Maze, Tank 90) or interactive portfolio builds like BloomHub POS, KuryenTipid, Klasik 3D, Lilo’s Garden, aSEEt, and Brewing Bad.',
    actionType: 'jump-section',
    actionTarget: 'top',
  },
  {
    id: 'faq-contact',
    question: 'How can I contact or collaborate with Anton?',
    keywords: ['contact', 'email', 'hire', 'ojt', 'collaborate', 'commission', 'reach'],
    answer:
      'You can reach Anton directly at 2nioqty@gmail.com, check his builds on GitHub (@BoostedByCaffeine), or leave a note on the Workbench pinboard at the bottom of the page.',
    actionType: 'copy-email',
    actionTarget: '2nioqty@gmail.com',
  },
];

export const DEFAULT_COMPANION_CONFIG: CmsCompanionConfig = {
  enabled: true,
  showOnWorkbench: true,
  showFloatingWidget: true,
  botName: 'WALL-AV',
  tagline: 'Studio Guide & Smart FAQ',
  modelId: 'walle-scout',
  customGlbUrl: null,
  colors: {
    primary: '#D4D4D8',
    secondary: '#27272A',
    accent: '#38BDF8',
  },
  geminiModel: 'gemini-2.5-flash',
  temperature: 0.45,
  systemPersona:
    'You are WALL-AV, the warm, crisp, slightly witty 3D desk robot guide for Dominique Anton E. Valois’s portfolio studio. Answer questions concisely (2–4 sentences unless asked for detail) using only the provided portfolio facts. Never fabricate credentials or URLs. When relevant, suggest 1–2 helpful portfolio actions so visitors can open case studies, jump to sections, or boot CRT disks.',
  greetingMessage:
    'Beep-boop! I’m WALL-AV, Anton’s studio guide. Ask me about his projects, tech stack, 3D workbench, or how to get in touch.',
  quickPrompts: [
    'Tell me about BloomHub',
    'What is KuryenTipid?',
    'How does Anton build with AI?',
    'How can I contact Anton?',
  ],
  customFaqs: DEFAULT_COMPANION_FAQS.map((f) => ({
    ...f,
    keywords: [...f.keywords],
  })),
  allowPortfolioActions: true,
  rateLimitPerHour: 20,
};

const VALID_MODEL_IDS = new Set<string>(
  COMPANION_MODEL_OPTIONS.map((m) => m.id),
);
const VALID_GEMINI_MODELS = new Set<string>(
  GEMINI_MODEL_OPTIONS.map((m) => m.id),
);
const VALID_ACTION_TYPES = new Set<string>([
  'open-project',
  'boot-disk',
  'jump-section',
  'copy-email',
  'open-url',
  'none',
]);

function isSafeRelativeOrHttpUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1024) return false;
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeCustomFaqEntry(
  raw: unknown,
  fallbackId = 'faq-custom',
): CustomFaqEntry | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const rec = raw as Record<string, unknown>;
  const question =
    typeof rec.question === 'string' ? rec.question.trim().slice(0, 180) : '';
  const answer =
    typeof rec.answer === 'string' ? rec.answer.trim().slice(0, 900) : '';
  if (question.length < 3 || answer.length < 4) return null;

  const rawId =
    typeof rec.id === 'string' && rec.id.trim().length > 0
      ? rec.id.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 64)
      : fallbackId;

  const keywords: string[] = Array.isArray(rec.keywords)
    ? rec.keywords
        .map((k) => (typeof k === 'string' ? k.trim().toLowerCase().slice(0, 48) : ''))
        .filter((k) => k.length > 0)
        .slice(0, 16)
    : [];

  const actionType: CompanionActionType =
    typeof rec.actionType === 'string' && VALID_ACTION_TYPES.has(rec.actionType)
      ? (rec.actionType as CompanionActionType)
      : 'none';
  const actionTarget =
    typeof rec.actionTarget === 'string' && rec.actionTarget.trim().length > 0
      ? rec.actionTarget.trim().slice(0, 240)
      : undefined;

  return {
    id: rawId || fallbackId,
    question,
    keywords,
    answer,
    ...(actionType !== 'none' ? { actionType } : {}),
    ...(actionTarget ? { actionTarget } : {}),
  };
}

export function mergeCompanionConfig(
  raw: unknown,
  fallback: CmsCompanionConfig = DEFAULT_COMPANION_CONFIG,
): CmsCompanionConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ...fallback,
      colors: { ...fallback.colors },
      quickPrompts: [...fallback.quickPrompts],
      customFaqs: fallback.customFaqs.map((f) => ({
        ...f,
        keywords: [...f.keywords],
      })),
    };
  }

  const rec = raw as Record<string, unknown>;
  const rawColors = (rec.colors && typeof rec.colors === 'object'
    ? rec.colors
    : {}) as Record<string, unknown>;

  const rawTemp = Number(rec.temperature);
  const rawLimit = Number(rec.rateLimitPerHour);

  const quickPrompts = Array.isArray(rec.quickPrompts)
    ? rec.quickPrompts
        .map((q) => (typeof q === 'string' ? q.trim().slice(0, 80) : ''))
        .filter((q) => q.length > 0)
        .slice(0, 6)
    : [...fallback.quickPrompts];

  let customFaqs: CustomFaqEntry[];
  if (Array.isArray(rec.customFaqs)) {
    customFaqs = [];
    for (let i = 0; i < rec.customFaqs.length && customFaqs.length < 40; i += 1) {
      const parsed = sanitizeCustomFaqEntry(rec.customFaqs[i], `faq-${i + 1}`);
      if (parsed) customFaqs.push(parsed);
    }
  } else {
    customFaqs = fallback.customFaqs.map((f) => ({
      ...f,
      keywords: [...f.keywords],
    }));
  }

  const customGlbUrl = isSafeRelativeOrHttpUrl(rec.customGlbUrl)
    ? rec.customGlbUrl.trim()
    : null;

  return {
    enabled:
      typeof rec.enabled === 'boolean' ? rec.enabled : fallback.enabled,
    showOnWorkbench:
      typeof rec.showOnWorkbench === 'boolean'
        ? rec.showOnWorkbench
        : fallback.showOnWorkbench,
    showFloatingWidget:
      typeof rec.showFloatingWidget === 'boolean'
        ? rec.showFloatingWidget
        : fallback.showFloatingWidget,
    botName:
      typeof rec.botName === 'string' && rec.botName.trim().length > 0
        ? rec.botName.trim().slice(0, 32)
        : fallback.botName,
    tagline:
      typeof rec.tagline === 'string' && rec.tagline.trim().length > 0
        ? rec.tagline.trim().slice(0, 64)
        : fallback.tagline,
    modelId:
      typeof rec.modelId === 'string' && VALID_MODEL_IDS.has(rec.modelId)
        ? (rec.modelId as CompanionModelId)
        : fallback.modelId,
    customGlbUrl,
    colors: {
      primary: isValidHexColor(rawColors.primary)
        ? rawColors.primary.trim().toUpperCase()
        : normalizeHexColor(fallback.colors.primary, '#D4D4D8'),
      secondary: isValidHexColor(rawColors.secondary)
        ? rawColors.secondary.trim().toUpperCase()
        : normalizeHexColor(fallback.colors.secondary, '#27272A'),
      accent: isValidHexColor(rawColors.accent)
        ? rawColors.accent.trim().toUpperCase()
        : normalizeHexColor(fallback.colors.accent, '#38BDF8'),
    },
    geminiModel:
      typeof rec.geminiModel === 'string' &&
      VALID_GEMINI_MODELS.has(rec.geminiModel)
        ? (rec.geminiModel as GeminiModelId)
        : fallback.geminiModel,
    temperature: Number.isFinite(rawTemp)
      ? Number(Math.max(0.1, Math.min(1, rawTemp)).toFixed(2))
      : fallback.temperature,
    systemPersona:
      typeof rec.systemPersona === 'string' && rec.systemPersona.trim().length > 0
        ? rec.systemPersona.trim().slice(0, 2000)
        : fallback.systemPersona,
    greetingMessage:
      typeof rec.greetingMessage === 'string' &&
      rec.greetingMessage.trim().length > 0
        ? rec.greetingMessage.trim().slice(0, 400)
        : fallback.greetingMessage,
    quickPrompts: quickPrompts.length > 0 ? quickPrompts : [...fallback.quickPrompts],
    customFaqs,
    allowPortfolioActions:
      typeof rec.allowPortfolioActions === 'boolean'
        ? rec.allowPortfolioActions
        : fallback.allowPortfolioActions,
    rateLimitPerHour: Number.isFinite(rawLimit)
      ? Math.round(Math.max(3, Math.min(120, rawLimit)))
      : fallback.rateLimitPerHour,
  };
}

export const COMPANION_OPEN_CHAT_EVENT = 'av:companion-open-chat';

export function dispatchOpenCompanionChat(prefillPrompt?: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<{ prefillPrompt?: string }>(COMPANION_OPEN_CHAT_EVENT, {
      detail: prefillPrompt ? { prefillPrompt } : {},
    }),
  );
}
