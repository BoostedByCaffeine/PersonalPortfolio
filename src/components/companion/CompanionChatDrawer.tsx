'use client';

import {
  ArrowUpRight,
  Bot,
  Check,
  Copy,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PortfolioCmsData } from '../../lib/cmsTypes';
import {
  COMPANION_OPEN_CHAT_EVENT,
  type CmsCompanionConfig,
} from '../../lib/companionConfig';
import {
  matchSmartFaq,
  type CompanionChatAction,
} from '../../lib/companionBrain';
import { syncProjectDrawerUrl } from '../../lib/drawerNavigation';
import { requestWorkbenchDiskBoot, type StudioChannelSlug } from '../../lib/studioMonitor';
import { useSafeReducedMotion } from '../../lib/useSafeReducedMotion';
import type { DiskId } from '../hero-workbench/data/diskManifest';
import { useSiteExperience } from '../SiteExperienceProvider';
import FloatingCompanion3D from './FloatingCompanion3D';
import type { CompanionMood } from './RobotModelFactory';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  actions?: CompanionChatAction[];
  mode?: 'gemini' | 'faq_fallback';
}

interface CompanionChatDrawerProps {
  cms: PortfolioCmsData;
  config: CmsCompanionConfig;
}

const isStaticExport =
  process.env.NEXT_PUBLIC_ACTIVE_BASE_PATH !== undefined &&
  process.env.NEXT_PUBLIC_ACTIVE_BASE_PATH.length > 0;

