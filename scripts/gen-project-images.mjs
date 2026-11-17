// Generates project showcase SVG illustrations into <outDir>.
// Usage: node scripts/gen-project-images.mjs public/projects
import fs from "node:fs";
import path from "node:path";

const outDir = process.argv[2];
fs.mkdirSync(outDir, { recursive: true });

// ── helpers ─────────────────────────────────────────────
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const reseed = (s) => (seed = s);
const FONT = "Inter, 'Segoe UI', Helvetica, Arial, sans-serif";
const MONO = "'JetBrains Mono', Consolas, 'Courier New', monospace";
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const rect = (x, y, w, h, r, fill, extra = "") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
const text = (x, y, s, size, fill, weight = 400, extra = "") =>
  `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}" ${extra}>${esc(s)}</text>`;
const mono = (x, y, s, size, fill, extra = "") =>
  `<text x="${x}" y="${y}" font-family="${MONO}" font-size="${size}" fill="${fill}" ${extra}>${esc(s)}</text>`;
const circle = (cx, cy, r, fill, extra = "") => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${extra}/>`;
const line = (x1, y1, x2, y2, stroke, w = 1, extra = "") =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${w}" ${extra}/>`;
const bar = (x, y, w, h, fill, r = h / 2) => rect(x, y, w, h, r, fill);
const glow = (id, color, cx = "70%", cy = "20%", op = 0.35) =>
  `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="70%"><stop offset="0" stop-color="${color}" stop-opacity="${op}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
const svg = (w, h, defs, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs>${defs}</defs>${body}</svg>`;
const smoothPath = (pts) => {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const mx = (x0 + x1) / 2;
    d += ` C${mx},${y0} ${mx},${y1} ${x1},${y1}`;
  }
  return d;
};
const write = (name, content) => {
  fs.writeFileSync(path.join(outDir, name), content);
  console.log("wrote", name, (content.length / 1024).toFixed(1) + "KB");
};

