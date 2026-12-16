import { ImageResponse } from "next/og";

// The preview card shown when the site's link is shared (LinkedIn,
// WhatsApp, X, Slack...). Built at deploy time, no image file to keep.
export const alt = "Muhammad Khizer — Software & AI Engineer";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const DOMAINS = [
  { label: "AI SYSTEMS", color: "#6FA8DC" },
  { label: "WEB SYSTEMS", color: "#E9A93A" },
  { label: "SECURE SYSTEMS", color: "#8B5CF6" },
];

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 90px",
          background:
            "radial-gradient(ellipse 70% 80% at 85% 40%, rgba(0,229,255,0.10), transparent 70%), #0a0a0f",
          color: "#f1f5f9",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18, marginBottom: 46 }}>
          <div
            style={{
              width: 64,
              height: 64,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 16,
              border: "2px solid rgba(0,229,255,0.4)",
              background: "linear-gradient(135deg, #0b2a33, #1c1636)",
              color: "#00e5ff",
              fontSize: 28,
              fontWeight: 800,
            }}
          >
            MK
          </div>
          <div style={{ fontSize: 24, letterSpacing: 6, color: "#64748b" }}>PORTFOLIO</div>
        </div>
        <div style={{ fontSize: 104, fontWeight: 800, letterSpacing: -3, lineHeight: 1 }}>
          Muhammad Khizer
        </div>
        <div style={{ fontSize: 40, color: "#94a3b8", marginTop: 22 }}>Software & AI Engineer</div>
        <div style={{ fontSize: 28, color: "#64748b", marginTop: 26, maxWidth: 900, lineHeight: 1.4 }}>
          AI-powered tools, full-stack SaaS platforms and secure web systems.
        </div>
        <div style={{ display: "flex", gap: 40, marginTop: 56 }}>
          {DOMAINS.map((d) => (
            <div key={d.label} style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: 8,
                  background: d.color,
                  boxShadow: `0 0 18px ${d.color}`,
                }}
              />
              <div style={{ fontSize: 22, letterSpacing: 4, color: d.color }}>{d.label}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    size
  );
}