export default function CompanionChatDrawer({
  cms,
  config,
}: CompanionChatDrawerProps) {
  const { effectiveRecruiterClean } = useSiteExperience();
  const prefersReducedMotion = useSafeReducedMotion();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [mood, setMood] = useState<CompanionMood>('idle');
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'greeting',
      role: 'assistant',
      content: config.greetingMessage,
      mode: 'faq_fallback',
    },
  ]);

  const sessionIdRef = useRef<string>('');
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      const key = 'av_companion_session';
      let id = window.sessionStorage.getItem(key);
      if (!id) {
        id = `s_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
        window.sessionStorage.setItem(key, id);
      }
      sessionIdRef.current = id;
    } catch {
      sessionIdRef.current = 'ephemeral';
    }
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, open]);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || loading) return;

      const userMsg: ChatMessage = {
        id: `u_${Date.now()}`,
        role: 'user',
        content: text,
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput('');
      setLoading(true);
      setMood('thinking');

      const history = messages.slice(-6).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      try {
        if (isStaticExport) {
          throw new Error('Static export uses client Smart FAQ');
        }
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            history,
            sessionId: sessionIdRef.current,
          }),
        });

        const data = (await res.json().catch(() => ({}))) as {
          reply?: string;
          actions?: CompanionChatAction[];
          mode?: 'gemini' | 'faq_fallback';
          error?: string;
        };

        if (!res.ok || !data.reply) {
          const fallbackMsg: ChatMessage = {
            id: `a_${Date.now()}`,
            role: 'assistant',
            content:
              res.status === 429 && data.error
                ? data.error
                : matchSmartFaq(text, cms).reply,
            actions: res.status === 429 ? [] : matchSmartFaq(text, cms).actions,
            mode: 'faq_fallback',
          };
          setMessages((prev) => [...prev, fallbackMsg]);
        } else {
          setMessages((prev) => [
            ...prev,
            {
              id: `a_${Date.now()}`,
              role: 'assistant',
              content: data.reply!,
              actions: data.actions ?? [],
              mode: data.mode ?? 'gemini',
            },
          ]);
        }
      } catch {
        const faq = matchSmartFaq(text, cms);
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: 'assistant',
            content: faq.reply,
            actions: faq.actions,
            mode: 'faq_fallback',
          },
        ]);
      } finally {
        setLoading(false);
        setMood('speaking');
        window.setTimeout(() => setMood('idle'), 1400);
      }
    },
    [cms, loading, messages],
  );

  // Listen for clicks from either the 3D Hero Workbench companion or the floating widget
  useEffect(() => {
    const handleOpen = (event: Event) => {
      const detail = (event as CustomEvent<{ prefillPrompt?: string }>).detail;
      setOpen(true);
      setMood('listening');
      window.setTimeout(() => inputRef.current?.focus(), 120);
      if (detail?.prefillPrompt) {
        void sendMessage(detail.prefillPrompt);
      }
    };
    window.addEventListener(COMPANION_OPEN_CHAT_EVENT, handleOpen);
    return () => window.removeEventListener(COMPANION_OPEN_CHAT_EVENT, handleOpen);
  }, [sendMessage]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setMood('idle');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const handleAction = useCallback((action: CompanionChatAction) => {
    if (action.type === 'open-project') {
      syncProjectDrawerUrl(action.target, 'push');
      setOpen(false);
      return;
    }
    if (action.type === 'boot-disk') {
      requestWorkbenchDiskBoot(
        action.target as DiskId,
        'bloomhub' as StudioChannelSlug,
      );
      setOpen(false);
      return;
    }
    if (action.type === 'jump-section') {
      const el = document.getElementById(action.target);
      el?.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      setOpen(false);
      return;
    }
    if (action.type === 'copy-email') {
      void navigator.clipboard?.writeText(action.target).catch(() => {});
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 1800);
      return;
    }
    if (action.type === 'open-url') {
      window.open(action.target, '_blank', 'noopener,noreferrer');
    }
  }, [prefersReducedMotion]);

  if (!config.enabled || effectiveRecruiterClean) {
    return null;
  }

  return (
    <>
      <FloatingCompanion3D config={config} mood={mood} chatOpen={open} />

      <AnimatePresence>
        {open ? (
          <motion.div
            key="companion-chat-drawer"
            role="dialog"
            aria-modal="false"
            aria-label={`${config.botName} chat assistant`}
            data-testid="companion-chat-drawer"
            initial={
              prefersReducedMotion
                ? { opacity: 1, y: 0 }
                : { opacity: 0, y: 18, scale: 0.97 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 14, scale: 0.97 }
            }
            transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
            className="fixed right-3 bottom-[max(1rem,env(safe-area-inset-bottom))] left-3 z-50 flex max-h-[78svh] flex-col overflow-hidden rounded-2xl border border-[var(--av-border)] bg-[var(--av-surface)]/95 shadow-2xl backdrop-blur-md sm:right-auto sm:bottom-5 sm:left-5 sm:h-[540px] sm:w-[392px]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 border-b border-[var(--av-border)] bg-[var(--av-surface-subtle)]/80 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--av-border)] bg-[var(--av-surface)] text-[var(--av-ink)]"
                  style={{ boxShadow: `inset 0 0 0 1px ${config.colors.accent}44` }}
                >
                  <Bot className="h-4 w-4" strokeWidth={1.7} />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate font-mono text-xs font-semibold text-[var(--av-ink)]">
                      {config.botName}
                    </p>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--av-border)] bg-[var(--av-surface)] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-[var(--av-muted)]">
                      <Sparkles className="h-2.5 w-2.5" strokeWidth={1.8} />
                      <span>
                        {messages.some((m) => m.mode === 'gemini')
                          ? 'LIVE AI'
                          : 'SMART FAQ'}
                      </span>
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-[var(--av-muted)]">
                    {config.tagline}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setMessages([
                      {
                        id: 'greeting-reset',
                        role: 'assistant',
                        content: config.greetingMessage,
                        mode: 'faq_fallback',
                      },
                    ])
                  }
                  aria-label="Reset conversation"
                  title="Reset chat"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--av-muted)] transition-colors hover:bg-black/5 hover:text-[var(--av-ink)] dark:hover:bg-white/10"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.7} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setMood('idle');
                  }}
                  aria-label="Close chat"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--av-muted)] transition-colors hover:bg-black/5 hover:text-[var(--av-ink)] dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" strokeWidth={1.8} />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div
              ref={scrollRef}
              className="flex-1 space-y-3 overflow-y-auto px-4 py-3 text-sm"
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                      msg.role === 'user'
                        ? 'rounded-br-sm bg-[var(--av-accent)] text-[var(--av-accent-ink)]'
                        : 'rounded-bl-sm border border-[var(--av-border)] bg-[var(--av-surface-subtle)] text-[var(--av-ink)]'
                    }`}
                  >
                    {msg.content}
                  </div>
                  {msg.actions && msg.actions.length > 0 ? (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {msg.actions.map((action, idx) => (
                        <button
                          key={`${msg.id}-act-${idx}`}
                          type="button"
                          onClick={() => handleAction(action)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--av-border)] bg-[var(--av-surface)] px-2.5 py-1 font-mono text-[10.5px] font-medium text-[var(--av-ink)] transition-colors hover:border-[var(--av-accent)]"
                        >
                          <span>
                            {action.type === 'copy-email' && copiedEmail
                              ? 'Copied!'
                              : action.label}
                          </span>
                          {action.type === 'copy-email' ? (
                            copiedEmail ? (
                              <Check className="h-3 w-3" strokeWidth={1.8} />
                            ) : (
                              <Copy className="h-3 w-3" strokeWidth={1.7} />
                            )
                          ) : (
                            <ArrowUpRight className="h-3 w-3" strokeWidth={1.7} />
                          )}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}

              {loading ? (
                <div className="flex items-center gap-2 text-xs text-[var(--av-muted)]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.8} />
                  <span className="font-mono text-[11px]">
                    {config.botName} is thinking...
                  </span>
                </div>
              ) : null}
            </div>

            {/* Quick Prompt Chips */}
            {messages.length <= 2 && config.quickPrompts.length > 0 ? (
              <div className="flex gap-1.5 overflow-x-auto border-t border-[var(--av-border)] px-3 py-2 showcase-scroll-rail">
                {config.quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="shrink-0 cursor-pointer rounded-full border border-[var(--av-border)] bg-[var(--av-surface-subtle)] px-2.5 py-1 text-[11px] text-[var(--av-ink)] transition-colors hover:border-[var(--av-accent)]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            ) : null}

            {/* Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(input);
              }}
              className="flex items-center gap-2 border-t border-[var(--av-border)] bg-[var(--av-surface)] p-2.5"
            >
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onFocus={() => setMood('listening')}
                placeholder={`Ask ${config.botName} about projects, stack...`}
                maxLength={600}
                className="min-w-0 flex-1 rounded-xl border border-[var(--av-border)] bg-[var(--av-surface-subtle)] px-3 py-2 text-xs text-[var(--av-ink)] placeholder:text-[var(--av-muted)] focus:border-[var(--av-accent)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || input.trim().length < 2}
                aria-label="Send message"
                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[var(--av-accent)] text-[var(--av-accent-ink)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" strokeWidth={1.8} />
              </button>
            </form>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
