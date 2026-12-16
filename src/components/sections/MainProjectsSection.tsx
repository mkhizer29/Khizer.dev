"use client";

import { motion } from "framer-motion";
import { projects } from "@/data/projects";
import ProjectCaseStudy from "@/components/ui/ProjectCaseStudy";

export default function MainProjectsSection() {
  const mainProjects = projects.filter((p) => p.type === "project");
  if (mainProjects.length === 0) return null;

  return (
    <section id="projects" className="relative overflow-hidden border-t border-white/5 bg-[#07080d] py-24 sm:py-32">
      {/* Background grid + glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
          maskImage: "radial-gradient(ellipse 70% 40% at 50% 0%, black, transparent)",
          WebkitMaskImage: "radial-gradient(ellipse 70% 40% at 50% 0%, black, transparent)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 -top-[120px] h-[720px] w-[1200px] -translate-x-1/2 bg-[radial-gradient(closest-side,rgba(111,168,220,0.1),rgba(111,168,220,0.04)_55%,transparent)]"
      />

      <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
        {/* ── Header ── */}
        <motion.header
          className="mx-auto mb-14 max-w-3xl text-center sm:mb-16"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
        >
          <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-4 py-1.5 font-mono text-xs uppercase tracking-[0.2em] text-[#6FA8DC]">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#6FA8DC]" />
            Selected work
          </span>
          <h2
            className="mb-5 bg-gradient-to-b from-white to-slate-400 bg-clip-text text-6xl tracking-wider text-transparent sm:text-7xl md:text-8xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Projects
          </h2>
          <p className="text-lg leading-relaxed text-slate-400">
            In-depth case studies of full-stack platforms, AI systems and distributed architectures:
            the problem, the build, and what I learned.
          </p>
        </motion.header>

        {/* ── Project index ── */}
        <motion.nav
          aria-label="Project index"
          className="mb-16 flex flex-wrap justify-center gap-2 sm:mb-20"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.2 }}
        >
          {mainProjects.map((p, i) => (
            <a
              key={p.slug}
              href={`#${p.slug}`}
              className="group inline-flex items-center gap-2 rounded-full border border-white/[0.07] bg-white/[0.02] px-4 py-2 text-sm text-slate-400 transition-all duration-300 hover:-translate-y-0.5 hover:border-white/20 hover:text-white"
            >
              <span className="font-mono text-[11px] text-slate-600 group-hover:text-slate-400">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: p.colors.primary, boxShadow: `0 0 8px ${p.colors.primary}` }}
              />
              {p.title}
            </a>
          ))}
        </motion.nav>

        {/* ── Case studies ── */}
        <div className="flex flex-col gap-10 sm:gap-14">
          {mainProjects.map((project, idx) => (
            <ProjectCaseStudy
              key={project.slug}
              project={project}
              index={idx}
              total={mainProjects.length}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
