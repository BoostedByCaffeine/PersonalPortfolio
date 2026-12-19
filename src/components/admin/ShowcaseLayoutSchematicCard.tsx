'use client';

import { Check } from 'lucide-react';
import { motion } from 'motion/react';
import type {
  DesignEditorialLayoutId,
  SelectedWorkLayoutId,
  ShowcaseLayoutOptionMeta,
} from '../../lib/showcaseLayout';
import { useSafeReducedMotion } from '../../lib/useSafeReducedMotion';
import { ADMIN_SPRING } from './AdminMotionPrimitives';

type AnyLayoutId = SelectedWorkLayoutId | DesignEditorialLayoutId;

function LayoutSchematicIllustration({
  layoutId,
  hovered,
}: {
  readonly layoutId: AnyLayoutId;
  readonly hovered: boolean;
}) {
  const prefersReducedMotion = useSafeReducedMotion();
  const animateShift = hovered && !prefersReducedMotion;

  switch (layoutId) {
    case 'miniature-carousel':
      return (
        <div className="architectural-dot-grid relative flex h-full w-full items-center justify-center overflow-hidden px-3 py-3">
          <div className="flex w-full items-center justify-center gap-2">
            {/* Left peeking miniature sheet */}
            <motion.div
              animate={{ x: animateShift ? -4 : 0, opacity: animateShift ? 0.8 : 0.45 }}
              transition={{ duration: 0.25 }}
              className="h-14 w-10 shrink-0 rounded-sm border border-zinc-900/20 bg-white/80 dark:border-white/20 dark:bg-[#1C1C22]"
            />
            {/* Active centered miniature window sheet */}
            <motion.div
              animate={{ scale: animateShift ? 1.04 : 1 }}
              transition={{ duration: 0.25 }}
              className="flex h-20 flex-1 max-w-[140px] flex-col overflow-hidden rounded-sm border border-[#09090B] bg-white shadow-sm dark:border-white dark:bg-[#16161B]"
            >
              <div className="flex h-3 items-center gap-1 border-b border-zinc-900/12 px-1.5 dark:border-white/15">
                <span className="h-1 w-1 rounded-full bg-zinc-900/35 dark:bg-white/35" />
                <span className="h-1 w-1 rounded-full bg-zinc-900/20 dark:bg-white/20" />
                <span className="ml-1 h-1 w-8 rounded-full bg-zinc-900/15 dark:bg-white/15" />
              </div>
              <div className="flex-1 bg-gradient-to-br from-zinc-900/[0.06] to-zinc-900/[0.14] dark:from-white/[0.05] dark:to-white/[0.12]" />
            </motion.div>
            {/* Right peeking miniature sheet */}
            <motion.div
              animate={{ x: animateShift ? 4 : 0, opacity: animateShift ? 0.8 : 0.45 }}
              transition={{ duration: 0.25 }}
              className="h-14 w-10 shrink-0 rounded-sm border border-zinc-900/20 bg-white/80 dark:border-white/20 dark:bg-[#1C1C22]"
            />
          </div>
          {/* Bottom scroll indicator */}
          <div className="absolute right-4 bottom-2 left-4 flex items-center gap-2">
            <div className="h-0.5 flex-1 bg-zinc-900/12 dark:bg-white/15">
              <div className="h-full w-1/2 bg-[#09090B] dark:bg-white" />
            </div>
            <div className="h-2 w-2 border border-zinc-900/25 dark:border-white/25" />
          </div>
        </div>
      );

    case 'folio-stack':
    case 'specimen-stack':
      return (
        <div className="architectural-dot-grid relative flex h-full w-full items-center justify-center overflow-hidden p-3">
          {/* Back left folio */}
          <motion.div
            animate={{
              x: animateShift ? -34 : -26,
              rotate: animateShift ? -5 : -3,
            }}
            transition={{ duration: 0.28 }}
            className="absolute h-16 w-24 rounded-sm border border-zinc-900/20 bg-white/75 dark:border-white/20 dark:bg-[#1C1C22]"
          />
          {/* Back right folio */}
          <motion.div
            animate={{
              x: animateShift ? 34 : 26,
              rotate: animateShift ? 5 : 3,
            }}
            transition={{ duration: 0.28 }}
            className="absolute h-16 w-24 rounded-sm border border-zinc-900/20 bg-white/75 dark:border-white/20 dark:bg-[#1C1C22]"
          />
          {/* Center front folio */}
          <motion.div
            animate={{ scale: animateShift ? 1.05 : 1 }}
            transition={{ duration: 0.28 }}
            className="relative z-10 flex h-20 w-32 flex-col overflow-hidden rounded-sm border border-[#09090B] bg-white shadow-md dark:border-white dark:bg-[#16161B]"
          >
            <div className="flex h-3 items-center justify-between border-b border-zinc-900/12 px-1.5 dark:border-white/15">
              <span className="h-1 w-8 rounded-full bg-zinc-900/30 dark:bg-white/30" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#09090B] dark:bg-white" />
            </div>
            <div className="flex-1 bg-gradient-to-br from-zinc-900/[0.06] to-zinc-900/[0.16] dark:from-white/[0.06] dark:to-white/[0.14]" />
          </motion.div>
        </div>
      );

    case 'contact-filmstrip':
    case 'light-table':
      return (
        <div className="architectural-dot-grid flex h-full w-full flex-col justify-between gap-2 overflow-hidden p-3">
          {/* Large preview stage */}
          <motion.div
            animate={{ scale: animateShift ? 1.02 : 1 }}
            transition={{ duration: 0.25 }}
            className="flex flex-1 flex-col overflow-hidden rounded-sm border border-[#09090B] bg-white dark:border-white dark:bg-[#16161B]"
          >
            <div className="h-2.5 border-b border-zinc-900/10 bg-zinc-900/[0.03] dark:border-white/10 dark:bg-white/[0.04]" />
            <div className="flex-1 bg-gradient-to-br from-zinc-900/[0.05] to-zinc-900/[0.14] dark:from-white/[0.05] dark:to-white/[0.12]" />
          </motion.div>
          {/* Contact strip dock */}
          <div className="flex items-center gap-1.5 rounded-xs border border-zinc-900/12 bg-white/70 p-1 dark:border-white/12 dark:bg-[#0B0B0E]/80">
            {[0, 1, 2, 3].map((idx) => (
              <motion.div
                key={idx}
                animate={{
                  y: animateShift && idx === 1 ? -1.5 : 0,
                }}
                className={`h-5 flex-1 rounded-[2px] border ${
                  idx === 1
                    ? 'border-[#09090B] bg-zinc-900/20 dark:border-white dark:bg-white/25'
                    : 'border-zinc-900/15 bg-zinc-900/[0.05] dark:border-white/15 dark:bg-white/[0.05]'
                }`}
              />
            ))}
          </div>
        </div>
      );

    case 'miniature-rail':
      return (
        <div className="architectural-dot-grid flex h-full w-full items-end gap-2 overflow-hidden px-3 py-3">
          {/* Tall portrait monograph sheet */}
          <motion.div
            animate={{ y: animateShift ? -3 : 0 }}
            transition={{ duration: 0.25 }}
            className="flex h-20 w-14 shrink-0 flex-col overflow-hidden rounded-sm border border-[#09090B] bg-white shadow-sm dark:border-white dark:bg-[#16161B]"
          >
            <div className="h-2.5 border-b border-zinc-900/12 dark:border-white/15" />
            <div className="flex-1 bg-zinc-900/[0.12] dark:bg-white/[0.12]" />
          </motion.div>
          {/* Landscape UI sheet */}
          <motion.div
            animate={{ x: animateShift ? -2 : 0 }}
            transition={{ duration: 0.25 }}
            className="flex h-14 w-24 shrink-0 flex-col overflow-hidden rounded-sm border border-zinc-900/35 bg-white/90 dark:border-white/35 dark:bg-[#1A1A20]"
          >
            <div className="h-2.5 border-b border-zinc-900/12 dark:border-white/15" />
            <div className="flex-1 bg-zinc-900/[0.08] dark:bg-white/[0.09]" />
          </motion.div>
          {/* Peeking landscape sheet */}
          <div className="h-14 w-12 shrink-0 rounded-sm border border-zinc-900/18 bg-white/60 dark:border-white/15 dark:bg-[#1C1C22]/70" />
        </div>
      );

    case 'editorial-split':
      return (
        <div className="flex h-full w-full flex-col gap-2 bg-[#FAFAFA] p-3 dark:bg-[#0D0D11]">
          <div className="flex gap-2 border-y border-zinc-900/12 py-1 dark:border-white/12">
            <span className="h-1.5 w-8 bg-[#09090B] dark:bg-white" />
            <span className="h-1.5 w-8 bg-zinc-900/20 dark:bg-white/20" />
            <span className="h-1.5 w-8 bg-zinc-900/20 dark:bg-white/20" />
          </div>
          <div className="grid flex-1 grid-cols-[62fr_38fr] gap-2.5">
            <div className="rounded-xs border border-zinc-900/20 bg-zinc-900/[0.1] dark:border-white/20 dark:bg-white/[0.1]" />
            <div className="flex flex-col justify-center gap-1.5">
              <div className="h-2 w-4/5 bg-[#09090B] dark:bg-white" />
              <div className="h-1 w-full bg-zinc-900/25 dark:bg-white/25" />
              <div className="h-1 w-3/4 bg-zinc-900/20 dark:bg-white/20" />
              <div className="mt-1 h-1 w-10 bg-[#09090B]/70 dark:bg-white/70" />
            </div>
          </div>
        </div>
      );

    case 'archival-grid':
      return (
        <div className="grid h-full w-full grid-cols-[38fr_62fr] gap-2 bg-[#FAFAFA] p-3 dark:bg-[#0D0D11]">
          <div className="rounded-xs border border-zinc-900/25 bg-zinc-900/[0.14] dark:border-white/25 dark:bg-white/[0.14]" />
          <div className="grid grid-cols-2 grid-rows-2 gap-1.5">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="rounded-xs border border-zinc-900/18 bg-zinc-900/[0.08] dark:border-white/18 dark:bg-white/[0.08]"
              />
            ))}
          </div>
        </div>
      );
  }
}

