// الورشة in 3D: a potter's workshop in old Egypt at golden hour. A kick wheel in a sunbeam that comes through a
// shuttered window, dust floating in the light, a mud-brick kiln, a glaze table and a tall wooden shelf.
// Static pieces are merged per material with vertex colours (few draw calls); the clay is one lathe mesh whose
// vertices are rewritten from the clay model (clay.js) whenever it changes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';
import * as C from './clay.js';
import { store } from '../../core/store.js';

export const HEAD_Y = 0.86;
const WIN = { x0: -1.0, x1: -0.3, y0: 1.4, y1: 2.26, z: -2.3, d: 0.2 };
const FOCUS = new THREE.Vector3(0, 1.04, 0);
// the tall shelf on the back wall: user pots go in 4 rows x 3 slots, top row first
const SHELF = { x: 0.78, w: 1.1, z: -2.14, ys: [0.3, 0.72, 1.14, 1.56, 1.98], rows: [3, 2, 1, 0], cols: [-0.34, 0, 0.34] };
export const SLOTS = SHELF.rows.length * SHELF.cols.length;
const KILN = { x: -1.15, z: -0.72, ry: 0.5, r: 0.5 };
const TABLE = { x: -1.15, z: 0.78, ry: Math.PI / 2 };
const VIEWS = {
  intro: { pos: [0.75, 1.95, 3.0], look: [0, 1.12, -0.4], hfov: 40 },
  wheel: { pos: [0.12, 1.36, 1.1], look: [0, 1.04, 0], hfov: 28 },
  kiln: { pos: [-0.72, 1.12, 0.95], look: [-1.1, 0.5, -0.66], hfov: 42 },
  glaze: { pos: [-0.3, 1.42, 1.12], look: [-1.25, 0.8, 0.78], hfov: 34 },
  shelf: { pos: [0.78, 1.3, 0.1], look: [0.78, 1.2, -2.2], hfov: 36 },
};
const PAL = {
  plaster: '#e0c497', dado: '#5f978f', trim: '#3b6a63', wood: '#a06a42', woodD: '#6a4329', woodL: '#c49466', shutter: '#4f8a80',
  mud: '#b8845a', mudD: '#7a4f33', brick: '#a85a3c', soot: '#3a2a22', wet: '#6f3a22', water: '#3c5a58', bisque: C.BISQUE.hex,
};

