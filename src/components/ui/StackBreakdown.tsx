"use client";

import { Monitor, Server, Database, Shield, Map, Zap, Cpu, Network, LayoutTemplate, Settings, Code2 } from "lucide-react";

interface StackBreakdownProps {
  stackDetails?: Record<string, string[]>;
  primaryColor?: string;
}

function getCategoryIcon(category: string) {
  const cat = category.toLowerCase();
  if (cat.includes("front") || cat.includes("ui") || cat.includes("interface")) return Monitor;
  if (cat.includes("back") || cat.includes("api") || cat.includes("server")) return Server;
  if (cat.includes("data") || cat.includes("store") || cat.includes("sql")) return Database;
  if (cat.includes("auth") || cat.includes("secur")) return Shield;
  if (cat.includes("map") || cat.includes("rout") || cat.includes("geo")) return Map;
  if (cat.includes("distributed") || cat.includes("realtime") || cat.includes("socket")) return Zap;
  if (cat.includes("ai") || cat.includes("machine") || cat.includes("intel")) return Cpu;
  if (cat.includes("algo") || cat.includes("graph") || cat.includes("network")) return Network;
  if (cat.includes("visual") || cat.includes("design") || cat.includes("layout")) return LayoutTemplate;
  if (cat.includes("language")) return Code2;
  return Settings;
}

export default function StackBreakdown({ stackDetails, primaryColor = "#ffffff" }: StackBreakdownProps) {
  if (!stackDetails || Object.keys(stackDetails).length === 0) return null;

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Object.entries(stackDetails).map(([category, items]) => {
        const Icon = getCategoryIcon(category);
        return (
          <div
            key={category}
            className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-5 transition-colors duration-300 hover:bg-white/[0.035]"
          >
            <div className="mb-4 flex items-center gap-2.5">
              <span
                className="flex h-8 w-8 items-center justify-center rounded-lg"
                style={{ background: `${primaryColor}14`, color: primaryColor }}
              >
                <Icon size={15} />
              </span>
              <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-300">
                {category}
              </h4>
            </div>
            <div className="flex flex-wrap gap-2">
              {items.map((item) => (
                <span
                  key={item}
                  className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-xs font-medium text-slate-300"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
