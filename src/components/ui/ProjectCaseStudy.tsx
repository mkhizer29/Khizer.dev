"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Lightbulb,
  Sparkles,
  Target,
  User,
} from "lucide-react";
import { categoryLabels, type Project } from "@/data/projects";
import DeviceFrame from "./DeviceFrame";
import StackBreakdown from "./StackBreakdown";

interface Props {
  project: Project;
  index: number;
  total: number;
}

type TabId = "overview" | "features" | "stack" | "engineering";

const GithubIcon = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M12 2C6.477 2 2 6.477 2 12c0 4.42 2.865 8.166 6.839 9.489.5.092.682-.217.682-.482 0-.237-.008-.866-.013-1.7-2.782.603-3.369-1.34-3.369-1.34-.454-1.156-1.11-1.462-1.11-1.462-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.831.092-.646.35-1.086.636-1.336-2.22-.253-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.269 2.75 1.025A9.578 9.578 0 0112 6.836c.85.004 1.705.114 2.504.336 1.909-1.294 2.747-1.025 2.747-1.025.546 1.379.203 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.578.688.48C19.138 20.161 22 16.416 22 12c0-5.523-4.477-10-10-10z" />
  </svg>
);

export default function ProjectCaseStudy({ project, index, total }: Props) {
  const [tab, setTab] = useState<TabId>("overview");
  const c = project.colors.primary;
  const reversed = index % 2 === 1;

  const tabs = [
    { id: "overview" as const, label: "Overview", show: !!project.about },
    { id: "features" as const, label: "Features", show: !!project.features?.length },
    { id: "stack" as const, label: "Tech Stack", show: !!project.stackDetails },
    {
      id: "engineering" as const,
      label: "Engineering",
      show: !!project.technicalHighlights?.length || !!project.learnings?.length,
    },
  ].filter((t) => t.show);

  return (
    <motion.article
      id={project.slug}
      className="relative scroll-mt-28 overflow-hidden rounded-[2rem] border border-white/[0.07] bg-[#0b0d14]/80"
      initial={{ opacity: 0, y: 60 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-120px" }}
      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      style={{ ["--accent" as string]: c }}
    >
      {/* Ambient color wash */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(60% 50% at ${reversed ? "15%" : "85%"} 0%, ${c}1f 0%, transparent 70%), radial-gradient(40% 40% at ${reversed ? "90%" : "10%"} 100%, ${c}0f 0%, transparent 70%)`,
        }}
      />
      {/* Top accent hairline */}
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 h-px"
        style={{ background: `linear-gradient(90deg, transparent, ${c}99, transparent)` }}
      />

      <div className="relative p-6 sm:p-10 lg:p-14">
        {/* ── Hero: text + device ── */}
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <div className={`min-w-0 ${reversed ? "lg:order-2" : ""}`}>
            {/* Index + category */}
            <div className="mb-7 flex flex-wrap items-center gap-3">
              <span className="font-mono text-sm text-slate-500">
                <span className="text-lg font-semibold" style={{ color: c }}>
                  {String(index + 1).padStart(2, "0")}
                </span>
                {" / "}
                {String(total).padStart(2, "0")}
              </span>
              <span className="h-4 w-px bg-white/10" />
              <span
                className="rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em]"
                style={{ color: c, background: `${c}14`, border: `1px solid ${c}33` }}
              >
                {categoryLabels[project.category]}
              </span>
            </div>

            <h3
              className="mb-3 break-words text-5xl leading-[0.95] tracking-wide text-white sm:text-6xl lg:text-7xl"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {project.title}
            </h3>
            <p className="mb-6 text-lg font-medium sm:text-xl" style={{ color: c }}>
              {project.tagline}
            </p>
            <p className="mb-8 max-w-xl text-base leading-relaxed text-slate-400 sm:text-[17px]">
              {project.description}
            </p>

            {/* Role + key tech */}
            <dl className="mb-9 grid max-w-xl grid-cols-1 gap-4 border-y border-white/[0.06] py-5 sm:grid-cols-[auto_1fr] sm:gap-10">
              {project.role && (
                <div>
                  <dt className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                    Role
                  </dt>
                  <dd className="flex items-center gap-2 text-sm font-medium text-slate-200">
                    <User size={14} style={{ color: c }} />
                    {project.role}
                  </dd>
                </div>
              )}
              <div>
                <dt className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                  Built with
                </dt>
                <dd className="flex flex-wrap gap-1.5">
                  {project.stack.slice(0, 6).map((t) => (
                    <span
                      key={t}
                      className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[11px] text-slate-300"
                    >
                      {t}
                    </span>
                  ))}
                  {project.stack.length > 6 && (
                    <span className="px-1 py-0.5 font-mono text-[11px] text-slate-500">
                      +{project.stack.length - 6}
                    </span>
                  )}
                </dd>
              </div>
            </dl>

            {/* CTAs */}
            <div className="flex flex-wrap gap-3">
              {project.live && (
                <a
                  href={project.live}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group/btn inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-black transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_10px_30px_-10px_var(--accent)]"
                  style={{ background: c }}
                >
                  Live demo
                  <ArrowUpRight size={16} className="transition-transform group-hover/btn:-translate-y-0.5 group-hover/btn:translate-x-0.5" />
                </a>
              )}
              {project.github && (
                <a
                  href={project.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-5 py-3 text-sm font-semibold text-slate-200 transition-all duration-300 hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.08]"
                >
                  <GithubIcon />
                  Source code
                </a>
              )}
              <a
                href={`#${project.slug}-details`}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium text-slate-400 transition-colors hover:text-white"
              >
                Case study ↓
              </a>
            </div>
          </div>

          <div className={`min-w-0 ${reversed ? "lg:order-1" : ""}`}>
            <DeviceFrame project={project} />
          </div>
        </div>

        {/* ── Details: tabs ── */}
        {tabs.length > 0 && (
          <div id={`${project.slug}-details`} className="mt-14 scroll-mt-28 lg:mt-20">
            <div
              role="tablist"
              aria-label={`${project.title} details`}
              className="mx-auto mb-8 flex w-fit max-w-full gap-1 overflow-x-auto rounded-2xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border border-white/[0.07] bg-white/[0.02] p-1.5"
            >
              {tabs.map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(t.id)}
                    className={`relative whitespace-nowrap rounded-xl px-4 py-2 text-sm font-medium transition-colors sm:px-5 ${
                      active ? "text-white" : "text-slate-500 hover:text-slate-300"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={`tab-${project.slug}`}
                        className="absolute inset-0 rounded-xl"
                        style={{ background: `${c}1f`, border: `1px solid ${c}40` }}
                        transition={{ type: "spring", stiffness: 400, damping: 34 }}
                      />
                    )}
                    <span className="relative">{t.label}</span>
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={tab}
                role="tabpanel"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
              >
                {tab === "overview" && project.about && (
                  <div className="grid gap-4 md:grid-cols-3">
                    {[
                      { n: "01", t: "Problem", d: project.about.problem, I: AlertCircle },
                      { n: "02", t: "Solution", d: project.about.solution, I: Target },
                      { n: "03", t: "My role", d: project.about.myRole, I: User },
                    ].map(({ n, t, d, I }) => (
                      <div
                        key={t}
                        className="group/card relative rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 transition-colors duration-300 hover:border-[color:var(--accent)]/30 hover:bg-white/[0.035]"
                      >
                        <div className="mb-5 flex items-center justify-between">
                          <span
                            className="flex h-11 w-11 items-center justify-center rounded-xl"
                            style={{ background: `${c}14`, color: c }}
                          >
                            <I size={20} />
                          </span>
                          <span className="font-mono text-xs text-slate-600">{n}</span>
                        </div>
                        <h4 className="mb-2 text-lg font-semibold text-white">{t}</h4>
                        <p className="text-[15px] leading-relaxed text-slate-400">{d}</p>
                      </div>
                    ))}
                  </div>
                )}

                {tab === "features" && project.features && (
                  <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {project.features.map((f) => (
                      <li
                        key={f}
                        className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-[15px] leading-relaxed text-slate-300"
                      >
                        <CheckCircle2 size={18} className="mt-0.5 shrink-0" style={{ color: c }} />
                        {f}
                      </li>
                    ))}
                  </ul>
                )}

                {tab === "stack" && project.stackDetails && (
                  <StackBreakdown stackDetails={project.stackDetails} primaryColor={c} />
                )}

                {tab === "engineering" && (
                  <div className="grid gap-4 lg:grid-cols-5">
                    {project.technicalHighlights && project.technicalHighlights.length > 0 && (
                      <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 lg:col-span-3">
                        <h4 className="mb-5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                          <Sparkles size={14} style={{ color: c }} />
                          Engineering highlights
                        </h4>
                        <ol className="space-y-4">
                          {project.technicalHighlights.map((h, i) => (
                            <li key={h} className="flex gap-4 text-[15px] leading-relaxed text-slate-300">
                              <span className="font-mono text-sm" style={{ color: c }}>
                                {String(i + 1).padStart(2, "0")}
                              </span>
                              {h}
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                    {project.learnings && project.learnings.length > 0 && (
                      <div
                        className="relative overflow-hidden rounded-2xl border p-6 lg:col-span-2"
                        style={{ borderColor: `${c}33`, background: `linear-gradient(160deg, ${c}12, transparent 60%)` }}
                      >
                        <h4 className="mb-5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                          <Lightbulb size={14} style={{ color: c }} />
                          What I learned
                        </h4>
                        {project.learnings.map((l) => (
                          <p key={l} className="text-[15px] italic leading-relaxed text-slate-300">
                            “{l}”
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        )}
      </div>
    </motion.article>
  );
}
