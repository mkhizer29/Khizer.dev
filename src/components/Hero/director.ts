// ═══════════════════════════════════════════════════════
// DIRECTOR — shared, mutable state for the hero "film".
//
// GSAP tweens these plain fields; components read them every frame in
// useFrame. Nothing here triggers React renders, which keeps the intro
// smooth. All positions are in carousel-local units (the group that the
// carousel, floor and avatar share), so the layout scale applies to all.
// ═══════════════════════════════════════════════════════

import { createContext, useContext } from "react";
import gsap from "gsap";
import * as THREE from "three";
import { HOP, type Emote } from "./avatarPoses";

export type AvatarState = "hidden" | "run" | "air" | "land" | "idle";

/** Where the avatar stands once the intro is over (carousel-local). */
export const HOME = { x: -2.4, z: 1.9, yaw: 0.35 };
/** Mobile: closer in, so it stays on screen in the narrow canvas. */
export const HOME_MOBILE = { x: -1.55, z: 3.3, yaw: 0.3 };
/** Height of the floor the cards and avatar stand on (carousel-local). */
export const FLOOR_Y = -1.6;

export interface Director {
  // Avatar placement
  x: number;
  y: number; // height above the floor (jump arc)
  z: number;
  yaw: number;
  state: AvatarState;
  jumpT: number; // 0..1 progress through the leap, drives the air pose

  // World reactions
  riseT: number; // 0..1 cards growing out of the floor
  shake: number; // camera shake, decays every frame
  shock: number; // landing shockwave progress, < 0 = inactive
  shockX: number;
  shockZ: number;

  // Upper-body overlays, 0..1
  waveW: number;
  pointW: number;
  /** Extra head yaw toward the active card while pointing. */
  lookCardW: number;

  /** Hologram → solid sweep: 0 = all hologram, ≥ 1 = fully solid. */
  reveal: number;
  /** Footfalls waiting to spawn a floor ripple (carousel-local x/z). */
  steps: { x: number; z: number }[];
  /** World-space chest position, written by the avatar, read by the trail. */
  trailPos: THREE.Vector3;
  trailOn: boolean;

  /** True until the scene has compiled its shaders and frames run smoothly. */
  warming: boolean;
  introDone: boolean;
  reduced: boolean;
  mobile: boolean;
  home: { x: number; z: number; yaw: number };

  /** Full-body emote overlay (fidgets and click reactions). */
  emote: Emote | null;
  emoteW: number;
  /** performance.now()/1000 when the current emote started. */
  emoteStart: number;

  /** The line in the speech bubble, or null when it is hidden. */
  speech: SpeechLine | null;
  /** The bubble's positioning element; the avatar moves it every frame. */
  bubbleEl: HTMLElement | null;

  wave: (opts?: { interrupt?: boolean }) => boolean;
  point: () => boolean;
  doEmote: (e: Emote, opts?: { interrupt?: boolean; cooldown?: number; hold?: number }) => boolean;
  /** Click reaction: a random emote with a line, never the same twice in a row. */
  react: () => void;
  say: (text: string, seconds?: number) => void;
  subscribeSpeech: (fn: (s: SpeechLine | null) => void) => () => void;
  /** True while any gesture or emote is playing. */
  busy: () => boolean;
}

export interface SpeechLine {
  text: string;
  id: number;
}

const REACTIONS: { emote: Emote; line: string }[] = [
  { emote: "thumbs", line: "Glad you're here 👍" },
  { emote: "hop", line: "Let's build something cool!" },
  { emote: "shrug", line: "¯\\_(ツ)_/¯" },
];