export function build3D(ctx) {
  const { kit } = ctx;
  const st = kit.stage({ fov: 50, near: 0.05, far: 40 });
  const { scene, camera, renderer } = st;
  const hi = st.quality === 'high';
  // the alley's chosen time of day wins (and ?time= for checking); otherwise the real clock
  const saved = store.get('alley:time');   // { n: 'day'|'maghrib'|'night', d: dayKey } or null
  const tod = new URLSearchParams(location.search).get('time') || (saved?.d === ctx.util.dayKey() ? saved.n : null) || ctx.util.timeOfDay();
  const night = tod === 'night';
  const rnd = ctx.util.seeded('workshop-v1');
  const reduced = ctx.reduced;
  const offs = [];

  // ---------- light ----------
  const L = kit.lights(st, night ? 'night' : 'maghrib', { size: 2.7, center: FOCUS.toArray() });
  scene.fog = null;
  const winC = new THREE.Vector3((WIN.x0 + WIN.x1) / 2, (WIN.y0 + WIN.y1) / 2, WIN.z - WIN.d / 2);
  const sunDir = FOCUS.clone().sub(winC).normalize();
  L.sun.position.copy(FOCUS).addScaledVector(sunDir, -11);
  L.sun.target.position.copy(FOCUS);
  L.sun.color.set(night ? '#8ea6ff' : '#ffb067'); L.sun.intensity = night ? 0.7 : 3.8;
  L.sun.shadow.bias = -0.0006; L.sun.shadow.normalBias = 0.02;
  L.hemi.color.set(night ? '#6c74b0' : '#e9c9b0'); L.hemi.groundColor.set(night ? '#241a2a' : '#4a2c26'); L.hemi.intensity = night ? 0.35 : 0.32;
  renderer.toneMappingExposure = night ? 1.05 : 1.0;
  const fill = new THREE.PointLight(night ? '#ffb064' : '#ffc89a', night ? 3.2 : 1.5, 7, 2);
  fill.position.set(night ? -0.55 : 0.9, night ? 1.6 : 2.0, night ? -2.05 : 1.7);
  scene.add(fill);
  const bounce = new THREE.SpotLight('#ffb070', night ? 2 : 7, 0, 0.55, 1, 2);
  bounce.position.set(-0.3, 2.7, 0.4); bounce.target.position.set(SHELF.x, 1.2, SHELF.z); scene.add(bounce, bounce.target);
  // soft image-based light: a tiny warm room with a bright window, pre-filtered once
  const env = makeEnv(renderer, night);
  scene.environment = env.texture; scene.environmentIntensity = night ? 0.35 : 0.42;

  // ---------- textures ----------
  const woodTex = st.tex((g, w, h) => {
    g.fillStyle = '#e2cbab'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const y = rnd() * h; g.strokeStyle = `rgba(90,55,30,${0.06 + rnd() * 0.16})`; g.lineWidth = 0.6 + rnd() * 2.2;
      g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * 0.015 + i) * 3 + (rnd() - 0.5) * 1.2); g.stroke();
    }
    for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(80,45,25,.25)'; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 6 + rnd() * 6, 3 + rnd() * 2, 0, 0, 7); g.fill(); }
  }, 256);
  woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;
  const plasterBump = st.tex((g, w) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, w); for (let i = 0; i < 2400; i++) { const v = 95 + rnd() * 90 | 0; g.fillStyle = `rgba(${v},${v},${v},.45)`; g.beginPath(); g.arc(rnd() * w, rnd() * w, 1 + rnd() * 6, 0, 7); g.fill(); } }, 256);
  plasterBump.colorSpace = THREE.NoColorSpace; plasterBump.wrapS = plasterBump.wrapT = THREE.RepeatWrapping; plasterBump.repeat.set(3, 3);
  const floorTex = st.tex((g, w) => {
    g.fillStyle = '#6a4a33'; g.fillRect(0, 0, w, w);
    const n = 4, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const l = 52 + rnd() * 12; g.fillStyle = `hsl(${27 + rnd() * 8},${26 + rnd() * 10}%,${l}%)`;
      g.beginPath(); g.roundRect(i * s + 4 + rnd() * 3, j * s + 4 + rnd() * 3, s - 9 - rnd() * 3, s - 9 - rnd() * 3, 10); g.fill();
    }
    for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '60,40,25' : '255,235,200'},${rnd() * 0.08})`; g.fillRect(rnd() * w, rnd() * w, 2 + rnd() * 3, 2 + rnd() * 3); }
    for (let i = 0; i < 7; i++) { g.fillStyle = 'rgba(110,55,30,.18)'; g.beginPath(); g.arc(rnd() * w, rnd() * w, 8 + rnd() * 26, 0, 7); g.fill(); }
  }, 512);
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(2.2, 2.2);
  const rugTex = st.tex((g, w, h) => {
    const cols = ['#a94f36', '#d8a23b', '#2f625d', '#efe2c4', '#7d3624', '#4f8f88'];
    g.fillStyle = '#7d3624'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(0, i * h / 16 + 2, w, h / 16 - 4); }
    g.fillStyle = 'rgba(243,231,205,.75)';
    for (let i = 1; i < 16; i += 3) for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, i * h / 16 + h / 32); g.lineTo(x + 16, i * h / 16 + 4); g.lineTo(x + 32, i * h / 16 + h / 32); g.lineTo(x + 16, (i + 1) * h / 16 - 4); g.fill(); }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(30,15,5,${rnd() * 0.12})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
  }, 256, 384);
  const skyTex = st.tex((g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    if (night) { gr.addColorStop(0, '#141127'); gr.addColorStop(0.7, '#2a2340'); gr.addColorStop(1, '#4a3a5e'); }
    else { gr.addColorStop(0, '#f2a865'); gr.addColorStop(0.55, '#ffd79a'); gr.addColorStop(1, '#fff0cf'); }
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (night) {
      for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,240,${0.3 + rnd() * 0.6})`; g.fillRect(rnd() * w, rnd() * h * 0.6, 1.5, 1.5); }
      g.fillStyle = '#f4f0dc'; g.beginPath(); g.arc(w * 0.62, h * 0.28, 14, 0, 7); g.fill(); g.fillStyle = '#141127'; g.beginPath(); g.arc(w * 0.62 + 7, h * 0.26, 13, 0, 7); g.fill();
    } else {
      const sun = g.createRadialGradient(w * 0.32, h * 0.62, 0, w * 0.32, h * 0.62, w * 0.45);
      sun.addColorStop(0, 'rgba(255,252,235,1)'); sun.addColorStop(0.18, 'rgba(255,236,190,.8)'); sun.addColorStop(1, 'rgba(255,220,160,0)');
      g.fillStyle = sun; g.fillRect(0, 0, w, h);
    }
    // a far skyline: domes, a minaret, palms
    g.fillStyle = night ? '#221b36' : 'rgba(196,120,96,.55)';
    const base = h * 0.8;
    g.fillRect(0, base, w, h - base);
    for (const [x, r] of [[0.12, 0.09], [0.72, 0.12], [0.9, 0.06]]) { g.beginPath(); g.arc(w * x, base, w * r, Math.PI, 0); g.fill(); }
    g.fillRect(w * 0.5, h * 0.42, w * 0.035, base - h * 0.42); g.fillRect(w * 0.49, h * 0.5, w * 0.055, h * 0.02);
    g.beginPath(); g.moveTo(w * 0.5, h * 0.42); g.lineTo(w * 0.5175, h * 0.35); g.lineTo(w * 0.535, h * 0.42); g.fill();
    g.fillStyle = night ? '#120e20' : 'rgba(110,60,45,.75)';
    for (const x of [0.86, 0.06]) {
      g.fillRect(w * x, h * 0.5, 5, h * 0.5);
      for (let k = 0; k < 7; k++) { const a = -Math.PI + k * Math.PI / 6; g.beginPath(); g.ellipse(w * x + 2 + Math.cos(a) * 22, h * 0.5 + Math.sin(a) * 9 + 6, 26, 5, a, 0, 7); g.fill(); }
    }
  }, 256, 256);
  const clayMap = st.tex((g, w, h) => {
    g.fillStyle = '#f4f0ec'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '255,250,240' : '80,40,20'},${rnd() * 0.06})`; g.beginPath(); g.arc(rnd() * w, rnd() * h, 1 + rnd() * 5, 0, 7); g.fill(); }
    for (let i = 0; i < 18; i++) { g.fillStyle = 'rgba(90,45,25,.05)'; g.fillRect(0, rnd() * h, w, 1 + rnd() * 3); }
  }, 256);
  clayMap.wrapS = clayMap.wrapT = THREE.RepeatWrapping;
  const ringBump = st.tex((g, w, h) => {
    for (let y = 0; y < h; y++) { const v = 128 + 38 * Math.sin(y / h * Math.PI * 2 * 46 + Math.sin(y * 0.05) * 0.8) + (rnd() - 0.5) * 16; g.fillStyle = `rgb(${v | 0},${v | 0},${v | 0})`; g.fillRect(0, y, w, 1); }
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? 0 : 255},0,0,.08)`; g.fillRect(rnd() * w, rnd() * h, 3, 1); }
  }, 64, 512);
  ringBump.colorSpace = THREE.NoColorSpace; ringBump.wrapS = ringBump.wrapT = THREE.RepeatWrapping;
  const glazeMap = st.tex((g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(60,30,15,${0.1 + rnd() * 0.3})`; g.beginPath(); g.arc(rnd() * w, rnd() * h, 0.5 + rnd() * 1.4, 0, 7); g.fill(); }
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(rnd() * w, rnd() * h, 2, 10 + rnd() * 30); }
  }, 256);
  glazeMap.wrapS = glazeMap.wrapT = THREE.RepeatWrapping;

  // ---------- materials ----------
  const MAT = {
    plaster: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, bumpMap: plasterBump, bumpScale: 1.4 }),
    wood: new THREE.MeshStandardMaterial({ vertexColors: true, map: woodTex, roughness: 0.78 }),
    matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    gloss: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.26, envMapIntensity: 1.3 }),
    metal: new THREE.MeshStandardMaterial({ color: '#3a3230', roughness: 0.45, metalness: 0.6 }),
    floor: new THREE.MeshStandardMaterial({ map: floorTex, bumpMap: floorTex, bumpScale: 1.2, roughness: 0.96 }),
    rug: new THREE.MeshStandardMaterial({ map: rugTex, roughness: 1 }),
    sky: new THREE.MeshBasicMaterial({ map: skyTex, toneMapped: false, fog: false }),
    kilnIn: new THREE.MeshStandardMaterial({ color: '#170d08', roughness: 1, emissive: '#ff5a18', emissiveIntensity: 0.25 }),
  };

  // ---------- helpers ----------
  const temps = [];
  const geo = g => (temps.push(g), g);
  const boxes = new Map();
  const box = (w, h, d, r = 0.012) => {
    const k = `${w}|${h}|${d}|${r}`;
    if (!boxes.has(k)) { const rr = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001); boxes.set(k, geo(rr >= 0.006 ? new RoundedBoxGeometry(w, h, d, rr >= 0.03 && hi ? 2 : 1, rr) : new THREE.BoxGeometry(w, h, d))); }
    return boxes.get(k);
  };
  const cyl = (rt, rb, h, s = 16, open = false) => geo(new THREE.CylinderGeometry(rt, rb, h, s, 1, open));
  const frame = (x, y, z, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1));
  const B = cbatch();

  // ---------- room ----------
  const floor = new THREE.Mesh(geo(new THREE.PlaneGeometry(4.6, 4.8)), MAT.floor);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0.35, 0, -0.1); floor.receiveShadow = true; scene.add(floor);
  const wallH = 3.0, WX0 = -1.75, WX1 = 2.4, WZ1 = 2.3;
  const wz = WIN.z - WIN.d / 2;
  const plaster = (w, h, d, at) => B.add(new THREE.BoxGeometry(w, h, d), MAT.plaster, PAL.plaster, { at });
  plaster(WIN.x0 - WX0, wallH, WIN.d, [(WX0 + WIN.x0) / 2, wallH / 2, wz]);
  plaster(WX1 - WIN.x1, wallH, WIN.d, [(WX1 + WIN.x1) / 2, wallH / 2, wz]);
  plaster(WIN.x1 - WIN.x0, WIN.y0, WIN.d, [(WIN.x0 + WIN.x1) / 2, WIN.y0 / 2, wz]);
  plaster(WIN.x1 - WIN.x0, wallH - WIN.y1, WIN.d, [(WIN.x0 + WIN.x1) / 2, (wallH + WIN.y1) / 2, wz]);
  plaster(WIN.d, wallH, WZ1 - WIN.z, [WX0 - WIN.d / 2, wallH / 2, (WIN.z + WZ1) / 2]);
  plaster(WIN.d, wallH, WZ1 - WIN.z, [WX1 + WIN.d / 2, wallH / 2, (WIN.z + WZ1) / 2]);
  // painted dado (the place's teal) with a dark line, and a skirting of mud
  const dadoH = 0.92;
  B.add(box(WX1 - WX0, dadoH, 0.02, 0.004), MAT.plaster, PAL.dado, { at: [(WX0 + WX1) / 2, dadoH / 2, WIN.z + 0.01] });
  B.add(box(WX1 - WX0, 0.035, 0.03, 0.006), MAT.matte, PAL.trim, { at: [(WX0 + WX1) / 2, dadoH, WIN.z + 0.015] });
  for (const x of [WX0, WX1]) {
    const s = x < 0 ? 1 : -1;
    B.add(box(0.02, dadoH, WZ1 - WIN.z, 0.004), MAT.plaster, PAL.dado, { at: [x + s * 0.01, dadoH / 2, (WIN.z + WZ1) / 2] });
    B.add(box(0.03, 0.035, WZ1 - WIN.z, 0.006), MAT.matte, PAL.trim, { at: [x + s * 0.015, dadoH, (WIN.z + WZ1) / 2] });
  }
  // ceiling beams (only seen from far)
  for (let i = 0; i < 5; i++) B.add(box(WX1 - WX0, 0.14, 0.12, 0.02), MAT.wood, PAL.woodD, { at: [(WX0 + WX1) / 2, wallH - 0.07, -2.0 + i * 0.9] });

  // ---------- the window: frame, bars that cast the light into panes, open shutters, a basil pot ----------
  const wx = (WIN.x0 + WIN.x1) / 2, ww = WIN.x1 - WIN.x0, wh = WIN.y1 - WIN.y0, wy = (WIN.y0 + WIN.y1) / 2;
  B.add(box(ww + 0.16, 0.1, 0.26, 0.02), MAT.wood, PAL.woodD, { at: [wx, WIN.y1 + 0.05, WIN.z - 0.08] });
  B.add(box(ww + 0.2, 0.05, 0.34, 0.015), MAT.matte, '#d9c39c', { at: [wx, WIN.y0 - 0.02, WIN.z - 0.06] });
  for (const s of [-1, 1]) B.add(box(0.07, wh, 0.24, 0.015), MAT.wood, PAL.woodD, { at: [wx + s * (ww / 2 + 0.035), wy, WIN.z - 0.09] });
  B.add(box(0.035, wh, 0.04, 0.008), MAT.wood, PAL.woodD, { at: [wx, wy, WIN.z - 0.12] });
  for (const y of [WIN.y0 + wh / 3, WIN.y0 + 2 * wh / 3]) B.add(box(ww, 0.03, 0.04, 0.008), MAT.wood, PAL.woodD, { at: [wx, y, WIN.z - 0.12] });
  for (const s of [-1, 1]) {
    const base = frame(wx + s * (ww / 2 + 0.03), wy, WIN.z + 0.02, s * 0.32);
    const sw = 0.34;
    B.add(box(sw, wh, 0.03, 0.01), MAT.wood, PAL.shutter, { at: [s * sw / 2, 0, 0.0] }, base);
    for (let k = 0; k < 11; k++) B.add(box(sw - 0.06, 0.012, 0.04, 0.004), MAT.wood, '#3f7268', { at: [s * sw / 2, -wh / 2 + 0.08 + k * (wh - 0.16) / 10, 0.02], rot: [0.5, 0, 0] }, base);
  }
  potAt(C.preset('jar'), PAL.bisque, [WIN.x1 - 0.14, WIN.y0 + 0.005, WIN.z - 0.04], { scale: 0.45, segs: 14 });
  for (let k = 0; k < 6; k++) B.add(geo(new THREE.IcosahedronGeometry(0.035 + rnd() * 0.02, 0)), MAT.matte, k % 2 ? '#5f7d38' : '#7a9a45', { at: [WIN.x1 - 0.14 + (rnd() - 0.5) * 0.08, WIN.y0 + 0.11 + rnd() * 0.06, WIN.z - 0.04 + (rnd() - 0.5) * 0.06], rot: [rnd() * 3, rnd() * 3, 0] });
  const sky = new THREE.Mesh(geo(new THREE.PlaneGeometry(2.6, 1.9)), MAT.sky);
  sky.position.set(wx + 0.3, wy + 0.1, WIN.z - 0.75); scene.add(sky);
  st.glow(night ? 0x8090ff : 0xffcf8a, 1.5, { at: [wx, wy, WIN.z - 0.05], opacity: night ? 0.25 : 0.55 });

  // ---------- the shelf (tall, on the back wall) with old pots on its top and bottom ----------
  const shelfBase = frame(SHELF.x, 0, SHELF.z);
  for (const s of [-1, 1]) B.add(box(0.05, 2.26, 0.3, 0.012), MAT.wood, PAL.woodD, { at: [s * (SHELF.w / 2 + 0.025), 1.13, 0] }, shelfBase);
  for (const y of SHELF.ys) B.add(box(SHELF.w + 0.1, 0.035, 0.3, 0.008), MAT.wood, PAL.wood, { at: [0, y - 0.018, 0] }, shelfBase);
  B.add(box(SHELF.w + 0.16, 0.05, 0.34, 0.01), MAT.wood, PAL.woodD, { at: [0, 2.28, 0] }, shelfBase);
  // [kind, scale, colour, bare foot colour (glazed), x]
  const decor = [['qulla', 0.9, '#c58457', null, -0.38], ['bowl', 0.95, '#2f8f88', '#c98a5c', -0.06], ['vase', 1, '#d29a2e', '#c98a5c', 0.2], ['jar', 0.85, '#a94f36', '#c98a5c', 0.42]];
  for (const [k, sc, c1, c2, x] of decor) potAt(C.preset(k), c1, [SHELF.x + x, SHELF.ys[4], SHELF.z], { scale: sc, foot: c2, gloss: !!c2 });
  potAt(C.preset('qulla'), '#77823f', [SHELF.x - 0.3, 2.305, SHELF.z], { scale: 1.05, foot: '#c98a5c', gloss: true });
  potAt(C.preset('bowl'), '#efe2c4', [SHELF.x + 0.3, 2.305, SHELF.z], { scale: 0.85, foot: '#c98a5c', gloss: true });
  potAt(C.preset('bowl'), '#c58457', [SHELF.x + 0.3, 2.305 + 0.065, SHELF.z], { scale: 0.75 });

  // ---------- the kick wheel ----------
  // splash pan of old mud, its floor wet with slip
  const pan = [[0.05, 0.735], [0.27, 0.735], [0.295, 0.76], [0.31, 0.815], [0.305, 0.83], [0.29, 0.83], [0.285, 0.805], [0.27, 0.775], [0.255, 0.762], [0.05, 0.762]].map(([x, y]) => new THREE.Vector2(x, y));
  B.add(geo(new THREE.LatheGeometry(pan, hi ? 48 : 32)), MAT.matte, '#6e4a34');
  B.add(geo(new THREE.RingGeometry(0.05, 0.26, 40, 1)), MAT.matte, '#3e2216', { at: [0, 0.765, 0], rot: [-Math.PI / 2, 0, 0] });
  B.add(box(1.24, 0.05, 0.84, 0.012), MAT.wood, PAL.woodD, { at: [0, 0.71, 0] });
  for (const [x, z] of [[-0.58, -0.38], [0.58, -0.38], [-0.58, 0.38], [0.58, 0.38]]) B.add(box(0.06, 0.69, 0.06, 0.01), MAT.wood, PAL.woodD, { at: [x, 0.345, z] });
  for (const z of [-0.38, 0.38]) B.add(box(1.16, 0.05, 0.05, 0.01), MAT.wood, PAL.woodD, { at: [0, 0.28, z] });
  B.add(cyl(0.025, 0.025, 0.7, 10), MAT.matte, '#3a3230', { at: [0, 0.47, 0] });
  // tools beside the pan: sponge, rib, wire, needle; a water bowl on the other side
  B.add(box(0.07, 0.04, 0.05, 0.015), MAT.matte, '#d9b04a', { at: [0.47, 0.755, 0.12], rot: [0, 0.4, 0] });
  B.add(geo(new THREE.CylinderGeometry(0.045, 0.045, 0.01, 14)), MAT.wood, PAL.woodL, { at: [0.48, 0.74, -0.08], scale: [1.4, 1, 0.8] });
  B.add(box(0.012, 0.012, 0.22, 0.004), MAT.wood, PAL.woodL, { at: [0.43, 0.742, 0.27], rot: [0, 0.3, 0] });
  potAt(C.preset('bowl'), '#b9744c', [-0.47, 0.735, 0.05], { scale: 0.85 });
  B.add(geo(new THREE.CircleGeometry(0.11, 20)), MAT.gloss, PAL.water, { at: [-0.47, 0.79, 0.05], rot: [-Math.PI / 2, 0, 0] });

  // ---------- kiln: a mud-brick dome with an arched mouth, soot, firewood ----------
  const kb = frame(KILN.x, 0, KILN.z, KILN.ry);
  B.add(cyl(KILN.r, KILN.r + 0.04, 0.6, 24), MAT.matte, PAL.mud, { at: [0, 0.3, 0] }, kb);
  B.add(geo(new THREE.SphereGeometry(KILN.r, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2)), MAT.matte, PAL.mud, { at: [0, 0.6, 0], scale: [1, 0.82, 1] }, kb);
  B.add(cyl(0.08, 0.1, 0.24, 10), MAT.matte, PAL.mudD, { at: [-0.08, 1.06, -0.06] }, kb);
  B.add(cyl(0.085, 0.085, 0.03, 10), MAT.matte, PAL.soot, { at: [-0.08, 1.18, -0.06] }, kb);
  B.add(cyl(KILN.r + 0.06, KILN.r + 0.07, 0.06, 24), MAT.matte, PAL.mudD, { at: [0, 0.03, 0] }, kb);
  for (let k = 0; k <= 8; k++) {
    const a = Math.PI * k / 8;
    B.add(box(0.07, 0.05, 0.1, 0.008), MAT.matte, k % 2 ? PAL.brick : '#94492f', { at: [Math.cos(a) * 0.21, 0.34 + Math.sin(a) * 0.21, KILN.r - 0.01], rot: [0, 0, a - Math.PI / 2] }, kb);
  }
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) B.add(box(0.07, 0.065, 0.1, 0.008), MAT.matte, k % 2 ? PAL.brick : '#94492f', { at: [s * 0.21, 0.07 + k * 0.075, KILN.r - 0.01] }, kb);
  B.add(box(0.5, 0.12, 0.05, 0.02), MAT.matte, PAL.soot, { at: [0, 0.6, KILN.r - 0.02] }, kb);
  const mouth = new THREE.Mesh(geo(mouthGeo()), MAT.kilnIn);
  mouth.applyMatrix4(kb); mouth.position.add(new THREE.Vector3(Math.sin(KILN.ry), 0, Math.cos(KILN.ry)).multiplyScalar(KILN.r - 0.005)); scene.add(mouth);
  const kdir = new THREE.Vector3(Math.sin(KILN.ry), 0, Math.cos(KILN.ry));
  const kilnMouth = new THREE.Vector3(KILN.x, 0.05, KILN.z).addScaledVector(kdir, KILN.r - 0.12);
  for (let k = 0; k < 6; k++) B.add(cyl(0.035, 0.04, 0.55, 7), MAT.wood, k % 2 ? PAL.woodD : '#7c5233', { at: [0.72 + (k % 3) * 0.08, 0.04 + Math.floor(k / 3) * 0.07, 0.1], rot: [Math.PI / 2, 0, 0] }, kb);
  // zir (water jar) on its wooden stand, a stool and a bucket at the back
  potAt(zirModel(), '#c68f63', [-1.4, 0.345, -1.85], { segs: 20 });
  for (const [x, z] of [[-1.55, -2.0], [-1.25, -2.0], [-1.55, -1.7], [-1.25, -1.7]]) B.add(box(0.04, 0.36, 0.04, 0.008), MAT.wood, PAL.woodD, { at: [x, 0.18, z] });
  B.add(box(0.4, 0.03, 0.4, 0.008), MAT.wood, PAL.woodD, { at: [-1.4, 0.33, -1.85] });
  const stool = frame(-0.45, 0, -1.35, 0.3);
  B.add(cyl(0.17, 0.17, 0.05, 16), MAT.wood, PAL.woodL, { at: [0, 0.38, 0] }, stool);
  for (let k = 0; k < 3; k++) { const a = k * 2.094; B.add(box(0.035, 0.38, 0.035, 0.008), MAT.wood, PAL.woodD, { at: [Math.cos(a) * 0.12, 0.19, Math.sin(a) * 0.12], rot: [Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12] }, stool); }
  B.add(cyl(0.12, 0.1, 0.24, 16, true), MAT.wood, '#8c6040', { at: [-0.85, 0.12, -1.75] });
  B.add(geo(new THREE.CircleGeometry(0.11, 16)), MAT.gloss, PAL.water, { at: [-0.85, 0.2, -1.75], rot: [-Math.PI / 2, 0, 0] });

  // ---------- glaze table: a deep basin and seven pigment jars ----------
  const tb = frame(TABLE.x, 0, TABLE.z, TABLE.ry);
  B.add(box(1.1, 0.05, 0.52, 0.012), MAT.wood, PAL.wood, { at: [0, 0.48, 0] }, tb);
  for (const [x, z] of [[-0.5, -0.2], [0.5, -0.2], [-0.5, 0.2], [0.5, 0.2]]) B.add(box(0.05, 0.46, 0.05, 0.01), MAT.wood, PAL.woodD, { at: [x, 0.23, z] }, tb);
  const basinPts = [[0.02, 0.505], [0.16, 0.505], [0.2, 0.56], [0.215, 0.7], [0.212, 0.775], [0.196, 0.775], [0.195, 0.7], [0.18, 0.56], [0.02, 0.53]].map(([x, y]) => new THREE.Vector2(x, y));
  const basinAt = new THREE.Vector3(0, 0, -0.1).applyMatrix4(tb);
  B.add(geo(new THREE.LatheGeometry(basinPts, 28)), MAT.matte, '#b07450', { at: [basinAt.x, 0, basinAt.z] });
  const liquid = new THREE.Mesh(geo(new THREE.CircleGeometry(0.197, 28)), new THREE.MeshStandardMaterial({ color: '#efe3c6', roughness: 0.2 }));
  liquid.rotation.x = -Math.PI / 2; liquid.position.set(basinAt.x, 0.75, basinAt.z); liquid.receiveShadow = true; scene.add(liquid);
  const jars = C.GLAZES.map((gz, i) => {
    const p = new THREE.Vector3(-0.42 + i * 0.14, 0.505, 0.18).applyMatrix4(tb);
    B.add(cyl(0.032, 0.027, 0.075, 12), MAT.matte, '#b87c55', { at: [p.x, 0.505 + 0.0375, p.z] });
    B.add(geo(new THREE.CircleGeometry(0.026, 12)), MAT.gloss, gz.hex, { at: [p.x, 0.505 + 0.0755, p.z], rot: [-Math.PI / 2, 0, 0] });
    return p.setY(0.6);
  });
  const jarGlow = st.glow(0xffe0a0, 0.22, { at: [0, -5, 0], opacity: 0.8 });

  // ---------- rug under the wheel ----------
  const rug = new THREE.Mesh(geo(new THREE.PlaneGeometry(1.1, 1.6)), MAT.rug);
  rug.rotation.set(-Math.PI / 2, 0, Math.PI / 2 + 0.06); rug.position.set(0.05, 0.004, 0.25); rug.receiveShadow = true; scene.add(rug);

  B.flush(scene);
  temps.forEach(g => g.dispose());

  // ---------- moving parts: wheel head, clay, flywheel ----------
  const spinner = new THREE.Group(); spinner.position.set(0, HEAD_Y, 0); scene.add(spinner);
  const head = new THREE.Mesh(tint(new THREE.CylinderGeometry(0.2, 0.19, 0.04, 48), '#4f3324'), MAT.matte);
  head.position.y = -0.02; head.castShadow = head.receiveShadow = true; spinner.add(head);
  const slip = new THREE.Mesh(tint(new THREE.RingGeometry(0.02, 0.185, 40), '#5a2e1a'), MAT.matte);
  slip.rotation.x = -Math.PI / 2; slip.position.y = 0.001; slip.receiveShadow = true; spinner.add(slip);
  const fly = new THREE.Mesh(tint(new THREE.CylinderGeometry(0.36, 0.36, 0.07, 40), '#93623f'), MAT.wood);
  fly.position.y = 0.13; fly.castShadow = fly.receiveShadow = true; scene.add(fly);
  st.blob(1.4, 1.1, { at: [0, 0.008, 0], opacity: 0.45 });
  st.blob(1.2, 1.2, { at: [KILN.x, 0.008, KILN.z], opacity: 0.4 });

  const clayMat = hi
    ? new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.38, clearcoat: 0.85, clearcoatRoughness: 0.22, envMapIntensity: 1.5, map: clayMap, bumpMap: ringBump, bumpScale: 0.3, emissive: '#ff4a10', emissiveIntensity: 0 })
    : new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.34, envMapIntensity: 1.5, map: clayMap, bumpMap: ringBump, bumpScale: 0.3, emissive: '#ff4a10', emissiveIntensity: 0 });
  const lat = lathe(C.SEG_HI, hi ? 64 : 44);
  const clay = new THREE.Mesh(lat.geo, clayMat);
  clay.castShadow = true; clay.receiveShadow = true; spinner.add(clay);
  const surf = { top: new THREE.Color(C.WET), foot: new THREE.Color(C.WET), footY: -1, wetAO: true };
  const tmpC = new THREE.Color();
  const paint = (j, y, depth, out) => {
    out.copy(y < surf.footY && depth < 0 ? surf.foot : surf.top);
    if (depth >= 0) out.multiplyScalar(model ? 1 - model.open * (0.25 + 0.5 * depth) : 1);
  };
  let model = null, spinV = 2.6, spinOn = true, clock = 0;

  // the potter's wooden rib, shown where the finger touches
  const rib = new THREE.Mesh(tint(new THREE.CylinderGeometry(0.05, 0.05, 0.012, 20), PAL.woodL), MAT.wood);
  rib.scale.set(0.8, 1, 1.25); rib.castShadow = true; rib.visible = false; scene.add(rib);
  let touch = null;

  // ---------- sunbeam: soft crossed planes along the light, and dust that only shows inside it ----------
  const beam = beamMesh(winC.clone().setZ(WIN.z + 0.02), sunDir, Math.min(ww, wh) * 0.5, 3.4, night ? '#8fa6ff' : '#ffc27a', night ? 0.35 : 1.25);
  scene.add(beam);
  const dust = dustPoints(winC.clone().setZ(WIN.z + 0.02), sunDir, Math.min(ww, wh) * 0.52, 3.4, hi ? 280 : 120, night ? '#c8d2ff' : '#ffe6b8', rnd);
  scene.add(dust);

  // ---------- kiln fire ----------
  const fireGlow = st.glow(0xff7a2a, 0.9, { at: kilnMouth.clone().addScaledVector(kdir, 0.16).setY(0.32).toArray(), opacity: 0.12 });
  const fireLight = hi ? new THREE.PointLight('#ff7a30', 0, 3, 2) : null;
  if (fireLight) { fireLight.position.copy(kilnMouth).addScaledVector(kdir, 0.3).setY(0.35); scene.add(fireLight); }
  const embers = emberPoints(kilnMouth.clone().addScaledVector(kdir, 0.05).setY(0.2), new THREE.Vector3(-0.08, 1.2, -0.06).applyMatrix4(kb), 50, rnd);
  scene.add(embers);
  let fire = 0;

  // night: an oil lamp on the sill
  if (night) st.glow(0xffb060, 0.6, { at: [-0.55, 1.5, -2.2], opacity: 0.8 });

  // ---------- shelf pots ----------
  const shelfMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, map: glazeMap, envMapIntensity: 1.2 });
  let shelfMesh = null, shelfPots = [], focusMesh = null, focusIdx = -1;
  const slotPos = i => { const row = SHELF.rows[Math.floor(i / SHELF.cols.length)], col = SHELF.cols[i % SHELF.cols.length]; return new THREE.Vector3(SHELF.x + col, SHELF.ys[row], SHELF.z + 0.01); };
  const shelfScale = m => Math.min(0.66, 0.34 / C.topY(m), 0.13 / C.maxR(m));

  const v3 = new THREE.Vector3();
  // ---------- camera ----------
  const cam = { pos: new THREE.Vector3(...VIEWS.intro.pos), look: new THREE.Vector3(...VIEWS.intro.look), hfov: VIEWS.intro.hfov };
  let view = 'intro', camBusy = 0;
  const fit = () => {
    const a = innerWidth / innerHeight;
    const v = 2 * Math.atan(Math.tan(cam.hfov * Math.PI / 360) / a) * 180 / Math.PI;
    camera.fov = a < 1 ? Math.min(Math.max(v, 30), 78) : Math.max(Math.min(v, 46), 38);
    camera.updateProjectionMatrix();
    dust.material.uniforms.uPix.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
  };
  st.onResize = fit;
  const place = () => { camera.position.copy(cam.pos); camera.lookAt(cam.look); fit(); };
  place();

  // ---------- tiny tween engine (real time, so slow phones and tests keep the same pace) ----------
  const tweens = new Set();
  const easeIO = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const tween = (dur, fn, ease = easeIO) => new Promise(res => {
    if (reduced) dur = Math.min(dur, 0.12);
    tweens.add({ t0: performance.now(), dur: dur * 1000, fn, ease, res });
  });
  const wait = ms => new Promise(r => { const t = setTimeout(r, reduced ? Math.min(ms, 150) : ms); offs.push(() => clearTimeout(t)); });
  function wheelView() {
    const top = model ? C.topY(model) : 0.2, w = model ? C.maxR(model) : 0.15, b = VIEWS.wheel;
    const d = 1 + Math.max(0, top - 0.22) * 1.25 + Math.max(0, w - 0.16) * 1.6, look = new THREE.Vector3(b.look[0], HEAD_Y + 0.09 + top * 0.42, b.look[2]);
    const dir = new THREE.Vector3(...b.pos).sub(new THREE.Vector3(...b.look));
    return { pos: look.clone().addScaledVector(dir, d).toArray(), look: look.toArray(), hfov: b.hfov };
  }
  function moveCam(name, dur = 1.4) {
    const v = name === 'wheel' ? wheelView() : VIEWS[name]; view = name;
    const p0 = cam.pos.clone(), l0 = cam.look.clone(), f0 = cam.hfov, p1 = new THREE.Vector3(...v.pos), l1 = new THREE.Vector3(...v.look);
    if (dur === 0) { cam.pos.copy(p1); cam.look.copy(l1); cam.hfov = v.hfov; place(); return Promise.resolve(); }
    camBusy++;
    return tween(dur, t => { cam.pos.lerpVectors(p0, p1, t); cam.look.lerpVectors(l0, l1, t); cam.hfov = f0 + (v.hfov - f0) * t; place(); }).then(() => { camBusy--; });
  }

  // the pot leaves the wheel inside a carrier group
  const carrier = new THREE.Group(); scene.add(carrier);
  const potH = () => (model ? C.topY(model) : 0.3), potW = () => (model ? C.maxR(model) * 2 : 0.3);

  // ---------- frame loop ----------
  st.onFrame((dt, t) => {
    clock = t;
    const now = performance.now();
    for (const tw of tweens) {
      const k = Math.min(1, (now - tw.t0) / tw.dur);
      tw.fn(tw.ease(k));
      if (k >= 1) { tweens.delete(tw); tw.res(); }
    }
    const target = spinOn ? 2.6 : 0;
    spinV += (target - spinV) * Math.min(1, dt * 1.6);
    spinner.rotation.y += spinV * dt;
    fly.rotation.y = spinner.rotation.y;
    if (clay.parent === carrier) clay.rotation.y += 0.5 * dt;
    if (view === 'wheel' && !camBusy) {
      const v = wheelView(), k = 1 - Math.exp(-dt * 1.5);
      cam.pos.lerp(v3.fromArray(v.pos), k); cam.look.lerp(v3.fromArray(v.look), k);
      camera.position.set(cam.pos.x + Math.sin(t * 0.23) * 0.008, cam.pos.y + Math.sin(t * 0.31) * 0.005, cam.pos.z); camera.lookAt(cam.look);
    }
    beam.material.uniforms.uTime.value = t;
    dust.material.uniforms.uTime.value = t;
    // fire
    const flick = fire > 0 ? 0.85 + 0.15 * Math.sin(t * 17) * Math.sin(t * 7.3) : 1;
    MAT.kilnIn.emissiveIntensity = 0.25 + fire * 2.6 * flick;
    fireGlow.material.opacity = 0.12 + fire * 0.75 * flick;
    if (fireLight) fireLight.intensity = fire * 5 * flick;
    embers.material.uniforms.uTime.value = t; embers.material.uniforms.uOn.value = fire;
    if (touch && model && clay.parent === spinner) placeRib();
    else rib.visible = false;
    if (focusMesh) focusMesh.rotation.y += dt * 0.5;
  });

  function placeRib() {
    const r = C.at(model, touch.s), y = HEAD_Y + touch.s * model.H;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize().multiplyScalar(touch.side);
    rib.visible = true;
    rib.position.set(right.x * (r + 0.014), y, right.z * (r + 0.014));
    rib.rotation.set(0, Math.atan2(right.x, right.z), Math.PI / 2);
  }

  // ---------- public view API (shared with the 2D fallback) ----------
  const toScreen = (x, y, z) => { v3.set(x, y, z).project(camera); return [(v3.x + 1) / 2 * innerWidth, (1 - v3.y) / 2 * innerHeight]; };
  const api = {
    kind: '3d',
    input: st.canvas,
    stage: st,
    onFrame: fn => st.onFrame(fn),
    /** Map a finger to the clay: s = height 0..1, side of the axis, pixels per metre. */
    probe(x, y) {
      const H = model ? C.topY(model) : 0.25;
      const [ax, yb] = toScreen(0, HEAD_Y, 0), [, yt] = toScreen(0, HEAD_Y + H, 0), [px] = toScreen(0.1, HEAD_Y + H / 2, 0);
      const [axm] = toScreen(0, HEAD_Y + H / 2, 0);
      const ppu = Math.max(80, Math.abs(px - axm) * 10);
      return { s: Math.min(1, Math.max(0, (yb - y) / Math.max(20, yb - yt))), dx: x - ax, ppu };
    },
    anchor() { const H = model ? C.topY(model) : 0.25, [x, bottom] = toScreen(0, HEAD_Y, 0), [, top] = toScreen(0, HEAD_Y + H, 0); return { x, bottom, top }; },
    setModel(m) { model = m; clay.visible = !!m; if (m) { m.dirty = true; } },
    resetSurface() {
      surf.top.set(C.WET); surf.foot.set(C.WET); surf.footY = -1;
      clayMat.map = clayMap; clayMat.roughness = hi ? 0.38 : 0.34; if (clayMat.clearcoat != null) clayMat.clearcoat = 0.85; clayMat.bumpScale = 0.3; clayMat.emissiveIntensity = 0;
      if (clay.parent !== spinner) { spinner.add(clay); clay.position.set(0, 0, 0); clay.rotation.set(0, 0, 0); clay.scale.setScalar(1); }
      carrier.position.set(0, 0, 0); carrier.rotation.set(0, 0, 0); carrier.scale.setScalar(1);
    },
    render(m) {
      if (!m || !m.dirty) return;
      m.dirty = false;
      lat.fill(m, clock, paint);
    },
    contact(c) { touch = c; },
    spin(on) { spinOn = on; },
    get spinning() { return Math.min(1, spinV / 2.6); },
    /** A new lump drops on the wheel. */
    async plop() {
      clay.scale.setScalar(0.01);
      await tween(0.7, t => clay.scale.setScalar(Math.max(0.01, 1 + Math.sin(t * Math.PI * 1.5) * (1 - t) * 0.25 - (1 - t) * (1 - t) * 0.9)), t => t);
      clay.scale.setScalar(1);
    },
    view: () => view,
    go(name, instant = false) { return moveCam(name, instant ? 0 : name === 'shelf' || name === 'wheel' ? 1.5 : 1.3); },
    async intro() { await moveCam('wheel', reduced ? 0 : 2.0); },
    /** The pot leaves the wheel, goes into the kiln and is fired. */
    async fire(sound) {
      spinOn = false;
      const wp = new THREE.Vector3(); clay.getWorldPosition(wp);
      carrier.position.copy(wp); carrier.add(clay); clay.position.set(0, 0, 0);
      const k1 = Math.min(1, 0.4 / potH(), 0.42 / potW());
      const p0 = carrier.position.clone(), p1 = kilnMouth.clone();
      const cm = moveCam('kiln', 1.5);
      await tween(1.5, t => {
        carrier.position.lerpVectors(p0, p1, t); carrier.position.y += Math.sin(t * Math.PI) * 0.35;
        carrier.scale.setScalar(1 + (k1 - 1) * t);
      });
      await cm;
      sound?.kiln(1);
      const wet = new THREE.Color(C.WET), bis = new THREE.Color(C.BISQUE.hex);
      await tween(1.0, t => { fire = t; });
      await tween(2.2, t => {
        fire = 1; clayMat.emissiveIntensity = Math.sin(t * Math.PI) * 1.4;
        surf.top.lerpColors(wet, bis, t); surf.foot.copy(surf.top);
        clayMat.roughness = 0.38 + 0.52 * t; if (clayMat.clearcoat != null) clayMat.clearcoat = 0.85 * (1 - t);
        model.dirty = true; api.render(model);
      }, t => t);
      clayMat.map = clayMap; clayMat.bumpScale = 0.18;
      sound?.kiln(0);
      await tween(0.9, t => { fire = 1 - t; });
      fire = 0;
    },
    /** Out of the kiln, over the glaze basin. */
    async toGlaze() {
      const p0 = carrier.position.clone(), p1 = new THREE.Vector3(basinAt.x, 1.12, basinAt.z);
      const s0 = carrier.scale.x, k2 = Math.min(1, 0.27 / potH(), 0.3 / potW());
      const cm = moveCam('glaze', 1.4);
      await tween(1.4, t => { carrier.position.lerpVectors(p0, p1, t); carrier.position.y += Math.sin(t * Math.PI) * 0.15; carrier.scale.setScalar(s0 + (k2 - s0) * t); });
      await cm;
    },
    /** Dip the pot upside down into the basin; the glaze takes everything but the foot. */
    async dip(glaze, sound) {
      const i = C.GLAZES.indexOf(glaze);
      if (jars[i]) jarGlow.position.copy(jars[i]).setY(0.62);
      const c0 = liquid.material.color.clone(), c1 = new THREE.Color(glaze.hex);
      await tween(0.45, t => liquid.material.color.lerpColors(c0, c1, t));
      const s = carrier.scale.x, h = potH() * s, top = carrier.position.y;
      await tween(0.55, t => { carrier.rotation.x = Math.PI * t; carrier.position.y = top + Math.sin(t * Math.PI) * 0.05 + h * t; });
      const low = 0.75 + h * 0.12;
      await tween(0.6, t => { carrier.position.y = top + h + (low - top - h) * t; });
      sound?.bloop();
      surf.top.set(glaze.hex); surf.foot.set(C.BISQUE.hex); surf.footY = model.H * 0.13;
      clayMat.map = glazeMap; clayMat.bumpScale = 0.15; clayMat.roughness = 0.12; if (clayMat.clearcoat != null) clayMat.clearcoat = 0.8;
      model.dirty = true; api.render(model);
      await wait(250);
      await tween(0.6, t => { carrier.position.y = low + (top + h - low) * t; });
      await tween(0.55, t => { carrier.rotation.x = Math.PI * (1 - t); carrier.position.y = top + h * (1 - t); clayMat.roughness = 0.12 + 0.14 * t; });
      jarGlow.position.set(0, -5, 0);
    },
    /** Fly the pot to its slot on the shelf, the camera follows. */
    async place(slot) {
      const p0 = carrier.position.clone(), p1 = slotPos(slot), s0 = carrier.scale.x, k3 = shelfScale(model);
      const cm = moveCam('shelf', 1.7);
      await tween(1.7, t => { carrier.position.lerpVectors(p0, p1, t); carrier.position.y += Math.sin(t * Math.PI) * 0.4; carrier.scale.setScalar(s0 + (k3 - s0) * t); });
      await cm;
      clay.visible = false;
    },
    /** Rebuild the shelf from saved pots: [{slot, pot}] */
    setShelf(list) {
      shelfPots = list;
      rebuildShelf();
    },
    focus(i) {
      unfocusNow();
      const item = shelfPots.find(p => p.slot === i);
      if (!item) return;
      focusIdx = i; rebuildShelf();
      const m = C.still(item.pot);
      focusMesh = new THREE.Mesh(potGeometry(m, C.SEG_HI, 48, glazeColors(item.pot)), shelfMat);
      focusMesh.castShadow = true;
      const ks = shelfScale(m), kf = Math.min(1.25, 0.36 / C.topY(m), 0.2 / C.maxR(m));
      const cp = new THREE.Vector3(...VIEWS.shelf.pos), dir = new THREE.Vector3(...VIEWS.shelf.look).sub(cp).normalize();
      const p0 = slotPos(i), p1 = cp.addScaledVector(dir, 0.95).add(new THREE.Vector3(0, -0.1 - C.topY(m) * kf / 2, 0));
      focusMesh.position.copy(p0); focusMesh.scale.setScalar(ks); scene.add(focusMesh);
      tween(0.8, t => { focusMesh?.position.lerpVectors(p0, p1, t); focusMesh?.scale.setScalar(ks + (kf - ks) * t); });
    },
    unfocus() { unfocusNow(); rebuildShelf(); },
    /** Which slot is under the finger (generous: nearest pot centre within 70px). */
    pick(x, y) {
      let best = -1, bd = 70;
      for (const { slot, pot } of shelfPots) {
        const p = slotPos(slot), h = (pot.H || 0.2) * 0.33;
        const [sx, sy] = toScreen(p.x, p.y + h, p.z);
        const d = Math.hypot(sx - x, sy - y);
        if (d < bd) { bd = d; best = slot; }
      }
      return best;
    },
    dispose() {
      offs.forEach(f => f()); tweens.clear();
      scene.environment = null; env.dispose();
      shelfMesh?.geometry.dispose(); focusMesh?.geometry.dispose();
    },
  };

  function unfocusNow() {
    if (focusMesh) { scene.remove(focusMesh); focusMesh.geometry.dispose(); focusMesh = null; }
    focusIdx = -1;
  }
  function rebuildShelf() {
    if (shelfMesh) { scene.remove(shelfMesh); shelfMesh.geometry.dispose(); shelfMesh = null; }
    const geos = [];
    for (const { slot, pot } of shelfPots) {
      if (slot === focusIdx) continue;
      const m = C.still(pot); if (!m) continue;
      const g = potGeometry(m, C.SEG_LO, 20, glazeColors(pot));
      const p = slotPos(slot), k = shelfScale(m);
      g.applyMatrix4(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, slot * 1.7, 0)), new THREE.Vector3(k, k, k)));
      geos.push(g);
    }
    if (!geos.length) return;
    const merged = mergeGeometries(geos, false); geos.forEach(g => g.dispose());
    shelfMesh = new THREE.Mesh(merged, shelfMat); shelfMesh.castShadow = shelfMesh.receiveShadow = true; scene.add(shelfMesh);
  }

  return api;

  // ---------- builders that need the batch ----------
  function potAt(m, top, at, { scale = 1, foot = null, gloss = false, segs = 16 } = {}) {
    if (!m) return;
    const g = potGeometry(m, C.SEG_LO, segs, { top, foot: foot || top, footY: foot ? m.H * 0.18 : -1 });
    B.add(g, gloss ? MAT.gloss : MAT.matte, null, { at, scale });
    g.dispose();
  }
}

// ---------- geometry helpers (module level, no stage state) ----------

/** Give a geometry a solid vertex colour (for the vertex-coloured shared materials). */
function tint(g, color) {
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

/** Batch with per-piece colours: one merged mesh per material. */
function cbatch() {
  const groups = new Map();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  return {
    add(geo, mat, color, { at = [0, 0, 0], rot = [0, 0, 0], scale = 1 } = {}, base = null) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (!g.attributes.color) tint(g, color);
      m4.compose(v.set(...at), q.setFromEuler(e.set(...rot)), typeof scale === 'number' ? sc.setScalar(scale) : sc.set(...scale));
      if (base) m4.premultiply(base);
      g.applyMatrix4(m4);
      if (!groups.has(mat)) groups.set(mat, []);
      groups.get(mat).push(g);
    },
    flush(parent) {
      for (const [mat, list] of groups) {
        const merged = mergeGeometries(list, false);
        list.forEach(g => g.dispose());
        if (!merged) continue;
        const m = new THREE.Mesh(merged, mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false;
        parent.add(m);
      }
      groups.clear();
    },
  };
}

/** A lathe whose vertices are rewritten from the clay model. Same layout as THREE.LatheGeometry. */
function lathe(seg, segs) {
  const P = C.pointsIn(seg), NV = (segs + 1) * P;
  const pos = new Float32Array(NV * 3), nor = new Float32Array(NV * 3), uv = new Float32Array(NV * 2), col = new Float32Array(NV * 3);
  const idx = new Uint16Array(segs * (P - 1) * 6);
  let n = 0;
  for (let i = 0; i < segs; i++) for (let j = 0; j < P - 1; j++) {
    const a = i * P + j, b = (i + 1) * P + j, c = b + 1, d = a + 1;
    idx[n++] = a; idx[n++] = b; idx[n++] = d; idx[n++] = c; idx[n++] = d; idx[n++] = b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const path = new Float32Array(P * 2), vv = new Float32Array(P), tmp = [0, 0, 0], cc = new THREE.Color();
  const inner = C.innerFrom(seg);
  function fill(m, time, paint) {
    C.outline(m, seg, path);
    let len = 0; vv[0] = 0;
    for (let j = 1; j < P; j++) { len += Math.hypot(path[2 * j] - path[2 * j - 2], path[2 * j + 1] - path[2 * j - 1]); vv[j] = len; }
    for (let j = 0; j < P; j++) vv[j] = vv[j] / (len || 1) * 1.6;
    for (let i = 0; i <= segs; i++) {
      const th = (i / segs) * Math.PI * 2;
      for (let j = 0; j < P; j++) {
        const k = i * P + j;
        C.deform(m, path[2 * j], path[2 * j + 1], th, time, tmp);
        pos[k * 3] = tmp[0]; pos[k * 3 + 1] = tmp[1]; pos[k * 3 + 2] = tmp[2];
        uv[k * 2] = i / segs * 3; uv[k * 2 + 1] = vv[j];
      }
    }
    for (let j = 0; j < P; j++) {
      paint(j, path[2 * j + 1], j >= inner ? (j - inner) / (P - inner) : -1, cc);
      for (let i = 0; i <= segs; i++) { const k = (i * P + j) * 3; col[k] = cc.r; col[k + 1] = cc.g; col[k + 2] = cc.b; }
    }
    geo.computeVertexNormals();
    // weld the seam, and give the poles one shared normal
    for (let j = 0; j < P; j++) {
      const a = j * 3, b = (segs * P + j) * 3;
      if (path[2 * j] < 0.002) {
        let x = 0, y = 0, z = 0;
        for (let i = 0; i <= segs; i++) { const k = (i * P + j) * 3; x += nor[k]; y += nor[k + 1]; z += nor[k + 2]; }
        const l = Math.hypot(x, y, z) || 1;
        for (let i = 0; i <= segs; i++) { const k = (i * P + j) * 3; nor[k] = x / l; nor[k + 1] = y / l; nor[k + 2] = z / l; }
      } else {
        for (let c = 0; c < 3; c++) { const s = (nor[a + c] + nor[b + c]) / 2; nor[a + c] = nor[b + c] = s; }
      }
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true;
    geo.attributes.uv.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    geo.computeBoundingSphere();
  }
  return { geo, fill };
}

/** A finished pot as a standalone geometry with baked colours. colors: {top, foot, footY}. */
export function potGeometry(m, seg, segs, colors) {
  const lat = lathe(seg, segs);
  const top = new THREE.Color(colors.top), foot = new THREE.Color(colors.foot || colors.top);
  lat.fill(m, 0, (j, y, depth, out) => {
    out.copy(y < colors.footY && depth < 0 ? foot : top);
    if (depth >= 0) out.multiplyScalar(1 - 0.25 - 0.5 * depth);
  });
  return lat.geo;
}
const glazeColors = pot => { const g = C.glazeById(pot.g); return { top: g.hex, foot: C.BISQUE.hex, footY: g.id === 'bisque' ? -1 : (pot.H || 0.2) * 0.13 }; };

function zirModel() {
  // an egg-shaped water jar with a short neck
  const r = Array.from({ length: C.N }, (_, i) => { const s = i / (C.N - 1); return 0.05 + 0.17 * Math.sin(Math.min(s / 0.85, 1) * Math.PI) ** 0.8 + 0.05 * C.smooth(0.85, 1, s); });
  return C.still({ r, H: 0.62, o: 1 });
}

function mouthGeo() {
  // an arch: half disc on a rectangle, facing +z
  const s = new THREE.Shape();
  s.moveTo(-0.175, 0.04); s.lineTo(0.175, 0.04); s.lineTo(0.175, 0.34); s.absarc(0, 0.34, 0.175, 0, Math.PI, false); s.lineTo(-0.175, 0.04);
  return new THREE.ShapeGeometry(s, 12);
}

/**
 * The sunbeam as a real (cheap) volume: the back faces of a cylinder around the light, and for each pixel the
 * view ray is clipped to the cylinder and sampled 6 times. Looks right from any side, even looking up the beam.
 */
function beamMesh(origin, dir, radius, len, color, strength) {
  const g = new THREE.CylinderGeometry(radius * 1.25, radius * 1.25, len, 20, 1, true);
  g.translate(0, len / 2, 0);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uO: { value: origin.clone() }, uD: { value: dir.clone() }, uR: { value: radius }, uLen: { value: len }, uColor: { value: new THREE.Color(color) }, uStrength: { value: strength }, uTime: { value: 0 } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uO, uD, uColor; uniform float uR, uLen, uStrength, uTime; varying vec3 vW;
      void main(){
        vec3 ro = cameraPosition, rd = normalize(vW - ro); float tMax = length(vW - ro);
        vec3 oc = ro - uO; vec3 rdp = rd - uD * dot(rd, uD), ocp = oc - uD * dot(oc, uD);
        float a = dot(rdp, rdp), b = dot(rdp, ocp), c = dot(ocp, ocp) - uR * uR, disc = b * b - a * c;
        if (disc <= 0.0 || a < 1e-6) discard;
        float sq = sqrt(disc), t0 = (-b - sq) / a, t1 = (-b + sq) / a;
        float s0 = dot(oc, uD), sd = dot(rd, uD);
        if (abs(sd) > 1e-5) { float ta = -s0 / sd, tb = (uLen - s0) / sd; t0 = max(t0, min(ta, tb)); t1 = min(t1, max(ta, tb)); }
        t0 = max(t0, 0.0); t1 = min(t1, tMax);
        if (t1 <= t0) discard;
        float sum = 0.0;
        for (int i = 0; i < 6; i++) {
          float t = mix(t0, t1, (float(i) + 0.5) / 6.0); vec3 p = ro + rd * t; vec3 q = p - uO;
          float al = dot(q, uD) / uLen; vec3 side = q - uD * dot(q, uD); float r = length(side) / uR;
          float rays = 0.75 + 0.25 * sin(side.x * 40.0 + side.y * 23.0 + uTime * 0.3);
          sum += (1.0 - smoothstep(0.25, 1.0, r)) * smoothstep(0.0, 0.06, al) * (1.0 - smoothstep(0.3, 1.0, al)) * smoothstep(0.0, 0.6, p.y) * rays;
        }
        float I = sum / 6.0 * (t1 - t0);
        gl_FragColor = vec4(uColor * I * uStrength, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
  }));
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); m.position.copy(origin);
  m.renderOrder = 2; m.frustumCulled = false;
  return m;
}

/** Dust motes around the beam; each one only shines while it drifts inside the light. */
function dustPoints(origin, dir, radius, len, count, color, rnd) {
  const up = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3().crossVectors(dir, up).normalize(), b = new THREE.Vector3().crossVectors(a, dir).normalize();
  const pos = new Float32Array(count * 3), ph = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const t = 0.05 + rnd() * 0.95, ang = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * radius * 1.3;
    const q = origin.clone().addScaledVector(dir, t * len).addScaledVector(a, Math.cos(ang) * rr).addScaledVector(b, Math.sin(ang) * rr);
    pos.set([q.x, q.y, q.z], i * 3); ph[i] = rnd();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPix: { value: 800 }, uSize: { value: 0.0075 }, uColor: { value: new THREE.Color(color) }, uO: { value: origin.clone() }, uD: { value: dir.clone() }, uR: { value: radius } },
    vertexShader: `attribute float aPhase; uniform float uTime, uPix, uSize, uR; uniform vec3 uO, uD; varying float vA;
      void main(){
        vec3 p = position; float t = uTime * 0.13 + aPhase * 6.2831;
        p += vec3(sin(t * 1.3) * 0.06, sin(t * 0.9 + aPhase * 4.0) * 0.05 + sin(uTime * 0.05 + aPhase * 9.0) * 0.08, cos(t * 1.1) * 0.06);
        vec3 q = p - uO; float al = dot(q, uD); float r = length(q - uD * al) / (uR * (1.0 + al * 0.06));
        vA = (1.0 - smoothstep(0.55, 1.0, r)) * smoothstep(0.0, 0.25, al) * (0.45 + 0.55 * sin(uTime * 1.6 + aPhase * 40.0) * sin(uTime * 0.7 + aPhase * 13.0));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(uSize * uPix / -mv.z, 1.0, 9.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 uColor; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(uColor * a * max(vA, 0.0), 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const p = new THREE.Points(g, mat); p.frustumCulled = false; p.renderOrder = 3;
  return p;
}

/** Sparks that rise from the kiln while it fires. */
function emberPoints(from, to, count, rnd) {
  const pos = new Float32Array(count * 3), ph = new Float32Array(count);
  for (let i = 0; i < count; i++) { pos.set([from.x + (rnd() - 0.5) * 0.2, from.y, from.z + (rnd() - 0.5) * 0.2], i * 3); ph[i] = rnd(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOn: { value: 0 }, uTo: { value: to.clone() } },
    vertexShader: `attribute float aPhase; uniform float uTime, uOn; uniform vec3 uTo; varying float vA;
      void main(){
        float k = fract(uTime * 0.35 + aPhase);
        vec3 p = mix(position, uTo + vec3(sin(aPhase * 30.0) * 0.15, k * 0.3, cos(aPhase * 20.0) * 0.15), k);
        p.x += sin(uTime * 3.0 + aPhase * 50.0) * 0.03 * k;
        vA = uOn * (1.0 - k) * smoothstep(0.0, 0.1, k);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(14.0 / -mv.z, 1.0, 8.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(1.0, 0.55, 0.18) * smoothstep(0.5, 0.0, d) * vA * 1.6, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const p = new THREE.Points(g, mat); p.frustumCulled = false;
  return p;
}

/** A pre-filtered environment: a warm, dim room with one bright window. Gives the wet clay and glaze their shine. */
function makeEnv(renderer, night) {
  const es = new THREE.Scene();
  const mats = [];
  const add = (geo, color, k, at, rot = [0, 0, 0]) => {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }); mats.push(m);
    const mesh = new THREE.Mesh(geo, m); mesh.position.set(...at); mesh.rotation.set(...rot); es.add(mesh);
  };
  add(new THREE.BoxGeometry(8, 4, 8), night ? '#2a2236' : '#6a4630', 1, [0, 1.5, 0]);
  add(new THREE.PlaneGeometry(8, 8), night ? '#1c1520' : '#4a2e1e', 1, [0, -0.45, 0], [-Math.PI / 2, 0, 0]);
  add(new THREE.PlaneGeometry(1.4, 1.6), night ? '#7f8fd0' : '#ffd79a', night ? 1.2 : 7, [-0.6, 2.0, -3.9]);
  add(new THREE.PlaneGeometry(3, 1.5), night ? '#ffa860' : '#e8b07a', night ? 1.4 : 1.6, [3.9, 1.6, 0.5], [0, -Math.PI / 2, 0]);
  add(new THREE.PlaneGeometry(2, 2), '#ffcf9a', night ? 0.6 : 1.2, [0, 2.4, 3.9], [0, Math.PI, 0]);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(es, 0.03);
  pm.dispose();
  es.traverse(o => o.geometry?.dispose()); mats.forEach(m => m.dispose());
  return rt;
}
