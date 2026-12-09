// الجنينة in 3D: a small whitewashed courtyard in old Egypt at the real time of day. A blue-green arched gate with
// morning glory over it, a jasmine climbing the lime wall, a زير on its iron stand, glazed cement tiles, and three
// terracotta pots on an olive-painted bench. Static pieces are merged per material with vertex colours (few draw
// calls); each plant is one mesh (two while a new stage grows out of the soil).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';
import { plantParts, mergeStages, disposeParts } from './plants.js';

import { POT_X } from './scene-const.js';
export { POT_X };
const BENCH = { y: 0.5, z: -0.85, len: 1.95, d: 0.44 };
const WALL = { z: -1.6, h: 2.5, t: 0.24, w: 6.4 };
const POTS = [{ r: 0.2, h: 0.32 }, { r: 0.2, h: 0.31 }, { r: 0.23, h: 0.36 }];
const soilY = i => BENCH.y + POTS[i].h - 0.035;
const ZIR = { x: 1.36, z: -1.08 };
const S = [1, 0.84, 0.89, 0.93, 0.96, 0.985, 1].map(k => k * 1.12);
const VIEW = {
  all: { look: [0, 1.3, -0.9], pos: [0, 1.66, 3.25], half: 1.44, lift: 0 },
};

export function build3D(ctx, { tod }) {
  const { kit, util } = ctx;
  const st = kit.stage({ fov: 50, near: 0.1, far: 60 });
  const { scene, camera, renderer } = st;
  const hi = st.quality === 'high';
  const reduced = ctx.reduced;
  const gsap = window.gsap;
  const rnd = util.seeded('garden-v1');
  const night = tod === 'night', maghrib = tod === 'maghrib';

  // ---------- light: the kit's preset, a soft sky for image-based light, a lantern after sunset ----------
  const L = kit.lights(st, tod, { size: 3.4, center: [0, 0.6, -0.9] });
  L.sun.shadow.bias = -0.0005; L.sun.shadow.normalBias = 0.02;
  const env = makeEnv(st, tod);
  scene.environment = env.texture; scene.environmentIntensity = night ? 0.25 : 0.5;
  L.hemi.intensity *= night ? 0.9 : 0.6;
  if (tod === 'day') L.sun.intensity = 2.3;
  const lampAt = new THREE.Vector3(-0.86, 1.98, WALL.z + WALL.t / 2 + 0.16);
  let lampLight = null;
  if (night || (maghrib && hi)) { lampLight = new THREE.PointLight('#ffb867', night ? 2.6 : 1.2, 6, 1.6); lampLight.position.copy(lampAt).add(new THREE.Vector3(0, -0.1, 0.2)); scene.add(lampLight); }

  // ---------- textures ----------
  const wallTex = st.tex((g, w, h) => {
    g.fillStyle = '#efe6d3'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '190,165,130' : '255,252,240'},${0.04 + rnd() * 0.07})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 6 + rnd() * 40, 4 + rnd() * 22, rnd() * 3, 0, 7); g.fill(); }
    // lime-washed ochre dado with a worn top edge, and rising damp under it
    const dy = h * 0.8;
    g.fillStyle = '#d8b276'; g.beginPath(); g.moveTo(0, dy);
    for (let x = 0; x <= w; x += 8) g.lineTo(x, dy + (rnd() - 0.5) * 2.5);
    g.lineTo(w, h); g.lineTo(0, h); g.fill();
    g.fillStyle = 'rgba(122,80,45,.55)'; g.fillRect(0, dy - 2, w, 2);
    const damp = g.createLinearGradient(0, h * 0.86, 0, h); damp.addColorStop(0, 'rgba(110,80,50,0)'); damp.addColorStop(1, 'rgba(110,80,50,.35)'); g.fillStyle = damp; g.fillRect(0, h * 0.86, w, h * 0.14);
    // plaster fallen off in two places: mud bricks show through
    for (const [px, py, pw, ph] of [[w * 0.12, h * 0.3, 46, 26], [w * 0.8, h * 0.55, 38, 22]]) {
      g.fillStyle = '#d9c3a0'; g.beginPath(); g.ellipse(px, py, pw * 0.62, ph * 0.66, 0, 0, 7); g.fill();
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const bx = px - pw / 2 + c * 12 + (r % 2) * 6, by = py - ph / 2 + r * 7; if (((bx - px) / (pw * 0.55)) ** 2 + ((by - py + 3) / (ph * 0.55)) ** 2 < 1) { g.fillStyle = `hsl(${18 + rnd() * 8},${38 + rnd() * 10}%,${48 + rnd() * 8}%)`; g.fillRect(bx, by, 10, 5); } }
    }
    g.strokeStyle = 'rgba(120,95,70,.25)'; g.lineWidth = 1;
    for (let i = 0; i < 5; i++) { let x = rnd() * w, y = rnd() * h * 0.6; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 14; y += 5 + rnd() * 8; g.lineTo(x, y); } g.stroke(); }
  }, 512, 200);
  const bump = st.tex((g, w) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, w); for (let i = 0; i < 2200; i++) { const v = 95 + rnd() * 90 | 0; g.fillStyle = `rgba(${v},${v},${v},.45)`; g.beginPath(); g.arc(rnd() * w, rnd() * w, 1 + rnd() * 5, 0, 7); g.fill(); } }, 256);
  bump.colorSpace = THREE.NoColorSpace; bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.set(4, 1.6);
  const woodTex = st.tex((g, w, h) => {
    g.fillStyle = '#ece0c8'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { const y = rnd() * h; g.strokeStyle = `rgba(80,60,30,${0.05 + rnd() * 0.14})`; g.lineWidth = 0.6 + rnd() * 2; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 2.5); g.stroke(); }
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(150,110,70,${0.25 + rnd() * 0.3})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 3 + rnd() * 10, 1 + rnd() * 3, 0, 0, 7); g.fill(); }
  }, 256);
  woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;
  const tileTex = st.tex((g, w) => {
    const n = 2, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      g.save(); g.translate(i * s, j * s); g.beginPath(); g.rect(0, 0, s, s); g.clip();
      const k = rnd() * 8;
      g.fillStyle = `hsl(40,45%,${86 - k}%)`; g.fillRect(0, 0, s, s);
      for (const [cx, cy] of [[0, 0], [s, 0], [0, s], [s, s]]) {
        g.fillStyle = '#ad5236'; g.beginPath(); g.arc(cx, cy, s * 0.31, 0, 7); g.fill();
        g.fillStyle = `hsl(40,45%,${86 - k}%)`; g.beginPath(); g.arc(cx, cy, s * 0.21, 0, 7); g.fill();
        g.fillStyle = '#d29a35'; g.beginPath(); g.arc(cx, cy, s * 0.13, 0, 7); g.fill();
      }
      g.fillStyle = '#3e7d76';
      for (let a = 0; a < 4; a++) { g.beginPath(); g.ellipse(s / 2 + Math.cos(a * Math.PI / 2) * s * 0.11, s / 2 + Math.sin(a * Math.PI / 2) * s * 0.11, s * 0.1, s * 0.1, 0, 0, 7); g.fill(); }
      g.fillStyle = '#2b5e58';
      for (let a = 0; a < 4; a++) { const an = Math.PI / 4 + a * Math.PI / 2; g.beginPath(); g.moveTo(s / 2, s / 2); g.lineTo(s / 2 + Math.cos(an - 0.22) * s * 0.2, s / 2 + Math.sin(an - 0.22) * s * 0.2); g.lineTo(s / 2 + Math.cos(an) * s * 0.27, s / 2 + Math.sin(an) * s * 0.27); g.lineTo(s / 2 + Math.cos(an + 0.22) * s * 0.2, s / 2 + Math.sin(an + 0.22) * s * 0.2); g.fill(); }
      g.fillStyle = '#efe0bd'; g.beginPath(); g.arc(s / 2, s / 2, s * 0.045, 0, 7); g.fill();
      for (let q = 0; q < 140; q++) { g.fillStyle = `rgba(${rnd() < 0.6 ? '70,45,25' : '255,250,235'},${rnd() * 0.12})`; g.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 3, 1 + rnd() * 2); }
      g.restore();
    }
    g.strokeStyle = 'rgba(90,62,40,.75)'; g.lineWidth = 2.5;
    for (let k = 0; k <= n; k++) { g.beginPath(); g.moveTo(k * s, 0); g.lineTo(k * s, w); g.moveTo(0, k * s); g.lineTo(w, k * s); g.stroke(); }
  }, 256);
  tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
  const soilTex = st.tex((g, w) => { g.fillStyle = '#9a8a7a'; g.fillRect(0, 0, w, w); for (let i = 0; i < 500; i++) { const v = rnd(); g.fillStyle = v < 0.5 ? `rgba(40,25,15,${0.2 + rnd() * 0.4})` : `rgba(255,240,220,${rnd() * 0.25})`; g.beginPath(); g.arc(rnd() * w, rnd() * w, 0.6 + rnd() * 2.2, 0, 7); g.fill(); } }, 128);
  soilTex.wrapS = soilTex.wrapT = THREE.RepeatWrapping;

  // ---------- materials ----------
  const M = {
    wall: new THREE.MeshStandardMaterial({ map: wallTex, bumpMap: bump, bumpScale: 1.3, roughness: 0.96, envMapIntensity: 0.6 }),
    matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }),
    wood: new THREE.MeshStandardMaterial({ vertexColors: true, map: woodTex, roughness: 0.78 }),
    leaf: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
    iron: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.45 }),
    tile: new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.34, envMapIntensity: 0.9 }),
    sil: new THREE.MeshBasicMaterial({ color: night ? '#211a35' : maghrib ? '#9a6476' : '#c9b49a', fog: false }),
    lamp: new THREE.MeshStandardMaterial({ color: '#f6dca0', roughness: 0.4, emissive: '#ffb257', emissiveIntensity: night ? 1.6 : maghrib ? 0.9 : 0 }),
    brass: new THREE.MeshStandardMaterial({ color: '#c99a3e', roughness: 0.3, metalness: 0.8, envMapIntensity: 1.3 }),
  };

  // ---------- helpers ----------
  const temps = [];
  const geo = g => (temps.push(g), g);
  const boxes = new Map();
  const box = (w, h, d, r = 0.02) => {
    const k = `${w}|${h}|${d}|${r}`;
    if (!boxes.has(k)) { const rr = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001); boxes.set(k, geo(rr >= 0.008 ? new RoundedBoxGeometry(w, h, d, rr >= 0.04 && hi ? 2 : 1, rr) : new THREE.BoxGeometry(w, h, d))); }
    return boxes.get(k);
  };
  const B = vbatch();
  // a leaf flat against the wall: hanging, swung by `swing` in the wall plane, tipped out toward you
  const W = (x, y, z, swing, out) => new THREE.Matrix4().makeRotationZ(swing).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2 - out)).setPosition(x, y, z);
  const T = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));

  // ---------- floor and wall ----------
  const floor = new THREE.Mesh(geo(new THREE.PlaneGeometry(8, 6)), M.tile);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 1.4); floor.receiveShadow = true; scene.add(floor);
  tileTex.repeat.set(8 / 0.84, 6 / 0.84);
  const wall = new THREE.Mesh(geo(new THREE.BoxGeometry(WALL.w, WALL.h, WALL.t)), M.wall);
  wall.position.set(0, WALL.h / 2, WALL.z); wall.receiveShadow = wall.castShadow = true; scene.add(wall);
  const front = WALL.z + WALL.t / 2;
  B.add(box(WALL.w + 0.1, 0.12, WALL.t + 0.12, 0.04), M.matte, '#dccaa6', T(0, WALL.h + 0.04, WALL.z));
  B.add(box(WALL.w + 0.02, 0.08, WALL.t + 0.04, 0.03), M.matte, '#c9b28a', T(0, WALL.h - 0.06, WALL.z));
  B.add(box(WALL.w, 0.07, 0.05, 0.02), M.matte, '#b99b72', T(0, 0.035, front + 0.02));

  // ---------- the gate: blue-green planks under a stone arch, a sunburst fanlight, iron studs and a ring ----------
  const GW = 0.96, GH = 1.7, gz = front + 0.012;
  B.add(box(GW + 0.06, GH, 0.03, 0.005), M.matte, '#22403c', T(0, GH / 2, gz - 0.005));
  for (let i = 0; i < 6; i++) {
    const w = GW / 6, c = ['#4b8a82', '#447f78', '#51908a'][i % 3];
    B.add(box(w - 0.008, GH - 0.04, 0.04, 0.008), M.wood, c, T(-GW / 2 + w * (i + 0.5), GH / 2, gz + 0.012));
  }
  for (const y of [0.32, 1.0, 1.55]) B.add(box(GW - 0.04, 0.07, 0.03, 0.01), M.wood, '#2f625d', T(0, y, gz + 0.04));
  B.add(box(0.025, GH - 0.06, 0.035, 0.008), M.wood, '#25504b', T(0, GH / 2, gz + 0.045));
  for (const y of [0.32, 1.0, 1.55]) for (let i = 0; i < 6; i++) B.add(geo(new THREE.SphereGeometry(0.011, 6, 4)), M.iron, '#2a2522', T(-GW / 2 + 0.08 + i * (GW - 0.16) / 5, y, gz + 0.058));
  B.add(geo(new THREE.TorusGeometry(0.045, 0.007, 5, 14)), M.iron, '#3a302a', T(0.08, 1.0, gz + 0.065));
  const fan = geo(new THREE.CircleGeometry(GW / 2, 18, 0, Math.PI));
  B.add(fan, M.matte, '#203a37', T(0, GH, gz));
  for (let k = 1; k < 8; k++) { const a = k * Math.PI / 8; B.add(box(0.016, GW / 2 - 0.04, 0.02, 0.004), M.wood, '#4b8a82', T(Math.cos(a) * (GW / 4), GH + Math.sin(a) * (GW / 4), gz + 0.012, 0, 0, a - Math.PI / 2)); }
  B.add(geo(new THREE.TorusGeometry(GW / 2 - 0.02, 0.016, 5, 18, Math.PI)), M.wood, '#2f625d', T(0, GH, gz + 0.015));
  B.add(geo(new THREE.TorusGeometry(GW / 2 + 0.06, 0.07, 6, 22, Math.PI)), M.matte, '#e3d3b0', T(0, GH, front + 0.02, 0, 0, 0, [1, 1, 0.6]));
  for (const s of [-1, 1]) B.add(box(0.14, GH, 0.1, 0.03), M.matte, '#e3d3b0', T(s * (GW / 2 + 0.06), GH / 2, front + 0.02));
  B.add(box(GW + 0.42, 0.06, 0.34, 0.02), M.matte, '#cdb68e', T(0, 0.03, front + 0.15));

  // ---------- the lantern on the wall ----------
  B.add(box(0.03, 0.03, 0.2, 0.006), M.iron, '#2a2522', T(lampAt.x, lampAt.y + 0.2, front + 0.1));
  B.add(geo(new THREE.ConeGeometry(0.1, 0.09, 6)), M.iron, '#2f2824', T(lampAt.x, lampAt.y + 0.16, lampAt.z));
  B.add(geo(new THREE.CylinderGeometry(0.07, 0.05, 0.04, 6)), M.iron, '#2f2824', T(lampAt.x, lampAt.y - 0.12, lampAt.z));
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; B.add(box(0.008, 0.24, 0.008, 0.002), M.iron, '#2f2824', T(lampAt.x + Math.cos(a) * 0.075, lampAt.y, lampAt.z + Math.sin(a) * 0.075)); }
  const glass = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.07, 0.055, 0.22, 6)), M.lamp);
  glass.position.copy(lampAt); scene.add(glass);
  if (night || maghrib) st.glow(0xffb45e, night ? 0.95 : 0.6, { at: lampAt.toArray(), opacity: night ? 0.75 : 0.45 });

  // ---------- the bench, painted olive, worn to the wood ----------
  const bz = BENCH.z, by = BENCH.y, paint = '#7b8748';
  for (const dz of [-0.11, 0.11]) B.add(box(BENCH.len, 0.045, 0.21, 0.012), M.wood, dz > 0 ? '#86924f' : paint, T(0, by - 0.0225, bz + dz));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.add(box(0.06, by - 0.045, 0.06, 0.012), M.wood, paint, T(sx * (BENCH.len / 2 - 0.1), (by - 0.045) / 2, bz + sz * 0.16));
  for (const sz of [-1, 1]) B.add(box(BENCH.len - 0.24, 0.08, 0.025, 0.008), M.wood, '#6c7840', T(0, by - 0.085, bz + sz * 0.18));
  for (const sx of [-1, 1]) B.add(box(0.03, 0.04, 0.32, 0.008), M.wood, '#6c7840', T(sx * (BENCH.len / 2 - 0.1), 0.12, bz));
  B.add(box(BENCH.len - 0.24, 0.04, 0.03, 0.008), M.wood, '#6c7840', T(0, 0.12, bz));

  // ---------- three terracotta pots ----------
  POTS.forEach((p, i) => {
    const r = p.r, h = p.h, prof = [[0.001, 0], [r * 0.6, 0], [r * 0.66, 0.012], [r * 0.78, h * 0.3], [r * 0.9, h * 0.68], [r * 0.93, h * 0.8], [r * 1.05, h * 0.82], [r * 1.09, h * 0.9], [r * 1.07, h], [r * 0.93, h], [r * 0.9, h * 0.92]];
    const lg = geo(new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), hi ? 24 : 18));
    const tint = (x, y, z, o) => { o.set('#b25a3b'); if (y < h * 0.25) o.lerp(col.set('#8a4330'), 1 - y / (h * 0.25)); if (y > h * 0.8) o.set('#c26a48'); if (y > h * 0.98) o.set('#9d4c33'); };
    B.add(lg, M.matte, tint, T(POT_X[i], by, bz));
    st.blob(r * 2.6, r * 2.2, { at: [POT_X[i], by + 0.002, bz + 0.02], opacity: 0.35 });
  });

  // ---------- the زير on its iron stand, with a lid and a tin cup ----------
  const zirProf = [];
  for (let k = 0; k <= 14; k++) { const s = k / 14; zirProf.push(new THREE.Vector2(0.02 + 0.19 * Math.pow(Math.sin(Math.min(s / 0.86, 1) * Math.PI), 0.75) + 0.05 * smooth(0.86, 1, s), s * 0.64)); }
  B.add(geo(new THREE.LatheGeometry(zirProf, hi ? 22 : 16)), M.matte, (x, y, z, o) => { o.set('#d3b088'); if (y < 0.3) o.lerp(col.set('#a47e5c'), (0.3 - y) / 0.3); if (y > 0.6) o.set('#c09a72'); }, T(ZIR.x, 0.24, ZIR.z));
  B.add(geo(new THREE.CylinderGeometry(0.1, 0.1, 0.022, 16)), M.wood, '#7a5236', T(ZIR.x, 0.895, ZIR.z));
  B.add(geo(new THREE.CylinderGeometry(0.032, 0.028, 0.07, 10)), M.iron, '#b8b6aa', T(ZIR.x + 0.02, 0.94, ZIR.z + 0.02));
  B.add(geo(new THREE.TorusGeometry(0.165, 0.012, 5, 18)), M.iron, '#2a2522', T(ZIR.x, 0.37, ZIR.z, Math.PI / 2));
  B.add(geo(new THREE.TorusGeometry(0.2, 0.01, 5, 18)), M.iron, '#2a2522', T(ZIR.x, 0.1, ZIR.z, Math.PI / 2));
  for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3 + 0.4; B.add(geo(new THREE.CylinderGeometry(0.011, 0.011, 0.45, 5)), M.iron, '#2a2522', T(ZIR.x + Math.cos(a) * 0.19, 0.215, ZIR.z + Math.sin(a) * 0.19, Math.sin(a) * 0.08, 0, -Math.cos(a) * 0.08)); }
  B.add(geo(new THREE.CylinderGeometry(0.12, 0.09, 0.035, 16)), M.matte, '#a5573a', T(ZIR.x, 0.018, ZIR.z));
  st.blob(0.7, 0.6, { at: [ZIR.x, 0.004, ZIR.z], opacity: 0.4 });

  // ---------- jasmine climbing the wall on the left ----------
  const JX = -1.38, JZ = front + 0.18;
  const flowerG = smallFlower();
  for (let k = 0; k < 6; k++) {
    const g = new THREE.IcosahedronGeometry(1, 1); jitter(g, rnd, 0.16);
    B.add(geo(g), M.leaf, ['#2e5426', '#36602b', '#2a4d23'][k % 3], T(JX + (rnd() - 0.5) * 0.45, 0.16 + rnd() * 0.6, JZ - 0.08 + rnd() * 0.08, rnd() * 3, rnd() * 3, 0, [0.16 + rnd() * 0.06, 0.14 + rnd() * 0.06, 0.12]));
  }
  const vines = [[JX + 0.1, 2.48], [JX - 0.25, 2.3], [JX + 0.35, 2.05]];
  for (const [vx, top] of vines) {
    const pts = []; for (let k = 0; k <= 5; k++) pts.push(new THREE.Vector3(JX + (vx - JX) * k / 5 + Math.sin(k * 1.7) * 0.05, 0.6 + (top - 0.6) * k / 5, front + 0.03));
    B.add(geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.012, 4)), M.matte, '#5b4a2e', T(0, 0, 0));
  }
  for (let k = 0; k < 84; k++) {
    const v = vines[k % 3], u = k < 36 ? rnd() * 0.35 : rnd(), y = 0.15 + u * (v[1] - 0.15), x = JX + (v[0] - JX) * Math.max(0, (y - 0.6) / (v[1] - 0.6)) + (rnd() - 0.5) * (y < 1 ? 0.55 : 0.28);
    const lg = leafG(0.09, 0.05, rnd() < 0.5 ? '#2d5424' : '#3f7230', '#5c9442');
    B.add(lg, M.leaf, null, W(x, y, front + 0.06 + (y < 1 ? rnd() * 0.25 : rnd() * 0.06), rnd() * 6.28, 0.3 + rnd() * 0.4));
    if (k % 2 === 0) B.add(flowerG, M.leaf, null, T(x + (rnd() - 0.5) * 0.06, y + 0.03, front + 0.1 + (y < 1 ? rnd() * 0.22 : 0.04), -0.2 - rnd() * 0.5, rnd() - 0.5, rnd() * 6, 1.15));
  }

  // ---------- morning glory over the gate and along the wall top ----------
  const mgPts = [new THREE.Vector3(GW / 2 + 0.16, 0.1, front + 0.06), new THREE.Vector3(GW / 2 + 0.17, 1.2, front + 0.08), new THREE.Vector3(GW / 2 + 0.05, GH + 0.35, front + 0.1), new THREE.Vector3(0, GH + GW / 2 + 0.13, front + 0.1), new THREE.Vector3(-0.5, GH + 0.5, front + 0.08), new THREE.Vector3(-0.9, WALL.h - 0.05, front + 0.06), new THREE.Vector3(-1.6, WALL.h + 0.05, front + 0.02)];
  const mg = new THREE.CatmullRomCurve3(mgPts);
  B.add(geo(new THREE.TubeGeometry(mg, 40, 0.01, 4)), M.matte, '#4f6a2c', T(0, 0, 0));
  const trumpet = trumpetG();
  for (let k = 0; k < 34; k++) {
    const u = 0.08 + k / 34 * 0.9, p = mg.getPointAt(u);
    const lg = leafG(0.085, 0.075, '#356b2a', '#6fa04a', 'round');
    B.add(lg, M.leaf, null, W(p.x + (rnd() - 0.5) * 0.12, p.y + (rnd() - 0.5) * 0.12, p.z + 0.03, (rnd() - 0.5) * 3, 0.25 + rnd() * 0.35));
    if (k % 3 === 1 && !night) B.add(trumpet, M.leaf, null, T(p.x + (rnd() - 0.5) * 0.08, p.y + 0.05, p.z + 0.07, 1.25 + rnd() * 0.3, 0, rnd() - 0.5));
  }

  // ---------- above the wall: a palm, a dome and a minaret far away ----------
  const palm = (x, z, s) => {
    const pts = []; for (let k = 0; k <= 6; k++) pts.push(new THREE.Vector3(x + Math.sin(k * 0.3) * 0.12 * s, k * 0.62 * s, z));
    B.add(geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.09 * s, 6)), M.matte, '#7a5a3e', T(0, 0, 0));
    const top = pts[6];
    for (let k = 0; k < 9; k++) { const a = k * Math.PI * 2 / 9 + 0.2; B.add(leafG(1.1 * s, 0.24 * s, '#3f5f2c', '#6f8a40', 'lance', 0.45), M.leaf, null, new THREE.Matrix4().compose(top, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a + Math.PI / 2, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.35, 0, 0))), new THREE.Vector3(1, 1, 1))); }
  };
  palm(-1.9, -3.2, 1.05);
  const far = vbatch();
  far.add(geo(new THREE.CylinderGeometry(0.42, 0.52, 7.2, 8)), M.sil, null, T(2.9, 3.6, -15));
  far.add(geo(new THREE.CylinderGeometry(0.75, 0.75, 0.22, 10)), M.sil, null, T(2.9, 6.2, -15));
  far.add(geo(new THREE.CylinderGeometry(0.34, 0.4, 1.5, 8)), M.sil, null, T(2.9, 7.6, -15));
  far.add(geo(new THREE.ConeGeometry(0.36, 1.1, 8)), M.sil, null, T(2.9, 8.9, -15));
  far.add(geo(new THREE.SphereGeometry(2.4, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2)), M.sil, null, T(-3.6, 3.4, -17));
  far.add(box(4.6, 3.4, 2, 0.05), M.sil, null, T(-3.6, 1.7, -17));
  for (let i = 0; i < 8; i++) far.add(box(1.6 + rnd() * 1.6, 3.2 + rnd() * 1.6, 1.5, 0.04), M.sil, null, T(-6 + i * 1.7, 1.6, -12 - rnd() * 3));
  far.flush(scene, false).forEach(m => { m.renderOrder = -1; });

  B.flush(scene, true);
  temps.forEach(g => g.dispose());
  flowerG.dispose(); trumpet.dispose();
  st.blob(BENCH.len + 0.5, 0.95, { at: [0, 0.006, bz], opacity: 0.3 });

  // ---------- pots: soil, plant, pick boxes ----------
  const uTime = { value: 0 }, uSway = { value: reduced ? 0 : 0.012 };
  const hot = new THREE.Group(); scene.add(hot);
  const P = POTS.map((p, i) => {
    const sm = new THREE.MeshStandardMaterial({ color: '#6e4b31', map: soilTex, roughness: 1 });
    const sg = new THREE.SphereGeometry(p.r * 0.93, 18, 3, 0, Math.PI * 2, 0, Math.PI / 2); sg.scale(1, 0.09, 1);
    const soil = new THREE.Mesh(sg, sm); soil.position.set(POT_X[i], soilY(i) - 0.008, bz); soil.receiveShadow = true; scene.add(soil);
    const root = new THREE.Group(); root.position.set(POT_X[i], soilY(i), bz); scene.add(root);
    const mat = plantMat(uTime, uSway);
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.5, 0.62), new THREE.MeshBasicMaterial());
    h.visible = false; h.position.set(POT_X[i], BENCH.y + 0.6, bz); h.userData.pot = i; hot.add(h);
    return { i, soil, sm, root, mat, parts: null, kind: null, info: null, wet: 0, wetTo: 0, droop: 0, top: 0.2, glow: null };
  });
  const DRY = new THREE.Color('#7a5436'), WET = new THREE.Color('#3a2518');

  function clearPlant(p) { for (const m of [...p.root.children]) { p.root.remove(m); m.geometry.dispose(); gsap?.killTweensOf(m.scale); } }
  function setPot(i, info, { from = null } = {}) {
    const p = P[i];
    p.info = info; p.wetTo = info.wet ? 1 : 0;
    if (info.empty) { clearPlant(p); p.top = 0.05; return; }
    if (p.kind !== info.kind) { if (p.parts) disposeParts(p.parts); p.parts = plantParts(info.kind, util.seeded(`garden-${info.kind}-${i}`)); p.kind = info.kind; }
    clearPlant(p);
    gsap?.killTweensOf(p.root.scale);
    const grow = from != null && info.stage > from && !reduced && gsap;
    const add = (g, fresh) => { if (!g) return null; const m = new THREE.Mesh(g, p.mat); m.castShadow = true; m.receiveShadow = true; p.root.add(m); return m; };
    add(mergeStages(p.parts, 0, grow ? from : info.stage));
    const all = mergeStages(p.parts, 0, info.stage); p.top = all ? all.boundingBox.max.y : 0.05; all?.dispose();
    if (grow) {
      const m = add(mergeStages(p.parts, from + 1, info.stage));
      if (m) { m.scale.setScalar(0.001); gsap.to(m.scale, { x: 1, y: 1, z: 1, duration: 1.6, ease: 'back.out(1.8)', delay: 0.15 }); }
      p.root.scale.setScalar(S[from]);
      gsap.to(p.root.scale, { x: S[info.stage], y: S[info.stage], z: S[info.stage], duration: 1.4, ease: 'back.out(2.2)' });
    } else {
      p.root.scale.setScalar(S[info.stage]);
      if (from != null && gsap && !reduced) gsap.fromTo(p.root.scale, { y: S[info.stage] * 0.94 }, { y: S[info.stage], duration: 1.1, ease: 'elastic.out(1, 0.45)' });
    }
  }

  // ---------- the brass watering can and the water ----------
  const can = new THREE.Group(); can.visible = false; scene.add(can);
  const canMesh = new THREE.Mesh(canGeo(), M.brass); canMesh.castShadow = true; can.add(canMesh);
  const TIP = new THREE.Vector3(-0.262, 0.2, 0), TIP0 = new THREE.Vector3(-0.2, 0.15, 0);
  const N = hi ? 90 : 60, dp = new Float32Array(N * 3).fill(-50), dv = new Float32Array(N * 3), dl = new Float32Array(N);
  const dropsG = new THREE.BufferGeometry(); dropsG.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dropTex = st.tex((g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(225,245,255,.9)'); gr.addColorStop(1, 'rgba(200,230,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }, 32);
  const drops = new THREE.Points(dropsG, new THREE.PointsMaterial({ map: dropTex, size: 0.03, color: night ? '#b8c8e8' : '#d8eef6', transparent: true, depthWrite: false, sizeAttenuation: true }));
  drops.frustumCulled = false; scene.add(drops);
  let canPot = -1, canK = 0, tilt = 0, flowing = false;
  const tip = new THREE.Vector3(), tip0 = new THREE.Vector3(), vdir = new THREE.Vector3();

  // ---------- small life: butterflies by day, fireflies at night ----------
  const flies = [];
  if (!night) for (const [c0, c1, ph] of [['#f6f0e2', '#3a3030', 0], ['#e6b43e', '#6a3a1e', 2.4]]) {
    const m = new THREE.Mesh(wingGeo(c0, c1), butterflyMat()); m.scale.setScalar(0.9); scene.add(m); flies.push({ m, ph });
  }
  let bugs = null;
  if (night) {
    const n = 14, pos = new Float32Array(n * 3), seed = Array.from({ length: n }, () => [rnd() * 6, rnd() * 6, rnd()]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const glowT = st.tex((c, w) => { const gr = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,200,1)'); gr.addColorStop(0.3, 'rgba(230,255,150,.6)'); gr.addColorStop(1, 'rgba(200,255,120,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, w); }, 32);
    bugs = { pts: new THREE.Points(g, new THREE.PointsMaterial({ map: glowT, size: 0.07, color: '#e8ff9a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })), pos, seed };
    bugs.pts.frustumCulled = false; scene.add(bugs.pts);
  }

  // ---------- camera ----------
  const cam = { px: 0, py: 0, pz: 0, lx: 0, ly: 0, lz: 0, hfov: 40, lift: 0 };
  const viewOf = i => {
    if (i < 0) { const v = VIEW.all, d = dist(v.pos, v.look); return { pos: v.pos, look: v.look, hfov: 2 * Math.atan(v.half / d) * 180 / Math.PI, lift: v.lift }; }
    const x = POT_X[i], top = Math.max(0.3, P[i].top * S[P[i].info?.stage || 0]), y = soilY(i) + Math.min(0.5, top * 0.45);
    const look = [x, y, BENCH.z], pos = [x * 0.8, y + 0.62 + top * 0.25, BENCH.z + 2.05 + top * 0.45];
    return { pos, look, hfov: 2 * Math.atan((0.6 + top * 0.18) / dist(pos, look)) * 180 / Math.PI, lift: 0.13 };
  };
  const fit = () => {
    const a = innerWidth / innerHeight, v = 2 * Math.atan(Math.tan(cam.hfov * Math.PI / 360) / a) * 180 / Math.PI;
    camera.fov = a < 1 ? Math.min(Math.max(v, 30), 82) : Math.min(Math.max(v * 0.8, 36), 54);
    camera.setViewOffset(innerWidth, innerHeight, 0, cam.lift * innerHeight, innerWidth, innerHeight);
    camera.updateProjectionMatrix();
  };
  const place = () => { camera.position.set(cam.px, cam.py, cam.pz); camera.lookAt(cam.lx, cam.ly, cam.lz); fit(); };
  st.onResize = fit;
  let focused = -2;
  function focus(i, instant = false) {
    const v = viewOf(i); focused = i;
    const to = { px: v.pos[0], py: v.pos[1], pz: v.pos[2], lx: v.look[0], ly: v.look[1], lz: v.look[2], hfov: v.hfov, lift: v.lift };
    gsap?.killTweensOf(cam);
    if (instant || reduced || !gsap) { Object.assign(cam, to); place(); return; }
    gsap.to(cam, { ...to, duration: 1.15, ease: 'power2.inOut', onUpdate: place });
  }

  // ---------- frame ----------
  const v3 = new THREE.Vector3();
  let last = performance.now();
  st.onFrame((dt0, t) => {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    uTime.value = t;
    for (const p of P) {
      if (Math.abs(p.wet - p.wetTo) > 0.001) { p.wet += (p.wetTo - p.wet) * Math.min(1, dt * (p.wetTo > p.wet ? 2.5 : 0.6)); }
      p.sm.color.copy(DRY).lerp(WET, p.wet);
      const dTo = p.info?.resting ? 1 : 0; p.droop += (dTo - p.droop) * Math.min(1, dt * 1.5);
      p.mat.userData.u.uDroop.value = p.droop;
      if (p.glow) { p.glow.material.opacity *= Math.exp(-dt * 1.4); p.glow.visible = p.glow.material.opacity > 0.01; }
    }
    // the can eases in above the pot, tilts with the finger, and pours from the rose
    const want = canPot >= 0 ? 1 : 0;
    canK += (want - canK) * Math.min(1, dt * 7);
    can.visible = canK > 0.02 && canPot >= 0;
    if (canPot >= 0) {
      const side = POT_X[canPot] > 0.01 ? -1 : 1;
      can.position.set(POT_X[canPot] + side * 0.34, soilY(canPot) + 0.3 + (1 - canK) * 0.25, BENCH.z + 0.14);
      can.scale.set(side * canK, canK, canK);
      can.rotation.set(0, side * -0.35, side * tilt * 0.95);
      can.updateMatrixWorld();
      tip.copy(TIP).applyMatrix4(can.matrixWorld); tip0.copy(TIP0).applyMatrix4(can.matrixWorld);
      vdir.subVectors(tip, tip0).normalize();
    }
    const floorY = canPot >= 0 ? soilY(canPot) : 0;
    let spawn = flowing && canPot >= 0 ? Math.ceil(dt * 70) : 0;
    for (let k = 0; k < N; k++) {
      if (dl[k] > 0) {
        dv[k * 3 + 1] -= 4.2 * dt;
        dp[k * 3] += dv[k * 3] * dt; dp[k * 3 + 1] += dv[k * 3 + 1] * dt; dp[k * 3 + 2] += dv[k * 3 + 2] * dt;
        dl[k] -= dt;
        if (dp[k * 3 + 1] < floorY || dl[k] <= 0) { dl[k] = 0; dp[k * 3 + 1] = -50; }
      } else if (spawn > 0) {
        spawn--; dl[k] = 1.2;
        dp[k * 3] = tip.x + (Math.random() - 0.5) * 0.03; dp[k * 3 + 1] = tip.y; dp[k * 3 + 2] = tip.z + (Math.random() - 0.5) * 0.03;
        const sp = 0.35 + Math.random() * 0.3;
        dv[k * 3] = vdir.x * sp + (Math.random() - 0.5) * 0.25; dv[k * 3 + 1] = vdir.y * sp; dv[k * 3 + 2] = vdir.z * sp + (Math.random() - 0.5) * 0.25;
      }
    }
    dropsG.attributes.position.needsUpdate = true;
    for (const f of flies) {
      const a = t * 0.33 + f.ph, x = Math.sin(a) * 0.95, y = 1.25 + Math.sin(t * 0.8 + f.ph) * 0.22 + Math.sin(t * 2.3 + f.ph) * 0.05, z = BENCH.z + 0.15 + Math.cos(a * 1.3) * 0.45;
      const nx = Math.sin(a + 0.05) * 0.95, nz = BENCH.z + 0.15 + Math.cos((a + 0.05) * 1.3) * 0.45;
      f.m.position.set(x, y, z); f.m.rotation.set(0, Math.atan2(nx - x, nz - z), 0);
      f.m.material.userData.u.uFlap.value = reduced ? 0.4 : 0.25 + Math.sin(t * 16 + f.ph) * 0.75;
    }
    if (bugs) {
      bugs.seed.forEach(([a, b, c], k) => { bugs.pos.set([Math.sin(t * 0.21 * (1 + c) + a) * 1.6, 0.5 + c * 1.6 + Math.sin(t * 0.5 + b) * 0.2, BENCH.z + 0.2 + Math.cos(t * 0.17 + b) * 0.6], k * 3); });
      bugs.pts.geometry.attributes.position.needsUpdate = true;
      bugs.pts.material.opacity = 0.6 + Math.sin(t * 2.1) * 0.3;
    }
  });
  focus(-1, true);

  // ---------- public view API (the 2D garden has the same one) ----------
  const toScreen = (x, y, z) => { v3.set(x, y, z).project(camera); return [(v3.x + 1) / 2 * innerWidth, (1 - v3.y) / 2 * innerHeight]; };
  return {
    kind: '3d',
    input: st.canvas,
    onFrame: fn => st.onFrame(fn),
    setPot,
    focus,
    /** Screen points under a pot (for its paper tag) and over its plant (for «ز ز ز»). */
    anchor(i) {
      const [x, y] = toScreen(POT_X[i], BENCH.y - 0.02, BENCH.z + BENCH.d / 2);
      const top = toScreen(POT_X[i], soilY(i) + P[i].top * P[i].root.scale.y + 0.06, BENCH.z);
      return { x, y, tx: top[0], ty: top[1] };
    },
    pick(x, y) { const h = st.pick(x, y, 'pot', hot); return h ? h.value : -1; },
    /** The can over pot i (or -1), its tilt 0..1, and whether water runs. */
    pour(i, k, on) { canPot = i; tilt = k; flowing = on; },
    wet(i, k) { P[i].wetTo = Math.max(P[i].wetTo, k); },
    celebrate(i) {
      const p = P[i];
      p.glow ||= st.glow(0xfff0b8, 0.9, { at: [POT_X[i], soilY(i) + 0.2, BENCH.z + 0.1], opacity: 0 });
      p.glow.position.y = soilY(i) + p.top * 0.6; p.glow.scale.setScalar(0.5 + p.top * 1.2);
      p.glow.material.opacity = 0.75;
    },
    debug: () => P.map(p => ({ kind: p.kind, stage: p.info?.stage ?? -1, height: +(p.top * p.root.scale.y).toFixed(3), tris: p.root.children.reduce((s, m) => s + m.geometry.attributes.position.count / 3, 0), droop: +p.droop.toFixed(2), wet: +p.wet.toFixed(2) })),
    dispose() {
      gsap?.killTweensOf(cam);
      P.forEach(p => { gsap?.killTweensOf(p.root.scale); p.root.children.forEach(m => gsap?.killTweensOf(m.scale)); if (p.parts) disposeParts(p.parts); p.parts = null; });
      scene.environment = null; env.dispose();
    },
  };
}

// ---------- helpers ----------
const col = new THREE.Color();
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Batch with per-piece colours (a hex, a paint function (x,y,z,out) in local space, or the geometry's own). */
function vbatch() {
  const groups = new Map();
  return {
    add(geo, mat, color, m4) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (!g.attributes.color) {
        const p = g.attributes.position, a = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) { if (typeof color === 'function') color(p.getX(i), p.getY(i), p.getZ(i), col); else col.set(color || '#ffffff'); a.set([col.r, col.g, col.b], i * 3); }
        g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      }
      g.applyMatrix4(m4);
      if (!groups.has(mat)) groups.set(mat, []);
      groups.get(mat).push(g);
    },
    flush(parent, shadows = true) {
      const out = [];
      for (const [mat, list] of groups) {
        const merged = mergeGeometries(list, false);
        list.forEach(g => g.dispose());
        if (!merged) continue;
        const m = new THREE.Mesh(merged, mat); m.castShadow = m.receiveShadow = shadows; m.matrixAutoUpdate = false;
        parent.add(m); out.push(m);
      }
      groups.clear();
      return out;
    },
  };
}

function jitter(g, rnd, k) {
  const p = g.attributes.position, seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!seen.has(key)) seen.set(key, 1 + (rnd() - 0.5) * 2 * k);
    const f = seen.get(key); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f);
  }
  g.computeVertexNormals();
}

