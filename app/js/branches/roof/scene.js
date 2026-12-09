// السطوح in 3D: a Cairo rooftop as a clay diorama under the real sky. A parapet, a wooden pigeon coop (غيّة)
// on posts with its flag pole, a water tank and a TV antenna, laundry, clay pots and ghee tins of mint, a
// bench with a tea tray; around it a sea of neighbouring roofs and a minaret on the skyline. The moon is drawn
// at its real phase and bright-limb angle, in its real direction (scene north is -z, east is +x).
// Static pieces are merged per material (st.batch) and the far city is one vertex-coloured mesh, so the
// whole scene stays around 40 draw calls; pigeons, laundry and the kite's bows are instanced.
import { THREE } from '../../core/three-kit.js';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { drawMoon } from './moonart.js';
import { KITE_AZ, visAlt } from './scene-math.js';

export { KITE_AZ, visAlt };

const RAD = Math.PI / 180;
const PAL = {
  plaster: '#e2c6a0', plaster2: '#d6ad88', cap: '#efe2c4', wood: '#7a5234', woodD: '#4b321f', coop: '#4f8a80',
  metal: '#3b3431', tank: '#a3aaa8', pot: '#b45a3c', pot2: '#c98a5a', leaf: '#6c8a3c', leaf2: '#8fa94c', bloom: '#c94f4f',
  tin: '#c8ae74', tinB: '#4f8f88', brass: '#c9973e', door: '#5b7f9d',
  cloths: ['#f1e4c6', '#d48b77', '#8fb3c4', '#d8a23b', '#f7f1e3', '#9cc7bd', '#a94f36', '#6b4e71'],
  birds: ['#9aa3b0', '#ece7de', '#8a6a55', '#6a7080', '#d9d2c6', '#b7bcc4'],
  city: ['#e0c39c', '#d6a487', '#b9c9bf', '#e3cf98', '#c7ccd2', '#d6b9c2', '#cfc9a2', '#e7d6b4', '#c6a58a'],
};
const MINARET = { az: 172, d: 62 }, DOME = { az: 196, d: 70 };
const COOP = new THREE.Vector3(-3.7, 0, -3.6);
const CAM = { roofR: 15.5, roofE: 21, kite: new THREE.Vector3(0.6, 1.72, 2.4), look: new THREE.Vector3(0, 3.3, 0) };

/** A unit direction for an azimuth (from north, eastward) and an altitude. */
export const dirVec = (az, alt = 0, r = 1, out = new THREE.Vector3()) =>
  out.set(Math.sin(az * RAD) * Math.cos(alt * RAD) * r, Math.sin(alt * RAD) * r, -Math.cos(az * RAD) * Math.cos(alt * RAD) * r);
const smooth = x => x * x * (3 - 2 * x);

/** Merge many pieces of different colours into one mesh (vertex colours: one draw call). */
function colorBatch() {
  const list = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  return {
    add(geo, color, { at = [0, 0, 0], rot = [0, 0, 0], scale = 1 } = {}, base = null) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      m4.compose(v.set(...at), q.setFromEuler(e.set(...rot)), typeof scale === 'number' ? s.setScalar(scale) : s.set(...scale));
      if (base) m4.premultiply(base);
      g.applyMatrix4(m4);
      c.set(color);
      const n = g.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      list.push(g);
    },
    flush(parent, mat, { cast = false, receive = false } = {}) {
      const merged = mergeGeometries(list, false); list.forEach(g => g.dispose()); list.length = 0;
      const m = new THREE.Mesh(merged, mat); m.castShadow = cast; m.receiveShadow = receive; m.matrixAutoUpdate = false;
      parent.add(m); return m;
    },
  };
}

