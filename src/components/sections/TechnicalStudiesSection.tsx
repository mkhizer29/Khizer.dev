"use client";

import { motion } from "framer-motion";
import { projects } from "@/data/projects";
import TechnicalStudyCard from "@/components/ui/TechnicalStudyCard";

export default function TechnicalStudiesSection() {
  const studies = projects.filter((p) => p.type === "technical-study");
  if (studies.length === 0) return null;

  return (
    <section id="technical-studies" className="relative overflow-hidden border-t border-white/5 bg-[#090b11] py-24 sm:py-32">
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 -top-[120px] h-[640px] w-[1100px] -translate-x-1/2 bg-[radial-gradient(closest-side,rgba(16,185,129,0.06),rgba(16,185,129,0.025)_55%,transparent)]"
      />

      <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
        <motion.header
          className="mx-auto mb-14 max-w-2xl text-center sm:mb-16"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
        >
          <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-4 py-1.5 font-mono text-xs uppercase tracking-[0.2em] text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Academic deep dives
          </span>
          <h2
            className="mb-5 bg-gradient-to-b from-white to-slate-400 bg-clip-text text-5xl tracking-wider text-transparent sm:text-6xl md:text-7xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Technical Studies
          </h2>
          <p className="text-lg leading-relaxed text-slate-400">
            Focused implementations exploring operating systems, machine learning and blockchain internals.
          </p>
        </motion.header>

        <div className="grid gap-6 md:grid-cols-2">
          {studies.map((study, idx) => (
            <motion.div
              key={study.slug}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.6, delay: (idx % 2) * 0.12 }}
            >
              <TechnicalStudyCard project={study} index={idx} />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