/** A leaf along +z, cupped and arched, coloured base→tip (same idea as plants.js, for the wall plants). */
function leafG(len, wid, c0, c1, shape = 'ovate', arch = 0.18) {
  const g = new THREE.SphereGeometry(1, 6, 5), p = g.attributes.position, cs = new Float32Array(p.count * 3), a = new THREE.Color(c0), b = new THREE.Color(c1);
  for (let i = 0; i < p.count; i++) {
    const sx = p.getX(i), sy = p.getY(i), sz = p.getZ(i), t = (sy + 1) / 2, k = shape === 'ovate' ? 1.15 - 0.55 * t : shape === 'round' ? 1.1 - 0.3 * t : 1;
    p.setXYZ(i, sx * wid / 2 * k, sz * wid * 0.07 + 0.35 * sx * sx * wid * 0.35 - arch * t * t * len, t * len);
    col.copy(a).lerp(b, t); if (sz < 0) col.multiplyScalar(0.7); cs.set([col.r, col.g, col.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(cs, 3));
  g.computeVertexNormals();
  return g;
}
function smallFlower() {
  const parts = [];
  for (let k = 0; k < 5; k++) { const pg = leafG(0.035, 0.026, '#efe8d6', '#fffdf5', 'round', -0.05); pg.applyMatrix4(new THREE.Matrix4().makeRotationZ(k * Math.PI * 2 / 5).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2 + 0.35))); parts.push(pg.toNonIndexed()); pg.dispose(); }
  const c = new THREE.SphereGeometry(0.009, 5, 3).toNonIndexed(); const n = c.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([0.95, 0.82, 0.48], i * 3); c.setAttribute('color', new THREE.BufferAttribute(a, 3)); c.deleteAttribute('uv'); c.translate(0, 0, 0.006); parts.push(c);
  parts.forEach(x => x.deleteAttribute('uv'));
  const g = mergeGeometries(parts); parts.forEach(x => x.dispose());
  return g;
}
function trumpetG() {
  const g = new THREE.CylinderGeometry(0.05, 0.008, 0.075, 10, 1, false), p = g.attributes.position, a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)), top = p.getY(i) > 0.03; if (top && r < 0.016) col.set('#fbf6e8'); else if (top) col.set('#6d6cc0').lerp(new THREE.Color('#8f8fd8'), r / 0.05); else col.set('#9a8fd0').lerp(new THREE.Color('#e8e2f0'), 1 - (p.getY(i) + 0.0375) / 0.075 * 0.6); a.set([col.r, col.g, col.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

/** A brass watering can: lathe body with a dome, a long spout ending in a rose, and two handles. Spout toward −x. */
function canGeo() {
  const prof = [[0.001, 0], [0.085, 0], [0.09, 0.01], [0.095, 0.12], [0.092, 0.15], [0.07, 0.175], [0.035, 0.188], [0.001, 0.19]].map(([x, y]) => new THREE.Vector2(x, y));
  const parts = [new THREE.LatheGeometry(prof, 18)];
  const spout = new THREE.CylinderGeometry(0.011, 0.017, 0.2, 8); spout.rotateZ(Math.PI / 2 - 0.68); spout.translate(-0.155, 0.1, 0); parts.push(spout);
  const rose = new THREE.CylinderGeometry(0.03, 0.014, 0.035, 10); rose.rotateZ(Math.PI / 2 - 0.68); rose.translate(-0.245, 0.185, 0); parts.push(rose);
  const h1 = new THREE.TorusGeometry(0.07, 0.01, 5, 14, Math.PI); h1.translate(0, 0.17, 0); parts.push(h1);
  const h2 = new THREE.TorusGeometry(0.06, 0.01, 5, 12, Math.PI); h2.rotateZ(-Math.PI / 2); h2.translate(0.095, 0.08, 0); parts.push(h2);
  const list = parts.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k); return n; });
  const out = mergeGeometries(list); list.forEach(g => g.dispose()); parts.forEach(g => g.dispose());
  return out;
}