export default function ShowcaseLayoutSchematicCard<TId extends AnyLayoutId>({
  option,
  selected,
  selectionLayoutId,
  onSelect,
}: {
  readonly option: ShowcaseLayoutOptionMeta<TId>;
  readonly selected: boolean;
  readonly selectionLayoutId: string;
  readonly onSelect: (id: TId) => void;
}) {
  const prefersReducedMotion = useSafeReducedMotion();

  return (
    <motion.button
      type="button"
      onClick={() => onSelect(option.id)}
      whileHover={prefersReducedMotion ? undefined : { y: -2 }}
      whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
      transition={prefersReducedMotion ? { duration: 0 } : ADMIN_SPRING}
      aria-pressed={selected}
      className={`group relative flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-2xl border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09090B] dark:focus-visible:outline-white ${
        selected
          ? 'border-[#09090B] bg-white shadow-[0_12px_30px_-16px_rgba(9,9,11,0.22)] dark:border-white dark:bg-[#17171C]'
          : 'border-zinc-900/10 bg-white/80 hover:border-zinc-900/30 hover:bg-white dark:border-white/10 dark:bg-[#121216]/85 dark:hover:border-white/25 dark:hover:bg-[#16161C]'
      }`}
    >
      {selected && (
        <motion.span
          layoutId={selectionLayoutId}
          transition={prefersReducedMotion ? { duration: 0 } : ADMIN_SPRING}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-[#09090B]/20 dark:ring-white/25"
        />
      )}

      {/* Miniature Preview Schematic Canvas */}
      <div className="relative h-28 w-full overflow-hidden rounded-xl border border-zinc-900/10 dark:border-white/10">
        <LayoutSchematicIllustration
          layoutId={option.id}
          hovered={selected}
        />
        <span
          className={`absolute top-2 right-2 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9px] font-medium tracking-[0.1em] uppercase ${
            selected
              ? 'border-[#09090B] bg-[#09090B] text-white dark:border-white dark:bg-white dark:text-[#09090B]'
              : 'border-zinc-900/15 bg-white/90 text-[#52525B] dark:border-white/15 dark:bg-[#101014]/90 dark:text-[#A1A1AA]'
          }`}
        >
          {selected && <Check className="h-2.5 w-2.5" strokeWidth={2.5} />}
          <span>{selected ? 'Active' : option.badge}</span>
        </span>
      </div>

      {/* Metadata */}
      <div className="mt-3 flex flex-1 flex-col">
        <div className="flex items-baseline justify-between gap-2">
          <p className="font-mono text-[10px] tracking-[0.12em] uppercase text-[#71717A] dark:text-[#A1A1AA]">
            Preset {option.index}
          </p>
        </div>
        <h3 className="mt-0.5 font-serif text-base font-medium tracking-tight text-[#09090B] dark:text-white">
          {option.label}
        </h3>
        <p className="mt-1 flex-1 text-xs leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
          {option.description}
        </p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {option.traits.map((trait) => (
            <span
              key={trait}
              className="rounded-md border border-zinc-900/10 bg-[#F4F3EF] px-2 py-0.5 font-mono text-[9.5px] text-[#52525B] dark:border-white/10 dark:bg-[#0D0D11] dark:text-[#A1A1AA]"
            >
              {trait}
            </span>
          ))}
        </div>
      </div>
    </motion.button>
  );
}
