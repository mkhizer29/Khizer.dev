// ═══════════════════════════════════════════════════════
// AVATAR HEAD — the face and hair are sculpted procedurally from spheres.
//
// Everything is shaped on a unit sphere (x right, y up, z = face forward)
// and then scaled to metres. Sculpting the face as one surface (brow ridge,
// eye sockets, nose, lips, chin) and painting stubble as vertex colour reads
// as a real face; the hair is one shell cut to a hairline, so it reads as a
// single wavy, voluminous mass instead of a pile of separate blobs.
// ═══════════════════════════════════════════════════════

import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Head radius in metres and ellipsoid proportions (oval, slightly long). */
export const HEAD_R = 0.104;
const SX = 0.84;
const SY = 1.15;
const SZ = 1.0;
/** Centre of the head relative to the head joint. */
export const HEAD_CENTER = new THREE.Vector3(0, 0.11, 0.004);

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const gauss = (d: number, s: number) => Math.exp(-(d * d) / (s * s));
const gauss2 = (dx: number, dy: number, sx: number, sy: number) =>
  Math.exp(-((dx * dx) / (sx * sx) + (dy * dy) / (sy * sy)));

/** Nose height above the face along its length (bridge → tip → base). */
function noseProfile(y: number) {
  if (y > 0.24 || y < -0.34) return 0;
  if (y > -0.2) return 0.035 + 0.19 * ((0.24 - y) / 0.44);
  return 0.225 * (1 - (-0.2 - y) / 0.14);
}

/** Sculpt one point of the unit sphere into the face shape (unit space). */
function sculptFace(p: THREE.Vector3, out: THREE.Vector3) {
  let { x, y, z } = p;
  const chin = smoothstep(0.05, -1.0, y);
  x *= 1 - 0.2 * chin * chin; // narrow jaw and chin
  if (z < 0) z *= 1 - 0.12 * chin;
  if (z > 0) z *= 1 - 0.1 * smoothstep(0.4, 1.0, z); // flatter face plane

  const front = smoothstep(0.35, 0.85, p.z);
  const ax = Math.abs(x);
  z += 0.05 * gauss(y - 0.24, 0.07) * front * Math.max(0, 1 - ax * 1.1); // brow ridge
  z -= 0.05 * (gauss2(ax - 0.35, y - 0.1, 0.13, 0.09)) * front; // eye sockets
  const tip = smoothstep(0.22, -0.2, y);
  z += noseProfile(y) * gauss(x, 0.075 + 0.06 * tip) * front; // nose
  z += 0.028 * gauss2(x, y + 0.45, 0.22, 0.07) * front; // lips
  z += 0.045 * gauss2(x, y + 0.76, 0.24, 0.12) * front; // chin
  x *= 1 + 0.035 * gauss(y + 0.02, 0.16) * (1 - front * 0.5); // cheekbones
  out.set(x, y, z);
}

/** A point on the sculpted face surface, in head-joint space (metres). */
export function facePoint(ux: number, uy: number, lift = 0) {
  const uz = Math.sqrt(Math.max(0, 1 - ux * ux - uy * uy));
  const v = new THREE.Vector3();
  sculptFace(new THREE.Vector3(ux, uy, uz), v);
  v.z += lift;
  return new THREE.Vector3(v.x * SX, v.y * SY, v.z * SZ).multiplyScalar(HEAD_R).add(HEAD_CENTER);
}

