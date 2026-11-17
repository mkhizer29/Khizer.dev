"use client";

import { ArrowUpRight } from "lucide-react";
import type { Project } from "@/data/projects";

export default function TechnicalStudyCard({ project, index }: { project: Project; index: number }) {
  const details = project.technicalStudyDetails;
  const c = project.colors.primary;

  return (
    <article
      className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-white/[0.07] bg-[#0b0d14]/80 p-7 transition-all duration-500 hover:-translate-y-1 hover:border-white/15 sm:p-8"
    >
      {/* Accent wash + hairline */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-60 transition-opacity duration-500 group-hover:opacity-100"
        style={{ background: `radial-gradient(70% 60% at 100% 0%, ${c}1a, transparent 70%)` }}
      />
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 h-px"
        style={{ background: `linear-gradient(90deg, transparent, ${c}88, transparent)` }}
      />

      <div className="relative flex flex-1 flex-col">
        <div className="mb-6 flex items-start justify-between gap-4">
          <span
            className="rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em]"
            style={{ color: c, background: `${c}14`, border: `1px solid ${c}33` }}
          >
            {details?.studyType ?? project.category}
          </span>
          <span className="font-mono text-sm text-slate-600">{String(index + 1).padStart(2, "0")}</span>
        </div>

        <h3 className="mb-1 text-2xl font-bold text-white">{project.title}</h3>
        <p className="mb-4 text-sm font-medium" style={{ color: c }}>
          {project.tagline}
        </p>
        <p className="mb-6 text-[15px] leading-relaxed text-slate-400">{project.description}</p>

        {details?.whatWasImplemented && details.whatWasImplemented.length > 0 && (
          <ul className="mb-6 space-y-2.5">
            {details.whatWasImplemented.map((item) => (
              <li key={item} className="flex gap-3 text-sm leading-relaxed text-slate-300">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: c }} />
                {item}
              </li>
            ))}
          </ul>
        )}

        {project.metrics && Object.keys(project.metrics).length > 0 && (
          <div className="mb-6 flex flex-wrap gap-3">
            {Object.entries(project.metrics).map(([key, value]) => (
              <div key={key} className="rounded-xl border border-white/[0.07] bg-white/[0.03] px-4 py-2">
                <span className="block text-[10px] uppercase tracking-wider text-slate-500">{key}</span>
                <span className="font-mono text-sm font-semibold text-slate-200">{value}</span>
              </div>
            ))}
          </div>
        )}

        {details?.takeaway && (
          <p className="mb-6 border-l-2 pl-4 text-sm italic leading-relaxed text-slate-400" style={{ borderColor: `${c}66` }}>
            {details.takeaway}
          </p>
        )}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-5">
          <div className="flex flex-wrap gap-1.5">
            {project.stack.slice(0, 4).map((tech) => (
              <span
                key={tech}
                className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[11px] text-slate-400"
              >
                {tech}
              </span>
            ))}
          </div>
          {project.github && (
            <a
              href={project.github}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm font-medium transition-colors hover:text-white"
              style={{ color: c }}
            >
              Source <ArrowUpRight size={14} />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
