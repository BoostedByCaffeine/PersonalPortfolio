'use client';

import { AnimatePresence, motion, type Transition } from 'motion/react';
import { Check, AlertTriangle, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useSafeReducedMotion } from '../../lib/useSafeReducedMotion';

export const ADMIN_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const ADMIN_SPRING: Transition = {
  type: 'spring',
  stiffness: 340,
  damping: 30,
  mass: 0.72,
};

export const ADMIN_CARD_CLASS =
  'admin-elevated-card rounded-2xl border border-zinc-900/10 bg-white/95 dark:border-white/10 dark:bg-[#131317]/95';

export const ADMIN_SOFT_SURFACE_CLASS =
  'rounded-xl border border-zinc-900/8 bg-[#F4F3EF]/85 dark:border-white/8 dark:bg-[#0D0D11]/85';

export const ADMIN_INPUT_CLASS =
  'h-9.5 w-full rounded-xl border border-zinc-900/12 bg-white px-3.5 text-xs text-[#09090B] placeholder:text-[#A1A1AA] transition-colors focus:border-[#09090B] focus:outline-none dark:border-white/12 dark:bg-[#0E0E12] dark:text-[#FAFAFA] dark:placeholder:text-[#52525B] dark:focus:border-white';

export const ADMIN_TEXTAREA_CLASS =
  'w-full rounded-xl border border-zinc-900/12 bg-white p-3.5 text-xs leading-relaxed text-[#09090B] placeholder:text-[#A1A1AA] transition-colors focus:border-[#09090B] focus:outline-none dark:border-white/12 dark:bg-[#0E0E12] dark:text-[#FAFAFA] dark:placeholder:text-[#52525B] dark:focus:border-white';

export const ADMIN_PRIMARY_BTN_CLASS =
  'inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#09090B] bg-[#09090B] px-4 font-mono text-[11.5px] font-medium text-white shadow-sm transition-all duration-150 hover:bg-[#27272A] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B] dark:hover:bg-[#E4E4E7]';

export const ADMIN_SECONDARY_BTN_CLASS =
  'inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-xl border border-zinc-900/14 bg-white px-3.5 font-mono text-[11.5px] text-[#18181B] shadow-2xs transition-all duration-150 hover:border-[#09090B] hover:bg-[#FAF9F6] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/12 dark:bg-[#17171C] dark:text-[#E4E4E7] dark:hover:border-white/40 dark:hover:bg-[#1E1E24]';

export function AdminTabStage({
  tabKey,
  children,
}: {
  readonly tabKey: string;
  readonly children: ReactNode;
}) {
  const prefersReducedMotion = useSafeReducedMotion();

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={tabKey}
        initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { duration: 0.22, ease: ADMIN_EASE }
        }
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

export function AdminElevatedCard({
  children,
  className = '',
  delay = 0,
  onClick,
}: {
  readonly children: ReactNode;
  readonly className?: string;
  readonly delay?: number;
  readonly onClick?: () => void;
}) {
  const prefersReducedMotion = useSafeReducedMotion();
  const baseClass = `${ADMIN_CARD_CLASS} ${
    onClick
      ? 'cursor-pointer text-left transition-colors hover:border-zinc-900/30 dark:hover:border-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-white'
      : ''
  } ${className}`;

  if (onClick) {
    return (
      <motion.button
        type="button"
        onClick={onClick}
        initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        whileHover={prefersReducedMotion ? undefined : { y: -2 }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { duration: 0.28, delay, ease: ADMIN_EASE }
        }
        className={baseClass}
      >
        {children}
      </motion.button>
    );
  }

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : { duration: 0.28, delay, ease: ADMIN_EASE }
      }
      className={baseClass}
    >
      {children}
    </motion.div>
  );
}