// ═══════════════════════════════════════════════════════
// 1. UNIPOOL — mobile map + live ride sheet (390x844)
// ═══════════════════════════════════════════════════════
function unipool() {
  const W = 390, H = 844, A = "#F4B64A";
  reseed(11);
  let b = rect(0, 0, W, H, 0, "#0b0d12");
  // map blocks
  b += `<g opacity="0.9">`;
  for (let y = -20; y < 560; y += 62) {
    for (let x = -30; x < W; x += 74) {
      const ox = (y / 62) % 2 ? 18 : 0;
      b += rect(x + ox + 6, y + 6, 60 + rnd() * 10, 48, 6, rnd() > 0.85 ? "#122018" : "#12151d");
    }
  }
  b += `</g>`;
  // main roads
  b += `<path d="M-10 140 L400 210" stroke="#1d2230" stroke-width="16"/>`;
  b += `<path d="M120 -10 L180 560" stroke="#1d2230" stroke-width="14"/>`;
  b += `<path d="M-10 420 C120 380 260 470 400 400" stroke="#1d2230" stroke-width="18" fill="none"/>`;
  b += `<path d="M300 -10 C280 200 330 330 290 560" stroke="#1d2230" stroke-width="12" fill="none"/>`;
  // water
  b += `<path d="M-10 430 C80 410 150 470 260 450 S400 420 400 420 L400 520 L-10 520Z" fill="#0d1a26"/>`;
  // route
  const route = "M70 120 C110 150 150 170 165 230 S170 330 225 360 S300 380 315 420";
  b += `<path d="${route}" stroke="${A}" stroke-opacity="0.25" stroke-width="16" fill="none" stroke-linecap="round"/>`;
  b += `<path d="${route}" stroke="${A}" stroke-width="5" fill="none" stroke-linecap="round" filter="url(#g)"/>`;
  b += `<path d="${route}" stroke="#fff" stroke-width="1.5" fill="none" stroke-dasharray="2 10" stroke-linecap="round" opacity="0.7"/>`;
  // pins
  b += circle(70, 120, 16, A, `opacity="0.2"`) + circle(70, 120, 8, A) + circle(70, 120, 3, "#0b0d12");
  b += `<g transform="translate(315 420)"><path d="M0 0 C-14 -18 -14 -34 0 -38 C14 -34 14 -18 0 0Z" fill="#fff"/>${circle(0, -26, 5, "#0b0d12")}</g>`;
  // car marker
  b += `<g transform="translate(205 352)">${circle(0, 0, 26, A, 'opacity="0.18"')}${circle(0, 0, 15, A)}<path d="M-6 3 L-6 -2 L-3 -6 L3 -6 L6 -2 L6 3Z" fill="#0b0d12"/></g>`;
  // eta chip
  b += rect(222, 300, 104, 34, 17, "#0b0d12", `stroke="${A}" stroke-opacity="0.5"`);
  b += text(240, 322, "4 min away", 13, "#fff", 600);
  // status bar
  b += `<rect width="${W}" height="100" fill="url(#top)"/>`;
  b += text(28, 36, "9:41", 15, "#fff", 700);
  b += rect(330, 24, 30, 13, 4, "none", `stroke="#fff" stroke-opacity="0.8"`) + rect(333, 27, 20, 7, 2, "#fff");
  // search pill
  b += rect(20, 56, 350, 50, 25, "#141821", `stroke="#ffffff" stroke-opacity="0.08"`);
  b += circle(46, 81, 6, "none", `stroke="${A}" stroke-width="2.5"`);
  b += text(66, 86, "IBA Main Campus  →  Clifton", 14, "#cbd5e1", 500);
  // bottom sheet
  const sy = 462;
  b += `<rect x="0" y="${sy}" width="${W}" height="${H - sy}" rx="28" fill="#12141b"/>`;
  b += rect(0, sy, W, 1, 0, "#ffffff", `opacity="0.08"`);
  b += bar(175, sy + 12, 40, 5, "#ffffff22");
  b += text(24, sy + 50, "Ride in progress", 20, "#fff", 700);
  b += rect(270, sy + 32, 96, 26, 13, `${A}22`) + circle(286, sy + 45, 4, "#22c55e") + text(296, sy + 50, "LIVE · SSE", 11, A, 700);
  // driver
  b += circle(48, sy + 104, 24, "#1f2433") + text(37, sy + 111, "AK", 15, A, 700);
  b += text(84, sy + 98, "Ahmed K.", 16, "#fff", 600);
  b += text(84, sy + 120, "Suzuki Cultus · BKR-482", 12.5, "#8b93a7");
  b += text(300, sy + 98, "★ 4.9", 15, A, 700);
  b += text(296, sy + 120, "verified", 11.5, "#22c55e", 600);
  // stats row
  const stats = [["Fare", "Rs 240"], ["Distance", "8.6 km"], ["Seats", "2 / 4"]];
  stats.forEach(([k, v], i) => {
    const x = 24 + i * 116;
    b += rect(x, sy + 148, 106, 64, 14, "#181b25");
    b += text(x + 14, sy + 172, k, 11.5, "#8b93a7");
    b += text(x + 14, sy + 197, v, 17, "#fff", 700);
  });
  // progress
  b += text(24, sy + 246, "Pickup", 11.5, "#8b93a7") + text(318, sy + 246, "Drop-off", 11.5, "#8b93a7");
  b += bar(24, sy + 256, 342, 6, "#ffffff14") + bar(24, sy + 256, 210, 6, A);
  b += circle(234, sy + 259, 8, A, `stroke="#12141b" stroke-width="3"`);
  // button
  b += rect(24, H - 72, 342, 50, 16, A);
  b += text(W / 2, H - 41, "Share live location", 15, "#111827", 700, `text-anchor="middle"`);
  const defs =
    `<filter id="g" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>` +
    `<linearGradient id="top" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0d12"/><stop offset="1" stop-color="#0b0d12" stop-opacity="0"/></linearGradient>`;
  write("unipool.svg", svg(W, H, defs, b));
}

// ═══════════════════════════════════════════════════════
// Desktop frame helpers (1600x1000)
// ═══════════════════════════════════════════════════════
const DW = 1600, DH = 1000;
function sidebar(accent, brand, items, active, bg = "#0e0f16") {
  let b = rect(0, 0, 260, DH, 0, bg) + rect(259, 0, 1, DH, 0, "#ffffff10");
  b += rect(28, 32, 40, 40, 12, accent) + text(84, 59, brand, 20, "#fff", 700);
  items.forEach((it, i) => {
    const y = 120 + i * 52;
    if (i === active) b += rect(16, y - 30, 228, 44, 12, `${accent}1f`) + rect(16, y - 30, 4, 44, 2, accent);
    b += rect(36, y - 15, 16, 16, 5, i === active ? accent : "#ffffff22");
    b += text(66, y - 2, it, 15, i === active ? "#fff" : "#7d8396", i === active ? 600 : 500);
  });
  return b;
}
function topbar(title, sub, accent) {
  let b = text(310, 72, title, 30, "#fff", 700) + text(310, 102, sub, 15, "#7d8396");
  b += rect(1180, 44, 300, 46, 23, "#14161f", `stroke="#ffffff10"`) + circle(1206, 67, 7, "none", `stroke="#7d8396" stroke-width="2"`);
  b += text(1226, 72, "Search…", 15, "#5b6175");
  b += circle(1530, 67, 22, `${accent}33`) + text(1519, 73, "MK", 14, accent, 700);
  return b;
}

