"use client";

import type { Domain } from "./domainData";

/**
 * The active domain as plain HTML: the same content as the front 3D card.
 *
 * - "card": shown in place of the 3D stage when the device can't run it.
 * - "keyboard": hidden until something inside it gets keyboard focus, then
 *   it appears as a card over the 3D one. Screen readers always read it, so
 *   the projects are reachable without the canvas (which is aria-hidden).
 */
export default function DomainPanel({
  domain,
  variant,
}: {
  domain: Domain;
  variant: "card" | "keyboard";
}) {
  const goTo = (e: React.MouseEvent<HTMLAnchorElement>, slug: string) => {
    // Not every project has its own section; fall back to the domain's.
    const el = document.getElementById(slug) ?? document.getElementById(domain.sectionId);
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: "smooth" });
    el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });
  };

  return (
    <section
      id="domain-panel"
      aria-label={`${domain.label.toLowerCase()} projects`}
      className={variant === "keyboard" ? "domain-panel kb-only" : "domain-panel"}
      style={{ "--accent": domain.color, "--accent-rgb": domain.colorRgb } as React.CSSProperties}
    >
      {/* key: replay the fade when the domain changes */}
      <div key={domain.id} className="domain-panel-body">
        <p className="domain-panel-sub">{domain.subtitle}</p>
        <h2 className="domain-panel-title">{domain.label}</h2>
        <p className="domain-panel-desc">{domain.description}</p>
        <ul className="domain-panel-list">
          {domain.projects.map((p) => (
            <li key={p.slug}>
              <a href={`#${p.slug}`} onClick={(e) => goTo(e, p.slug)}>
                <span className="domain-panel-dot" aria-hidden="true" />
                {p.name}
                <span className="domain-panel-arrow" aria-hidden="true">
                  →
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