export function AdminSegmentedControl<TId extends string>({
  options,
  value,
  onChange,
  layoutId,
  ariaLabel,
}: {
  readonly options: readonly { readonly id: TId; readonly label: string }[];
  readonly value: TId;
  readonly onChange: (next: TId) => void;
  readonly layoutId: string;
  readonly ariaLabel?: string;
}) {
  const prefersReducedMotion = useSafeReducedMotion();

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex flex-wrap items-center gap-0.5 rounded-xl border border-zinc-900/10 bg-[#ECEAE4]/80 p-1 dark:border-white/10 dark:bg-[#0D0D11]/90"
    >
      {options.map((opt) => {
        const isActive = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(opt.id)}
            className={`relative cursor-pointer rounded-lg px-3 py-1.5 font-mono text-[11px] tabular-nums transition-colors ${
              isActive
                ? 'text-white dark:text-[#09090B]'
                : 'text-[#52525B] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-white'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={prefersReducedMotion ? { duration: 0 } : ADMIN_SPRING}
                aria-hidden="true"
                className="absolute inset-0 rounded-lg bg-[#09090B] shadow-xs dark:bg-[#FAFAFA]"
              />
            )}
            <span className="relative z-10 whitespace-nowrap">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function AdminAnimatedNotice({
  variant,
  message,
  onDismiss,
}: {
  readonly variant: 'status' | 'error';
  readonly message: string | null;
  readonly onDismiss?: () => void;
}) {
  const prefersReducedMotion = useSafeReducedMotion();

  return (
    <AnimatePresence>
      {message && (
        <motion.div
          role={variant === 'error' ? 'alert' : 'status'}
          initial={prefersReducedMotion ? false : { opacity: 0, y: -6, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4, scale: 0.99 }}
          transition={prefersReducedMotion ? { duration: 0 } : ADMIN_SPRING}
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 font-mono text-xs shadow-xs ${
            variant === 'error'
              ? 'border-zinc-900/35 bg-zinc-900/[0.06] text-[#09090B] dark:border-white/35 dark:bg-white/[0.08] dark:text-white'
              : 'border-zinc-900/12 bg-white/95 text-[#18181B] dark:border-white/12 dark:bg-[#17171C]/95 dark:text-[#E4E4E7]'
          }`}
        >
          <span className="flex items-center gap-2">
            {variant === 'error' ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
            ) : (
              <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={1.9} />
            )}
            <span>{message}</span>
          </span>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss notice"
              className="cursor-pointer rounded-md p-0.5 text-[#71717A] transition-colors hover:bg-zinc-900/8 hover:text-[#09090B] dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.7} />
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function AdminSlideDrawer({
  open,
  onClose,
  maxWidthClass = 'max-w-2xl',
  children,
}: {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly maxWidthClass?: string;
  readonly children: ReactNode;
}) {
  const prefersReducedMotion = useSafeReducedMotion();

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
            onClick={onClose}
            aria-hidden="true"
            className="fixed inset-0 bg-[#09090B]/45 backdrop-blur-xs dark:bg-black/70"
          />
          <motion.div
            initial={prefersReducedMotion ? false : { x: '100%' }}
            animate={{ x: 0 }}
            exit={prefersReducedMotion ? undefined : { x: '100%' }}
            transition={prefersReducedMotion ? { duration: 0 } : ADMIN_SPRING}
            className={`relative z-10 flex h-full w-full ${maxWidthClass} flex-col border-l border-zinc-900/12 bg-[#FAF9F6] shadow-2xl dark:border-white/12 dark:bg-[#111115]`}
          >
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function AdminSyncProgressBar({
  label,
  completed,
  total,
}: {
  readonly label: string;
  readonly completed: number;
  readonly total: number;
}) {
  const prefersReducedMotion = useSafeReducedMotion();
  const safeTotal = Math.max(1, total);
  const ratio = Math.max(0, Math.min(1, completed / safeTotal));
  const pct = Math.round(ratio * 100);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A] dark:text-[#A1A1AA]">
        <span>{label}</span>
        <span className="tabular-nums text-[#09090B] dark:text-[#FAFAFA]">
          {completed}/{total} · {pct}%
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-900/8 dark:bg-white/10">
        <motion.div
          initial={prefersReducedMotion ? false : { scaleX: 0 }}
          animate={{ scaleX: ratio }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 0.65, ease: ADMIN_EASE }
          }
          className="h-full w-full origin-left rounded-full bg-[#09090B] dark:bg-[#FAFAFA]"
        />
      </div>
    </div>
  );
}
