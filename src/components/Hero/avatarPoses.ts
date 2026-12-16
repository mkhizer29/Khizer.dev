// ═══════════════════════════════════════════════════════
// AVATAR POSES — procedural animation, no model or clip files.
//
// A pose is a flat Float32Array: [x, y, z] Euler rotation per joint, plus
// one trailing value for the hips' vertical offset. Flat arrays make
// blending between poses a single loop.
//
// Rotation conventions (character faces +Z, Y up):
//   leg / arm  x > 0 swings the limb BACK,  x < 0 swings it FORWARD
//   knee       x > 0 bends the shin back (normal knee flex)
//   elbow      x < 0 bends the forearm forward (normal elbow flex)
//   spine      x > 0 leans the torso forward
//   left arm   z > 0 raises it out to the side (right arm mirrors: z < 0)
// "Left" is the character's left, which is screen-right when facing you.
// ═══════════════════════════════════════════════════════

export const JOINTS = [
  "hips",
  "spine",
  "neck",
  "head",
  "shL",
  "elL",
  "shR",
  "elR",
  "hipL",
  "knL",
  "ankL",
  "hipR",
  "knR",
  "ankR",
] as const;

export type Joint = (typeof JOINTS)[number];
export type Pose = Float32Array;

export const J = Object.fromEntries(JOINTS.map((j, i) => [j, i])) as Record<Joint, number>;
export const POSE_SIZE = JOINTS.length * 3 + 1;
const ROOT = POSE_SIZE - 1;

export const newPose = (): Pose => new Float32Array(POSE_SIZE);

function set(p: Pose, j: Joint, x: number, y = 0, z = 0) {
  const i = J[j] * 3;
  p[i] = x;
  p[i + 1] = y;
  p[i + 2] = z;
}

export const rootY = (p: Pose) => p[ROOT];

export function lerpPose(out: Pose, a: Pose, b: Pose, t: number) {
  for (let i = 0; i < POSE_SIZE; i++) out[i] = a[i] + (b[i] - a[i]) * t;
}