/** Plant material: leaves droop a little when the plant rests, and sway in a breeze. */
function plantMat(uTime, uSway) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
  m.userData.u = { uDroop: { value: 0 }, uTime, uSway };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.vertexShader = 'uniform float uDroop, uTime, uSway;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float gr2 = dot(transformed.xz, transformed.xz);
      transformed.y -= uDroop * (gr2 * 0.9 + 0.03 * smoothstep(0.1, 0.5, transformed.y));
      transformed.xz *= 1.0 + uDroop * 0.07;
      float gsw = sin(uTime * 1.3 + transformed.y * 4.0) * uSway * transformed.y;
      transformed.x += gsw; transformed.z += gsw * 0.4;`);
  };
  return m;
}

function wingGeo(c0, c1) {
  const s = new THREE.Shape();
  s.moveTo(0, 0.01); s.bezierCurveTo(0.03, 0.07, 0.1, 0.075, 0.095, 0.02); s.bezierCurveTo(0.09, -0.01, 0.07, -0.02, 0.05, -0.02);
  s.bezierCurveTo(0.07, -0.05, 0.05, -0.08, 0.02, -0.06); s.lineTo(0, -0.02); s.lineTo(0, 0.01);
  const r = new THREE.ShapeGeometry(s, 6), l = r.clone(); l.scale(-1, 1, 1);
  const g = mergeGeometries([r.toNonIndexed(), l.toNonIndexed()]); r.dispose(); l.dispose();
  g.rotateX(Math.PI / 2);
  const p = g.attributes.position, a = new Float32Array(p.count * 3), A = new THREE.Color(c0), Bc = new THREE.Color(c1);
  for (let i = 0; i < p.count; i++) { const d = Math.hypot(p.getX(i), p.getZ(i)); col.copy(A).lerp(Bc, smooth(0.06, 0.1, d)); a.set([col.r, col.g, col.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv');
  return g;
}
function butterflyMat() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
  m.userData.u = { uFlap: { value: 0 } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.vertexShader = 'uniform float uFlap;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float fa = uFlap; transformed = vec3(transformed.x * cos(fa), abs(transformed.x) * sin(fa) + transformed.y, transformed.z);`);
  };
  return m;
}

/** A soft sky for image-based light, coloured for the time of day. */
function makeEnv(st, tod) {
  const P = { day: ['#b9d2d6', '#f3e2bd', '#8a6a4e'], maghrib: ['#6a5070', '#f2b072', '#5e3e34'], night: ['#1c1830', '#3a3050', '#1c1418'] }[tod] || ['#b9d2d6', '#f3e2bd', '#8a6a4e'];
  const t = st.tex((g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, P[0]); gr.addColorStop(0.47, P[1]); gr.addColorStop(0.53, P[2]); gr.addColorStop(1, P[2]); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, 64, 32);
  t.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(st.renderer);
  const rt = pm.fromEquirectangular(t); pm.dispose();
  return rt;
}
