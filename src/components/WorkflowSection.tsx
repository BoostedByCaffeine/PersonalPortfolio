import Image from 'next/image';
import { WORKFLOW_SKILLS } from '../data/projects';
import EditorialReveal from './EditorialReveal';

export default function WorkflowSection() {
  return (
    <section
      id="workflow"
      aria-labelledby="workflow-heading"
      className="w-full border-t border-[#E4E4E7] bg-[#FAFAFA] dark:border-[#27272A] dark:bg-[#09090B] transition-colors duration-200"
    >
      <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24 lg:px-8 lg:py-28">
        <EditorialReveal>
          <div className="mb-14 flex flex-col gap-2 border-b border-[#E4E4E7] pb-5 dark:border-[#27272A] sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-xs tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                03.
              </span>
              <h2
                id="workflow-heading"
                className="font-serif text-2xl font-medium tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA] sm:text-3xl"
              >
                About &amp; Workflow
              </h2>
            </div>
            <p className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
              Manual systems architecture paired with transparent tooling
            </p>
          </div>
        </EditorialReveal>

        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-14 lg:items-start">
          {/* Left Column: Editorial Portrait Plate of Anton Valois */}
          <EditorialReveal className="lg:col-span-5" delay={0.05}>
            <figure className="group">
              <div className="relative overflow-hidden border border-[#E4E4E7] bg-[#EAEAEA] dark:border-[#27272A] dark:bg-[#161618]">
                <Image
                  src="/assets/aistudio/formal_pic_085b26e6.png"
                  alt="Portrait of Anton Valois, UI/UX Designer and Creative Developer"
                  width={720}
                  height={720}
                  referrerPolicy="no-referrer"
                  className="aspect-[4/5] w-full object-cover object-top grayscale-[28%] contrast-[1.03] transition-all duration-500 group-hover:grayscale-0"
                />
              </div>
              <figcaption className="mt-4 flex items-baseline justify-between gap-4 border-b border-[#E4E4E7] pb-3 dark:border-[#27272A]">
                <span className="text-sm font-medium text-[#09090B] dark:text-[#FAFAFA]">
                  Anton Valois
                </span>
                <span className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                  Designer &amp; Creative Developer
                </span>
              </figcaption>
            </figure>
          </EditorialReveal>

          {/* Right Column: Monograph Positioning, Build Philosophy & Unboxed Discipline Index */}
          <EditorialReveal className="lg:col-span-7" delay={0.12}>
            <h3 className="font-serif text-balance text-2xl font-medium tracking-[-0.02em] text-[#09090B] dark:text-[#FAFAFA] sm:text-3xl lg:leading-[1.22]">
              Interface clarity first, backed by deliberate relational
              architecture and tactile WebGL prototyping.
            </h3>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
              Every build starts with structural information hierarchy,
              predictable data schemas, and quiet interaction rhythm. From
              multi-branch operational commerce software to real-time Three.js
              scenes, the objective is software that stays legible, fast, and
              trustworthy under daily use.
            </p>

            {/* Transparent Build Philosophy — separated by architectural hairline, no nested box */}
            <div className="mt-10 border-t border-[#E4E4E7] pt-8 dark:border-[#27272A]">
              <h4 className="font-serif text-xl font-medium tracking-[-0.015em] text-[#09090B] dark:text-[#FAFAFA]">
                Transparent Build Philosophy
              </h4>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#52525B] dark:text-[#D4D4D8] sm:text-[15px]">
                All UI/UX direction, relational schema design, visual hierarchy,
                and quality assurance are led manually with direct product
                accountability. Agentic AI workflows are used openly to
                accelerate implementation, rapid prototyping, and regression
                checks without trading away code readability or interaction
                craft.
              </p>
            </div>

            {/* Capabilities & Stack — clean unboxed editorial discipline ledger */}
            <div className="mt-10 border-t border-[#E4E4E7] pt-7 dark:border-[#27272A]">
              <div className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                Core Capabilities &amp; Stack
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-3">
                {WORKFLOW_SKILLS.map((skill, idx) => (
                  <div
                    key={skill}
                    className="flex items-baseline gap-2.5 border-b border-[#E4E4E7]/80 pb-2.5 dark:border-[#27272A]/80"
                  >
                    <dt className="font-mono text-[11px] tabular-nums text-[#71717A] dark:text-[#71717A]">
                      0{idx + 1}
                    </dt>
                    <dd className="font-mono text-xs font-medium text-[#18181B] dark:text-[#FAFAFA]">
                      {skill}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </EditorialReveal>
        </div>
      </div>
    </section>
  );
}
