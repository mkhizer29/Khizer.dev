"use client";

import React, { useRef, useCallback, useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Text, RoundedBox, Float } from "@react-three/drei";
import * as THREE from "three";
import { domains, type Domain } from "./domainData";
import { FLOOR_Y, useDirector } from "./director";

/** Overshoot ease, so cards spring slightly past full height and settle. */
function backOut(t: number) {
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

// ═══════════════════════════════════════════════════════
// DOMAIN CARD — A single 3D rectangular panel
// ═══════════════════════════════════════════════════════

interface DomainCardProps {
  domain: Domain;
  index: number;
  activeIndex: number;
  totalPanels: number;
  currentRotation: React.RefObject<number>;
  onHover: (index: number) => void;
  onUnhover: () => void;
  onClick: (index: number) => void;
}

function DomainCard({
  domain,
  index,
  activeIndex,
  totalPanels,
  currentRotation,
  onHover,
  onUnhover,
  onClick,
}: DomainCardProps) {
  const groupRef = useRef<THREE.Group>(null);
  const isActive = index === activeIndex;
  const director = useDirector();

  // Card dimensions
  const cardW = 2.6;
  const cardH = 3.2;
  const cardD = 0.15; // thickness gives it 3D look

  // Lerped carousel layout, kept apart from the rendered transform so the
  // "rise out of the floor" intro can be layered on top without fighting it.
  const base = useRef<{ x: number; y: number; z: number; s: number; ry: number } | null>(null);

  useFrame((_, delta) => {
    if (!groupRef.current) return;

    const rot = currentRotation.current ?? 0;
    const angle = index * ((Math.PI * 2) / totalPanels) + rot;
    const radius = 3.5;
    const depthSpread = 3.0;

    const targetX = Math.sin(angle) * radius;
    const targetZ = Math.cos(angle) * depthSpread;
    const targetY = isActive ? 0.1 : -0.15;
    const targetScale = isActive ? 1.0 : 0.72;
    const targetRotY = -angle * 0.35;

    const b = (base.current ??= {
      x: targetX,
      y: targetY,
      z: targetZ,
      s: targetScale,
      ry: targetRotY,
    });
    b.x = THREE.MathUtils.lerp(b.x, targetX, delta * 5);
    b.z = THREE.MathUtils.lerp(b.z, targetZ, delta * 5);
    b.y = THREE.MathUtils.lerp(b.y, targetY, delta * 4);
    b.s = THREE.MathUtils.lerp(b.s, targetScale, delta * 6);
    // Rotation — face slightly toward camera
    b.ry = THREE.MathUtils.lerp(b.ry, targetRotY, delta * 4);

    // Rise: the front card first, side cards just after. Scaling about the
    // card centre while the centre climbs keeps its bottom edge on the floor.
    const delay = isActive ? 0 : index < activeIndex ? 0.12 : 0.2;
    const t = Math.min(1, Math.max(0, (director.riseT - delay) / 0.62));
    const r = t <= 0 ? 0 : backOut(t);

    const g = groupRef.current;
    // While the stage warms up the hidden cards are still drawn (at a tiny
    // scale) so their text and materials are ready before they rise.
    g.visible = r > 0.001 || director.warming;
    g.position.set(b.x, FLOOR_Y + (b.y - FLOOR_Y) * r, b.z);
    g.scale.setScalar(Math.max(0.0001, b.s * r));
    g.rotation.y = b.ry;
  });

  // Colors — premium dark glass palette
  const bgColor = isActive ? "#141420" : "#0e0e18";
  const borderOpacity = isActive ? 0.5 : 0.12;
  const textOpacity = isActive ? 1 : 0.4;
  const headingColor = isActive ? "#c8ccd4" : "#55556a";
  const headingShadowColor = isActive ? "#080810" : "#060610";
  const subtitleColor = isActive ? "#7a7e8a" : "#44445a";
  const descColor = isActive ? "#8a8e9a" : "#44445a";
  const rowBg = isActive ? "#1a1a28" : "#10101c";
  const rowBorderOpacity = isActive ? 0.12 : 0.04;

  return (
    <group ref={groupRef}>
      {/* ── Card body — dark glass surface ── */}
      <RoundedBox
        args={[cardW, cardH, cardD]}
        radius={0.1}
        smoothness={4}
        onPointerOver={() => onHover(index)}
        onPointerOut={() => onUnhover()}
        onClick={() => onClick(index)}
      >
        <meshBasicMaterial
          color={bgColor}
          transparent
          opacity={isActive ? 0.97 : 0.5}
          depthWrite={false}
        />
      </RoundedBox>

      {/* ── Depth gradient layer — top darker zone ── */}
      <mesh position={[0, cardH / 4 + 0.1, cardD / 2 + 0.003]}>
        <planeGeometry args={[cardW - 0.06, cardH * 0.48]} />
        <meshBasicMaterial
          color="#0a0a14"
          transparent
          opacity={isActive ? 0.35 : 0.15}
          depthWrite={false}
        />
      </mesh>

      {/* ── Border highlights — thin metallic edges ── */}

      {/* Top border — accent colored */}
      <mesh position={[0, cardH / 2 - 0.015, cardD / 2 + 0.004]}>
        <planeGeometry args={[cardW - 0.08, 0.025]} />
        <meshBasicMaterial
          color={domain.color}
          transparent
          opacity={borderOpacity * 0.9}
        />
      </mesh>

      {/* Bottom border — subtle metallic */}
      <mesh position={[0, -cardH / 2 + 0.015, cardD / 2 + 0.004]}>
        <planeGeometry args={[cardW - 0.08, 0.012]} />
        <meshBasicMaterial
          color="#888899"
          transparent
          opacity={borderOpacity * 0.3}
        />
      </mesh>

      {/* Left border */}
      <mesh position={[-cardW / 2 + 0.012, 0, cardD / 2 + 0.004]}>
        <planeGeometry args={[0.008, cardH - 0.08]} />
        <meshBasicMaterial
          color="#666680"
          transparent
          opacity={borderOpacity * 0.25}
        />
      </mesh>

      {/* Right border */}
      <mesh position={[cardW / 2 - 0.012, 0, cardD / 2 + 0.004]}>
        <planeGeometry args={[0.008, cardH - 0.08]} />
        <meshBasicMaterial
          color="#666680"
          transparent
          opacity={borderOpacity * 0.25}
        />
      </mesh>

      {/* ── TEXT CONTENT ── */}

      {/* Layer label — small eyebrow ABOVE heading */}
      <Text
        position={[0, 1.25, cardD / 2 + 0.02]}
        fontSize={0.075}
        color={isActive ? domain.color : "#44445a"}
        anchorX="center"
        anchorY="middle"
        maxWidth={cardW - 0.4}
        letterSpacing={0.12}
      >
        {domain.subtitle.toUpperCase()}
      </Text>

      {/* Thin line under eyebrow */}
      <mesh position={[0, 1.15, cardD / 2 + 0.02]}>
        <planeGeometry args={[0.6, 0.002]} />
        <meshBasicMaterial
          color={domain.color}
          transparent
          opacity={borderOpacity * 0.35}
        />
      </mesh>

      {/* Heading shadow — embossed depth layer */}
      <Text
        position={[0.006, 0.86, cardD / 2 + 0.012]}
        fontSize={0.28}
        color={headingShadowColor}
        anchorX="center"
        anchorY="middle"
        maxWidth={cardW - 0.15}
        letterSpacing={0.04}
        textAlign="center"
        fontWeight={700}
      >
        {domain.label}
      </Text>

      {/* Heading — main text with domain accent color */}
      <Text
        position={[0, 0.88, cardD / 2 + 0.02]}
        fontSize={0.28}
        color={isActive ? domain.color : "#55556a"}
        anchorX="center"
        anchorY="middle"
        maxWidth={cardW - 0.15}
        letterSpacing={0.04}
        textAlign="center"
        fontWeight={700}
      >
        {domain.label}
      </Text>

      {/* Heading highlight — subtle lighter overlay for depth */}
      <Text
        position={[0, 0.89, cardD / 2 + 0.025]}
        fontSize={0.28}
        color={headingColor}
        anchorX="center"
        anchorY="middle"
        maxWidth={cardW - 0.15}
        letterSpacing={0.04}
        textAlign="center"
        fontWeight={700}
      >
        {domain.label}
      </Text>

      {/* Divider line */}
      <mesh position={[0, 0.48, cardD / 2 + 0.02]}>
        <planeGeometry args={[cardW * 0.5, 0.003]} />
        <meshBasicMaterial
          color={domain.color}
          transparent
          opacity={borderOpacity * 0.4}
        />
      </mesh>

      {/* Description */}
      <Text
        position={[0, 0.22, cardD / 2 + 0.02]}
        fontSize={0.078}
        color={descColor}
        anchorX="center"
        anchorY="middle"
        maxWidth={cardW - 0.4}
        lineHeight={1.6}
        textAlign="center"
      >
        {domain.description}
      </Text>

      {/* ── Project Rows — raised glass pill strips ── */}
      {domain.projects.slice(0, 3).map((proj, pi) => {
        const rowY = -0.3 - pi * 0.35;
        const rowW = cardW - 0.3;
        const rowH = 0.28;

        return (
          <group key={proj.slug} position={[0, rowY, cardD / 2 + 0.01]}>
            {/* Row background — raised glass strip */}
            <RoundedBox
              args={[rowW, rowH, 0.04]}
              radius={0.04}
              smoothness={3}
            >
              <meshBasicMaterial
                color={rowBg}
                transparent
                opacity={isActive ? 0.85 : 0.35}
                depthWrite={false}
              />
            </RoundedBox>

            {/* Row top edge highlight */}
            <mesh position={[0, rowH / 2 - 0.005, 0.025]}>
              <planeGeometry args={[rowW - 0.06, 0.003]} />
              <meshBasicMaterial
                color="#777788"
                transparent
                opacity={rowBorderOpacity * 1.5}
              />
            </mesh>

            {/* Row bottom shadow */}
            <mesh position={[0, -rowH / 2 + 0.003, 0.025]}>
              <planeGeometry args={[rowW - 0.06, 0.003]} />
              <meshBasicMaterial
                color="#000008"
                transparent
                opacity={isActive ? 0.2 : 0.05}
              />
            </mesh>

            {/* Icon circle */}
            <mesh position={[-rowW / 2 + 0.22, 0, 0.025]}>
              <circleGeometry args={[0.08, 20]} />
              <meshBasicMaterial
                color={domain.color}
                transparent
                opacity={textOpacity * 0.15}
              />
            </mesh>

            {/* Icon dot */}
            <mesh position={[-rowW / 2 + 0.22, 0, 0.03]}>
              <circleGeometry args={[0.03, 16]} />
              <meshBasicMaterial
                color={domain.color}
                transparent
                opacity={textOpacity * 0.5}
              />
            </mesh>

            {/* Project name */}
            <Text
              position={[0.1, 0, 0.03]}
              fontSize={0.09}
              color={isActive ? "#d4d4dc" : "#55556a"}
              anchorX="center"
              anchorY="middle"
              maxWidth={rowW - 0.7}
              fontWeight={500}
            >
              {proj.name}
            </Text>
          </group>
        );
      })}

      {/* ── Glow effect — active card back glow ── */}
      {isActive && (
        <mesh position={[0, 0, -cardD / 2 - 0.02]} scale={[1.04, 1.04, 1]}>
          <planeGeometry args={[cardW, cardH]} />
          <meshBasicMaterial
            color={domain.color}
            transparent
            opacity={0.05}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Corner accent dot */}
      <Float speed={1.5} rotationIntensity={0} floatIntensity={0.12}>
        <mesh position={[cardW / 2 - 0.14, cardH / 2 - 0.14, cardD / 2 + 0.03]}>
          <circleGeometry args={[0.035, 16]} />
          <meshBasicMaterial
            color={domain.color}
            transparent
            opacity={textOpacity * 0.45}
          />
        </mesh>
      </Float>
    </group>
  );
}

// ═══════════════════════════════════════════════════════
// CONNECTOR LINES — the triangle traced on the floor; draws in with the cards
// ═══════════════════════════════════════════════════════

function ConnectorLines({
  currentRotation,
}: {
  currentRotation: React.RefObject<number>;
}) {
  const totalPanels = 3;
  const radius = 3.5;
  const depth = 3.0;
  const director = useDirector();
  const material = useRef<THREE.LineBasicMaterial>(null);

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(totalPanels * 6);
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [totalPanels]);

  useFrame(() => {
    const rot = currentRotation.current ?? 0;
    const positions = geometry.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < totalPanels; i++) {
      const angle1 = i * ((Math.PI * 2) / totalPanels) + rot;
      const angle2 =
        ((i + 1) % totalPanels) * ((Math.PI * 2) / totalPanels) + rot;

      const idx = i * 6;
      positions.array[idx] = Math.sin(angle1) * radius;
      positions.array[idx + 1] = FLOOR_Y;
      positions.array[idx + 2] = Math.cos(angle1) * depth;
      positions.array[idx + 3] = Math.sin(angle2) * radius;
      positions.array[idx + 4] = FLOOR_Y;
      positions.array[idx + 5] = Math.cos(angle2) * depth;
    }

    positions.needsUpdate = true;
    if (material.current) {
      material.current.opacity = 0.08 * Math.min(1, director.riseT * 1.5);
    }
  });

  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial ref={material} color="#00e5ff" transparent opacity={0} />
    </lineSegments>
  );
}