// ═══════════════════════════════════════════════════════
// 2. S.H.A.R.E — mental health dashboard
// ═══════════════════════════════════════════════════════
function share() {
  const A = "#8B5CF6", A2 = "#C4B5FD";
  let b = rect(0, 0, DW, DH, 0, "#0a0a12") + `<rect width="${DW}" height="${DH}" fill="url(#gl)"/>`;
  b += sidebar(A, "S.H.A.R.E", ["Overview", "Mood Journal", "Sessions", "Messages", "Resources", "Privacy"], 0);
  b += topbar("Good evening, Calm Otter", "Pseudonymous patient portal · your data stays yours", A);
  // stat cards
  const st = [["Mood streak", "12 days", "+3"], ["Sessions", "8", "next Thu"], ["Avg mood", "7.4 / 10", "+0.8"], ["Check-ins", "36", "this month"]];
  st.forEach(([k, v, d], i) => {
    const x = 310 + i * 322;
    b += rect(x, 140, 302, 128, 20, "#12121c", `stroke="#ffffff0d"`);
    b += text(x + 24, 180, k, 15, "#8a8aa3");
    b += text(x + 24, 228, v, 32, "#fff", 700);
    b += rect(x + 200, 204, 80, 30, 15, `${A}26`) + text(x + 240, 224, d, 12.5, A2, 600, `text-anchor="middle"`);
  });
  // mood chart
  b += rect(310, 292, 860, 420, 22, "#12121c", `stroke="#ffffff0d"`);
  b += text(338, 336, "Mood over the last 14 days", 19, "#fff", 600);
  b += text(338, 362, "Self-reported, private to you and your therapist", 13.5, "#7d8396");
  ["Week", "Month", "Year"].forEach((t, i) => {
    const x = 940 + i * 72;
    b += rect(x, 318, 64, 32, 10, i === 0 ? `${A}33` : "#ffffff08") + text(x + 32, 339, t, 13, i === 0 ? A2 : "#7d8396", 600, `text-anchor="middle"`);
  });
  for (let i = 0; i < 5; i++) b += line(350, 420 + i * 62, 1140, 420 + i * 62, "#ffffff0d");
  const vals = [5, 5.6, 4.8, 6.2, 6, 7.1, 6.6, 7.4, 6.9, 7.8, 7.2, 8.1, 7.9, 8.4];
  const pts = vals.map((v, i) => [360 + i * 59, 668 - (v - 3) * 46]);
  b += `<path d="${smoothPath(pts)} L${pts.at(-1)[0]},680 L360,680Z" fill="url(#area)"/>`;
  b += `<path d="${smoothPath(pts)}" stroke="${A}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  pts.forEach(([x, y], i) => (b += i % 2 === 1 ? circle(x, y, 5, "#12121c", `stroke="${A2}" stroke-width="3"`) : ""));
  const [lx, ly] = pts[11];
  b += rect(lx - 70, ly - 74, 140, 52, 12, "#1e1b2e", `stroke="${A}66"`) + text(lx, ly - 52, "Thu · 8.1", 14, "#fff", 700, `text-anchor="middle"`) + text(lx, ly - 33, "😊 Feeling hopeful", 12, A2, 500, `text-anchor="middle"`);
  // upcoming sessions
  b += rect(1194, 292, 352, 420, 22, "#12121c", `stroke="#ffffff0d"`);
  b += text(1220, 336, "Upcoming sessions", 19, "#fff", 600);
  [["Dr. S. Rehman", "CBT · Video", "Thu, 6:00 PM", A], ["Group circle", "Anxiety support", "Sat, 11:00 AM", "#22d3ee"], ["Dr. A. Malik", "Follow-up · Chat", "Mon, 4:30 PM", "#f472b6"]].forEach(([n, t, d, c], i) => {
    const y = 370 + i * 108;
    b += rect(1218, y, 304, 92, 16, "#181826");
    b += circle(1254, y + 46, 22, `${c}33`) + circle(1254, y + 46, 8, c);
    b += text(1288, y + 38, n, 15.5, "#fff", 600) + text(1288, y + 60, t, 13, "#8a8aa3") + text(1288, y + 80, d, 12.5, c, 600);
  });
  // secure chat strip
  b += rect(310, 736, 1236, 228, 22, "#12121c", `stroke="#ffffff0d"`);
  b += text(338, 780, "Secure messages", 19, "#fff", 600);
  b += rect(1370, 760, 150, 30, 15, "#22c55e1f") + text(1445, 780, "🔒 End-to-end", 12.5, "#4ade80", 600, `text-anchor="middle"`);
  b += rect(338, 806, 520, 56, 18, "#1c1a2c") + text(362, 840, "How did the breathing exercise go this week?", 15, "#d6d3f0");
  b += rect(800, 878, 600, 56, 18, A) + text(824, 912, "Much better — I used it twice before my exams.", 15, "#fff", 500);
  const defs = glow("gl", A, "80%", "0%", 0.22) + `<linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A}" stop-opacity="0.45"/><stop offset="1" stop-color="${A}" stop-opacity="0"/></linearGradient>`;
  write("share.svg", svg(DW, DH, defs, b));
}