/** Blend only the listed joints of `b` into `out` by weight t. */
export function blendJoints(out: Pose, b: Pose, t: number, joints: readonly Joint[]) {
  if (t <= 0) return;
  for (const j of joints) {
    const i = J[j] * 3;
    for (let k = 0; k < 3; k++) out[i + k] += (b[i + k] - out[i + k]) * t;
  }
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

// ── IDLE — weight on one leg, hands in pockets, slow breathing ──
export function idlePose(p: Pose, t: number, reduced: boolean) {
  const breath = reduced ? 0 : Math.sin(t * 1.7);
  const sway = reduced ? 0 : Math.sin(t * 0.55);
  p.fill(0);
  p[ROOT] = breath * 0.004 - 0.008;
  set(p, "hips", 0, 0.04, 0.035 + sway * 0.012);
  set(p, "spine", 0.03 + breath * 0.014, -0.03, -0.035 - sway * 0.01);
  set(p, "neck", 0.05);
  // Hands in pockets: upper arm slightly back and out, forearm bent forward
  // so the hand lands at the trouser pocket.
  // (Solved so the forearm ends at the front pocket, ~13 cm off centre.)
  set(p, "shL", 0.15 + breath * 0.01, 0, 0.22);
  set(p, "elL", -0.58, 0, -0.54);
  set(p, "shR", 0.15 + breath * 0.01, 0, -0.22);
  set(p, "elR", -0.58, 0, 0.54);
  // Weight on the right leg, left knee relaxed.
  set(p, "hipL", -0.06, 0.08, 0.05);
  set(p, "knL", 0.14);
  set(p, "ankL", -0.08);
  set(p, "hipR", 0.02, 0, -0.04);
  set(p, "knR", 0.02);
}

// ── RUN — sprint cycle; phase advances 2π per two steps ──
export function runPose(p: Pose, phase: number) {
  const s = Math.sin(phase);
  const flexL = Math.pow(0.5 + 0.5 * Math.cos(phase + 1.0), 2);
  const flexR = Math.pow(0.5 + 0.5 * Math.cos(phase + Math.PI + 1.0), 2);
  p.fill(0);
  p[ROOT] = 0.06 * Math.abs(s) - 0.05;
  set(p, "hips", 0, s * 0.14, 0);
  set(p, "spine", 0.24, -s * 0.24, 0);
  set(p, "neck", -0.1);
  set(p, "head", -0.1, s * 0.06);
  set(p, "shL", s * 0.95, 0, 0.12);
  set(p, "elL", -1.45 - 0.15 * s);
  set(p, "shR", -s * 0.95, 0, -0.12);
  set(p, "elR", -1.45 + 0.15 * s);
  set(p, "hipL", -s * 0.9 - 0.12);
  set(p, "knL", 0.2 + 1.45 * flexL);
  set(p, "ankL", 0.1 + 0.35 * flexL);
  set(p, "hipR", s * 0.9 - 0.12);
  set(p, "knR", 0.2 + 1.45 * flexR);
  set(p, "ankR", 0.1 + 0.35 * flexR);
}

// ── AIR — leap: launch → tucked apex → legs reaching for the landing ──
const launch = newPose();
const apex = newPose();
const reach = newPose();
(() => {
  set(launch, "spine", 0.35);
  set(launch, "neck", -0.15);
  set(launch, "shL", -1.3, 0, 0.15);
  set(launch, "elL", -0.6);
  set(launch, "shR", -1.1, 0, -0.15);
  set(launch, "elR", -0.6);
  set(launch, "hipL", -0.5);
  set(launch, "knL", 0.6);
  set(launch, "hipR", 0.55);
  set(launch, "knR", 0.5);
  set(launch, "ankR", 0.5);

  set(apex, "spine", 0.12);
  set(apex, "neck", -0.2);
  set(apex, "head", -0.1);
  set(apex, "shL", -2.5, 0, 0.35);
  set(apex, "elL", -0.35);
  set(apex, "shR", -2.1, 0, -0.35);
  set(apex, "elR", -0.35);
  set(apex, "hipL", -1.35);
  set(apex, "knL", 1.75);
  set(apex, "hipR", -0.55);
  set(apex, "knR", 1.5);
  set(apex, "ankR", 0.3);
  apex[ROOT] = 0.05;

  set(reach, "spine", 0.4);
  set(reach, "neck", -0.3);
  set(reach, "head", -0.2);
  set(reach, "shL", 0.7, 0, 0.75);
  set(reach, "elL", -0.3);
  set(reach, "shR", -1.0, 0, -0.2);
  set(reach, "elR", -0.3);
  set(reach, "hipL", -1.25);
  set(reach, "knL", 1.0);
  set(reach, "hipR", -0.15);
  set(reach, "knR", 0.9);
  set(reach, "ankR", 0.4);
})();

export function airPose(p: Pose, jumpT: number) {
  const t = clamp01(jumpT);
  if (t < 0.45) lerpPose(p, launch, apex, smooth(t / 0.45));
  else lerpPose(p, apex, reach, smooth((t - 0.45) / 0.55));
}

// ── LAND — superhero landing: right knee down, left knee up, fist down ──
export function landPose(p: Pose) {
  p.fill(0);
  p[ROOT] = -0.45;
  set(p, "hips", 0, 0.2, 0);
  set(p, "spine", 0.55, -0.12, 0);
  set(p, "neck", -0.3);
  set(p, "head", -0.32);
  set(p, "shL", 0.95, 0, 0.6);
  set(p, "elL", -0.3);
  set(p, "shR", -0.35, 0, -0.18);
  set(p, "elR", -0.15);
  set(p, "hipL", -1.45, 0, 0.12);
  set(p, "knL", 1.45);
  set(p, "hipR", 0.15, 0, -0.1);
  set(p, "knR", 1.42);
  set(p, "ankR", 1.2);
}

// ── Overlays: only some joints are blended in, by weight ──
export const WAVE_JOINTS = ["shL", "elL", "spine", "head"] as const;
export function wavePose(p: Pose, t: number) {
  p.fill(0);
  set(p, "spine", 0.02, 0.05, -0.06);
  set(p, "head", 0, 0, 0.1);
  set(p, "shL", -0.15, 0, 2.45);
  set(p, "elL", 0, 0, 0.5 + Math.sin(t * 9) * 0.42);
}

export const POINT_JOINTS = ["shL", "elL", "spine"] as const;
export function pointPose(p: Pose) {
  p.fill(0);
  set(p, "spine", 0.02, 0.18, -0.04);
  // Euler order is XYZ, so Z raises the arm sideways first and Y then
  // swings the raised arm forward (negative Y = toward the camera).
  set(p, "shL", 0, -0.45, 1.62);
  set(p, "elL", -0.08);
}

// ── EMOTES — fidgets when the visitor sits still, reactions to a click ──
// Each emote lists the joints it drives; `t` is seconds since it started.

export type Emote = "watch" | "stretch" | "look" | "thumbs" | "shrug" | "hop";

const UPPER = ["spine", "neck", "head", "shL", "elL", "shR", "elR"] as const;
const LEGS = ["hipL", "knL", "ankL", "hipR", "knR", "ankR"] as const;

export const EMOTE_JOINTS: Record<Emote, readonly Joint[]> = {
  watch: ["spine", "neck", "head", "shL", "elL"],
  stretch: UPPER,
  look: ["neck", "head", "spine"],
  thumbs: ["spine", "head", "shL", "elL"],
  shrug: UPPER,
  hop: [...UPPER, ...LEGS],
};

/** Which hands come out of the pockets for each emote. */
export const EMOTE_HANDS: Record<Emote, { L: boolean; R: boolean }> = {
  watch: { L: true, R: false },
  stretch: { L: true, R: true },
  look: { L: false, R: false },
  thumbs: { L: true, R: false },
  shrug: { L: true, R: true },
  hop: { L: true, R: true },
};

/** Duration of the hop's crouch → air → land curve, in seconds. */
export const HOP = { crouch: 0.16, air: 0.38, land: 0.16 };

/** Knee bend for the hop: dip before take-off and again on landing. */
function hopCrouch(t: number) {
  const { crouch, air, land } = HOP;
  if (t < crouch) return smooth(t / crouch);
  if (t < crouch + air) return 1 - smooth(Math.min(1, (t - crouch) / 0.1));
  const tl = t - crouch - air;
  if (tl < land) return Math.sin((tl / land) * Math.PI) * 0.8;
  return 0;
}

export function emotePose(p: Pose, e: Emote, t: number) {
  p.fill(0);
  switch (e) {
    case "watch":
      // Left forearm across the chest (shoulder Y swings the bent forearm
      // inwards), head dipped toward the wrist.
      set(p, "spine", 0.06, 0.08, 0);
      set(p, "neck", 0.2, 0.12);
      set(p, "head", 0.3, 0.2, 0.05);
      set(p, "shL", -0.45, -1.0, 0.18);
      set(p, "elL", -1.75);
      break;
    case "stretch": {
      const lean = Math.sin(t * 1.3) * 0.09;
      set(p, "spine", -0.12, 0, lean);
      set(p, "neck", -0.12);
      set(p, "head", -0.15);
      set(p, "shL", -0.1, 0, 2.85);
      set(p, "elL", 0, 0, 0.35);
      set(p, "shR", -0.1, 0, -2.85);
      set(p, "elR", 0, 0, -0.35);
      break;
    }
    case "look": {
      // Glance left, then right, then settle.
      const s = Math.sin(t * 1.5) * Math.min(1, t * 2);
      set(p, "spine", 0, s * 0.12);
      set(p, "neck", 0.02, s * 0.3);
      set(p, "head", -0.05, s * 0.55);
      break;
    }
    case "thumbs":
      set(p, "spine", 0.02, 0.12, -0.03);
      set(p, "head", 0, 0.1, 0.12);
      set(p, "shL", -1.2 + Math.sin(t * 7) * 0.05, -0.25, 0.2);
      set(p, "elL", -1.25);
      break;
    case "shrug": {
      const lift = 0.5 + 0.5 * Math.sin(t * 5);
      set(p, "spine", -0.04, 0, 0);
      set(p, "neck", -0.05);
      set(p, "head", 0.02, 0, 0.22);
      // Elbows tucked by the sides, forearms out and forward, palms up.
      set(p, "shL", 0.28, 0.8, 0.18 + lift * 0.06);
      set(p, "elL", -1.55);
      set(p, "shR", 0.28, -0.8, -0.18 - lift * 0.06);
      set(p, "elR", -1.55);
      break;
    }
    case "hop": {
      const c = hopCrouch(t);
      set(p, "spine", 0.15 * c - 0.05, 0, 0);
      set(p, "neck", -0.1);
      set(p, "head", -0.12);
      set(p, "shL", -0.25, 0, 2.55);
      set(p, "elL", 0, 0, 0.55);
      set(p, "shR", -0.25, 0, -2.55);
      set(p, "elR", 0, 0, -0.55);
      set(p, "hipL", -0.55 * c);
      set(p, "knL", 1.1 * c);
      set(p, "ankL", -0.5 * c);
      set(p, "hipR", -0.55 * c);
      set(p, "knR", 1.1 * c);
      set(p, "ankR", -0.5 * c);
      p[ROOT] = -0.16 * c;
      break;
    }
  }
}

/** Like blendJoints, plus the hips' vertical offset. */
export function blendRoot(out: Pose, b: Pose, t: number) {
  if (t <= 0) return;
  out[ROOT] += (b[ROOT] - out[ROOT]) * t;
}