// ═══════════════════════════════════════════════════════
// CAROUSEL RIG — the three cards and floor lines. Lights, camera and the
// canvas itself belong to HeroStage, which places this rig in the layout.
// ═══════════════════════════════════════════════════════

export function CarouselRig({
  activeIndex,
  setActiveIndex,
  onDomainClick,
}: {
  activeIndex: number;
  setActiveIndex: (i: number) => void;
  onDomainClick: (domain: Domain) => void;
}) {
  const targetRotation = useRef(-activeIndex * ((Math.PI * 2) / 3));
  const currentRotation = useRef(targetRotation.current);
  const isRotating = useRef(false);

  // Keep rotation in sync with activeIndex, whatever changed it (card or nav dot)
  useEffect(() => {
    const target = -activeIndex * ((Math.PI * 2) / 3);
    if (target !== targetRotation.current) {
      isRotating.current = true;
      targetRotation.current = target;
    }
  }, [activeIndex]);

  const handleHover = useCallback(
    (index: number) => {
      // Ignore hovers while a rotation is still animating
      if (isRotating.current) return;
      if (index !== activeIndex) setActiveIndex(index);
    },
    [activeIndex, setActiveIndex]
  );

  const handleUnhover = useCallback(() => {
    // Do nothing — keep current panel active, no auto-rotation
  }, []);

  const handleClick = useCallback(
    (index: number) => {
      if (isRotating.current) return; // Also lock clicks during rotation
      if (index === activeIndex) onDomainClick(domains[index]);
      else setActiveIndex(index);
    },
    [activeIndex, onDomainClick, setActiveIndex]
  );

  useFrame((_, delta) => {
    currentRotation.current = THREE.MathUtils.lerp(
      currentRotation.current,
      targetRotation.current,
      delta * 4
    );

    // Unlock once rotation is close enough to target
    if (isRotating.current) {
      const diff = Math.abs(currentRotation.current - targetRotation.current);
      if (diff < 0.05) isRotating.current = false;
    }
  });

  return (
    <>
      {domains.map((domain, i) => (
        <DomainCard
          key={domain.id}
          domain={domain}
          index={i}
          activeIndex={activeIndex}
          totalPanels={3}
          currentRotation={currentRotation}
          onHover={handleHover}
          onUnhover={handleUnhover}
          onClick={handleClick}
        />
      ))}

      <ConnectorLines currentRotation={currentRotation} />
    </>
  );
}
