"use client";

// ═══════════════════════════════════════════════════════
// HERO STAGE — one canvas behind the whole hero (desktop) or under the
// text (mobile). Holds the camera, lights, floor, carousel and avatar, and
// runs the intro: the avatar sprints out of the dark, leaps, lands, and the
// landing brings the carousel up out of the floor.
// ═══════════════════════════════════════════════════════

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import gsap from "gsap";
import * as THREE from "three";
import Avatar from "./Avatar";
import { CarouselRig } from "./TriangleCarousel";
import { domains, type Domain } from "./domainData";
import {
  createDirector,
  DirectorContext,
  FLOOR_Y,
  rimUniforms,
  useDirector,
  type AvatarState,
  type Director,
  type SpeechLine,
} from "./director";
import type { Emote } from "./avatarPoses";

const CAMERA_Z = 8;
const FOV = 42;
/** World width the carousel was designed for (a 600px square canvas). */
const REF_WIDTH = 2 * CAMERA_Z * Math.tan(THREE.MathUtils.degToRad(FOV / 2));

type IntroMode = "full" | "short" | "none";

// ═══════════════════════════════════════════════════════
// ERROR BOUNDARY
// ═══════════════════════════════════════════════════════

/** If the 3D scene throws, hand over to the static card (see HeroSection). */
class CanvasErrorBoundary extends React.Component<
  { children: React.ReactNode; onError: () => void },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: unknown) {
    console.warn("3D hero failed, showing the static version instead:", error);
    this.props.onError();
  }
  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

/**
 * The GPU can drop the WebGL context (driver reset, too many tabs, the
 * laptop switching GPUs). Three.js restores it by itself when it can; if it
 * hasn't come back within a few seconds, give up and show the static card.
 */
function ContextLossGuard({ onFail }: { onFail: () => void }) {
  const { gl } = useThree();
  useEffect(() => {
    const canvas = gl.domElement;
    let timer = 0;
    const lost = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(onFail, 3000);
    };
    const restored = () => window.clearTimeout(timer);
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    return () => {
      window.clearTimeout(timer);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
    };
  }, [gl, onFail]);
  return null;
}

// ═══════════════════════════════════════════════════════
// CAMERA RIG — mouse parallax + landing shake
// ═══════════════════════════════════════════════════════

function CameraRig() {
  const { camera } = useThree();
  const d = useDirector();
  const mouse = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      mouse.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
      mouse.current.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  useFrame((_, delta) => {
    if (d.reduced) {
      camera.lookAt(0, 0, 0);
      return;
    }
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, mouse.current.x * 0.4, delta * 2);
    camera.position.y = THREE.MathUtils.lerp(
      camera.position.y,
      0.3 + mouse.current.y * 0.2,
      delta * 2
    );
    camera.lookAt(0, 0, 0);

    if (d.shake > 0.001) {
      const a = d.shake * 0.06;
      camera.position.x += (Math.random() - 0.5) * a;
      camera.position.y += (Math.random() - 0.5) * a;
      d.shake *= Math.exp(-delta * 9);
    }
  });

  return null;
}

// ═══════════════════════════════════════════════════════
// AMBIENT PARTICLES
// ═══════════════════════════════════════════════════════

function AmbientParticles() {
  const pointsRef = useRef<THREE.Points>(null);
  const count = 90;

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 24;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 10;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 14;
    }
    geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
    return geo;
  }, [count]);

  const d = useDirector();
  useFrame((state) => {
    if (!pointsRef.current || d.reduced) return;
    pointsRef.current.rotation.y = state.clock.elapsedTime * 0.015;
  });

  return (
    <points ref={pointsRef} geometry={geometry}>
      <pointsMaterial size={0.015} color="#ffffff" transparent opacity={0.2} sizeAttenuation />
    </points>
  );
}

// ═══════════════════════════════════════════════════════
// LIGHTS — warm key from the front-left, domain-coloured rim from behind
// ═══════════════════════════════════════════════════════

