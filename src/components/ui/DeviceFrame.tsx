"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import type { Project } from "@/data/projects";

/** Presents a project's showcase image in a browser or phone frame. */
export default function DeviceFrame({ project }: { project: Project }) {
  if (!project.image) return null;
  const color = project.colors.primary;

  return (
    <motion.div
      className="relative w-full"
      initial={{ opacity: 0, y: 40, scale: 0.97 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* Glow behind the device */}
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-[12%] opacity-40"
        style={{ background: `radial-gradient(closest-side, ${color}, transparent)` }}
      />

      {project.device === "mobile" ? (
        <PhoneFrame project={project} />
      ) : (
        <BrowserFrame project={project} />
      )}
    </motion.div>
  );
}

function BrowserFrame({ project }: { project: Project }) {
  const host = project.live
    ? project.live.replace(/^https?:\/\//, "")
    : `${project.slug}.app`;

  return (
    <div
      className="group relative overflow-hidden rounded-2xl border border-white/10 bg-[#0b0c12] shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9)] transition-transform duration-700 ease-out hover:-translate-y-1.5"
    >
      {/* Chrome bar */}
      <div className="flex items-center gap-3 border-b border-white/[0.06] bg-white/[0.02] px-4 py-3">
        <div className="flex gap-1.5">
          <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
          <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
          <span className="h-3 w-3 rounded-full bg-[#28c840]" />
        </div>
        <div className="mx-auto flex max-w-[60%] flex-1 items-center justify-center gap-2 truncate rounded-md bg-white/[0.04] px-3 py-1 font-mono text-[11px] text-slate-400">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
          </svg>
          <span className="truncate">{host}</span>
        </div>
        <div className="w-[52px]" />
      </div>

      <div className="relative aspect-[16/10] overflow-hidden">
        <Image
          src={project.image!}
          alt={`${project.title} interface preview`}
          fill
          unoptimized
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-cover transition-transform duration-[1.2s] ease-out group-hover:scale-[1.03]"
        />
        {/* Glass sheen */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.03] to-white/[0.08] opacity-0 transition-opacity duration-700 group-hover:opacity-100"
        />
      </div>
    </div>
  );
}

function PhoneFrame({ project }: { project: Project }) {
  return (
    <div className="relative mx-auto w-[240px] sm:w-[270px] lg:w-[290px]">
      <div className="group relative rounded-[3rem] border border-white/10 bg-gradient-to-b from-[#23252e] to-[#121319] p-[10px] shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9)] transition-transform duration-700 ease-out hover:-translate-y-1.5">
        {/* Side buttons */}
        <span className="absolute -left-[3px] top-28 h-10 w-[3px] rounded-l bg-white/10" />
        <span className="absolute -left-[3px] top-44 h-16 w-[3px] rounded-l bg-white/10" />
        <span className="absolute -right-[3px] top-36 h-20 w-[3px] rounded-r bg-white/10" />

        <div className="relative aspect-[390/844] overflow-hidden rounded-[2.4rem] bg-black">
          <Image
            src={project.image!}
            alt={`${project.title} mobile app preview`}
            fill
            unoptimized
            sizes="300px"
            className="object-cover"
          />
          {/* Dynamic island */}
          <div className="absolute left-1/2 top-2.5 h-6 w-24 -translate-x-1/2 rounded-full bg-black" />
        </div>
      </div>
    </div>
  );
}
