// The three plants of the garden, made of clay pieces with vertex colours. Every piece belongs to a growth stage
// (0 = the wooden marker in fresh soil, 1..6 = the stages), so a pot shows all the pieces up to its stage as one
// merged mesh (one draw call) and a new stage can grow out of the soil as a second mesh. Origin: soil centre, y up,
// the camera looks from +z. The same seed always grows the same plant.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';

const UP = new THREE.Vector3(0, 1, 0);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const col = new THREE.Color(), col2 = new THREE.Color();

/** A basis whose z axis points along dir and whose y axis leans up (leaf faces look at the sky). */
function orient(dir, at, roll = 0, scale = 1) {
  const z = dir.clone().normalize();
  const x = new THREE.Vector3().crossVectors(UP, z);
  if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
  x.normalize();
  const y = new THREE.Vector3().crossVectors(z, x);
  const m = new THREE.Matrix4().makeBasis(x, y, z);
  if (roll) m.multiply(new THREE.Matrix4().makeRotationZ(roll));
  if (scale !== 1) m.multiply(new THREE.Matrix4().makeScale(scale, scale, scale));
  m.setPosition(at);
  return m;
}

/** Non-indexed, position + normal + color only, so everything merges. */
function finish(g, paint) {
  g.computeVertexNormals();
  const n = g.toNonIndexed(); g.dispose();
  for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') n.deleteAttribute(k);
  if (!n.attributes.color) {
    const p = n.attributes.position, a = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { paint(p.getX(i), p.getY(i), p.getZ(i), col); a.set([col.r, col.g, col.b], i * 3); }
    n.setAttribute('color', new THREE.BufferAttribute(a, 3));
  }
  return n;
}
const placed = (g, m) => { g.applyMatrix4(m); return g; };