// ═══════════════════════════════════════════════════════
// 3. LUMO — RAG chat with citations
// ═══════════════════════════════════════════════════════
function lumo() {
  const A = "#00E5FF";
  let b = rect(0, 0, DW, DH, 0, "#070b10") + `<rect width="${DW}" height="${DH}" fill="url(#gl)"/>`;
  b += sidebar(A, "Lumo", ["Data Structures", "Operating Systems", "Databases", "Linear Algebra", "Computer Networks", "History"], 1, "#0a1016");
  b += text(36, 470, "KNOWLEDGE BASE", 12, "#4b5563", 700, `letter-spacing="2"`);
  ["OS Concepts — Silberschatz.pdf", "Lecture 07 — Scheduling.pptx", "Lecture 08 — Deadlocks.pptx", "Midterm review notes.pdf"].forEach((f, i) => {
    b += rect(28, 492 + i * 46, 14, 18, 3, "#ffffff1a") + text(52, 506 + i * 46, f, 13, "#7d8396");
  });
  // header
  b += text(310, 72, "Operating Systems", 28, "#fff", 700);
  b += rect(600, 48, 210, 32, 16, `${A}1a`) + circle(618, 64, 5, "#22c55e") + text(632, 69, "RAG · 4 sources indexed", 13, A, 600);
  b += line(290, 110, DW, 110, "#ffffff0d");
  // user msg
  b += rect(930, 150, 600, 76, 22, "#13202a") + text(958, 184, "Why can MLFQ cause starvation, and how", 16, "#e6f7fb") + text(958, 208, "does priority boosting fix it?", 16, "#e6f7fb");
  // assistant
  b += circle(334, 278, 22, `${A}26`) + text(323, 285, "✦", 18, A, 700);
  b += rect(372, 252, 900, 360, 22, "#0d151c", `stroke="${A}26"`);
  const lines = [
    ["In a Multi-Level Feedback Queue, ", "interactive jobs keep giving up the CPU"],
    ["before their quantum expires, so they stay in the ", "highest-priority queues."],
    ["If enough of them arrive, ", "long-running CPU-bound jobs in the lower queues"],
    ["may never be scheduled — that is ", "starvation [1]."],
    ["", ""],
    ["Priority boosting fixes this: every period S, ", "all jobs are moved back to the top"],
    ["queue. A starving job is guaranteed to run at least once per S, and a job", ""],
    ["whose behaviour changed (CPU → interactive) is treated correctly again [2].", ""],
  ];
  lines.forEach(([a, h], i) => {
    const y = 300 + i * 32;
    b += `<text x="400" y="${y}" font-family="${FONT}" font-size="17" fill="#b8c4cf">${esc(a)}<tspan fill="#ffffff" font-weight="600">${esc(h)}</tspan></text>`;
  });
  // citations
  [["[1]", "Lecture 07 — Scheduling, slide 14"], ["[2]", "OS Concepts, §5.3.6 p.214"]].forEach(([n, s], i) => {
    const x = 400 + i * 400;
    b += rect(x, 548, 370, 44, 12, `${A}12`, `stroke="${A}40"`) + text(x + 16, 576, n, 14, A, 700) + text(x + 52, 576, s, 14, "#cfe9ef", 500);
  });
  // retrieval panel
  b += rect(1296, 252, 250, 360, 22, "#0d151c", `stroke="#ffffff0d"`);
  b += text(1320, 290, "Retrieved chunks", 15, "#fff", 600);
  [0.92, 0.87, 0.81, 0.64].forEach((s, i) => {
    const y = 316 + i * 72;
    b += rect(1318, y, 206, 60, 12, "#111c25") + text(1332, y + 24, `chunk #${[214, 88, 215, 402][i]}`, 12.5, "#7d8396");
    b += bar(1332, y + 38, 120, 6, "#ffffff10") + bar(1332, y + 38, 120 * s, 6, i < 2 ? A : "#0891b2") + mono(1462, y + 45, s.toFixed(2), 12, A);
  });
  // typing
  b += circle(334, 680, 22, `${A}26`) + text(323, 687, "✦", 18, A, 700);
  b += rect(372, 656, 140, 50, 20, "#0d151c");
  [0, 1, 2].forEach((i) => (b += circle(408 + i * 22, 681, 6, A, `opacity="${0.9 - i * 0.25}"`)));
  // input
  b += rect(310, 880, 1236, 72, 22, "#0d151c", `stroke="${A}33"`);
  b += text(340, 924, "Ask about Operating Systems…  answers cite your course material", 16, "#5b6b78");
  b += rect(1470, 894, 60, 44, 14, A) + `<path d="M1490 916 L1512 916 M1504 908 L1512 916 L1504 924" stroke="#062027" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  const defs = glow("gl", A, "60%", "-10%", 0.16);
  write("lumo-assistant.svg", svg(DW, DH, defs, b));
}

// ═══════════════════════════════════════════════════════
// 4. LOST & FOUND — match cards
// ═══════════════════════════════════════════════════════
function lostFound() {
  const A = "#EF4444";
  let b = rect(0, 0, DW, DH, 0, "#0b0a0c") + `<rect width="${DW}" height="${DH}" fill="url(#gl)"/>`;
  b += sidebar(A, "Lost & Found", ["Browse items", "Report lost", "Report found", "My claims", "Messages", "Admin queue"], 0, "#100d0f");
  b += topbar("Smart matches", "Weighted SQL matching across category, colour, location & time", A);
  // filters
  ["All", "Electronics", "Cards & IDs", "Bags", "Keys", "Books"].forEach((f, i) => {
    const x = 310 + i * 150;
    b += rect(x, 132, 136, 40, 20, i === 1 ? A : "#17141a", i === 1 ? "" : `stroke="#ffffff12"`) + text(x + 68, 157, f, 14, i === 1 ? "#fff" : "#9a929c", 600, `text-anchor="middle"`);
  });
  // highlighted match
  b += rect(310, 200, 1236, 230, 24, "#151014", `stroke="${A}55"`);
  b += text(340, 244, "HIGH-CONFIDENCE MATCH", 12.5, A, 700, `letter-spacing="2"`);
  const item = (x, y, label, sub, col, icon) => {
    let s = rect(x, y, 440, 140, 18, "#1c161b");
    s += rect(x + 18, y + 18, 104, 104, 16, `${col}22`) + text(x + 70, y + 86, icon, 44, col, 400, `text-anchor="middle"`);
    s += text(x + 142, y + 52, label, 18, "#fff", 700) + text(x + 142, y + 80, sub[0], 13.5, "#9a929c") + text(x + 142, y + 104, sub[1], 13.5, "#9a929c");
    return s;
  };
  b += item(340, 266, "Lost: AirPods Pro case", ["White · scuffed corner", "Library, 2nd floor · Mon 3pm"], "#e5e7eb", "◐");
  b += item(1076, 266, "Found: Earbuds case", ["White · minor scratches", "Library desk · Mon 5pm"], "#e5e7eb", "◑");
  // score ring
  const cx = 930, cy = 336, r = 58, c = 2 * Math.PI * r;
  b += circle(cx, cy, r, "none", `stroke="#ffffff12" stroke-width="12"`);
  b += circle(cx, cy, r, "none", `stroke="${A}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${c * 0.92} ${c}" transform="rotate(-90 ${cx} ${cy})"`);
  b += text(cx, cy + 10, "92%", 30, "#fff", 800, `text-anchor="middle"`);
  b += line(786, 336, 866, 336, `${A}88`, 2, `stroke-dasharray="4 6"`) + line(994, 336, 1074, 336, `${A}88`, 2, `stroke-dasharray="4 6"`);
  // score breakdown
  [["Category", 1], ["Colour", 0.95], ["Location", 0.9], ["Time window", 0.82]].forEach(([k, v], i) => {
    const x = 340 + i * 300;
    b += text(x, 456 + 0, "", 1, "#000");
    b += rect(x, 452, 280, 56, 14, "#151014", `stroke="#ffffff0d"`);
    b += text(x + 16, 476, k, 13, "#9a929c") + mono(x + 236, 476, v.toFixed(2), 13, A);
    b += bar(x + 16, 488, 248, 6, "#ffffff10") + bar(x + 16, 488, 248 * v, 6, A);
  });
  // grid of other items
  const items = [["Student ID card", "Cards & IDs", "Cafeteria", 78, "▭"], ["Blue backpack", "Bags", "Parking B", 64, "▤"], ["Casio fx-991", "Electronics", "Room 3.12", 71, "▦"], ["Car keys (Honda)", "Keys", "Gym", 58, "⚷"]];
  items.forEach(([n, cat, loc, m, ic], i) => {
    const x = 310 + i * 316;
    b += rect(x, 534, 296, 400, 22, "#131014", `stroke="#ffffff0d"`);
    b += rect(x + 16, 550, 264, 180, 16, "#1b161b") + text(x + 148, 660, ic, 64, "#ffffff30", 400, `text-anchor="middle"`);
    b += rect(x + 196, 566, 70, 30, 15, "#0b0a0cdd") + text(x + 231, 586, m + "%", 13, m > 70 ? "#fca5a5" : "#9a929c", 700, `text-anchor="middle"`);
    b += text(x + 20, 768, n, 17, "#fff", 700) + text(x + 20, 794, `${cat} · ${loc}`, 13.5, "#9a929c");
    b += line(x + 20, 822, x + 276, 822, "#ffffff10");
    b += circle(x + 30, 854, 5, i % 2 ? "#f59e0b" : "#22c55e") + text(x + 44, 859, i % 2 ? "Pending OTP" : "Verified finder", 13, "#cfc8d0");
    b += rect(x + 20, 878, 256, 40, 12, i === 0 ? A : "#1f191f") + text(x + 148, 903, i === 0 ? "Claim with OTP" : "View details", 14, "#fff", 600, `text-anchor="middle"`);
  });
  const defs = glow("gl", A, "85%", "0%", 0.14);
  write("lost-and-found.svg", svg(DW, DH, defs, b));
}

// ═══════════════════════════════════════════════════════
// 5. AI MAZE SOLVER — generated maze, EA vs PSO
// ═══════════════════════════════════════════════════════
function maze() {
  const A = "#22C55E", B = "#38BDF8";
  reseed(42);
  const N = 21, cell = 40, ox = 60, oy = 80;
  // DFS maze on odd grid
  const g = Array.from({ length: N }, () => Array(N).fill(1));
  const stack = [[1, 1]];
  g[1][1] = 0;
  while (stack.length) {
    const [x, y] = stack.at(-1);
    const nb = [[2, 0], [-2, 0], [0, 2], [0, -2]].map(([dx, dy]) => [x + dx, y + dy, dx, dy]).filter(([nx, ny]) => nx > 0 && ny > 0 && nx < N - 1 && ny < N - 1 && g[ny][nx]);
    if (!nb.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = nb[Math.floor(rnd() * nb.length)];
    g[y + dy / 2][x + dx / 2] = 0; g[ny][nx] = 0; stack.push([nx, ny]);
  }
  // add some loops so two different paths exist
  for (let k = 0; k < 28; k++) {
    const x = 1 + Math.floor(rnd() * (N - 2)), y = 1 + Math.floor(rnd() * (N - 2));
    if ((x + y) % 2 === 1) g[y][x] = 0;
  }
  const bfs = (block) => {
    const prev = {}, q = [[1, 1]], seen = new Set(["1,1"]);
    while (q.length) {
      const [x, y] = q.shift();
      if (x === N - 2 && y === N - 2) break;
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        const nx = x + dx, ny = y + dy, k = nx + "," + ny;
        if (!g[ny]?.[nx] && !seen.has(k) && !block?.has(k)) { seen.add(k); prev[k] = [x, y]; q.push([nx, ny]); }
      }
    }
    const p = []; let cur = [N - 2, N - 2];
    while (cur) { p.unshift(cur); cur = prev[cur[0] + "," + cur[1]]; }
    return p;
  };
  const p1 = bfs();
  const mid = new Set(p1.slice(Math.floor(p1.length * 0.3), Math.floor(p1.length * 0.45)).map((c) => c.join(",")));
  let p2 = bfs(mid);
  if (p2.length < 2) p2 = p1;
  const toPts = (p, off) => p.map(([x, y]) => `${ox + x * cell + cell / 2 + off},${oy + y * cell + cell / 2 + off}`).join(" ");
  let b = rect(0, 0, DW, DH, 0, "#06100a") + `<rect width="${DW}" height="${DH}" fill="url(#gl)"/>`;
  b += rect(ox - 16, oy - 16, N * cell + 32, N * cell + 32, 20, "#0a1610", `stroke="#ffffff10"`);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (g[y][x]) b += rect(ox + x * cell + 1, oy + y * cell + 1, cell - 2, cell - 2, 5, "#1f3b2a");
  // explored particles
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(rnd() * N), y = Math.floor(rnd() * N);
    if (!g[y][x]) b += circle(ox + x * cell + cell / 2 + (rnd() - 0.5) * 16, oy + y * cell + cell / 2 + (rnd() - 0.5) * 16, 3, B, `opacity="${0.25 + rnd() * 0.4}"`);
  }
  b += `<polyline points="${toPts(p2, 5)}" fill="none" stroke="${B}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round" opacity="0.85"/>`;
  b += `<polyline points="${toPts(p1, -5)}" fill="none" stroke="${A}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round" filter="url(#f)"/>`;
  b += rect(ox + cell + 6, oy + cell + 6, cell - 12, cell - 12, 6, "#fff");
  b += circle(ox + (N - 1.5) * cell, oy + (N - 1.5) * cell, 14, "#fbbf24", `filter="url(#f)"`);
  // side panel
  const px = 980;
  b += text(px, 120, "EA vs PSO · run #27", 30, "#fff", 700);
  b += text(px, 152, "21×21 maze · population 120 · 400 generations", 15, "#7f9a88");
  [[A, "Evolutionary Algorithm", `${p1.length - 1} steps`, "gen 212"], [B, "Particle Swarm", `${p2.length - 1} steps`, "iter 181"]].forEach(([c, n, s, g2], i) => {
    const y = 190 + i * 112;
    b += rect(px, y, 560, 96, 18, "#0c1a12", `stroke="${c}40"`);
    b += rect(px + 20, y + 30, 36, 36, 10, `${c}26`) + bar(px + 28, y + 45, 20, 6, c);
    b += text(px + 76, y + 44, n, 18, "#fff", 600) + text(px + 76, y + 70, `converged at ${g2}`, 14, "#7f9a88");
    b += text(px + 540, y + 58, s, 22, c, 700, `text-anchor="end"`);
  });
  // convergence chart
  const cy0 = 440;
  b += rect(px, cy0, 560, 380, 18, "#0c1a12", `stroke="#ffffff0d"`);
  b += text(px + 24, cy0 + 40, "Best fitness per generation", 17, "#fff", 600);
  for (let i = 0; i < 5; i++) b += line(px + 24, cy0 + 90 + i * 60, px + 536, cy0 + 90 + i * 60, "#ffffff0d");
  const curve = (k, noise, c) => {
    const pts = [];
    for (let i = 0; i <= 40; i++) pts.push([px + 30 + i * 12.6, cy0 + 330 - 230 * (1 - Math.exp(-i / k)) + (rnd() - 0.5) * noise]);
    return `<polyline points="${pts.map((p) => p.join(",")).join(" ")}" fill="none" stroke="${c}" stroke-width="3.5" stroke-linejoin="round"/>`;
  };
  b += curve(9, 10, A) + curve(7, 14, B);
  b += mono(px + 24, cy0 + 360, "0", 12, "#4b6354") + mono(px + 500, cy0 + 360, "400", 12, "#4b6354");
  // footer metrics
  [["Convergence", "PSO ~15% faster"], ["Path validity", "100%"], ["Wall hits", "0"]].forEach(([k, v], i) => {
    const x = px + i * 190;
    b += rect(x, 844, 176, 86, 16, "#0c1a12", `stroke="#ffffff0d"`) + text(x + 18, 876, k, 13, "#7f9a88") + text(x + 18, 908, v, 17, "#fff", 700);
  });
  const defs = glow("gl", A, "70%", "10%", 0.14) + `<filter id="f" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
  write("ai-maze-solver.svg", svg(DW, DH, defs, b));
}

