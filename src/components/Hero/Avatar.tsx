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
import { FLOOR_Y, holoUniforms, rimUniforms, useDirector, type AvatarState } from "./director";
import { buildHairGeometry, buildHeadGeometry, facePoint } from "./avatarHead";
import {
  airPose,
  blendJoints,
  blendRoot,
  EMOTE_HANDS,
  EMOTE_JOINTS,
  emotePose,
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

// Colours sampled from the reference photos (dark polo, brown trousers,
// black loafers with gum soles), nudged so they still read on a dark page.
const PALETTE = {
  skin: "#c08c6b",
  stubble: "#5b4033",
  lip: "#874a3b",
  hair: "#1b1310",
  eyeWhite: "#e6ddd2",
  iris: "#2b1a12",
  shirt: "#2e2420",
  trousers: "#4d3229",
  belt: "#24160f",
  buckle: "#d4d4dc",
  shoe: "#18181c",
  sole: "#c9a27a",
  logo: "#9a9440",
};

/**
 * MeshLambertMaterial plus (1) a fresnel rim in the active domain colour and
 * (2) the hologram: above holoUniforms.uRevealY the surface becomes cyan
 * scanlines with glowing edges, and a bright band marks the sweep line.
 */
function rimMaterial(
  color: string,
  { vertexColors = false, side = THREE.FrontSide as THREE.Side } = {}
) {
  // Lambert, not Standard: the character is stylised, and the PBR shader
  // takes seconds to compile on integrated GPUs (it stalled the intro).
  const m = new THREE.MeshLambertMaterial({ color, vertexColors, side });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, rimUniforms, holoUniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vHoloY;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvHoloY = (modelMatrix * vec4(transformed, 1.0)).y;"
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform vec3 uRimColor;
        uniform float uRimStrength;
        uniform float uRevealY;
        uniform float uBandOn;
        uniform float uBandWidth;
        uniform vec3 uHoloColor;
        uniform float uHoloBoost;
        uniform float uScan;
        uniform float uTime;
        varying float vHoloY;`
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float facing = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        totalEmissiveRadiance += uRimColor * pow(1.0 - facing, 3.4) * uRimStrength;`
      )
      .replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        if (vHoloY > uRevealY) {
          float fres = pow(1.0 - facing, 1.6);
          float scan = fract(vHoloY * uScan - uTime * 1.2);
          if (scan > 0.55 && fres < 0.5) discard;
          gl_FragColor = vec4(uHoloColor * (0.12 + fres * 1.6) * uHoloBoost, 1.0);
          #ifdef USE_FOG
            gl_FragColor.rgb *= 1.0 - fogFactor * 0.55;
          #endif
        }
        float band = 1.0 - smoothstep(0.0, uBandWidth, abs(vHoloY - uRevealY));
        gl_FragColor.rgb += uHoloColor * band * uBandOn * 1.8 * uHoloBoost;`
      );
  };
  return m;
}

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
      collar: new THREE.TorusGeometry(0.064, 0.018, 8, 24, Math.PI * 1.5),
      placket: new THREE.BoxGeometry(0.012, 0.08, 0.004),
      logo: new THREE.BoxGeometry(0.026, 0.02, 0.004),
      sleeve: new THREE.CylinderGeometry(0.058, 0.056, 0.13, 16),
      upperArm: cap(0.037, 0.2),
      forearm: cap(0.033, 0.19),
      hand: new THREE.SphereGeometry(0.042, 14, 10),
      thigh: cap(0.075, 0.3),
      shin: cap(0.066, 0.32),
      shoe: cap(0.045, 0.17),
      sole: new THREE.BoxGeometry(0.094, 0.022, 0.27),
      neck: new THREE.CylinderGeometry(0.05, 0.056, 0.09, 16),
      head: buildHeadGeometry(PALETTE.skin, PALETTE.stubble, PALETTE.lip),
      hair: buildHairGeometry(),
      ear: new THREE.SphereGeometry(0.022, 14, 10),
      eyeWhite: new THREE.SphereGeometry(0.0165, 16, 12),
      iris: new THREE.SphereGeometry(0.0085, 14, 10),
      brow: new THREE.CapsuleGeometry(0.0052, 0.03, 4, 8),
      hit: new THREE.CapsuleGeometry(0.42, 1.3, 4, 8),
    };
  }, []);

  const mat = useMemo(
    () => ({
      skin: rimMaterial(PALETTE.skin),
      face: rimMaterial("#ffffff", { vertexColors: true }),
      hair: rimMaterial(PALETTE.hair, { side: THREE.DoubleSide }),
      eyeWhite: rimMaterial(PALETTE.eyeWhite),
      iris: rimMaterial(PALETTE.iris),
      shirt: rimMaterial(PALETTE.shirt),
      trousers: rimMaterial(PALETTE.trousers),
      belt: rimMaterial(PALETTE.belt),
      buckle: rimMaterial(PALETTE.buckle),
      shoe: rimMaterial(PALETTE.shoe),
      sole: rimMaterial(PALETTE.sole),
      logo: rimMaterial(PALETTE.logo),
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

  // Where the eyes and brows sit on the sculpted face (head-joint space).
  const face = useMemo(() => {
    const eye = facePoint(0.35, 0.1, -0.03);
    const brow = facePoint(0.36, 0.28, 0.02);
    return { eye, brow };
  }, []);

  // Cursor in canvas NDC, from window events so it keeps tracking while the
  // pointer is over the hero text (which sits on top of the canvas).
  // The canvas rect is re-read at most once a frame, and only after a
  // scroll or resize, so moving the mouse never forces a layout.
  const pointer = useRef({ x: 0, y: 0, cx: 0, cy: 0, active: false, moved: false, rectDirty: true });
  const rect = useRef<DOMRect | null>(null);
  // Don't leave the pointer cursor behind if the stage unmounts mid-hover.
  useEffect(() => () => void (document.body.style.cursor = ""), []);

  useEffect(() => {
    const p = pointer.current;
    const onMove = (e: PointerEvent) => {
      p.cx = e.clientX;
      p.cy = e.clientY;
      p.active = true;
      p.moved = true;
    };
    const dirty = () => {
      p.rectDirty = true;
      p.moved = true;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", dirty, { passive: true });
    window.addEventListener("resize", dirty);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", dirty);
      window.removeEventListener("resize", dirty);
    };
  }, []);
  const readPointer = () => {
    const p = pointer.current;
    if (!p.moved) return;
    p.moved = false;
    if (p.rectDirty || !rect.current) {
      rect.current = gl.domElement.getBoundingClientRect();
      p.rectDirty = false;
    }
    const r = rect.current;
    if (!r.width || !r.height) return;
    p.x = ((p.cx - r.left) / r.width) * 2 - 1;
    p.y = -(((p.cy - r.top) / r.height) * 2 - 1);
  };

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
    bubbleX: NaN,
    bubbleY: NaN,
    blinkAt: 2.5,
  });
  const tmp = useMemo(
    () => ({
      head: new THREE.Vector3(),
      ndc: new THREE.Vector3(),
      cam: new THREE.Vector3(),
      v: new THREE.Vector3(),
    }),
    []
  );

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const a = anim.current;
    readPointer();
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
      case "run": {
        const before = Math.floor((a.phase - Math.PI / 2) / Math.PI);
        a.phase += dt * Math.PI * 2 * RUN_HZ;
        const after = Math.floor((a.phase - Math.PI / 2) / Math.PI);
        if (after !== before && d.steps.length < 8) {
          // A foot plants each half cycle; drop a ripple under it.
          const side = after % 2 === 0 ? 1 : -1;
          const lat = 0.11 * side;
          const fwd = 0.32;
          const cy = Math.cos(d.yaw);
          const sy = Math.sin(d.yaw);
          d.steps.push({ x: d.x + lat * cy + fwd * sy, z: d.z - lat * sy + fwd * cy });
        }
        runPose(target, a.phase);
        break;
      }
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
    const emote = d.emote;
    if (emote && d.emoteW > 0) {
      emotePose(overlay, emote, performance.now() / 1000 - d.emoteStart);
      blendJoints(out, overlay, d.emoteW, EMOTE_JOINTS[emote]);
      if (emote === "hop") blendRoot(out, overlay, d.emoteW);
    }

    // Head: follow the cursor in idle, glance at the active card on point.
    // Emotes that aim the head themselves (watch, look around, stretch)
    // take it over while they play.
    const idle = d.state === "idle";
    const headBusy = emote === "watch" || emote === "look" || emote === "stretch" ? d.emoteW : 0;
    a.lookW += ((idle ? 1 - headBusy : 0) - a.lookW) * Math.min(1, dt * 8);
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
    const hands = emote ? EMOTE_HANDS[emote] : null;
    const eL = hands?.L ? d.emoteW : 0;
    const eR = hands?.R ? d.emoteW : 0;
    const lHand = 1 - a.pocket * (1 - Math.max(d.waveW, d.pointW, eL));
    handL.current?.scale.setScalar(Math.max(0.001, lHand));
    handR.current?.scale.setScalar(Math.max(0.001, 1 - a.pocket * (1 - eR)));

    // Speech bubble: pin it just above the head, in canvas pixels. Only a
    // transform is written, so it never triggers layout.
    const bubble = d.bubbleEl;
    if (bubble && headGroup) {
      headGroup.localToWorld(tmp.v.set(0, 0.3, 0)).project(camera);
      const bx = Math.round((tmp.v.x * 0.5 + 0.5) * state.size.width);
      const by = Math.round((-tmp.v.y * 0.5 + 0.5) * state.size.height);
      if (bx !== a.bubbleX || by !== a.bubbleY) {
        a.bubbleX = bx;
        a.bubbleY = by;
        bubble.style.transform = `translate3d(${bx}px, ${by}px, 0)`;
      }
    }

    // Blink every few seconds
    if (eyes.current) {
      const since = a.t - a.blinkAt;
      if (since > 0.14) a.blinkAt = a.t + 2 + Math.random() * 3.5;
      eyes.current.scale.y = since > 0 && since < 0.14 ? 0.15 : 1;
    }

    // Hologram sweep, in world units so it works at any layout scale.
    holoUniforms.uTime.value = a.t;
    const g0 = place.current;
    if (g0) {
      g0.getWorldPosition(tmp.v);
      const feetY = tmp.v.y;
      g0.getWorldScale(tmp.v);
      const height = tmp.v.y * SCALE * 1.86;
      holoUniforms.uScan.value = 60 / height;
      holoUniforms.uBandWidth.value = 0.035 * height;
      if (d.reveal >= 1.04) {
        holoUniforms.uRevealY.value = 1e4;
        holoUniforms.uBandOn.value = 0;
      } else if (d.reveal <= 0) {
        holoUniforms.uRevealY.value = -1e4;
        holoUniforms.uBandOn.value = 0;
      } else {
        holoUniforms.uRevealY.value = feetY + d.reveal * height;
        holoUniforms.uBandOn.value = 1;
      }
    }

    // Light trail follows the chest while running and leaping.
    d.trailOn = d.state === "run" || d.state === "air";
    const spine = joints.current.spine;
    const stage = place.current?.parent;
    if (spine && stage) {
      spine.localToWorld(d.trailPos.set(0, 0.26, -0.05));
      stage.worldToLocal(d.trailPos);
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
        <mesh geometry={geo.sleeve} material={mat.shirt} position={[0.006 * side, -0.085, 0]} />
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
              <mesh geometry={geo.collar} material={mat.shirt} position={[0, 0.452, 0.002]} rotation={[Math.PI / 2, 0, 2.356]} />
              <mesh geometry={geo.placket} material={mat.belt} position={[0, 0.39, 0.099]} />
              <mesh geometry={geo.logo} material={mat.logo} position={[0.075, 0.34, 0.097]} />
              {arm(1)}
              {arm(-1)}

              <group ref={bind.neck} position={[0, 0.45, 0]}>
                <mesh geometry={geo.neck} material={mat.skin} position={[0, 0.04, 0]} />
                <group ref={bind.head} position={[0, 0.062, 0]}>
                  <mesh geometry={geo.head} material={mat.face} />
                  <mesh geometry={geo.ear} material={mat.skin} position={[0.086, 0.1, -0.006]} scale={[0.42, 1, 0.75]} />
                  <mesh geometry={geo.ear} material={mat.skin} position={[-0.086, 0.1, -0.006]} scale={[0.42, 1, 0.75]} />
                  <group ref={eyes} position={[0, face.eye.y, 0]}>
                    {[1, -1].map((side) => (
                      <group key={side} position={[face.eye.x * side, 0, face.eye.z]} rotation={[0, 0.28 * side, 0]}>
                        <mesh geometry={geo.eyeWhite} material={mat.eyeWhite} scale={[1.15, 0.72, 0.55]} />
                        <mesh geometry={geo.iris} material={mat.iris} position={[0, 0, 0.0065]} scale={[1, 1, 0.5]} />
                      </group>
                    ))}
                  </group>
                  {[1, -1].map((side) => (
                    <mesh
                      key={side}
                      geometry={geo.brow}
                      material={mat.hair}
                      position={[face.brow.x * side, face.brow.y, face.brow.z]}
                      rotation={[0, 0.3 * side, Math.PI / 2 - 0.08 * side]}
                    />
                  ))}
                  <mesh geometry={geo.hair} material={mat.hair} />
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
          onPointerOver={() => {
            document.body.style.cursor = "pointer";
            d.wave();
          }}
          onPointerOut={() => {
            document.body.style.cursor = "";
          }}
          onClick={(e) => {
            e.stopPropagation();
            d.react();
          }}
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