/** A clay leaf along +z from the origin: cupped across, arched down toward the tip, darker at the base. */
function leafGeo(len, wid, { shape = 'ovate', cup = 0.35, arch = 0.18, c0, c1, seg = [6, 5] }) {
  const g = new THREE.SphereGeometry(1, seg[0], seg[1]);
  const p = g.attributes.position, cs = new Float32Array(p.count * 3), a = new THREE.Color(c0), b = new THREE.Color(c1);
  for (let i = 0; i < p.count; i++) {
    const sx = p.getX(i), sy = p.getY(i), sz = p.getZ(i), t = (sy + 1) / 2;
    const k = shape === 'ovate' ? 1.15 - 0.55 * t : shape === 'round' ? 1.05 - 0.15 * t : 1;
    const X = sx * wid / 2 * k;
    const Y = sz * wid * 0.07 + cup * sx * sx * wid * 0.35 - arch * t * t * len;
    p.setXYZ(i, X, Y, t * len);
    col.copy(a).lerp(b, Math.min(1, t * 1.2));
    if (sz < 0) col.multiplyScalar(0.72);
    cs.set([col.r, col.g, col.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(cs, 3));
  return finish(g);
}

/** A tapered tube along a curve (stems, trunk, branches). */
function stemGeo(points, r0, r1, color, color1 = color, radial = 5) {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = Math.max(3, points.length * 3);
  const g = new THREE.TubeGeometry(curve, segs, 1, radial, false);
  const p = g.attributes.position, cs = new Float32Array(p.count * 3), c0 = new THREE.Color(color), c1 = new THREE.Color(color1);
  const ring = radial + 1;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs, c = curve.getPointAt(u), r = r0 + (r1 - r0) * u;
    col.copy(c0).lerp(c1, u);
    for (let j = 0; j < ring; j++) {
      const k = i * ring + j;
      p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r);
      cs.set([col.r, col.g, col.b], k * 3);
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(cs, 3));
  return finish(g);
}

function blobGeo(rx, ry, rz, paint, seg = [8, 6]) {
  const g = new THREE.SphereGeometry(1, seg[0], seg[1]);
  g.scale(rx, ry, rz);
  return finish(g, paint);
}
const solid = hex => (x, y, z, out) => out.set(hex);

/** The wooden marker stuck in the soil of a planted pot. */
function stick(rnd) {
  const g = new THREE.BoxGeometry(0.03, 0.16, 0.008);
  g.translate(0, 0.06, 0);
  return placed(finish(g, (x, y, z, o) => o.set(y > 0.1 ? '#e9d3a8' : '#c9a777')), new THREE.Matrix4().makeRotationZ(-0.25).setPosition(-0.12 + rnd() * 0.02, 0, 0.1));
}

/** Five white petals and a soft yellow heart, facing +z. */
function jasmineFlower(scale = 1) {
  const parts = [];
  for (let k = 0; k < 5; k++) {
    const a = k * Math.PI * 2 / 5 + 0.3;
    const pg = leafGeo(0.05, 0.034, { shape: 'round', cup: -0.25, arch: -0.05, c0: '#efe7d2', c1: '#fffdf6', seg: [5, 4] });
    parts.push(placed(pg, orient(V(Math.cos(a), Math.sin(a), 0.45), V(0, 0, 0))));
  }
  parts.push(blobGeo(0.012, 0.012, 0.01, solid('#f2d27a'), [6, 4]).translate(0, 0, 0.012));
  const g = mergeGeometries(parts); parts.forEach(x => x.dispose());
  if (scale !== 1) g.scale(scale, scale, scale);
  return g;
}

const rand = (rnd, a, b) => a + (b - a) * rnd();

// ---------- فُل ----------
function jasmine(rnd) {
  const P = [{ s: 0, g: stick(rnd) }];
  const flower = jasmineFlower(1.1);
  const plan = [null,
    { n: 2, len: [0.1, 0.13], pairs: 2, spread: 0.3 },
    { n: 3, len: [0.16, 0.21], pairs: 3, spread: 0.55 },
    { n: 4, len: [0.22, 0.29], pairs: 3, spread: 0.8, tip: 'bud' },
    { n: 4, len: [0.25, 0.33], pairs: 3, spread: 0.95, tip: 'flower' },
    { n: 4, len: [0.27, 0.36], pairs: 3, spread: 1.05, tip: 'flower', more: 4 },
    { n: 4, len: [0.3, 0.4], pairs: 2, spread: 0.7, tip: 'flower', more: 7 }];
  let az = rnd() * 6.28;
  const tips = [];
  for (let s = 1; s <= 6; s++) {
    const pl = plan[s];
    for (let k = 0; k < pl.n; k++) {
      az += 2.4 + rnd() * 0.5;
      const th = pl.spread * (0.55 + rnd() * 0.45), L = rand(rnd, ...pl.len);
      const dir = V(Math.sin(th) * Math.cos(az), Math.cos(th), Math.sin(th) * Math.sin(az));
      const mid = dir.clone().multiplyScalar(L * 0.5).add(V(0, L * 0.12, 0));
      const end = dir.clone().multiplyScalar(L).add(V(0, L * (0.1 - th * 0.12), 0));
      P.push({ s, g: stemGeo([V(0, 0, 0), mid, end], 0.008, 0.004, '#5b6b2c', '#6f8a35', 4) });
      const curve = new THREE.CatmullRomCurve3([V(0, 0, 0), mid, end]);
      for (let j = 0; j < pl.pairs; j++) {
        const u = 0.35 + 0.6 * (j + 1) / (pl.pairs + 0.6), at = curve.getPointAt(Math.min(0.98, u)), tan = curve.getTangentAt(Math.min(0.98, u));
        const side = new THREE.Vector3().crossVectors(tan, UP).normalize();
        if (side.lengthSq() < 0.1) side.set(1, 0, 0);
        const rot = j % 2 ? side.clone().applyAxisAngle(tan, Math.PI / 2) : side;
        for (const sg of [1, -1]) {
          const d = rot.clone().multiplyScalar(sg).addScaledVector(tan, 0.8).add(V(0, 0.25, 0));
          P.push({ s, g: placed(leafGeo(rand(rnd, 0.075, 0.095), rand(rnd, 0.042, 0.052), { c0: '#2d5424', c1: '#4f8a38', cup: 0.4, arch: 0.2 }), orient(d, at)) });
        }
      }
      if (pl.tip === 'bud') P.push({ s, g: placed(blobGeo(0.014, 0.014, 0.03, (x, y, z, o) => o.set(z > 0.01 ? '#f6ecdf' : '#e2c3b3')), orient(dir, end)) });
      if (pl.tip === 'flower') tips.push({ s, at: end, dir });
    }
    for (const t of tips.filter(t => t.s === s)) {
      const face = t.dir.clone().add(V(0, 0.9, 0.7)).normalize();
      P.push({ s, g: placed(flower.clone(), orient(face, t.at, rnd() * 6)) });
    }
    // more flowers tucked into the bush, mostly on the side that faces you
    for (let k = 0; k < (pl.more || 0); k++) {
      const a = rnd() * Math.PI * 1.6 - Math.PI * 1.3, r = rand(rnd, 0.1, 0.22), y = rand(rnd, 0.12, 0.32);
      const at = V(Math.cos(a) * r, y, -Math.sin(a) * r * 0.8 + 0.05);
      P.push({ s, g: placed(flower.clone(), orient(V(at.x * 1.5, 1, Math.max(0.5, at.z * 3 + 0.8)), at, rnd() * 6, rand(rnd, 0.85, 1.05))) });
    }
  }
  flower.dispose();
  return P;
}

// ---------- ريحان ----------
function basil(rnd) {
  const P = [{ s: 0, g: stick(rnd) }];
  const L = (s, at, dir, len, light = 0) => P.push({ s, g: placed(leafGeo(len, len * 0.78, { shape: 'round', cup: 0.75, arch: 0.22, c0: light ? '#4f8a2c' : '#3f7a28', c1: light ? '#a6cf5e' : '#8cbf4e' }), orient(dir, at, rand(rnd, -0.3, 0.3))) });
  P.push({ s: 1, g: stemGeo([V(0, 0, 0), V(0, 0.05, 0)], 0.007, 0.006, '#6c8f35') });
  L(1, V(0, 0.05, 0), V(1, 0.5, 0.3), 0.06, 1); L(1, V(0, 0.05, 0), V(-1, 0.5, -0.2), 0.06, 1);
  P.push({ s: 2, g: stemGeo([V(0, 0, 0), V(0.005, 0.08, 0), V(0, 0.14, 0.005)], 0.009, 0.006, '#6c8f35') });
  for (const [y, a] of [[0.09, 0.4], [0.14, 2.0]]) for (const sg of [1, -1]) L(2, V(0, y, 0), V(Math.cos(a) * sg, 0.7, Math.sin(a) * sg), 0.075, 1);
  // the bush: layers of cupped leaves on a growing dome
  const layer = (s, n, R, cy, len) => {
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n, el = Math.asin(0.15 + f * 0.85), az = i * 2.39996 + rnd() * 0.3;
      const nrm = V(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
      const at = nrm.clone().multiplyScalar(R * rand(rnd, 0.8, 1)).add(V(0, cy, 0));
      L(s, at, nrm.clone().add(V(0, 0.55, 0)), len * rand(rnd, 0.85, 1.1), i % 3 === 0);
    }
  };
  P.push({ s: 3, g: stemGeo([V(0, 0, 0), V(0, 0.1, 0)], 0.012, 0.01, '#5f7f30') });
  layer(3, 14, 0.12, 0.07, 0.085);
  layer(4, 20, 0.17, 0.09, 0.095);
  layer(5, 26, 0.21, 0.1, 0.1);
  layer(6, 10, 0.16, 0.2, 0.09);
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7 + 0.5, base = V(Math.cos(a) * 0.08, 0.28, Math.sin(a) * 0.08 + 0.03), top = base.clone().add(V(Math.cos(a) * 0.04, 0.13, Math.sin(a) * 0.03));
    P.push({ s: 6, g: stemGeo([base, base.clone().lerp(top, 0.5).add(V(0, 0, 0.005)), top], 0.006, 0.004, '#6c8f35', '#7e8f4a', 4) });
    for (let j = 0; j < 4; j++) {
      const at = base.clone().lerp(top, 0.3 + j * 0.22);
      P.push({ s: 6, g: blobGeo(0.02 - j * 0.003, 0.012, 0.02 - j * 0.003, (x, y, z, o) => o.set(y > 0 ? '#f3eef4' : '#c9b8d6'), [6, 4]).translate(at.x, at.y, at.z) });
    }
  }
  return P;
}