export function createDirector({
  mobile,
  reduced,
}: {
  mobile: boolean;
  reduced: boolean;
}): Director {
  const home = mobile ? HOME_MOBILE : HOME;
  let gesture: gsap.core.Timeline | null = null;
  const lastAt: Record<string, number> = {};
  let lastReaction = -1;
  let speechId = 0;
  let speechTimer: ReturnType<typeof setTimeout> | undefined;
  const speechListeners = new Set<(s: SpeechLine | null) => void>();
  const emitSpeech = () => speechListeners.forEach((fn) => fn(d.speech));

  const d: Director = {
    x: home.x,
    y: 0,
    z: home.z,
    yaw: home.yaw,
    state: "hidden",
    jumpT: 0,
    riseT: 0,
    shake: 0,
    shock: -1,
    shockX: home.x,
    shockZ: home.z,
    waveW: 0,
    pointW: 0,
    lookCardW: 0,
    emote: null,
    emoteW: 0,
    emoteStart: 0,
    speech: null,
    bubbleEl: null,
    reveal: 1.1,
    steps: [],
    trailPos: new THREE.Vector3(),
    trailOn: false,
    warming: true,
    introDone: false,
    reduced,
    mobile,
    home,

    // Gestures only play from idle, one at a time, each kind with its own
    // cooldown. A gesture that doesn't `interrupt` waits for a quiet moment,
    // so hovering can never cut off a reaction the visitor asked for.
    wave({ interrupt = false } = {}) {
      if (!begin("wave", 2.5, interrupt)) return false;
      gesture = gsap
        .timeline()
        .to(d, { waveW: 1, duration: 0.35, ease: "power2.out" })
        .to(d, { waveW: 0, duration: 0.45, ease: "power2.inOut" }, "+=1.1");
      return true;
    },

    point() {
      if (!begin("point", 0.6, true)) return false;
      gesture = gsap
        .timeline()
        .to(d, { pointW: 1, lookCardW: 1, duration: 0.35, ease: "power2.out" })
        .to(d, { lookCardW: 0, duration: 0.5, ease: "power2.inOut" }, "+=0.5")
        .to(d, { pointW: 0, duration: 0.45, ease: "power2.inOut" }, "<0.2");
      return true;
    },

    doEmote(e, { interrupt = false, cooldown = 0.9, hold = 1.6 } = {}) {
      if (!begin("emote", cooldown, interrupt)) return false;
      d.emote = e;
      d.emoteStart = performance.now() / 1000;
      const tl = gsap.timeline({ onComplete: () => void (d.emote = null) });
      if (e === "hop") {
        const up = HOP.air / 2;
        tl.to(d, { emoteW: 1, duration: 0.12, ease: "power2.out" })
          .to(d, { y: 0.34, duration: up, ease: "power2.out" }, HOP.crouch)
          .to(d, { y: 0, duration: up, ease: "power2.in" })
          .call(() => {
            // A little ripple under each foot on landing.
            const c = Math.cos(d.yaw);
            const s = Math.sin(d.yaw);
            d.steps.push({ x: d.x + 0.11 * c, z: d.z - 0.11 * s });
            d.steps.push({ x: d.x - 0.11 * c, z: d.z + 0.11 * s });
          })
          .to(d, { emoteW: 0, duration: 0.4, ease: "power2.inOut" }, `+=${HOP.land + 0.35}`);
      } else {
        tl.to(d, { emoteW: 1, duration: 0.35, ease: "power2.out" }).to(
          d,
          { emoteW: 0, duration: 0.45, ease: "power2.inOut" },
          `+=${hold}`
        );
      }
      gesture = tl;
      return true;
    },

    react() {
      let i = Math.floor(Math.random() * REACTIONS.length);
      if (i === lastReaction) i = (i + 1) % REACTIONS.length;
      const r = REACTIONS[i];
      if (d.doEmote(r.emote, { interrupt: true, cooldown: 0.9, hold: 1.4 }) || d.reduced) {
        lastReaction = i;
        d.say(r.line, 2.4);
      }
    },

    say(text, seconds = 3) {
      d.speech = { text, id: ++speechId };
      emitSpeech();
      clearTimeout(speechTimer);
      speechTimer = setTimeout(() => {
        d.speech = null;
        emitSpeech();
      }, seconds * 1000);
    },

    subscribeSpeech(fn) {
      speechListeners.add(fn);
      return () => void speechListeners.delete(fn);
    },

    busy() {
      return !!gesture?.isActive();
    },
  };

  function begin(kind: string, cooldown: number, interrupt: boolean) {
    if (d.reduced || d.state !== "idle") return false;
    if (!interrupt && d.busy()) return false;
    const now = performance.now() / 1000;
    if (now - (lastAt[kind] ?? -Infinity) < cooldown) return false;
    lastAt[kind] = now;
    if (gesture) {
      gesture.kill();
      d.waveW = 0;
      d.pointW = 0;
      d.lookCardW = 0;
      d.emoteW = 0;
      d.emote = null;
      d.y = 0;
    }
    return true;
  }

  return d;
}

/** Shared rim-light colour for the avatar; follows the active domain. */
export const rimUniforms = {
  uRimColor: { value: new THREE.Color("#e8a838") },
  uRimStrength: { value: 0.3 },
};

/**
 * Shared hologram uniforms for every avatar material. Above uRevealY (world
 * height) the avatar renders as a scanline hologram; a bright band marks the
 * line while it sweeps up the body.
 */
export const holoUniforms = {
  uRevealY: { value: 1e4 },
  uBandOn: { value: 0 },
  uBandWidth: { value: 0.05 },
  uHoloColor: { value: new THREE.Color("#7fe9ff") },
  uHoloBoost: { value: 1 },
  uScan: { value: 40 },
  uTime: { value: 0 },
};

export const DirectorContext = createContext<Director | null>(null);

export function useDirector(): Director {
  const d = useContext(DirectorContext);
  if (!d) throw new Error("useDirector must be used inside <DirectorContext>");
  return d;
}
