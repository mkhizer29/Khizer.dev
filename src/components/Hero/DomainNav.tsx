"use client";

import { domains } from "./domainData";

/** The AI / Web / Secure switcher under the carousel. Plain HTML, no 3D. */
export default function DomainNav({
  activeIndex,
  setActiveIndex,
}: {
  activeIndex: number;
  setActiveIndex: (i: number) => void;
}) {
  // Left / right arrows move between domains, like a tab strip.
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (activeIndex + step + domains.length) % domains.length;
    setActiveIndex(next);
    document.getElementById(`domain-nav-${domains[next].id}`)?.focus();
  };

  return (
    <div
      role="group"
      aria-label="Project domains"
      onKeyDown={onKeyDown}
      className="flex justify-center gap-3 sm:gap-8 mt-4 whitespace-nowrap"
    >
      {domains.map((domain, i) => (
        <button
          key={domain.id}
          type="button"
          onClick={() => setActiveIndex(i)}
          aria-controls="domain-panel"
          className="hero-focus flex items-center gap-2.5 transition-all duration-500 group"
          style={{
            opacity: i === activeIndex ? 1 : 0.4,
            transform: i === activeIndex ? "scale(1.05)" : "scale(1)",
          }}
          id={`domain-nav-${domain.id}`}
          aria-pressed={i === activeIndex}
        >
          <span
            aria-hidden="true"
            className="w-2.5 h-2.5 rounded-full transition-all duration-500"
            style={{
              backgroundColor: domain.color,
              boxShadow:
                i === activeIndex
                  ? `0 0 12px ${domain.color}, 0 0 4px ${domain.color}`
                  : "none",
            }}
          />
          <span
            className="text-[10px] sm:text-xs tracking-wider sm:tracking-widest font-mono transition-colors duration-500 uppercase"
            style={{ color: i === activeIndex ? domain.color : "#55556a" }}
          >
            {domain.label}
          </span>
        </button>
      ))}
    </div>
  );
}