export function build3D(ctx, { tod }) {
  const { kit, util } = ctx;
  const st = kit.stage({ fov: 60, near: 0.1, far: 330 });
  const { scene, camera } = st;
  const hi = st.quality === 'high', reduced = ctx.reduced;
  const rnd = util.seeded('roof-v1');
  const night = tod === 'night', dusk = tod === 'maghrib';
  const offs = [];

  // ---------- light and sky ----------
  const light = kit.lights(st, tod, { size: 9.5, center: [0, 0, 0] });
  const P = kit.SKIES[tod] || kit.SKIES.maghrib;
  const stageEl = document.getElementById('stage');
  // the real moon and sun are drawn in the scene, so the sky is only the gradient (no painted disc)
  stageEl.style.background = `linear-gradient(180deg, ${P.sky[0]} 0%, ${P.sky[1]} 58%, ${P.sky[2]} 100%)`;
  scene.fog = new THREE.Fog(P.fog, 34, 150);
  light.sun.shadow.camera.far = 70;
  // a roof at night is never black: the sky glow of the city and the moon light it softly
  if (night) { light.hemi.intensity = 0.7; light.hemi.color.set('#8a92cf'); light.hemi.groundColor.set('#3a2c3a'); }

  // ---------- textures ----------
  const plasterTex = st.tex((g, w) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, w); for (let i = 0; i < 2200; i++) { const v = 100 + rnd() * 80 | 0; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.beginPath(); g.arc(rnd() * w, rnd() * w, 1 + rnd() * 5, 0, 7); g.fill(); } }, 256);
  plasterTex.colorSpace = THREE.NoColorSpace; plasterTex.wrapS = plasterTex.wrapT = THREE.RepeatWrapping;
  const floorTex = st.tex((g, w) => {
    g.fillStyle = '#cdb894'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 1800; i++) { const l = 62 + rnd() * 16; g.fillStyle = `hsla(34,${18 + rnd() * 10}%,${l}%,.35)`; g.fillRect(rnd() * w, rnd() * w, 2 + rnd() * 5, 2 + rnd() * 5); }
    for (let i = 0; i < 9; i++) { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 40 + rnd() * 60); gr.addColorStop(0, 'rgba(90,64,40,.16)'); gr.addColorStop(1, 'rgba(90,64,40,0)'); g.save(); g.translate(rnd() * w, rnd() * w); g.fillStyle = gr; g.fillRect(-120, -120, 240, 240); g.restore(); }
    g.strokeStyle = 'rgba(80,58,38,.38)'; g.lineWidth = 3; const n = 8;
    for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * w / n, 0); g.lineTo(i * w / n, w); g.stroke(); g.beginPath(); g.moveTo(0, i * w / n); g.lineTo(w, i * w / n); g.stroke(); }
    g.strokeStyle = 'rgba(70,50,32,.45)'; g.lineWidth = 1.4;
    for (let i = 0; i < 7; i++) { let x = rnd() * w, y = rnd() * w; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 40; y += (rnd() - 0.3) * 30; g.lineTo(x, y); } g.stroke(); }
  }, 512);
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2, 2);
  const latticeTex = st.tex((g, w) => {
    g.fillStyle = '#21170f'; g.fillRect(0, 0, w, w);
    g.fillStyle = PAL.coop; const n = 9, s = w / n;
    for (let i = 0; i < n; i++) { g.fillRect(i * s + s * 0.18, 0, s * 0.5, w); }
    g.fillStyle = '#3d7068'; g.fillRect(0, 0, w, w * 0.09); g.fillRect(0, w * 0.91, w, w * 0.09); g.fillRect(0, w * 0.47, w, w * 0.07);
  }, 128);
  const doorTex = st.tex((g, w) => { g.fillStyle = PAL.door; g.fillRect(0, 0, w, w); for (let i = 0; i < 6; i++) { g.fillStyle = `hsl(206,${20 + rnd() * 8}%,${44 + rnd() * 8}%)`; g.fillRect(i * w / 6 + 2, 0, w / 6 - 4, w); } g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, w - 16); g.strokeRect(w * .2, w * .12, w * .6, w * .32); g.strokeRect(w * .2, w * .56, w * .6, w * .32); }, 128);

  const wallMat = color => new THREE.MeshStandardMaterial({ color, roughness: 0.94, bumpMap: plasterTex, bumpScale: 1.1 });
  // textured pieces go through st.batch (one mesh per material); plain clay colours are merged with vertex
  // colours into two meshes (matte and a little shiny), which keeps the draw calls low
  const M = {
    wall: wallMat(PAL.plaster), wall2: wallMat(PAL.plaster2),
    floor: new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.96 }),
    lattice: new THREE.MeshStandardMaterial({ map: latticeTex, roughness: 0.85 }),
    door: new THREE.MeshStandardMaterial({ map: doorTex, roughness: 0.85 }),
    bulb: new THREE.MeshStandardMaterial({ color: '#fff0c8', emissive: '#ffcc6e', emissiveIntensity: night ? 2 : dusk ? 1 : 0.2 }),
  };
  const K = { cap: PAL.cap, wood: PAL.wood, woodD: PAL.woodD, pot: PAL.pot, pot2: PAL.pot2, leaf: PAL.leaf, leaf2: PAL.leaf2, bloom: PAL.bloom,
    metal: PAL.metal, tank: PAL.tank, tin: PAL.tin, tinB: PAL.tinB, brass: PAL.brass };
  const SHINY = new Set([PAL.metal, PAL.tank, PAL.tin, PAL.tinB, PAL.brass]);
  const B = st.batch(), F = st.batch({ cast: false }), CB = colorBatch(), SB = colorBatch();
  const put = (geo, m, o, base) => (typeof m === 'string' ? (SHINY.has(m) ? SB : CB).add(geo, m, o, base) : B.add(geo, m, o, base));
  const box = (w, h, d, r = 0.05) => st.box(w, h, d, r);
  const cyl = (rt, rb, h, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg);

  // ---------- our roof: floor, building, parapet ----------
  const HALF = 6;
  F.add(box(2 * HALF + 0.4, 0.3, 2 * HALF + 0.4, 0.02), M.floor, { at: [0, -0.15, 0] });
  put(box(2 * HALF + 0.44, 14, 2 * HALF + 0.44, 0.02), M.wall2, { at: [0, -7.3, 0] });
  const PH = 0.92, PT = 0.24;
  for (const [x, z, w, d] of [[0, -HALF, 2 * HALF + 0.44, PT], [0, HALF, 2 * HALF + 0.44, PT], [-HALF, 0, PT, 2 * HALF], [HALF, 0, PT, 2 * HALF]]) {
    put(box(w, PH, d, 0.04), M.wall, { at: [x, PH / 2, z] });
    put(box(w + 0.1, 0.1, d + 0.12, 0.03), K.cap, { at: [x, PH + 0.05, z] });
  }

  // the stair house (بيت السلم) in the south-east corner, a blue door, a bulb and the TV antenna
  const SH = { x: 4.2, z: 4.0, w: 3.2, d: 3.4, h: 2.6 };
  put(box(SH.w, SH.h, SH.d, 0.05), M.wall, { at: [SH.x, SH.h / 2, SH.z] });
  put(box(SH.w + 0.2, 0.14, SH.d + 0.2, 0.04), K.cap, { at: [SH.x, SH.h + 0.07, SH.z] });
  put(box(1.0, 2.0, 0.06, 0.02), M.door, { at: [SH.x - 0.5, 1.0, SH.z - SH.d / 2 - 0.02] });
  put(box(1.2, 0.12, 0.3, 0.03), K.cap, { at: [SH.x - 0.5, 2.15, SH.z - SH.d / 2 - 0.12] });
  put(box(0.12, 0.12, 0.12, 0.03), M.bulb, { at: [SH.x + 0.35, 2.15, SH.z - SH.d / 2 - 0.1] });
  const ant = [SH.x + 0.6, SH.h, SH.z + 0.4];
  put(cyl(0.025, 0.025, 2.4, 5), K.metal, { at: [ant[0], ant[1] + 1.2, ant[2]] });
  for (let i = 0; i < 5; i++) put(box(1.3 - i * 0.18, 0.03, 0.03, 0.01), K.metal, { at: [ant[0], ant[1] + 1.4 + i * 0.22, ant[2]], rot: [0, 0.5, 0] });

  // the pigeon coop (غيّة): posts, a platform, a lattice box, a plank roof, a landing board, a ladder and a pole
  const cb = st.frame(COOP.x, 0, COOP.z, 0.18);
  for (const [px, pz] of [[-1.15, -0.85], [1.15, -0.85], [-1.15, 0.85], [1.15, 0.85]]) put(box(0.14, 1.5, 0.14, 0.03), K.woodD, { at: [px, 0.75, pz] }, cb);
  put(box(2.8, 0.12, 2.1, 0.03), K.wood, { at: [0, 1.5, 0] }, cb);
  put(box(2.4, 1.5, 1.8, 0.03), M.lattice, { at: [0, 2.31, 0] }, cb);
  put(box(2.9, 0.1, 2.3, 0.03), K.woodD, { at: [0, 3.12, 0], rot: [0.12, 0, 0] }, cb);
  put(box(2.9, 0.06, 0.55, 0.02), K.wood, { at: [0, 1.6, 1.25] }, cb);
  for (let i = 0; i < 3; i++) put(box(0.36, 0.34, 0.05, 0.02), K.woodD, { at: [-0.8 + i * 0.8, 1.83, 0.92] }, cb);
  for (const lx of [-0.3, 0.3]) put(box(0.07, 1.9, 0.07, 0.02), K.wood, { at: [1.6 + lx, 0.8, 1.6], rot: [-0.45, 0, 0] }, cb);
  for (let i = 0; i < 5; i++) put(box(0.66, 0.05, 0.06, 0.01), K.wood, { at: [1.6, 0.2 + i * 0.34, 1.98 - i * 0.16], rot: [-0.45, 0, 0] }, cb);
  const pole = new THREE.Vector3(1.45, 0, -1.0).applyMatrix4(cb);
  put(cyl(0.035, 0.05, 6.4, 6), K.woodD, { at: [pole.x, 3.2, pole.z] });
  const flag = new THREE.Group(); flag.position.set(pole.x, 6.1, pole.z); scene.add(flag);
  const flagGeo = new THREE.PlaneGeometry(0.9, 0.55, 6, 1); flagGeo.translate(0.45, 0, 0);
  const flagMesh = st.mesh(flagGeo, new THREE.MeshStandardMaterial({ color: PAL.cloths[6], roughness: 0.9, side: THREE.DoubleSide }), { parent: flag });
  const hot = st.mesh(new THREE.BoxGeometry(3, 3.4, 2.6), new THREE.MeshBasicMaterial({ visible: false }), { at: [COOP.x, 1.8, COOP.z], data: { coop: 1 }, cast: false, receive: false });

  // the water tank on its iron stand (north-east)
  const TK = { x: 4.0, z: -4.1 };
  for (const [dx, dz] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) put(box(0.08, 1.3, 0.08, 0.02), K.metal, { at: [TK.x + dx, 0.65, TK.z + dz] });
  put(box(1.4, 0.08, 1.4, 0.02), K.metal, { at: [TK.x, 1.3, TK.z] });
  put(cyl(0.72, 0.72, 1.55, 14), K.tank, { at: [TK.x, 2.1, TK.z] });
  put(cyl(0.74, 0.74, 0.07, 14), K.metal, { at: [TK.x, 2.5, TK.z] });
  put(cyl(0.74, 0.74, 0.07, 14), K.metal, { at: [TK.x, 1.7, TK.z] });
  put(cyl(0.3, 0.45, 0.16, 12), K.tank, { at: [TK.x, 2.95, TK.z] });
  put(cyl(0.04, 0.04, 2.0, 5), K.metal, { at: [TK.x + 0.68, 1.0, TK.z + 0.2] });

  // clay pots of geraniums and basil along the east wall, ghee tins of mint on the south wall
  const potGeo = new THREE.LatheGeometry([[0, 0], [0.17, 0.01], [0.2, 0.18], [0.26, 0.34], [0.27, 0.38], [0.22, 0.38]].map(p => new THREE.Vector2(...p)), 10);
  for (let i = 0; i < 5; i++) {
    const z = -2.6 + i * 1.05, x = HALF - 0.5, s = 0.9 + rnd() * 0.35;
    put(potGeo, i % 2 ? K.pot2 : K.pot, { at: [x, 0, z], scale: s });
    put(new THREE.IcosahedronGeometry(0.3, 0), i % 2 ? K.leaf2 : K.leaf, { at: [x, 0.5 * s, z], scale: [1, 0.8, 1] });
    if (i % 2 === 0) for (let k = 0; k < 3; k++) put(new THREE.IcosahedronGeometry(0.07, 0), K.bloom, { at: [x + (rnd() - 0.5) * 0.3, 0.65 * s, z + (rnd() - 0.5) * 0.3] });
  }
  for (let i = 0; i < 4; i++) {
    const x = -4.4 + i * 0.75, z = HALF - 0.45;
    put(cyl(0.2, 0.2, 0.42, 8), i % 2 ? K.tinB : K.tin, { at: [x, 0.21, z] });
    put(new THREE.IcosahedronGeometry(0.25, 0), K.leaf2, { at: [x, 0.52, z], scale: [1, 0.7, 1] });
  }
  // a big clay jar (زير) on its iron stand, a قلة on the wall
  const zeer = new THREE.LatheGeometry([[0, 0], [0.12, 0.02], [0.34, 0.35], [0.4, 0.62], [0.3, 0.95], [0.18, 1.05], [0.21, 1.12], [0.16, 1.12]].map(p => new THREE.Vector2(...p)), 12);
  put(zeer, K.pot2, { at: [1.8, 0.45, 5.0] });
  for (const [dx, dz] of [[-0.3, -0.3], [0.3, -0.3], [0, 0.35]]) put(box(0.05, 0.6, 0.05, 0.01), K.metal, { at: [1.8 + dx, 0.3, 5.0 + dz] });
  const qulla = new THREE.LatheGeometry([[0, 0], [0.08, 0.01], [0.14, 0.12], [0.12, 0.24], [0.05, 0.3], [0.05, 0.38], [0.07, 0.4]].map(p => new THREE.Vector2(...p)), 10);
  put(qulla, K.pot, { at: [HALF, PH + 0.1, 2.05] });
  // a wooden bench (دكّة) by the west wall with a brass tray and two tea glasses
  const bx = -HALF + 0.7, bz = 1.2;
  put(box(0.7, 0.1, 2.2, 0.03), K.wood, { at: [bx, 0.5, bz] });
  for (const dz of [-0.95, 0.95]) put(box(0.6, 0.48, 0.1, 0.02), K.woodD, { at: [bx, 0.24, bz + dz] });
  put(cyl(0.3, 0.3, 0.03, 16), K.brass, { at: [bx, 0.57, bz + 0.4] });
  for (const dz of [0.3, 0.5]) put(cyl(0.045, 0.035, 0.12, 8), K.cap, { at: [bx + (dz - 0.4) * 0.5, 0.64, bz + dz] });

  // the laundry line along the west side: two poles and a wire
  const LN = { x: -4.7, z0: -1.0, z1: 4.8, y: 2.05 };
  for (const z of [LN.z0, LN.z1]) put(box(0.07, LN.y + 0.1, 0.07, 0.02), K.woodD, { at: [LN.x, (LN.y + 0.1) / 2, z] });
  put(cyl(0.012, 0.012, LN.z1 - LN.z0, 4), K.metal, { at: [LN.x, LN.y, (LN.z0 + LN.z1) / 2], rot: [Math.PI / 2, 0, 0] });

  B.flush(); F.flush();
  CB.flush(scene, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), { cast: true, receive: true });
  SB.flush(scene, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), { cast: true, receive: true });
  st.blob(3.4, 2.8, { at: [COOP.x, 0.012, COOP.z], opacity: 0.3 });
  st.blob(1.8, 1.8, { at: [TK.x, 0.012, TK.z], opacity: 0.3 });

  // ---------- the neighbours: a sea of roofs, a dome and minarets (one vertex-coloured mesh) ----------
  const C = colorBatch(), W = colorBatch();
  const cityMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  const winMat = new THREE.MeshStandardMaterial({ color: '#2b2433', roughness: 0.4, emissive: '#ffb45e', emissiveIntensity: night ? 1.5 : dusk ? 0.7 : 0 });
  const unit = new THREE.BoxGeometry(1, 1, 1), plane = new THREE.PlaneGeometry(1, 1);
  const shade = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
  const cell = 10.5;
  for (let gx = -6; gx <= 6; gx++) for (let gz = -6; gz <= 6; gz++) {
    const cx = gx * cell + (rnd() - 0.5) * 2, cz = gz * cell + (rnd() - 0.5) * 2, r = Math.hypot(cx, cz);
    if (Math.abs(cx) < 11 && Math.abs(cz) < 11) continue;
    if (r > 70) continue;
    const kiteSide = Math.abs(((Math.atan2(cx, -cz) / RAD - KITE_AZ + 540) % 360) - 180) < 30 && r < 40;
    const w = 6 + rnd() * 3, d = 6 + rnd() * 3, top = (kiteSide ? -4.5 : -5.5) + rnd() * (kiteSide ? 3 : 6.5) + Math.min(2, r / 30);
    const col = PAL.city[(rnd() * PAL.city.length) | 0];
    C.add(unit, col, { at: [cx, top - 15, cz], scale: [w, 30, d] });
    C.add(unit, shade(col, 1.08), { at: [cx, top + 0.25, cz], scale: [w + 0.2, 0.5, d + 0.2] });
    C.add(unit, shade(col, 0.82), { at: [cx, top + 0.02, cz], scale: [w - 0.5, 0.1, d - 0.5] });
    const it = rnd();
    if (it < 0.35) { C.add(new THREE.CylinderGeometry(0.6, 0.6, 1.3, 8), '#9ea6a4', { at: [cx + (rnd() - 0.5) * 3, top + 1.6, cz + (rnd() - 0.5) * 3] }); C.add(unit, '#3b3431', { at: [cx, top + 0.6, cz], scale: [1, 0.08, 1] }); }
    else if (it < 0.55) C.add(unit, shade(col, 0.94), { at: [cx + w / 2 - 1.4, top + 1.2, cz - d / 2 + 1.4], scale: [2.4, 2.2, 2.4] });
    else if (it < 0.68) C.add(unit, '#5f8f86', { at: [cx - w / 4, top + 1.6, cz], scale: [1.8, 1.2, 1.4] });
    if (rnd() < 0.5) for (let k = 0; k < 3; k++) C.add(unit, '#3b3431', { at: [cx + 1, top + 1.8 + k * 0.25, cz + 1], scale: [1.1 - k * 0.2, 0.04, 0.04], rot: [0, rnd() * 3, 0] });
    if (rnd() < 0.3) { for (let k = 0; k < 4; k++) C.add(unit, PAL.cloths[(rnd() * PAL.cloths.length) | 0], { at: [cx - 1.5 + k * 0.9, top + 1.1, cz + 0.5], scale: [0.6, 0.7, 0.04] }); }
    // lit windows on the sides you can see from the roof
    for (let k = 0; k < 3; k++) {
      const face = rnd() < 0.5 ? 0 : 1, y = top - 1.4 - ((rnd() * 4) | 0) * 2.4;
      const sx = Math.sign(-cx) || 1, sz = Math.sign(-cz) || 1;
      if (face === 0) W.add(plane, '#ffffff', { at: [cx + sx * (w / 2 + 0.03), y, cz + (rnd() - 0.5) * (d - 2)], rot: [0, sx > 0 ? Math.PI / 2 : -Math.PI / 2, 0], scale: [0.8, 1.2, 1] });
      else W.add(plane, '#ffffff', { at: [cx + (rnd() - 0.5) * (w - 2), y, cz + sz * (d / 2 + 0.03)], rot: [0, sz > 0 ? 0 : Math.PI, 0], scale: [0.8, 1.2, 1] });
    }
  }
  // the minaret (Mamluk style): square base, octagonal shaft, two balconies, a pavilion, a bulb and a crescent
  const stone = '#d2b791', stoneD = '#b89c78';
  const mp = (az, d) => [Math.sin(az * RAD) * d, -Math.cos(az * RAD) * d];
  function minaret([x, z], s = 1) {
    C.add(unit, stone, { at: [x, -6 * s, z], scale: [4 * s, 28 * s, 4 * s] });
    C.add(new THREE.CylinderGeometry(1.7 * s, 1.9 * s, 9 * s, 8), stone, { at: [x, 12.5 * s, z] });
    C.add(new THREE.CylinderGeometry(2.4 * s, 2.0 * s, 0.6 * s, 8), stoneD, { at: [x, 17.2 * s, z] });
    C.add(new THREE.CylinderGeometry(2.3 * s, 2.3 * s, 0.7 * s, 8), stone, { at: [x, 17.8 * s, z] });
    C.add(new THREE.CylinderGeometry(1.3 * s, 1.4 * s, 6 * s, 8), stone, { at: [x, 21.4 * s, z] });
    C.add(new THREE.CylinderGeometry(1.9 * s, 1.5 * s, 0.5 * s, 8), stoneD, { at: [x, 24.6 * s, z] });
    C.add(new THREE.CylinderGeometry(0.95 * s, 0.95 * s, 3.2 * s, 8), stone, { at: [x, 26.5 * s, z] });
    C.add(new THREE.SphereGeometry(1.15 * s, 10, 8), stone, { at: [x, 28.7 * s, z], scale: [1, 1.35, 1] });
    C.add(new THREE.CylinderGeometry(0.09 * s, 0.09 * s, 2 * s, 5), '#c9973e', { at: [x, 31 * s, z] });
    C.add(new THREE.TorusGeometry(0.42 * s, 0.09 * s, 5, 10, Math.PI * 1.3), '#c9973e', { at: [x, 32.3 * s, z], rot: [0, 0, -Math.PI * 0.15] });
  }
  minaret(mp(MINARET.az, MINARET.d));
  minaret(mp(236, 88), 0.8);
  minaret(mp(38, 92), 0.75);
  const [dx, dz] = mp(DOME.az, DOME.d);
  C.add(new THREE.CylinderGeometry(7.4, 7.4, 4, 16), stone, { at: [dx, 2, dz] });
  C.add(new THREE.SphereGeometry(7, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), '#cdb48d', { at: [dx, 4, dz], scale: [1, 1.15, 1] });
  C.add(unit, stone, { at: [dx, -10, dz], scale: [17, 24, 17] });
  C.flush(scene, cityMat);
  W.flush(scene, winMat);
  // the green balcony lights of the minaret at night (a Cairo sight)
  const greens = [];
  const [mx, mz] = mp(MINARET.az, MINARET.d);
  for (let a = 0; a < 8; a++) greens.push(new THREE.Vector3(mx + Math.cos(a * Math.PI / 4) * 2.4, 18.4, mz + Math.sin(a * Math.PI / 4) * 2.4));

  // ---------- glows: one Points per colour ----------
  const glowTex = st.tex((g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }, 64);
  const points = (list, color, size, opacity, { atten = true } = {}) => {
    const p = new THREE.Points(new THREE.BufferGeometry().setFromPoints(list), new THREE.PointsMaterial({ map: glowTex, color, size, sizeAttenuation: atten, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity, fog: false }));
    scene.add(p); return p;
  };
  const greenGlow = points(greens, 0x6dffa0, 1.6, night ? 0.9 : dusk ? 0.5 : 0);
  const lampGlow = points([new THREE.Vector3(SH.x + 0.35, 2.15, SH.z - SH.d / 2 - 0.15)], 0xffc070, 2.6, night ? 0.95 : dusk ? 0.6 : 0.05);
  greenGlow.visible = night || dusk; lampGlow.visible = night || dusk;
  if (hi && (night || dusk)) { const pl = new THREE.PointLight(0xffb060, night ? 5 : 2.5, 9, 2); pl.position.set(SH.x + 0.35, 2.0, SH.z - SH.d / 2 - 0.5); scene.add(pl); }

  // stars (two sizes), only after the sun is gone
  const star = [], bright = [];
  for (let i = 0; i < 520; i++) {
    const v = dirVec(rnd() * 360, Math.asin(0.06 + rnd() * 0.94) / RAD, 240);
    (i % 11 === 0 ? bright : star).push(v);
  }
  const starOp = night ? 0.85 : dusk ? 0.22 : 0;
  const stars = points(star, 0xfff4de, hi ? 2.2 : 1.9, starOp, { atten: false });
  const stars2 = points(bright, 0xfff8ea, hi ? 3.6 : 3.1, starOp, { atten: false });
  stars.visible = stars2.visible = starOp > 0;

  // the moon, the sun's glow and Venus
  const moonCv = document.createElement('canvas'); moonCv.width = moonCv.height = 256;
  const moonTex = new THREE.CanvasTexture(moonCv); moonTex.colorSpace = THREE.SRGBColorSpace; st.textures.push(moonTex);
  const sprite = (map, color, blending = THREE.NormalBlending, opacity = 1) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, fog: false, blending, opacity, toneMapped: false }));
    scene.add(s); return s;
  };
  const moon = sprite(moonTex, 0xffffff); moon.scale.setScalar(16); moon.renderOrder = 2;
  const moonHalo = sprite(glowTex, 0xdfe2ff, THREE.AdditiveBlending, night ? 0.45 : dusk ? 0.3 : 0.12); moonHalo.scale.setScalar(70); moonHalo.renderOrder = 1;
  const sunGlow = sprite(glowTex, 0xffd2a0, THREE.AdditiveBlending, 0.8); sunGlow.scale.setScalar(80);
  const venus = sprite(glowTex, 0xfffbe8, THREE.AdditiveBlending, 1); venus.scale.setScalar(3.4);
  [moon, moonHalo, sunGlow, venus].forEach(s => (s.visible = false));

  // ---------- laundry (one instanced mesh) ----------
  const clothGeo = new THREE.BoxGeometry(1, 1, 0.025); clothGeo.translate(0, -0.5, 0);
  const NC = 7, laundry = new THREE.InstancedMesh(clothGeo, st.clay('#ffffff', { rough: 0.95 }), NC);
  laundry.castShadow = true; laundry.receiveShadow = true; scene.add(laundry);
  const cloths = [];
  for (let i = 0; i < NC; i++) {
    const t = (i + 0.7) / (NC + 0.4), z = LN.z0 + t * (LN.z1 - LN.z0), sag = 0.18 * 4 * t * (1 - t);
    const w = 0.45 + rnd() * 0.4, hh = 0.5 + rnd() * 0.55;
    cloths.push({ at: new THREE.Vector3(LN.x, LN.y - sag, z), w, h: hh, ph: rnd() * 6 });
    laundry.setColorAt(i, new THREE.Color(PAL.cloths[i % PAL.cloths.length]));
  }

  // ---------- pigeons: instanced bodies and wings ----------
  const NB = hi ? 13 : 10;
  const bodyGeo = (() => {
    const b = new THREE.SphereGeometry(0.12, 8, 6); b.scale(0.85, 0.8, 1.75);
    const hd = new THREE.SphereGeometry(0.075, 8, 6); hd.translate(0, 0.09, -0.21);
    const tl = new THREE.ConeGeometry(0.075, 0.24, 4); tl.rotateX(-Math.PI / 2); tl.scale(1.5, 0.35, 1); tl.translate(0, 0.02, 0.27);
    return mergeGeometries([b, hd, tl].map(g => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; }));
  })();
  const wingGeo = new THREE.BoxGeometry(0.36, 0.014, 0.15); wingGeo.translate(0.18, 0, 0.02);
  const bodies = new THREE.InstancedMesh(bodyGeo, st.clay('#ffffff'), NB);
  const wings = new THREE.InstancedMesh(wingGeo, st.clay('#ffffff', { side: THREE.DoubleSide }), NB * 2);
  bodies.castShadow = wings.castShadow = true; scene.add(bodies, wings);
  const flockC = new THREE.Vector3(-2.4, 7.4, -3.4);   // over the coop, behind the kite camera
  const perches = [];
  for (let i = 0; i < 6; i++) perches.push({ p: new THREE.Vector3(-1.1 + i * 0.44, 3.24, 0.15).applyMatrix4(cb), yaw: Math.PI + 0.18 + (i % 2 ? 0.5 : -0.4) });
  for (let i = 0; i < 4; i++) perches.push({ p: new THREE.Vector3(-1.1 + i * 0.7, 1.7, 1.35).applyMatrix4(cb), yaw: 0.18 + (i % 2 ? 0.4 : -0.3) });
  for (let i = 0; i < 3; i++) perches.push({ p: new THREE.Vector3(-1.2 + i * 0.5, PH + 0.18, -HALF), yaw: 0.2 + i });
  const birds = [];
  for (let i = 0; i < NB; i++) {
    const col = new THREE.Color(PAL.birds[i % PAL.birds.length]);
    bodies.setColorAt(i, col); const wc = col.clone().multiplyScalar(0.82); wings.setColorAt(2 * i, wc); wings.setColorAt(2 * i + 1, wc);
    const sitting = reduced ? i < perches.length : i % 3 === 0;
    birds.push({ mode: sitting ? 'sit' : 'fly', perch: sitting ? i % perches.length : -1, timer: sitting ? 4 + rnd() * 14 : 6 + rnd() * 20, p: 0, from: new THREE.Vector3(),
      r: 2.8 + rnd() * 2.6, y: (rnd() - 0.5) * 1.6, sp: 0.42 + rnd() * 0.12, ph: rnd() * Math.PI * 2, pos: new THREE.Vector3(), prev: new THREE.Vector3(), yaw: 0, pitch: 0, roll: 0, hidden: reduced && i >= perches.length });
  }
  const taken = new Set(birds.filter(b => b.perch >= 0).map(b => b.perch));
  const circle = (b, t, out) => { const a = t * b.sp + b.ph; return out.set(flockC.x + Math.cos(a) * b.r, flockC.y + b.y + Math.sin(a * 2 + b.ph) * 0.5, flockC.z + Math.sin(a) * b.r); };
  birds.forEach(b => { if (b.mode === 'sit') b.pos.copy(perches[b.perch].p); else circle(b, 0, b.pos); b.prev.copy(b.pos); });

  // ---------- the kite: painted paper, two sticks, a string and a tail of rag bows ----------
  const kiteTex = st.tex((g, w, hgt) => {
    const cx = w / 2, cy = hgt * 0.38;
    const quad = (c, pts) => { g.fillStyle = c; g.beginPath(); g.moveTo(...pts[0]); pts.slice(1).forEach(p => g.lineTo(...p)); g.closePath(); g.fill(); };
    const T = [cx, 0], Bt = [cx, hgt], L = [0, cy], R = [w, cy], O = [cx, cy];
    quad('#a94f36', [T, R, O]); quad('#d8a23b', [T, L, O]); quad('#4f8f88', [L, Bt, O]); quad('#f1e4c6', [R, Bt, O]);
    g.strokeStyle = '#f3e7cd'; g.lineWidth = 6; g.beginPath(); g.moveTo(...T); g.lineTo(...R); g.lineTo(...Bt); g.lineTo(...L); g.closePath(); g.stroke();
    g.fillStyle = '#f3e7cd'; g.beginPath(); g.arc(cx, cy, w * 0.13, 0, 7); g.fill();
    g.fillStyle = '#a94f36'; for (let i = 0; i < 12; i++) { g.save(); g.translate(cx, cy); g.rotate(i * Math.PI / 6); g.fillRect(-2, w * 0.15, 4, w * 0.06); g.restore(); }
    g.fillStyle = '#d8a23b'; g.beginPath(); g.arc(cx, cy, w * 0.08, 0, 7); g.fill();
    g.globalAlpha = 0.12; g.fillStyle = '#38281b'; for (let i = 0; i < 300; i++) g.fillRect(rnd() * w, rnd() * hgt, 2, 2);
  }, 256, 384);
  const KW = 2.1, KH = 3.0, KC = KH * (0.5 - 0.38);   // width, height, centre of the cross above the middle
  const kiteGeo = new THREE.BufferGeometry();
  kiteGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, KH / 2, 0, -KW / 2, KC, 0, 0, KC, 0.05, KW / 2, KC, 0, 0, -KH / 2, 0], 3));
  kiteGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0.5, 1, 0, 0.62, 0.5, 0.62, 1, 0.62, 0.5, 0], 2));
  kiteGeo.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3]); kiteGeo.computeVertexNormals();
  const kiteMat = new THREE.MeshStandardMaterial({ map: kiteTex, emissive: '#ffffff', emissiveMap: kiteTex, emissiveIntensity: night ? 0.45 : dusk ? 0.18 : 0.06, roughness: 0.8, side: THREE.DoubleSide });
  const kite = new THREE.Group(); scene.add(kite);
  st.mesh(kiteGeo, kiteMat, { parent: kite, cast: false, receive: false });
  const sticks = mergeGeometries([new THREE.BoxGeometry(0.035, KH, 0.035).translate(0, 0, -0.03), new THREE.BoxGeometry(KW, 0.035, 0.035).translate(0, KC, -0.03)]);
  st.mesh(sticks, st.clay(PAL.woodD), { parent: kite, cast: false, receive: false });
  const lineCol = night ? '#d9ccb0' : '#3a2a1c';
  const NS = 28, stringGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 3), 3));
  const string = new THREE.Line(stringGeo, new THREE.LineBasicMaterial({ color: lineCol, transparent: true, opacity: 0.85 }));
  const NT = 15, tailGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(NT * 3), 3));
  const tail = new THREE.Line(tailGeo, new THREE.LineBasicMaterial({ color: lineCol }));
  string.frustumCulled = tail.frustumCulled = false; scene.add(string, tail);
  const bowGeo = new THREE.BufferGeometry();
  bowGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -0.5, 0.28, 0, -0.5, -0.28, 0, 0, 0, 0, 0.5, -0.28, 0, 0.5, 0.28, 0], 3)); bowGeo.computeVertexNormals();
  const NBW = 6, bows = new THREE.InstancedMesh(bowGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, fog: false }), NBW);
  const bowCols = ['#a94f36', '#d8a23b', '#4f8f88', '#f1e4c6', '#d48b77', '#8fb3c4'];
  for (let i = 0; i < NBW; i++) bows.setColorAt(i, new THREE.Color(bowCols[i]).multiplyScalar(night ? 0.6 : 1));
  bows.frustumCulled = false; scene.add(bows);
  const kiteParts = [kite, string, tail, bows];
  kiteParts.forEach(o => (o.visible = false));
  let kitePose = null;

  // ---------- the camera rig ----------
  let mode = 'roof', yaw = 200, yawT = 200, elev = CAM.roofE, elevT = CAM.roofE, lookAz = 200, lookAlt = 20, kiteLook = 0.2;
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3();
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let hfov = 62;
  function want() {
    if (mode === 'roof') {
      const f = dirVec(yaw, 0, 1, tmp);
      wantPos.set(0, 1.0, 0).addScaledVector(f, -CAM.roofR * Math.cos(elev * RAD)).add(tmp2.set(0, CAM.roofR * Math.sin(elev * RAD), 0));
      wantLook.set(0, 4.3, 0).addScaledVector(f, 3);
      hfov = 64;
    } else if (mode === 'look') {
      wantPos.copy(CAM.look).add(dirVec(lookAz, 0, 2.2, tmp2));
      wantLook.copy(wantPos).add(dirVec(lookAz, Math.min(40, Math.max(-34, visAlt(Math.max(0, lookAlt)) - 30)), 10, tmp));
      hfov = 60;
    } else {
      wantPos.copy(CAM.kite);
      wantLook.copy(CAM.kite).add(dirVec(KITE_AZ, 13 + kiteLook * 24, 10, tmp));
      hfov = 66;
    }
  }
  const fit = () => {
    const a = innerWidth / innerHeight;
    camera.fov = Math.min(100, Math.max(42, 2 * Math.atan(Math.tan((hfov * RAD) / 2) / a) / RAD));
    camera.updateProjectionMatrix();
  };
  st.onResize = fit;

  // ---------- per frame ----------
  const dummy = new THREE.Object3D(), m4 = new THREE.Matrix4(), w4 = new THREE.Matrix4(), off4 = new THREE.Matrix4(), r4 = new THREE.Matrix4(), f4 = new THREE.Matrix4(), s4 = new THREE.Matrix4();
  const tailPts = Array.from({ length: NT }, () => new THREE.Vector3());
  const hand = new THREE.Vector3(), bottom = new THREE.Vector3(), bridle = new THREE.Vector3(), ctrl = new THREE.Vector3();
  let slept = false;
  st.onFrame((dt, t) => {
    if (slept) return;
    // camera
    if (mode === 'roof') { yaw += angle(yawT - yaw) * Math.min(1, dt * 5); elev += (elevT - elev) * Math.min(1, dt * 5); }
    want();
    const k = reduced ? 1 : 1 - Math.exp(-dt * 2.6);
    camPos.lerp(wantPos, k); camLook.lerp(wantLook, k);
    camera.position.copy(camPos); camera.lookAt(camLook);
    const fovNow = camera.fov; fit(); if (!reduced) { camera.fov = fovNow + (camera.fov - fovNow) * Math.min(1, dt * 3); camera.updateProjectionMatrix(); }

    // laundry and the flag
    for (let i = 0; i < NC; i++) {
      const c = cloths[i];
      dummy.position.copy(c.at); dummy.rotation.set(0, Math.PI / 2, reduced ? 0 : Math.sin(t * 1.3 + c.ph) * 0.14 + Math.sin(t * 2.9 + c.ph) * 0.04);
      dummy.scale.set(c.w, c.h, 1); dummy.updateMatrix(); laundry.setMatrixAt(i, dummy.matrix);
    }
    laundry.instanceMatrix.needsUpdate = true;
    if (!reduced) { flag.rotation.y = Math.PI * 0.85 + Math.sin(t * 2.2) * 0.25; flagMesh.rotation.x = Math.sin(t * 3.1) * 0.08; } else flag.rotation.y = Math.PI * 0.85;

    // pigeons
    for (let i = 0; i < NB; i++) {
      const b = birds[i];
      b.prev.copy(b.pos);
      let flap = 0, fold = 0;
      if (b.hidden) { dummy.scale.setScalar(0); }
      if (b.mode === 'fly') {
        circle(b, t, b.pos);
        b.timer -= dt;
        if (b.timer < 0) {
          const free = perches.map((_, j) => j).filter(j => !taken.has(j));
          if (free.length) { b.perch = free[(rnd() * free.length) | 0]; taken.add(b.perch); b.mode = 'land'; b.p = 0; b.from.copy(b.pos); } else b.timer = 5;
        }
        const glide = Math.sin(t * 0.6 + b.ph) > 0.35;
        flap = glide ? 0.12 + Math.sin(t * 2 + b.ph) * 0.05 : Math.sin(t * 15 + b.ph) * 0.75;
      } else if (b.mode === 'land') {
        b.p = Math.min(1, b.p + dt / 2.8); const s = smooth(b.p), pp = perches[b.perch].p;
        ctrl.copy(b.from).lerp(pp, 0.5).y += 1.6;
        b.pos.copy(b.from).multiplyScalar((1 - s) * (1 - s)).addScaledVector(ctrl, 2 * (1 - s) * s).addScaledVector(pp, s * s);
        flap = Math.sin(t * 18 + b.ph) * (0.5 + s * 0.4);
        if (b.p >= 1) { b.mode = 'sit'; b.timer = 7 + rnd() * 16; }
      } else if (b.mode === 'sit') {
        const pp = perches[b.perch]; b.pos.copy(pp.p);
        b.yaw += angle(pp.yaw / RAD - b.yaw / RAD) * RAD * Math.min(1, dt * 4);
        fold = 1;
        if (!reduced) { b.timer -= dt; b.pos.y += Math.max(0, Math.sin(t * 3 + i * 1.7)) * 0.012; if (b.timer < 0) takeOff(b); }
      } else if (b.mode === 'up') {
        b.p = Math.min(1, b.p + dt / 2.4); const s = smooth(b.p);
        circle(b, t, tmp); b.pos.copy(b.from).add(tmp2.set(0, Math.sin(b.p * Math.PI / 2) * 1.4, 0)).lerp(tmp, s);
        flap = Math.sin(t * 17 + b.ph) * 0.8;
        if (b.p >= 1) { b.mode = 'fly'; b.timer = 10 + rnd() * 24; }
      }
      if (b.mode !== 'sit') {
        const vx = b.pos.x - b.prev.x, vy = b.pos.y - b.prev.y, vz = b.pos.z - b.prev.z, hv = Math.hypot(vx, vz);
        if (hv > 1e-5) b.yaw = Math.atan2(-vx, -vz);
        b.pitch += (Math.atan2(vy, hv + 1e-4) * 0.8 - b.pitch) * Math.min(1, dt * 6);
        b.roll += ((b.mode === 'fly' ? -0.35 : 0) - b.roll) * Math.min(1, dt * 3);
      } else { b.pitch *= 0.9; b.roll *= 0.9; }
      dummy.position.copy(b.pos); dummy.rotation.set(b.pitch, b.yaw, b.roll, 'YXZ'); dummy.scale.setScalar(b.hidden ? 0 : 1);
      dummy.updateMatrix(); bodies.setMatrixAt(i, dummy.matrix);
      for (const side of [1, -1]) {
        off4.makeTranslation(side * 0.05, 0.045, -0.02);
        f4.makeRotationY(-side * (Math.PI / 2 - 0.22) * fold);
        r4.makeRotationZ(side > 0 ? flap - fold * 0.05 : Math.PI - flap + fold * 0.05);
        s4.makeScale(1 - fold * 0.25, 1, 1);
        w4.copy(dummy.matrix).multiply(off4).multiply(f4).multiply(r4).multiply(s4);
        wings.setMatrixAt(2 * i + (side > 0 ? 0 : 1), w4);
      }
    }
    bodies.instanceMatrix.needsUpdate = true; wings.instanceMatrix.needsUpdate = true;

    // the kite
    if (mode === 'kite' && kitePose && kitePose.visible) {
      kiteParts.forEach(o => (o.visible = true));
      kiteLook += (Math.max(0, kitePose.alt) - kiteLook) * Math.min(1, dt * (reduced ? 10 : 1.2));
      const f = dirVec(KITE_AZ, 0, 1, tmp), right = tmp2.set(Math.cos(KITE_AZ * RAD), 0, Math.sin(KITE_AZ * RAD));
      const a = kitePose.alt, dist = 17 + a * 13;
      kite.position.copy(CAM.kite).addScaledVector(f, dist).addScaledVector(right, kitePose.x * 9);
      kite.position.y += 2.3 + a * 22;
      kite.lookAt(camera.position); kite.rotateZ(kitePose.roll); kite.rotateX(-0.32);
      kite.updateMatrixWorld();
      bridle.set(0, KC - 0.25, 0.3); kite.localToWorld(bridle);
      bottom.set(0, -KH / 2, 0); kite.localToWorld(bottom);
      // the string: from the hand at the bottom of the view to the bridle, sagging less when pulled tight
      hand.copy(camera.position).addScaledVector(dirVec(KITE_AZ, 0, 1, ctrl), 1.1).add(right.clone().multiplyScalar(0.28)); hand.y -= 0.6;
      const sag = (0.1 - kitePose.energy * 0.07 + kitePose.wobble * 0.05) * hand.distanceTo(bridle);
      ctrl.copy(hand).lerp(bridle, 0.5); ctrl.y -= sag;
      const sp = stringGeo.attributes.position;
      for (let i = 0; i < NS; i++) { const u = i / (NS - 1), a1 = (1 - u) * (1 - u), b1 = 2 * (1 - u) * u, c1 = u * u; sp.setXYZ(i, hand.x * a1 + ctrl.x * b1 + bridle.x * c1, hand.y * a1 + ctrl.y * b1 + bridle.y * c1, hand.z * a1 + ctrl.z * b1 + bridle.z * c1); }
      sp.needsUpdate = true;
      // the tail streams downwind and waves; it waves harder when the kite is shaken
      const seg = 0.62, wv = reduced ? 0.4 : 1, tp = tailGeo.attributes.position;
      for (let i = 0; i < NT; i++) {
        tailPts[i].copy(bottom).addScaledVector(f, i * seg * 0.5 * kitePose.wind).addScaledVector(right, Math.sin(kitePose.t * 3.2 * wv - i * 0.55) * i * seg * 0.16 * (1 + kitePose.wobble * 2));
        tailPts[i].y -= i * seg * 0.85;
        tp.setXYZ(i, tailPts[i].x, tailPts[i].y, tailPts[i].z);
      }
      tp.needsUpdate = true;
      for (let j = 0; j < NBW; j++) {
        const p = tailPts[2 + j * 2];
        dummy.position.copy(p); dummy.quaternion.copy(camera.quaternion); dummy.rotateZ(Math.sin(kitePose.t * 4 * wv + j) * 0.5); dummy.scale.setScalar(0.7);
        dummy.updateMatrix(); bows.setMatrixAt(j, dummy.matrix);
      }
      bows.instanceMatrix.needsUpdate = true;
    } else kiteParts.forEach(o => (o.visible = false));
  });

  function takeOff(b) { if (b.mode !== 'sit') return; taken.delete(b.perch); b.mode = 'up'; b.p = 0; b.from.copy(b.pos); }
  const angle = d => ((d % 360) + 540) % 360 - 180;

  // ---------- the sky: sun light, moon, glow, Venus ----------
  function setSky(S) {
    const { moon: mo, sun: su, venus: ve } = S;
    // the moon texture: real phase, bright limb from the zenith, maria turned with the moon's north
    drawMoon(moonCv.getContext('2d'), 256, { fraction: S.phase.fraction, limbUp: S.limbUp, north: -mo.q, earthshine: night ? 0.5 : dusk ? 0.3 : 0 });
    moonTex.needsUpdate = true;
    const up = mo.alt > -0.5;
    moon.visible = moonHalo.visible = up;
    if (up) {
      dirVec(mo.az, visAlt(Math.max(mo.alt, 0.4)), 210, moon.position);
      moonHalo.position.copy(moon.position);
      moon.material.opacity = night ? 1 : dusk ? 0.95 : 0.75;
      moonHalo.material.opacity = (night ? 0.5 : dusk ? 0.3 : 0.1) * (0.4 + 0.6 * S.phase.fraction);
    }
    sunGlow.visible = su.alt > -6 && !night;
    if (sunGlow.visible) { dirVec(su.az, visAlt(Math.max(su.alt, -1)), 220, sunGlow.position); sunGlow.material.opacity = su.alt > 0 ? 0.85 : 0.5; sunGlow.material.color.set(su.alt > 8 ? 0xfff0c8 : 0xffb070); }
    venus.visible = !!ve && ve.alt > 1 && su.alt < -3;
    if (venus.visible) dirVec(ve.az, visAlt(ve.alt), 200, venus.position);
    // shadows follow the real sun by day, and the real moon at night
    if (!night && su.alt > 2) { light.sun.position.copy(dirVec(su.az, Math.min(62, Math.max(14, su.alt)), 32, tmp)); }
    else if (night && mo.alt > 3) {
      light.sun.position.copy(dirVec(mo.az, Math.min(62, Math.max(18, mo.alt)), 32, tmp));
      light.sun.intensity = 0.35 + 0.95 * S.phase.fraction; light.sun.color.set('#c2ccff');
    }
  }

  // ---------- input helpers ----------
  function tap(x, y) {
    if (mode !== 'roof') return false;
    const hit = st.pick(x, y, 'coop', hot);
    if (!hit) return false;
    birds.forEach(b => !b.hidden && takeOff(b));
    return true;
  }

  // first frame: start where the camera should be
  want(); camPos.copy(wantPos); camLook.copy(wantLook); camera.position.copy(camPos); camera.lookAt(camLook); fit();

  return {
    input: st.canvas,
    onFrame: fn => st.onFrame(fn),
    setSky,
    mode(m, { az, alt, instant } = {}) {
      mode = m;
      if (az != null) { lookAz = az; lookAlt = alt ?? 10; }
      if (m === 'roof' && az != null) { yaw = yawT = az; }
      if (instant) { want(); camPos.copy(wantPos); camLook.copy(wantLook); }
    },
    /** Intro: start a little to the side and swing round to face the sky. */
    intro(az) { yawT = az; yaw = az - (reduced ? 0 : 50); elev = reduced ? CAM.roofE : 34; elevT = CAM.roofE; want(); camPos.copy(wantPos); camLook.copy(wantLook); },
    drag(dx, dy) { yawT -= dx * 0.28; elevT = Math.min(46, Math.max(8, elevT + dy * 0.12)); },
    heading: () => yaw,
    tap,
    kite(pose) { kitePose = pose; },
    sleep(on) { slept = on; scene.visible = !on; },
    stats() { const i = st.renderer.info; return { calls: i.render.calls, triangles: i.render.triangles }; },
    dispose() { offs.forEach(f => f()); },
  };
}