function Lights({ activeIndex }: { activeIndex: number }) {
  const rim = useRef<THREE.DirectionalLight>(null);
  const target = useMemo(() => new THREE.Color(), []);

  useFrame((_, delta) => {
    target.set(domains[activeIndex].color);
    const k = Math.min(1, delta * 3);
    rimUniforms.uRimColor.value.lerp(target, k);
    rim.current?.color.lerp(target, k);
  });

  return (
    <>
      <ambientLight intensity={0.35} />
      <hemisphereLight args={["#c7d2ff", "#20150f", 0.6]} />
      <directionalLight position={[-4, 6, 7]} intensity={1.8} color="#fff1e4" />
      <directionalLight ref={rim} position={[3, 3, -6]} intensity={1.6} />
    </>
  );
}

// ═══════════════════════════════════════════════════════
// FLOOR — faint engineering grid that fades out around the carousel
// ═══════════════════════════════════════════════════════

function Floor() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uColor: { value: new THREE.Color("#4a6274") },
          uOpacity: { value: 0.5 },
          uRadius: { value: 9.5 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vP;
          void main() {
            vP = position.xy;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          uniform float uOpacity;
          uniform float uRadius;
          varying vec2 vP;
          float gridLine(vec2 p, float size, float width) {
            vec2 c = p / size;
            vec2 g = abs(fract(c - 0.5) - 0.5) / fwidth(c);
            return 1.0 - min(min(g.x, g.y) / width, 1.0);
          }
          void main() {
            float fine = gridLine(vP, 0.5, 1.0) * 0.3;
            float major = gridLine(vP, 2.5, 1.2) * 0.75;
            float fade = 1.0 - smoothstep(uRadius * 0.2, uRadius, length(vP));
            gl_FragColor = vec4(uColor, max(fine, major) * fade * uOpacity);
          }`,
      }),
    []
  );
  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR_Y - 0.002, 0]} material={material}>
      <planeGeometry args={[34, 34]} />
    </mesh>
  );
}

// ═══════════════════════════════════════════════════════
// SHOCKWAVE — ring that races out across the floor on landing
// ═══════════════════════════════════════════════════════

function Shockwave() {
  const d = useDirector();
  const ring = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.Mesh>(null);

  useFrame(() => {
    const p = d.shock;
    const on = p >= 0 && p < 1;
    for (const m of [ring.current, glow.current]) {
      if (!m) continue;
      m.visible = on;
      m.position.set(d.shockX, FLOOR_Y + 0.01, d.shockZ);
    }
    if (!on) return;
    ring.current!.scale.setScalar(0.3 + p * 6);
    (ring.current!.material as THREE.MeshBasicMaterial).opacity = Math.pow(1 - p, 2) * 0.8;
    glow.current!.scale.setScalar(0.6 + p * 2.2);
    (glow.current!.material as THREE.MeshBasicMaterial).opacity = Math.pow(1 - p, 4) * 0.5;
  });

  return (
    <>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.9, 1, 72]} />
        <meshBasicMaterial
          color="#7fe9ff"
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
          fog={false}
        />
      </mesh>
      <mesh ref={glow} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <circleGeometry args={[1, 48]} />
        <meshBasicMaterial
          color="#7fe9ff"
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
          fog={false}
        />
      </mesh>
    </>
  );
}

// ═══════════════════════════════════════════════════════
// FOOTSTEP RIPPLES — a small ring pops out under each planted foot
// ═══════════════════════════════════════════════════════

const RIPPLE_COUNT = 8;
const RIPPLE_LIFE = 0.75;

function FootstepRipples() {
  const d = useDirector();
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const born = useRef<number[]>(new Array(RIPPLE_COUNT).fill(-10));
  const next = useRef(0);
  const clock = useRef(0);

  useFrame((_, dt) => {
    clock.current += dt;
    const t = clock.current;
    while (d.steps.length) {
      const s = d.steps.shift()!;
      const i = next.current;
      next.current = (i + 1) % RIPPLE_COUNT;
      born.current[i] = t;
      meshes.current[i]?.position.set(s.x, FLOOR_Y + 0.006, s.z);
    }
    for (let i = 0; i < RIPPLE_COUNT; i++) {
      const m = meshes.current[i];
      if (!m) continue;
      const age = (t - born.current[i]) / RIPPLE_LIFE;
      m.visible = age >= 0 && age < 1;
      if (!m.visible) continue;
      const e = 1 - Math.pow(1 - age, 3);
      m.scale.setScalar(0.08 + e * 0.55);
      (m.material as THREE.MeshBasicMaterial).opacity = (1 - age) * (1 - age) * 0.7;
    }
  });

  return (
    <>
      {Array.from({ length: RIPPLE_COUNT }, (_, i) => (
        <mesh
          key={i}
          ref={(m) => void (meshes.current[i] = m)}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
        >
          <ringGeometry args={[0.82, 1, 48]} />
          <meshBasicMaterial
            color="#7fe9ff"
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
          />
        </mesh>
      ))}
    </>
  );
}

// ═══════════════════════════════════════════════════════
// LIGHT TRAIL — a tapered, camera-facing ribbon that streams behind the
// avatar while it runs and leaps, then shrinks away after the landing.
// ═══════════════════════════════════════════════════════

const TRAIL_POINTS = 40;

function LightTrail() {
  const d = useDirector();
  const { camera } = useThree();
  const mesh = useRef<THREE.Mesh>(null);
  const hist = useRef<THREE.Vector3[]>([]);

  const { geometry, material } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const n = TRAIL_POINTS * 2;
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("aFade", new THREE.BufferAttribute(new Float32Array(n), 1));
    g.setAttribute("aAcross", new THREE.BufferAttribute(new Float32Array(n), 1));
    const idx: number[] = [];
    for (let i = 0; i < TRAIL_POINTS - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color("#7fe9ff") } },
      vertexShader: /* glsl */ `
        attribute float aFade;
        attribute float aAcross;
        varying float vFade;
        varying float vAcross;
        void main() {
          vFade = aFade;
          vAcross = aAcross;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying float vFade;
        varying float vAcross;
        void main() {
          float core = exp(-vAcross * vAcross * 18.0);   // hot thin centre
          float halo = exp(-vAcross * vAcross * 3.0);    // soft glow around it
          vec3 c = uColor * (halo * 0.55) + vec3(1.0) * core * 0.6;
          gl_FragColor = vec4(c * vFade, 1.0);
        }`,
    });
    return { geometry: g, material: m };
  }, []);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material]
  );

  const tmp = useMemo(
    () => ({
      cam: new THREE.Vector3(),
      tan: new THREE.Vector3(),
      side: new THREE.Vector3(),
      view: new THREE.Vector3(),
      inv: new THREE.Matrix4(),
    }),
    []
  );

  useFrame(() => {
    const m = mesh.current;
    if (!m) return;
    const h = hist.current;
    if (d.trailOn && !d.reduced) {
      h.unshift(h.length >= TRAIL_POINTS ? h.pop()!.copy(d.trailPos) : d.trailPos.clone());
    } else if (h.length) {
      h.pop(); // shrink away once the run is over
      if (h.length) h.pop();
    }
    m.visible = h.length > 2;
    if (!m.visible) return;

    // Camera position in the trail's local space, for the facing direction.
    m.updateWorldMatrix(true, false);
    tmp.inv.copy(m.matrixWorld).invert();
    camera.getWorldPosition(tmp.cam).applyMatrix4(tmp.inv);

    const pos = geometry.attributes.position as THREE.BufferAttribute;
    const fade = geometry.attributes.aFade as THREE.BufferAttribute;
    const across = geometry.attributes.aAcross as THREE.BufferAttribute;
    const n = h.length;
    for (let i = 0; i < TRAIL_POINTS; i++) {
      const k = Math.min(i, n - 1);
      const p = h[k];
      const q = h[Math.min(k + 1, n - 1)];
      const r = h[Math.max(k - 1, 0)];
      tmp.tan.subVectors(r, q);
      if (tmp.tan.lengthSq() < 1e-8) tmp.tan.set(0, 0, 1);
      tmp.view.subVectors(tmp.cam, p);
      tmp.side.crossVectors(tmp.tan, tmp.view).normalize();
      const life = 1 - k / (n - 1);
      const w = 0.09 * Math.pow(life, 0.7);
      pos.setXYZ(i * 2, p.x + tmp.side.x * w, p.y + tmp.side.y * w, p.z + tmp.side.z * w);
      pos.setXYZ(i * 2 + 1, p.x - tmp.side.x * w, p.y - tmp.side.y * w, p.z - tmp.side.z * w);
      const f = i < n ? life * life : 0;
      fade.setX(i * 2, f);
      fade.setX(i * 2 + 1, f);
      across.setX(i * 2, 1);
      across.setX(i * 2 + 1, -1);
    }
    pos.needsUpdate = true;
    fade.needsUpdate = true;
    across.needsUpdate = true;
    geometry.computeBoundingSphere();
  });

  return <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} visible={false} />;
}

// ═══════════════════════════════════════════════════════
// LAYOUT — place and scale the rig over an HTML anchor element, so the
// carousel lines up with the right-hand column at every screen size.
// ═══════════════════════════════════════════════════════

function StageLayout({
  anchorRef,
  children,
}: {
  anchorRef: React.RefObject<HTMLElement | null>;
  children: React.ReactNode;
}) {
  const group = useRef<THREE.Group>(null);
  const { gl } = useThree();

  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    const update = () => {
      const g = group.current;
      const c = gl.domElement.getBoundingClientRect();
      const r = anchor.getBoundingClientRect();
      if (!g || !c.width || !c.height) return;
      const halfH = CAMERA_Z * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
      const halfW = halfH * (c.width / c.height);
      const nx = ((r.left + r.width / 2 - c.left) / c.width) * 2 - 1;
      const ny = -(((r.top + r.height / 2 - c.top) / c.height) * 2 - 1);
      const sW = ((r.width / c.width) * 2 * halfW) / REF_WIDTH;
      const sH = ((r.height / c.height) * 2 * halfH) / REF_WIDTH;
      g.position.set(nx * halfW, ny * halfH, 0);
      g.scale.setScalar(Math.min(sW, sH));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(anchor);
    ro.observe(gl.domElement);
    return () => ro.disconnect();
  }, [anchorRef, gl]);

  return <group ref={group}>{children}</group>;
}

// ═══════════════════════════════════════════════════════
// WARM-UP — before anything moves, compile every shader (including the
// hidden ones) and wait until frames run smoothly. Otherwise the first
// appearance of each object stalls the GPU mid-animation and the intro
// stutters.
// ═══════════════════════════════════════════════════════

const WARM_MIN_MS = 350;
const WARM_MAX_MS = 2500;
const SMOOTH_FRAMES = 6;

function Warmup({ onReady }: { onReady: () => void }) {
  const { gl, scene, camera } = useThree();
  const d = useDirector();
  const state = useRef({ start: 0, compiled: false, smooth: 0, last: 0, done: false });

  useEffect(() => {
    let cancelled = false;
    // Show everything (hidden and off-screen objects too) for one call.
    const revealAll = (fn: () => void) => {
      const hidden: THREE.Object3D[] = [];
      const culled: THREE.Object3D[] = [];
      scene.traverse((o) => {
        if (!o.visible) {
          hidden.push(o);
          o.visible = true;
        }
        if (o.frustumCulled) {
          culled.push(o);
          o.frustumCulled = false;
        }
      });
      try {
        fn();
      } finally {
        hidden.forEach((o) => (o.visible = false));
        culled.forEach((o) => (o.frustumCulled = true));
      }
    };
    // Two frames in, every component has mounted and run its first update.
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(() => {
        if (cancelled) return;
        // 1. Compile every program; the driver finishes them in parallel.
        let pending: Promise<unknown> = Promise.resolve();
        revealAll(() => {
          pending = gl.compileAsync(scene, camera).catch(() => {});
        });
        pending.then(() => {
          if (cancelled) return;
          // 2. Draw the whole scene once into a small hidden target. Some
          //    drivers (ANGLE on Windows) only finish a shader on its first
          //    real draw, which would otherwise land mid-intro.
          const rt = new THREE.WebGLRenderTarget(64, 64);
          revealAll(() => {
            const prev = gl.getRenderTarget();
            gl.setRenderTarget(rt);
            gl.render(scene, camera);
            gl.setRenderTarget(prev);
          });
          rt.dispose();
          state.current.compiled = true;
        });
      });
    });
    state.current.start = performance.now();
    return () => {
      cancelled = true;
      cancelAnimationFrame(id);
    };
  }, [gl, scene, camera]);

  useFrame(() => {
    const s = state.current;
    if (s.done) return;
    const now = performance.now();
    const frame = s.last ? now - s.last : 999;
    s.last = now;
    s.smooth = frame < 24 ? s.smooth + 1 : 0;
    const elapsed = now - s.start;
    if ((s.compiled && elapsed > WARM_MIN_MS && s.smooth >= SMOOTH_FRAMES) || elapsed > WARM_MAX_MS) {
      s.done = true;
      d.warming = false;
      onReady();
    }
  });

  return null;
}

// ═══════════════════════════════════════════════════════
// INTRO — the choreography, as one GSAP timeline over the director
// ═══════════════════════════════════════════════════════

function placeHome(d: Director) {
  d.x = d.home.x;
  d.z = d.home.z;
  d.yaw = d.home.yaw;
  d.y = 0;
  d.jumpT = 0;
}

/** Wave hello, introduce yourself, then nudge toward the domains. */
function greet(d: Director) {
  d.wave({ interrupt: true });
  d.say("Hey, I'm Khizer 👋", 3);
  setTimeout(() => {
    if (!d.speech) d.say("Pick a domain to explore my work", 3.2);
  }, 3400);
}

/** Where everything sits before the intro starts (while the stage warms up). */
function setStartState(d: Director, mode: IntroMode) {
  if (mode === "none") return;
  d.state = "hidden";
  d.riseT = 0;
  d.reveal = 0;
  d.shock = -1;
}

function Intro({ mode, ready }: { mode: IntroMode; ready: boolean }) {
  const d = useDirector();

  useEffect(() => {
    if (!ready && mode !== "none") return;
    // A long frame pauses the animation instead of making it jump ahead.
    gsap.ticker.lagSmoothing(120, 33);
    const tl = gsap.timeline();
    const finish = () => {
      tl.kill();
      gsap.killTweensOf(d);
      placeHome(d);
      d.state = "idle";
      d.riseT = 1;
      d.shock = -1;
      d.reveal = 1.1;
      d.introDone = true;
      removeSkip();
      greet(d);
    };
    const skipEvents = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
    const removeSkip = () => skipEvents.forEach((e) => window.removeEventListener(e, finish));

    if (mode === "none") {
      finish();
      return;
    }

    if (mode === "short") {
      placeHome(d);
      d.state = "idle";
      d.riseT = 0;
      d.reveal = 0;
      tl.to(d, { reveal: 1.1, duration: 1.0, ease: "power1.inOut" }, 0.1);
      tl.to(d, { riseT: 1, duration: 1.0, ease: "power2.out" }, 0.15).call(
        () => {
          d.introDone = true;
          greet(d);
        },
        [],
        0.9
      );
      return () => tl.kill();
    }

    // FULL: sprint out of the dark → leap → superhero landing → cards rise → wave
    const H = d.home;
    const lane = { x: -2.65, z0: -16, z1: -0.2 };
    const peak = 1.15;
    const setState = (s: AvatarState) => () => void (d.state = s);

    d.state = "hidden";
    d.x = lane.x;
    d.z = lane.z0;
    d.y = 0;
    d.yaw = 0;
    d.riseT = 0;
    d.reveal = 0; // runs in as a hologram, turns solid on landing

    tl.call(setState("run"), [], 0.35)
      .to(d, { z: lane.z1, duration: 1.55, ease: "none" }, 0.35)
      .call(
        () => {
          d.state = "air";
          d.jumpT = 0;
        },
        [],
        1.9
      )
      .to(
        d,
        {
          jumpT: 1,
          duration: 0.55,
          ease: "none",
          onUpdate() {
            const j = d.jumpT;
            const e = j * j * (3 - 2 * j);
            d.x = lane.x + (H.x - lane.x) * j;
            d.z = lane.z1 + (H.z - lane.z1) * j;
            d.y = 4 * peak * j * (1 - j);
            d.yaw = H.yaw * e;
          },
        },
        1.9
      )
      .call(
        () => {
          placeHome(d);
          d.state = "land";
          d.shake = 1;
          d.shock = 0;
          d.shockX = H.x;
          d.shockZ = H.z;
        },
        [],
        2.45
      )
      .to(d, { shock: 1, duration: 1.0, ease: "power2.out" }, 2.45)
      .to(d, { reveal: 1.1, duration: 0.8, ease: "power1.inOut" }, 2.45)
      .to(d, { riseT: 1, duration: 1.0, ease: "power2.out" }, 2.5)
      .call(setState("idle"), [], 2.85)
      .call(
        () => {
          d.introDone = true;
          removeSkip();
          greet(d);
        },
        [],
        3.25
      );

    skipEvents.forEach((e) => window.addEventListener(e, finish, { passive: true }));
    return () => {
      tl.kill();
      removeSkip();
    };
  }, [d, mode, ready]);

  return null;
}

const DOMAIN_LINES: Record<string, string> = {
  "ai-systems": "My AI & ML work →",
  "web-systems": "Full-stack products I've built →",
  "secure-systems": "Security-focused builds →",
};

/** Point at the new card and say a line whenever the visitor switches domain. */
function DomainReactions({ activeIndex }: { activeIndex: number }) {
  const d = useDirector();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!d.introDone) return;
    d.point();
    // Speak once the cards have swung round, so the bubble doesn't float
    // over a card passing in front of the avatar.
    const line = DOMAIN_LINES[domains[activeIndex].id];
    const id = window.setTimeout(() => line && d.say(line, 2.6), 450);
    return () => window.clearTimeout(id);
  }, [activeIndex, d]);
  return null;
}

// ═══════════════════════════════════════════════════════
// PERSONALITY — little things that make the avatar feel alive:
//   • fidgets (look around, stretch, check the watch) when the visitor
//     has been still for a while
//   • a goodbye wave when they scroll away, a welcome back on return
// ═══════════════════════════════════════════════════════

const FIDGETS: { emote: Emote; hold: number }[] = [
  { emote: "look", hold: 2.6 },
  { emote: "stretch", hold: 1.3 },
  { emote: "watch", hold: 1.8 },
];
const STILL_MS = 7000;
const FIDGET_GAP_MS = 11000;

function usePersonality(
  d: Director,
  wrapper: React.RefObject<HTMLDivElement | null>,
  inView: boolean
) {
  const inViewRef = useRef(inView);
  useEffect(() => {
    inViewRef.current = inView;
  }, [inView]);

  // Fidgets
  useEffect(() => {
    let lastActive = performance.now();
    let lastFidget = 0;
    let last: Emote | null = null;
    let saidWatch = false;
    const bump = () => void (lastActive = performance.now());
    const events = ["pointermove", "pointerdown", "wheel", "keydown", "touchstart", "scroll"] as const;
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const id = window.setInterval(() => {
      const now = performance.now();
      // The "sitting still" clock only starts once the intro is over.
      if (!d.introDone || d.speech) lastActive = Math.max(lastActive, now - STILL_MS + 4000);
      if (!d.introDone || !inViewRef.current || document.hidden) return;
      if (now - lastActive < STILL_MS || now - lastFidget < FIDGET_GAP_MS) return;
      const options = FIDGETS.filter((f) => f.emote !== last);
      const f = options[Math.floor(Math.random() * options.length)];
      if (!d.doEmote(f.emote, { hold: f.hold, cooldown: 0 })) return;
      lastFidget = now;
      last = f.emote;
      if (f.emote === "watch" && !saidWatch) {
        saidWatch = true;
        d.say("Take your time, I'll wait ⌚", 2.6);
      }
    }, 1000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, bump));
      window.clearInterval(id);
    };
  }, [d]);

  // Goodbye / welcome back
  useEffect(() => {
    let frame = 0;
    let left = false;
    const check = () => {
      frame = 0;
      const el = wrapper.current;
      if (!el || !d.introDone) return;
      const r = el.getBoundingClientRect();
      const gone = -r.top / Math.max(1, r.height);
      if (!left && gone > 0.22) {
        left = true;
        d.wave({ interrupt: true });
        d.say("See you down there 👇", 2.2);
      } else if (left && gone < 0.04) {
        left = false;
        d.wave({ interrupt: true });
        d.say("Welcome back 👋", 2.4);
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [d, wrapper]);
}

// ═══════════════════════════════════════════════════════
// SPEECH BUBBLE — HTML over the canvas. The avatar moves the anchor every
// frame (transform only); React only re-renders when the line changes.
// ═══════════════════════════════════════════════════════

function SpeechBubble({ director }: { director: Director }) {
  const anchor = useRef<HTMLDivElement>(null);
  const [line, setLine] = useState<SpeechLine | null>(null);
  const [last, setLast] = useState<SpeechLine | null>(null);

  useEffect(() => {
    director.bubbleEl = anchor.current;
    const off = director.subscribeSpeech((s) => {
      setLine(s);
      if (s) setLast(s);
    });
    return () => {
      off();
      director.bubbleEl = null;
    };
  }, [director]);

  const shown = line ?? last;
  return (
    <div ref={anchor} className="speech-anchor" style={{ transform: "translate3d(-9999px, 0, 0)" }}>
      {shown && (
        <div
          key={line ? shown.id : `${shown.id}-out`}
          className={`speech-bubble ${line ? "bubble-in" : "bubble-out"}`}
        >
          {shown.text}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// STAGE
// ═══════════════════════════════════════════════════════

/** Few cores or little memory: start at a lower render resolution. */
function isLowEnd() {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return (nav.hardwareConcurrency || 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * The full sprint-in plays on every page load on desktop. On phones the 3D
 * sits below the text, mostly off-screen at load, so it gets the short
 * version (materialise + cards rise) instead.
 */
function chooseIntro(mobile: boolean, reduced: boolean): IntroMode {
  if (reduced) return "none";
  return mobile ? "short" : "full";
}

export default function HeroStage({
  mode,
  anchorRef,
  activeIndex,
  setActiveIndex,
  onFail,
}: {
  mode: "desktop" | "mobile";
  anchorRef: React.RefObject<HTMLElement | null>;
  activeIndex: number;
  setActiveIndex: (i: number) => void;
  /** The 3D can't run here after all: show the static card instead. */
  onFail: () => void;
}) {
  const mobile = mode === "mobile";
  const [{ director, intro }] = useState(() => {
    const reduced = prefersReducedMotion();
    const intro = chooseIntro(mobile, reduced);
    const director = createDirector({ mobile, reduced });
    setStartState(director, intro);
    return { director, intro };
  });
  const [ready, setReady] = useState(false);
  // Quality steps down while the device can't keep up, and back up when it
  // can: 0 = the screen's own sharpness (capped at 1.5x), 1 = 1x,
  // 2 = 0.75x with the background particles off. Rendering sharper than the
  // screen only burns GPU time. Low-end devices start one step down.
  const [{ maxDpr, startTier }] = useState(() => ({
    maxDpr: Math.min(Math.max(window.devicePixelRatio || 1, 1), 1.5),
    startTier: isLowEnd() ? 1 : 0,
  }));
  const [tier, setTier] = useState(startTier);
  const dpr = [maxDpr, 1, 0.75][tier];
  // Each quality change resizes the canvas, which costs a frame or two, so
  // a device sitting on the edge could bounce between steps forever. After a
  // few real changes, stay where we are.
  const tierRef = useRef(startTier);
  const tierChanges = useRef(0);
  const stepQuality = useCallback(
    (dir: 1 | -1) => {
      if (tierChanges.current >= 4) return;
      const next = Math.min(2, Math.max(startTier, tierRef.current + dir));
      if (next === tierRef.current) return;
      tierRef.current = next;
      tierChanges.current++;
      setTier(next);
    },
    [startTier]
  );

  const wrapper = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = wrapper.current;
    if (!el) return;
    // Pause once less than half the stage is on screen: the GPU is then free
    // for the rest of the page while scrolling.
    // (Half of whichever is smaller, the stage or the window, so a stage
    // taller than the window still counts as on screen.)
    const io = new IntersectionObserver(
      ([e]) => {
        const need = 0.5 * Math.min(e.boundingClientRect.height, window.innerHeight);
        setInView(e.isIntersecting && e.intersectionRect.height >= need - 1);
      },
      { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  usePersonality(director, wrapper, inView);

  const onDomainClick = (domain: Domain) => {
    document.getElementById(domain.sectionId)?.scrollIntoView({ behavior: "smooth" });
  };

  if (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("avatar")) {
    return <AvatarLab />;
  }

  return (
    <div ref={wrapper} className="relative w-full h-full" aria-hidden="true">
      <CanvasErrorBoundary onError={onFail}>
        <Canvas
          camera={{ position: [0, 0.3, CAMERA_Z], fov: FOV }}
          dpr={dpr}
          gl={{ antialias: true, alpha: true }}
          frameloop={inView ? "always" : "never"}
          style={{ background: "transparent" }}
        >
          <DirectorContext.Provider value={director}>
            {/* Judged only after the warm-up: shader compiling is slow by
                design and says nothing about how the scene runs. */}
            {ready && (
              <PerformanceMonitor
                onDecline={() => stepQuality(1)}
                onIncline={() => stepQuality(-1)}
              />
            )}
            <ContextLossGuard onFail={onFail} />
            <fog attach="fog" args={["#0a0a0f", 10, 24]} />
            <Lights activeIndex={activeIndex} />
            <CameraRig />
            {tier < 2 && <AmbientParticles />}
            <StageLayout anchorRef={anchorRef}>
              <Floor />
              <CarouselRig
                activeIndex={activeIndex}
                setActiveIndex={setActiveIndex}
                onDomainClick={onDomainClick}
              />
              <LightTrail />
              <FootstepRipples />
              <Avatar />
              <Shockwave />
            </StageLayout>
            <Warmup onReady={() => setReady(true)} />
            <Intro mode={intro} ready={ready} />
            <DomainReactions activeIndex={activeIndex} />
          </DirectorContext.Provider>
        </Canvas>
      </CanvasErrorBoundary>
      <SpeechBubble director={director} />
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// AVATAR LAB — dev view for tuning the character: add ?avatar to the URL.
//   ?avatar=idle|run|air|land   &gesture=wave|point   &j=0.5   &yaw=0.4   &view=head   &reveal=0.5
//   &emote=watch|stretch|look|thumbs|shrug|hop   &t=0.2 (seconds into the emote)
// Without &yaw the figure turns slowly so it can be checked from all sides.
// ═══════════════════════════════════════════════════════

function AvatarLab() {
  const [director] = useState(() => {
    const q = new URLSearchParams(window.location.search);
    const d = createDirector({ mobile: false, reduced: false });
    const s = q.get("avatar");
    d.state = (["idle", "run", "air", "land"].includes(s ?? "") ? s : "idle") as AvatarState;
    d.x = 0;
    d.z = 0;
    d.riseT = 0;
    d.jumpT = Number(q.get("j") ?? 0.5);
    d.waveW = q.get("gesture") === "wave" ? 1 : 0;
    d.pointW = q.get("gesture") === "point" ? 1 : 0;
    d.reveal = Number(q.get("reveal") ?? 1.1);
    const emote = q.get("emote") as Emote | null;
    if (emote) {
      d.emote = emote;
      d.emoteW = 1;
      d.emoteStart = performance.now() / 1000 - Number(q.get("t") ?? 0.6);
    }
    const yaw = q.get("yaw");
    d.yaw = yaw === null ? 0 : Number(yaw);
    return { d, spin: yaw === null, head: q.get("view") === "head" };
  });

  return createPortal(
    <div className="fixed inset-0 z-[100]" style={{ background: "#121219" }}>
      <Canvas camera={{ position: director.head ? [0, 0.4, 1.25] : [0, 0.6, 4.8], fov: 35 }}>
        <DirectorContext.Provider value={director.d}>
          <LabCamera y={director.head ? 0.36 : -0.5} />
          <Lights activeIndex={1} />
          <Floor />
          <Avatar />
          {director.spin && <Spin />}
        </DirectorContext.Provider>
      </Canvas>
    </div>,
    document.body
  );
}

function LabCamera({ y }: { y: number }) {
  const { camera } = useThree();
  useEffect(() => camera.lookAt(0, y, 0), [camera, y]);
  return null;
}

function Spin() {
  const d = useDirector();
  useFrame((_, dt) => void (d.yaw += dt * 0.6));
  return null;
}