// ═══════════════════════════════════════════════════════
// 6. DISTRIBUTED PAGERANK — clustered graph
// ═══════════════════════════════════════════════════════
function pagerank() {
  const cols = ["#38BDF8", "#22D3EE", "#818CF8", "#2DD4BF"];
  reseed(5);
  const centers = [[330, 320], [690, 260], [380, 720], [760, 650]];
  const nodes = [];
  centers.forEach(([cx, cy], w) => {
    for (let i = 0; i < 26; i++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 170;
      nodes.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.85, w, rank: Math.pow(rnd(), 3) });
    }
    nodes.push({ x: cx, y: cy, w, rank: 1.4 });
  });
  const edges = [];
  nodes.forEach((n, i) => {
    const k = 2 + Math.floor(rnd() * 2);
    for (let j = 0; j < k; j++) {
      let t;
      if (rnd() < 0.12) t = Math.floor(rnd() * nodes.length);
      else {
        const same = nodes.map((m, idx) => [m, idx]).filter(([m]) => m.w === n.w);
        t = same.sort((a, b) => Math.hypot(a[0].x - n.x, a[0].y - n.y) - Math.hypot(b[0].x - n.x, b[0].y - n.y))[1 + Math.floor(rnd() * 4)][1];
      }
      if (t !== i) edges.push([i, t]);
    }
    const hub = nodes.findIndex((m) => m.w === n.w && m.rank === 1.4);
    if (rnd() < 0.5 && hub !== i) edges.push([i, hub]);
  });
  let b = rect(0, 0, DW, DH, 0, "#050a12") + `<rect width="${DW}" height="${DH}" fill="url(#gl)"/>`;
  for (let x = 0; x < 1000; x += 40) b += line(x, 0, x, DH, "#ffffff05");
  for (let y = 0; y < DH; y += 40) b += line(0, y, 1000, y, "#ffffff05");
  centers.forEach(([cx, cy], w) => {
    b += circle(cx, cy, 210, `url(#c${w})`);
    b += rect(cx - 64, cy - 225, 128, 28, 14, "#0b1422", `stroke="${cols[w]}55"`) + mono(cx, cy - 206, `ray-worker-${w + 1}`, 12, cols[w], `text-anchor="middle"`);
  });
  edges.forEach(([a, c]) => {
    const n = nodes[a], m = nodes[c];
    const cross = n.w !== m.w;
    b += line(n.x.toFixed(1), n.y.toFixed(1), m.x.toFixed(1), m.y.toFixed(1), cross ? "#ffffff" : cols[n.w], cross ? 1 : 1, `opacity="${cross ? 0.12 : 0.22}"`);
  });
  nodes.forEach((n) => {
    const r = 4 + n.rank * 14;
    if (n.rank > 0.5) b += circle(n.x.toFixed(1), n.y.toFixed(1), r * 2.2, cols[n.w], `opacity="0.12"`);
    b += circle(n.x.toFixed(1), n.y.toFixed(1), r.toFixed(1), cols[n.w], `opacity="${0.55 + Math.min(n.rank, 1) * 0.45}"`);
  });
  // panel
  const px = 1040;
  b += rect(1010, 0, 590, DH, 0, "#08101a") + rect(1010, 0, 1, DH, 0, "#ffffff10");
  b += text(px, 90, "PageRank · CommonCrawl subgraph", 26, "#fff", 700);
  b += mono(px, 124, "d = 0.85 · ε = 1e-6 · 4 Ray workers", 14, "#6b8299");
  [["Nodes", "37,412"], ["Edges", "68,190"], ["Iterations", "42"]].forEach(([k, v], i) => {
    const x = px + i * 176;
    b += rect(x, 156, 164, 92, 16, "#0c1726", `stroke="#ffffff0d"`) + text(x + 18, 190, k, 13.5, "#6b8299") + text(x + 18, 226, v, 24, "#fff", 700);
  });
  b += text(px, 300, "Top ranked pages", 17, "#fff", 600);
  [["wikipedia.org/wiki/Main_Page", 0.0412], ["github.com", 0.0298], ["w3.org/TR/html52", 0.0221], ["developer.mozilla.org", 0.0187], ["arxiv.org/list/cs", 0.0154], ["python.org/doc", 0.0131]].forEach(([u, s], i) => {
    const y = 322 + i * 58;
    b += rect(px, y, 520, 48, 12, i === 0 ? "#0f2235" : "#0b1520");
    b += mono(px + 16, y + 30, String(i + 1).padStart(2, "0"), 13, "#4f6781");
    b += text(px + 52, y + 30, u, 14.5, "#d5e4f2", 500);
    b += bar(px + 360, y + 21, 90, 6, "#ffffff10") + bar(px + 360, y + 21, 90 * (s / 0.0412), 6, cols[i % 4]);
    b += mono(px + 462, y + 30, s.toFixed(4), 12.5, "#7dd3fc");
  });
  // convergence
  b += text(px, 718, "Convergence (L1 delta, log)", 17, "#fff", 600);
  b += rect(px, 738, 520, 200, 16, "#0b1520");
  const pts = [];
  for (let i = 0; i <= 42; i++) pts.push([px + 20 + i * 11.4, 760 + 160 * (1 - Math.exp(-i / 8)) + (rnd() - 0.5) * 6]);
  b += `<polyline points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ")}" fill="none" stroke="#38BDF8" stroke-width="3"/>`;
  b += line(px + 20, 900, px + 500, 900, "#22c55e", 1.5, `stroke-dasharray="6 6"`) + mono(px + 500, 892, "ε", 13, "#22c55e", `text-anchor="end"`);
  const defs = glow("gl", "#0E7490", "30%", "30%", 0.3) + cols.map((c, i) => `<radialGradient id="c${i}"><stop offset="0" stop-color="${c}" stop-opacity="0.12"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join("");
  write("distributed-pagerank.svg", svg(DW, DH, defs, b));
}

unipool();
share();
lumo();
lostFound();
maze();
pagerank();