// ---------- شجرة مانجا ----------
function mango(rnd) {
  const P = [{ s: 0, g: stick(rnd) }];
  const leaf = (s, at, dir, len, bronze) => P.push({ s, g: placed(leafGeo(len, len * 0.27, { shape: 'lance', cup: 0.3, arch: 0.32, c0: bronze ? '#7a3a28' : '#24461f', c1: bronze ? '#c0773f' : '#4f7f36', seg: [6, 6] }), orient(dir, at, rand(rnd, -0.4, 0.4))) });
  const whorl = (s, at, n, len, up = 0.25, bronze = false, bias = V(0, 0, 0)) => {
    const a0 = rnd() * 6.28;
    for (let k = 0; k < n; k++) {
      const a = a0 + k * Math.PI * 2 / n + rand(rnd, -0.2, 0.2);
      leaf(s, at, V(Math.cos(a), up + rand(rnd, -0.15, 0.15), Math.sin(a)).add(bias), len * rand(rnd, 0.85, 1.1), bronze);
    }
  };
  P.push({ s: 1, g: stemGeo([V(0, 0, 0), V(0.01, 0.1, 0), V(0, 0.17, 0)], 0.009, 0.006, '#6d5a35', '#8a6a3a') });
  leaf(1, V(0, 0.17, 0), V(1, 0.45, 0.2), 0.12, true); leaf(1, V(0, 0.17, 0), V(-1, 0.4, 0.1), 0.12, true);
  P.push({ s: 2, g: stemGeo([V(0, 0.15, 0), V(-0.005, 0.24, 0), V(0, 0.32, 0.005)], 0.008, 0.006, '#7a6238', '#8a6a3a') });
  whorl(2, V(0, 0.32, 0), 5, 0.14, 0.35, true);
  // a woody trunk, then branches that end in whorls of long leaves
  P.push({ s: 3, g: stemGeo([V(0, 0, 0), V(0.012, 0.25, 0), V(-0.008, 0.5, 0.004), V(0, 0.62, 0)], 0.03, 0.014, '#5a3d28', '#7a5a3c', 6) });
  const branch = (s, y, az, len, rise, n, bronze = false) => {
    const base = V(0, y, 0), d = V(Math.cos(az), rise, Math.sin(az)).normalize();
    const end = base.clone().addScaledVector(d, len), mid = base.clone().addScaledVector(d, len * 0.5).add(V(0, len * 0.08, 0));
    P.push({ s, g: stemGeo([base, mid, end], 0.012, 0.006, '#5f4129', '#7a5a3c', 5) });
    whorl(s, end, n, 0.16, 0.3, bronze, d.clone().multiplyScalar(0.5));
    return end;
  };
  const ends = [];
  for (const [s, y, az, len, rise, n, br] of [
    [3, 0.44, 0.3, 0.2, 0.9, 6], [3, 0.5, 2.5, 0.2, 0.9, 6], [3, 0.56, 4.4, 0.18, 1.1, 6],
    [4, 0.48, 1.4, 0.26, 0.6, 7], [4, 0.58, 3.5, 0.24, 0.8, 7], [4, 0.62, 5.5, 0.2, 1.3, 6],
    [5, 0.52, 5.0, 0.3, 0.5, 7], [5, 0.6, 0.9, 0.3, 0.55, 7], [5, 0.64, 2.9, 0.28, 0.7, 7], [5, 0.62, 4.0, 0.22, 1.6, 6, true],
    [6, 0.55, 3.0, 0.32, 0.45, 6], [6, 0.58, 0.0, 0.3, 0.5, 6],
  ]) ends.push({ s, at: branch(s, y, az, len, rise, n, br) });
  whorl(3, V(0, 0.62, 0), 6, 0.15, 0.6);
  whorl(5, V(0, 0.7, 0), 6, 0.15, 0.9, true);
  // a few small mangoes at the last stage, hanging under the leaves on the side that faces you
  for (const e of ends.filter(e => e.s >= 4).slice(0, 6).filter((e, i) => i !== 2)) {
    const top = e.at.clone().add(V(0, -0.02, 0)), at = top.clone().add(V(rand(rnd, -0.02, 0.02), -0.1, 0.03));
    P.push({ s: 6, g: stemGeo([top, top.clone().lerp(at, 0.5).add(V(0.01, 0, 0)), at.clone().add(V(0, 0.04, 0))], 0.004, 0.003, '#5a5a2a') });
    P.push({ s: 6, g: blobGeo(0.036, 0.05, 0.032, (x, y, z, o) => { o.set('#8fae46').lerp(col2.set('#efb23c'), Math.min(1, 0.4 - y * 8)); if (z > 0.01 && x > -0.01) o.lerp(col2.set('#d65a35'), 0.45); }, [10, 8]).rotateZ(0.25).translate(at.x, at.y, at.z) });
  }
  return P;
}

const MAKERS = { jasmine, basil, mango };
/** All the pieces of one plant: [{ s, g }]. */
export function plantParts(kind, rnd) { return (MAKERS[kind] || jasmine)(rnd); }
/** Merge the pieces whose stage is in [from, to] into one geometry (or null). */
export function mergeStages(parts, from, to) {
  const list = parts.filter(p => p.s >= from && p.s <= to).map(p => p.g);
  if (!list.length) return null;
  const g = mergeGeometries(list, false);
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}
export function disposeParts(parts) { parts.forEach(p => p.g.dispose()); }