export function buildHeadGeometry(skin: string, stubble: string, lip: string) {
  const g = new THREE.SphereGeometry(1, 120, 120);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cSkin = new THREE.Color(skin);
  const cStubble = new THREE.Color(stubble);
  const cLip = new THREE.Color(lip);
  const cMouth = new THREE.Color(lip).multiplyScalar(0.42);
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    sculptFace(p, s);
    pos.setXYZ(
      i,
      s.x * SX * HEAD_R + HEAD_CENTER.x,
      s.y * SY * HEAD_R + HEAD_CENTER.y,
      s.z * SZ * HEAD_R + HEAD_CENTER.z
    );

    // Paint: thin moustache, light stubble on chin and jaw, lips, mouth line
    const { x, y, z } = p;
    const front = smoothstep(0.2, 0.8, z);
    const sideJaw = smoothstep(-0.2, 0.4, z);
    const stache = 0.75 * gauss2(x, y + 0.385, 0.26, 0.04) * front;
    const jaw = 0.42 * smoothstep(-0.5, -0.7, y) * sideJaw;
    const lips = 0.9 * gauss2(x, y + 0.47, 0.21, 0.055) * front;
    const smile = y + 0.458 - 0.14 * x * x;
    const mouth = 0.95 * gauss2(x, smile, 0.19, 0.03) * front;
    c.copy(cSkin)
      .lerp(cStubble, Math.min(0.75, stache + jaw) * (1 - lips))
      .lerp(cLip, lips)
      .lerp(cMouth, mouth);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

// ── HAIR ─────────────────────────────────────────────────

/** Lowest point of the hair at each angle around the head (0 = front). */
const HAIRLINE: [number, number][] = [
  [0.0, 0.6], // middle part: a little forehead shows between the curtains
  [0.25, 0.42], // curtains sweep down over the sides of the forehead
  [0.55, 0.2], // past the temples
  [0.9, -0.2], // over the ears
  [1.3, -0.52], // to the jaw
  [2.0, -0.66],
  [Math.PI, -0.72], // nape
];

function hairBottom(phi: number) {
  const a = Math.abs(phi);
  for (let i = 1; i < HAIRLINE.length; i++) {
    const [a1, y1] = HAIRLINE[i];
    if (a <= a1) {
      const [a0, y0] = HAIRLINE[i - 1];
      const t = (a - a0) / (a1 - a0);
      const e = (1 - Math.cos(Math.PI * t)) / 2;
      return y0 + (y1 - y0) * e;
    }
  }
  return HAIRLINE[HAIRLINE.length - 1][1];
}

/**
 * The hair is a sphere whose rows are squeezed so the last row lies exactly
 * on the hairline: a smooth edge, with no stair-steps from cut triangles.
 */
export function buildHairGeometry() {
  const src = new THREE.SphereGeometry(1, 144, 72);
  const uv = src.attributes.uv as THREE.BufferAttribute;
  const pos = src.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const v = 1 - uv.getY(i); // 0 at the crown, 1 at the hairline
    const az = uv.getX(i) * Math.PI * 2;
    const dx = -Math.cos(az);
    const dz = Math.sin(az);
    const phi = Math.atan2(dx, dz);
    const aphi = Math.abs(phi);
    const theta = v * Math.acos(hairBottom(phi));
    const x = dx * Math.sin(theta);
    const y = Math.cos(theta);
    const z = dz * Math.sin(theta);
    const edge = smoothstep(0.7, 1.0, v); // 1 at the hair's edge
    const crown = smoothstep(0.25, 0.0, v); // calm near the top

    let k = 1.09;
    k += 0.16 * gauss(y + 0.05, 0.45) * smoothstep(0.45, 1.15, aphi) * (1 - smoothstep(2.3, 3.0, aphi)); // side volume
    k += 0.1 * smoothstep(0.3, 1.0, y); // crown lift
    k -= 0.05 * gauss(phi - 0.06, 0.09) * smoothstep(0.35, 0.8, y) * (1 - crown); // middle part
    k += 0.05 * edge * (1 - smoothstep(0.9, 1.3, aphi)); // thick curtain fringe
    k += 0.13 * edge * smoothstep(0.9, 1.5, aphi); // ends flick out at sides/back
    k += 0.02 * Math.sin(phi * 20 + 5 * Math.sin(y * 3 + phi * 2)) * (1 - crown) * (1 - 0.7 * edge); // strands
    k += 0.03 * Math.sin(y * 9 + phi * 4) * (1 - smoothstep(0.6, 1.0, y)); // waves

    // Follow the face's flattening at the front so the fringe hugs the forehead.
    const zf = z > 0 ? 1 - 0.1 * smoothstep(0.4, 1.0, z) : 1;
    pos.setXYZ(
      i,
      x * SX * HEAD_R * k * 1.04 + HEAD_CENTER.x,
      y * SY * HEAD_R * k + HEAD_CENTER.y + 0.004,
      z * SZ * HEAD_R * k * zf + HEAD_CENTER.z - 0.004
    );
  }

  // Weld the seam and the crown so the shading is smooth all the way round.
  src.deleteAttribute("uv");
  src.deleteAttribute("normal");
  const g = mergeVertices(src, 1e-6);
  src.dispose();
  g.computeVertexNormals();
  return g;
}
