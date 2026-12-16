"use client";

// ═══════════════════════════════════════════════════════
// AVATAR — a stylised Khizer, built from primitives.
//
// Proportions are in metres (1.8 m tall, slim) and the whole figure is
// scaled by SCALE into carousel units. Joints are nested groups; poses
// from avatarPoses.ts are blended and written to them every frame.
// ═══════════════════════════════════════════════════════

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { FLOOR_Y, rimUniforms, useDirector, type AvatarState } from "./director";
import {
  airPose,
  blendJoints,
  idlePose,
  J,
  JOINTS,
  landPose,
  lerpPose,
  newPose,
  pointPose,
  POINT_JOINTS,
  rootY,
  runPose,
  wavePose,
  WAVE_JOINTS,
  type Joint,
} from "./avatarPoses";

const SCALE = 1.2;
const HIP_HEIGHT = 0.95;
/** Two steps per cycle; matched to the intro's run speed to avoid foot sliding. */
const RUN_HZ = 2.1;
/** How long each base state takes to blend in from the previous one. */
const BLEND: Record<AvatarState, number> = {
  hidden: 0.01,
  run: 0.2,
  air: 0.12,
  land: 0.06,
  idle: 0.5,
};

// Colours sampled from the reference photo (dark polo, brown trousers,
// black loafers with gum soles), nudged so they still read on a dark page.
const PALETTE = {
  skin: "#b9835f",
  skinShade: "#a87252",
  hair: "#1d1512",
  shirt: "#2e2420",
  trousers: "#4d3229",
  belt: "#24160f",
  buckle: "#b9b9c2",
  shoe: "#18181c",
  sole: "#c9a27a",
  logo: "#9a9440",
  eye: "#120c0a",
  lip: "#7f4c3d",
};

