"use client";

// ═══════════════════════════════════════════════════════
// HERO STAGE — one canvas behind the whole hero (desktop) or under the
// text (mobile). Holds the camera, lights, floor, carousel and avatar, and
// runs the intro: the avatar sprints out of the dark, leaps, lands, and the
// landing brings the carousel up out of the floor.
// ═══════════════════════════════════════════════════════

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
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
} from "./director";

const INTRO_SEEN_KEY = "khz-hero-intro-seen";
const CAMERA_Z = 8;
const FOV = 42;
/** World width the carousel was designed for (a 600px square canvas). */
const REF_WIDTH = 2 * CAMERA_Z * Math.tan(THREE.MathUtils.degToRad(FOV / 2));

type IntroMode = "full" | "short" | "none";

// ═══════════════════════════════════════════════════════
// ERROR BOUNDARY
// ═══════════════════════════════════════════════════════

class CanvasErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex items-center justify-center">
          <p className="text-sm font-mono" style={{ color: "#55556a" }}>
            3D Engine unavailable
          </p>
        </div>
      );
    }
    return this.props.children;
  }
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

  useFrame((state) => {
    if (!pointsRef.current) return;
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
      <pointLight position={[-4, 3, -3]} intensity={0.2} color="#00e5ff" />
      <pointLight position={[4, -2, -3]} intensity={0.15} color="#a855f7" />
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
// INTRO — the choreography, as one GSAP timeline over the director
// ═══════════════════════════════════════════════════════

function placeHome(d: Director) {
  d.x = d.home.x;
  d.z = d.home.z;
  d.yaw = d.home.yaw;
  d.y = 0;
  d.jumpT = 0;
}

function Intro({ mode }: { mode: IntroMode }) {
  const d = useDirector();

  useEffect(() => {
    const tl = gsap.timeline();
    const markSeen = () => {
      try {
        sessionStorage.setItem(INTRO_SEEN_KEY, "1");
      } catch {}
    };
    const finish = () => {
      tl.kill();
      gsap.killTweensOf(d);
      placeHome(d);
      d.state = "idle";
      d.riseT = 1;
      d.shock = -1;
      d.introDone = true;
      markSeen();
      removeSkip();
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
      tl.to(d, { riseT: 1, duration: 1.0, ease: "power2.out" }, 0.15).call(
        () => {
          d.introDone = true;
          d.wave();
          markSeen();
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
      .to(d, { riseT: 1, duration: 1.0, ease: "power2.out" }, 2.5)
      .call(setState("idle"), [], 2.85)
      .call(
        () => {
          d.introDone = true;
          d.wave();
          markSeen();
          removeSkip();
        },
        [],
        3.25
      );

    skipEvents.forEach((e) => window.addEventListener(e, finish, { passive: true }));
    return () => {
      tl.kill();
      removeSkip();
    };
  }, [d, mode]);

  return null;
}

/** Point at the new card whenever the visitor switches domain. */
function DomainReactions({ activeIndex }: { activeIndex: number }) {
  const d = useDirector();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (d.introDone) d.point();
  }, [activeIndex, d]);
  return null;
}

// ═══════════════════════════════════════════════════════
// STAGE
// ═══════════════════════════════════════════════════════

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function chooseIntro(mobile: boolean, reduced: boolean): IntroMode {
  if (reduced) return "none";
  let seen = false;
  try {
    seen = sessionStorage.getItem(INTRO_SEEN_KEY) === "1";
  } catch {}
  return mobile || seen ? "short" : "full";
}

export default function HeroStage({
  mode,
  anchorRef,
  activeIndex,
  setActiveIndex,
}: {
  mode: "desktop" | "mobile";
  anchorRef: React.RefObject<HTMLElement | null>;
  activeIndex: number;
  setActiveIndex: (i: number) => void;
}) {
  const mobile = mode === "mobile";
  const [{ director, intro }] = useState(() => {
    const reduced = prefersReducedMotion();
    return { director: createDirector({ mobile, reduced }), intro: chooseIntro(mobile, reduced) };
  });

  // Stop rendering once the hero is scrolled away.
  const wrapper = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = wrapper.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const onDomainClick = (domain: Domain) => {
    document.getElementById(domain.sectionId)?.scrollIntoView({ behavior: "smooth" });
  };

  if (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("avatar")) {
    return <AvatarLab />;
  }

  return (
    <div ref={wrapper} className="w-full h-full" aria-hidden="true">
      <CanvasErrorBoundary>
        <Canvas
          camera={{ position: [0, 0.3, CAMERA_Z], fov: FOV }}
          dpr={[1, 1.75]}
          gl={{ antialias: true, alpha: true }}
          frameloop={inView ? "always" : "never"}
          style={{ background: "transparent" }}
        >
          <DirectorContext.Provider value={director}>
            <fog attach="fog" args={["#0a0a0f", 10, 24]} />
            <Lights activeIndex={activeIndex} />
            <CameraRig />
            <AmbientParticles />
            <StageLayout anchorRef={anchorRef}>
              <Floor />
              <CarouselRig
                activeIndex={activeIndex}
                setActiveIndex={setActiveIndex}
                onDomainClick={onDomainClick}
              />
              <Avatar />
              <Shockwave />
            </StageLayout>
            <Intro mode={intro} />
            <DomainReactions activeIndex={activeIndex} />
          </DirectorContext.Provider>
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// AVATAR LAB — dev view for tuning the character: add ?avatar to the URL.
//   ?avatar=idle|run|air|land   &gesture=wave|point   &j=0.5   &yaw=0.4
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
    const yaw = q.get("yaw");
    d.yaw = yaw === null ? 0 : Number(yaw);
    return { d, spin: yaw === null };
  });

  return createPortal(
    <div className="fixed inset-0 z-[100]" style={{ background: "#121219" }}>
      <Canvas camera={{ position: [0, 0.6, 4.8], fov: 35 }}>
        <DirectorContext.Provider value={director.d}>
          <LabCamera />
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

function LabCamera() {
  const { camera } = useThree();
  useEffect(() => camera.lookAt(0, -0.5, 0), [camera]);
  return null;
}

function Spin() {
  const d = useDirector();
  useFrame((_, dt) => void (d.yaw += dt * 0.6));
  return null;
}
