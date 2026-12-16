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

  wave: () => void;
  point: () => void;
}

export function createDirector({
  mobile,
  reduced,
}: {
  mobile: boolean;
  reduced: boolean;
}): Director {
  const home = mobile ? HOME_MOBILE : HOME;
  let gesture: gsap.core.Timeline | null = null;
  let lastGestureAt = -Infinity;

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
    reveal: 1.1,
    steps: [],
    trailPos: new THREE.Vector3(),
    trailOn: false,
    warming: true,
    introDone: false,
    reduced,
    mobile,
    home,

    // A gesture only plays from idle, one at a time, with a cooldown, so
    // hover + domain switches can never pile animations on top of each other.
    wave() {
      if (!canGesture(2.5)) return;
      gesture = gsap
        .timeline()
        .to(d, { waveW: 1, duration: 0.35, ease: "power2.out" })
        .to(d, { waveW: 0, duration: 0.45, ease: "power2.inOut" }, "+=1.1");
    },

    point() {
      if (!canGesture(0.6)) return;
      gesture = gsap
        .timeline()
        .to(d, { pointW: 1, lookCardW: 1, duration: 0.35, ease: "power2.out" })
        .to(d, { lookCardW: 0, duration: 0.5, ease: "power2.inOut" }, "+=0.5")
        .to(d, { pointW: 0, duration: 0.45, ease: "power2.inOut" }, "<0.2");
    },
  };

  function canGesture(cooldown: number) {
    if (d.reduced || d.state !== "idle") return false;
    const now = performance.now() / 1000;
    if (now - lastGestureAt < cooldown) return false;
    lastGestureAt = now;
    if (gesture) {
      gesture.kill();
      d.waveW = 0;
      d.pointW = 0;
      d.lookCardW = 0;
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