/** MeshStandardMaterial plus a fresnel rim in the active domain colour. */
function rimMaterial(
  color: string,
  { roughness = 0.85, metalness = 0, flat = false, opacity = 1 } = {}
) {
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading: flat,
    transparent: opacity < 1,
    opacity,
  });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = rimUniforms.uRimColor;
    shader.uniforms.uRimStrength = rimUniforms.uRimStrength;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform vec3 uRimColor;\nuniform float uRimStrength;"
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float rimF = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.4);
        totalEmissiveRadiance += uRimColor * rimF * uRimStrength;`
      );
  };
  return m;
}

// Hair: overlapping low-poly clumps give wavy, voluminous medium-length hair
// with a loose middle part. [position, scale, rotation] relative to head pivot.
type Clump = [[number, number, number], [number, number, number], [number, number, number]?];
const HAIR_CLUMPS: Clump[] = [
  // crown: one broad smooth mass, a few soft waves on top of it
  [[0, 0.2, -0.012], [0.113, 0.062, 0.116]],
  [[0.035, 0.238, -0.045], [0.055, 0.03, 0.055]],
  [[-0.04, 0.232, -0.02], [0.05, 0.03, 0.055]],
  [[0.0, 0.226, 0.03], [0.06, 0.03, 0.05]],
  // loose middle part (just off centre) with curtains sweeping outward
  [[0.05, 0.192, 0.074], [0.062, 0.038, 0.05], [0.45, 0, -0.55]],
  [[-0.042, 0.194, 0.076], [0.058, 0.038, 0.05], [0.45, 0, 0.55]],
  // curtains falling past the temples to brow level
  [[0.09, 0.148, 0.066], [0.034, 0.064, 0.042], [0.25, 0, -0.18]],
  [[-0.088, 0.15, 0.068], [0.034, 0.062, 0.042], [0.25, 0, 0.18]],
  // side volume over the ears
  [[0.112, 0.105, 0.0], [0.042, 0.085, 0.082]],
  [[-0.112, 0.105, 0.0], [0.042, 0.085, 0.082]],
  // wavy ends at ear/jaw level, flicking out
  [[0.108, 0.035, -0.022], [0.036, 0.05, 0.062], [0, 0, 0.35]],
  [[-0.108, 0.035, -0.022], [0.036, 0.05, 0.062], [0, 0, -0.35]],
  // back and nape
  [[0, 0.115, -0.096], [0.112, 0.1, 0.062]],
  [[0.07, 0.05, -0.078], [0.05, 0.06, 0.05]],
  [[-0.07, 0.05, -0.078], [0.05, 0.06, 0.05]],
  [[0, 0.03, -0.086], [0.085, 0.05, 0.046]],
];

export default function Avatar() {
  const d = useDirector();
  const { camera, gl } = useThree();

  const place = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const joints = useRef<Partial<Record<Joint, THREE.Group>>>({});
  const handL = useRef<THREE.Group>(null);
  const handR = useRef<THREE.Group>(null);
  const eyes = useRef<THREE.Group>(null);

  // Joint binders are stable so React never re-attaches refs.
  const bind = useMemo(
    () =>
      Object.fromEntries(
        JOINTS.map((j) => [j, (g: THREE.Group | null) => void (g && (joints.current[j] = g))])
      ) as Record<Joint, (g: THREE.Group | null) => void>,
    []
  );

  const geo = useMemo(() => {
    const cap = (r: number, len: number) => new THREE.CapsuleGeometry(r, len, 6, 14);
    return {
      pelvis: cap(0.12, 0.06),
      belt: new THREE.CylinderGeometry(0.128, 0.128, 0.035, 24),
      buckle: new THREE.BoxGeometry(0.036, 0.026, 0.008),
      torso: cap(0.14, 0.24),
      shoulder: new THREE.SphereGeometry(0.058, 18, 12),
      collar: new THREE.TorusGeometry(0.058, 0.016, 8, 20, Math.PI * 1.55),
      placket: new THREE.BoxGeometry(0.012, 0.08, 0.004),
      logo: new THREE.BoxGeometry(0.026, 0.02, 0.004),
      sleeve: new THREE.CylinderGeometry(0.06, 0.055, 0.16, 16),
      upperArm: cap(0.037, 0.2),
      forearm: cap(0.033, 0.19),
      hand: new THREE.SphereGeometry(0.042, 14, 10),
      thigh: cap(0.075, 0.3),
      shin: cap(0.066, 0.32),
      shoe: cap(0.045, 0.17),
      sole: new THREE.BoxGeometry(0.094, 0.022, 0.27),
      neck: new THREE.CylinderGeometry(0.045, 0.05, 0.1, 14),
      head: new THREE.SphereGeometry(0.105, 28, 20),
      jaw: new THREE.SphereGeometry(0.08, 20, 14),
      ear: new THREE.SphereGeometry(0.024, 12, 8),
      eye: new THREE.SphereGeometry(0.011, 10, 8),
      brow: new THREE.BoxGeometry(0.042, 0.009, 0.012),
      nose: new THREE.SphereGeometry(0.016, 12, 8),
      mouth: new THREE.BoxGeometry(0.034, 0.0045, 0.006),
      stache: new THREE.BoxGeometry(0.046, 0.01, 0.006),
      hairCap: new THREE.SphereGeometry(0.118, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      clump: new THREE.IcosahedronGeometry(1, 3),
      hit: new THREE.CapsuleGeometry(0.42, 1.3, 4, 8),
    };
  }, []);

  const mat = useMemo(
    () => ({
      skin: rimMaterial(PALETTE.skin, { roughness: 0.7 }),
      skinShade: rimMaterial(PALETTE.skinShade, { roughness: 0.7 }),
      hair: rimMaterial(PALETTE.hair, { roughness: 0.55 }),
      stubble: rimMaterial(PALETTE.hair, { opacity: 0.45 }),
      shirt: rimMaterial(PALETTE.shirt),
      trousers: rimMaterial(PALETTE.trousers),
      belt: rimMaterial(PALETTE.belt, { roughness: 0.5 }),
      buckle: rimMaterial(PALETTE.buckle, { roughness: 0.3, metalness: 0.8 }),
      shoe: rimMaterial(PALETTE.shoe, { roughness: 0.95 }),
      sole: rimMaterial(PALETTE.sole),
      logo: rimMaterial(PALETTE.logo, { roughness: 0.5 }),
      eye: new THREE.MeshBasicMaterial({ color: PALETTE.eye }),
      lip: new THREE.MeshBasicMaterial({ color: PALETTE.lip }),
      hit: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
      shadow: new THREE.MeshBasicMaterial({
        map: makeShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.6,
      }),
    }),
    []
  );

  useEffect(
    () => () => {
      Object.values(geo).forEach((g) => g.dispose());
      Object.values(mat).forEach((m) => {
        (m as THREE.MeshBasicMaterial).map?.dispose();
        m.dispose();
      });
    },
    [geo, mat]
  );

  // Cursor in canvas NDC, from window events so it keeps tracking while the
  // pointer is over the hero text (which sits on top of the canvas).
  const pointer = useRef({ x: 0, y: 0, active: false });
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const r = gl.domElement.getBoundingClientRect();
      pointer.current.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.current.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
      pointer.current.active = true;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [gl]);

  // Per-frame animation state
  const buf = useMemo(
    () => ({ from: newPose(), target: newPose(), out: newPose(), overlay: newPose() }),
    []
  );
  const anim = useRef({
    state: d.state as AvatarState,
    blendT: 1,
    blendDur: 0.3,
    phase: 0,
    t: 0,
    yaw: 0,
    pitch: 0,
    lookW: 0,
    pocket: 0,
    blinkAt: 2.5,
  });
  const tmp = useMemo(
    () => ({ head: new THREE.Vector3(), ndc: new THREE.Vector3(), cam: new THREE.Vector3() }),
    []
  );

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const a = anim.current;
    const { from, target, out, overlay } = buf;
    a.t += dt;

    // Crossfade from whatever is on screen right now into the new state.
    if (d.state !== a.state) {
      from.set(out);
      a.state = d.state;
      a.blendT = 0;
      a.blendDur = BLEND[d.state];
    }

    switch (d.state) {
      case "run":
        a.phase += dt * Math.PI * 2 * RUN_HZ;
        runPose(target, a.phase);
        break;
      case "air":
        airPose(target, d.jumpT);
        break;
      case "land":
        landPose(target);
        break;
      default:
        idlePose(target, a.t, d.reduced);
    }
    a.blendT = Math.min(1, a.blendT + dt / a.blendDur);
    const e = a.blendT * a.blendT * (3 - 2 * a.blendT);
    lerpPose(out, from, target, e);

    // Gesture overlays (left arm = screen-right, towards the carousel)
    if (d.waveW > 0) {
      wavePose(overlay, a.t);
      blendJoints(out, overlay, d.waveW, WAVE_JOINTS);
    }
    if (d.pointW > 0) {
      pointPose(overlay);
      blendJoints(out, overlay, d.pointW, POINT_JOINTS);
    }

    // Head: follow the cursor in idle, glance at the active card on point.
    const idle = d.state === "idle";
    a.lookW += ((idle ? 1 : 0) - a.lookW) * Math.min(1, dt * 4);
    const headGroup = joints.current.head;
    if (headGroup && place.current) {
      headGroup.getWorldPosition(tmp.head);
      tmp.ndc.copy(tmp.head).project(camera);
      camera.getWorldPosition(tmp.cam);
      // Head and camera are both in world space; yaw toward the camera, then
      // offset by where the cursor is relative to the head on screen.
      const toCam = Math.atan2(tmp.cam.x - tmp.head.x, tmp.cam.z - tmp.head.z);
      const p = pointer.current;
      const px = p.active ? p.x - tmp.ndc.x : 0;
      const py = p.active ? p.y - tmp.ndc.y : 0;
      let yawT = toCam + px * 0.9 - d.yaw;
      // The active card is always front-centre of the carousel.
      const toCard = Math.atan2(0 - d.x, 3 - d.z) - d.yaw;
      yawT += (toCard - yawT) * d.lookCardW;
      yawT = THREE.MathUtils.clamp(yawT, -1.0, 1.0);
      const pitchT = THREE.MathUtils.clamp(-py * 0.45, -0.35, 0.4) * (1 - d.lookCardW);
      const k = Math.min(1, dt * 6);
      a.yaw += (yawT - a.yaw) * k;
      a.pitch += (pitchT - a.pitch) * k;
      const w = d.reduced ? a.lookW * 0.5 : a.lookW;
      out[J.neck * 3 + 1] += a.yaw * 0.35 * w;
      out[J.head * 3 + 1] += a.yaw * 0.65 * w;
      out[J.neck * 3] += a.pitch * 0.3 * w;
      out[J.head * 3] += a.pitch * 0.7 * w;
    }

    // Write the pose to the joints
    for (const j of JOINTS) {
      const g = joints.current[j];
      if (!g) continue;
      const i = J[j] * 3;
      g.rotation.set(out[i], out[i + 1], out[i + 2]);
    }
    const hips = joints.current.hips;
    if (hips) hips.position.y = HIP_HEIGHT + rootY(out);

    // Hands disappear into the pockets in idle, return for gestures.
    a.pocket += ((idle && a.blendT > 0.6 ? 1 : 0) - a.pocket) * Math.min(1, dt * 10);
    const lHand = 1 - a.pocket * (1 - Math.max(d.waveW, d.pointW));
    handL.current?.scale.setScalar(Math.max(0.001, lHand));
    handR.current?.scale.setScalar(Math.max(0.001, 1 - a.pocket));

    // Blink every few seconds
    if (eyes.current) {
      const since = a.t - a.blinkAt;
      if (since > 0.14) a.blinkAt = a.t + 2 + Math.random() * 3.5;
      eyes.current.scale.y = since > 0 && since < 0.14 ? 0.15 : 1;
    }

    // Placement + soft blob shadow on the floor
    const g = place.current;
    if (g) {
      g.visible = d.state !== "hidden";
      g.position.set(d.x, FLOOR_Y + d.y, d.z);
      g.rotation.y = d.yaw;
    }
    const s = shadow.current;
    if (s) {
      s.visible = d.state !== "hidden";
      s.position.set(d.x, FLOOR_Y + 0.004, d.z);
      const lift = Math.min(1, d.y / 1.2);
      s.scale.setScalar(1 - lift * 0.35);
      (s.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - lift * 0.7);
    }
  });

  const arm = (side: 1 | -1) => {
    const L = side === 1;
    return (
      <group ref={bind[L ? "shL" : "shR"]} position={[0.18 * side, 0.405, 0]}>
        <mesh geometry={geo.sleeve} material={mat.shirt} position={[0.008 * side, -0.06, 0]} />
        <mesh geometry={geo.upperArm} material={mat.skin} position={[0, -0.15, 0]} />
        <group ref={bind[L ? "elL" : "elR"]} position={[0, -0.28, 0]}>
          <mesh geometry={geo.forearm} material={mat.skin} position={[0, -0.12, 0]} />
          <group ref={L ? handL : handR} position={[0, -0.25, 0]}>
            <mesh
              geometry={geo.hand}
              material={mat.skin}
              position={[0, -0.035, 0]}
              scale={[0.72, 1.15, 0.5]}
            />
          </group>
        </group>
      </group>
    );
  };

  const leg = (side: 1 | -1) => {
    const L = side === 1;
    return (
      <group ref={bind[L ? "hipL" : "hipR"]} position={[0.088 * side, -0.05, 0]}>
        <mesh geometry={geo.thigh} material={mat.trousers} position={[0, -0.2, 0]} />
        <group ref={bind[L ? "knL" : "knR"]} position={[0, -0.43, 0]}>
          <mesh geometry={geo.shin} material={mat.trousers} position={[0, -0.2, 0]} />
          <group ref={bind[L ? "ankL" : "ankR"]} position={[0, -0.43, 0]}>
            <mesh
              geometry={geo.shoe}
              material={mat.shoe}
              position={[0, 0.004, 0.045]}
              rotation={[Math.PI / 2, 0, 0]}
              scale={[1.05, 1, 0.85]}
            />
            <mesh geometry={geo.sole} material={mat.sole} position={[0, -0.03, 0.045]} />
          </group>
        </group>
      </group>
    );
  };

  return (
    <>
      <group ref={place} visible={false}>
        <group scale={SCALE}>
          <group ref={bind.hips} position={[0, HIP_HEIGHT, 0]}>
            <mesh geometry={geo.pelvis} material={mat.trousers} position={[0, -0.03, 0]} scale={[1.2, 1, 0.85]} />
            <mesh geometry={geo.belt} material={mat.belt} position={[0, 0.055, 0]} scale={[1.13, 1, 0.8]} />
            <mesh geometry={geo.buckle} material={mat.buckle} position={[0, 0.055, 0.104]} />
            {leg(1)}
            {leg(-1)}

            <group ref={bind.spine} position={[0, 0.04, 0]}>
              <mesh geometry={geo.torso} material={mat.shirt} position={[0, 0.22, 0]} scale={[1.28, 1, 0.74]} />
              <mesh geometry={geo.shoulder} material={mat.shirt} position={[0.152, 0.392, 0]} scale={[1, 0.85, 1]} />
              <mesh geometry={geo.shoulder} material={mat.shirt} position={[-0.152, 0.392, 0]} scale={[1, 0.85, 1]} />
              <mesh geometry={geo.collar} material={mat.shirt} position={[0, 0.455, 0.004]} rotation={[Math.PI / 2, 0, 2.278]} />
              <mesh geometry={geo.placket} material={mat.belt} position={[0, 0.39, 0.099]} />
              <mesh geometry={geo.logo} material={mat.logo} position={[0.075, 0.34, 0.097]} />
              {arm(1)}
              {arm(-1)}

              <group ref={bind.neck} position={[0, 0.45, 0]}>
                <mesh geometry={geo.neck} material={mat.skin} position={[0, 0.045, 0]} />
                <group ref={bind.head} position={[0, 0.08, 0]}>
                  <mesh geometry={geo.head} material={mat.skin} position={[0, 0.11, 0]} scale={[0.95, 1.12, 1.02]} />
                  <mesh geometry={geo.jaw} material={mat.skin} position={[0, 0.04, 0.02]} scale={[0.95, 0.8, 0.95]} />
                  <mesh geometry={geo.ear} material={mat.skin} position={[0.1, 0.1, -0.005]} scale={[0.45, 1, 0.75]} />
                  <mesh geometry={geo.ear} material={mat.skin} position={[-0.1, 0.1, -0.005]} scale={[0.45, 1, 0.75]} />
                  <group ref={eyes} position={[0, 0.12, 0.096]}>
                    <mesh geometry={geo.eye} material={mat.eye} position={[0.036, 0, 0]} scale={[1, 1.15, 0.6]} />
                    <mesh geometry={geo.eye} material={mat.eye} position={[-0.036, 0, 0]} scale={[1, 1.15, 0.6]} />
                  </group>
                  <mesh geometry={geo.brow} material={mat.hair} position={[0.038, 0.148, 0.097]} rotation={[0, 0, -0.06]} />
                  <mesh geometry={geo.brow} material={mat.hair} position={[-0.038, 0.148, 0.097]} rotation={[0, 0, 0.06]} />
                  <mesh geometry={geo.nose} material={mat.skinShade} position={[0, 0.095, 0.108]} scale={[0.85, 1.25, 1]} />
                  <mesh geometry={geo.stache} material={mat.stubble} position={[0, 0.066, 0.103]} />
                  <mesh geometry={geo.mouth} material={mat.lip} position={[0, 0.052, 0.1]} />
                  <mesh geometry={geo.hairCap} material={mat.hair} position={[0, 0.115, -0.006]} rotation={[-0.7, 0, 0]} scale={[1, 1, 1.06]} />
                  {HAIR_CLUMPS.map(([p, s, r], i) => (
                    <mesh key={i} geometry={geo.clump} material={mat.hair} position={p} scale={s} rotation={r ?? [0, 0, 0]} />
                  ))}
                </group>
              </group>
            </group>
          </group>
        </group>

        {/* Invisible hover target */}
        <mesh
          geometry={geo.hit}
          material={mat.hit}
          position={[0, 1.08, 0]}
          onPointerOver={() => d.wave()}
        />
      </group>

      <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]} visible={false} material={mat.shadow}>
        <planeGeometry args={[1.3, 1.3]} />
      </mesh>
    </>
  );
}

function makeShadowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(0,0,0,0.85)");
  g.addColorStop(0.5, "rgba(0,0,0,0.35)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
