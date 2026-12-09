// الحارة: the hub. A street-level walk down an old Cairo alley at the real local time of day.
// Drag up/down to walk, left/right to look; tap a shop sign or door to go in. Static geometry is batched
// (few draw calls); only small animated pieces (laundry, bulbs, pigeons, cat) are separate meshes.
import { THREE, stage, lights } from '../../core/three-kit.js';
import { h, esc, ar, calendarDates, timeOfDay, clamp, seeded } from '../../core/util.js';
import { store } from '../../core/store.js';
import { unpack, glazeById, T as WALL_T, FLOOR as POT_FLOOR } from '../workshop/clay.js';
import { makeAmbience } from './ambience.js';

const PAL = {
  walls: ['#e6c29a', '#d99b82', '#a8cabd', '#e7d197', '#bdcbd5', '#d8b8c5', '#cdd5a6', '#ead8b6', '#c9a98c'],
  trim: '#f1e4c6', wood: '#6e4a32', woodD: '#47301f', metal: '#2c2522', stone: '#d6c29c', curb: '#cdb48d',
  pot: '#b45a3c', leaf: '#6c8a3c', leaf2: '#8fa94c', bloom: '#d0607e',
  shutters: ['#4f8f88', '#6d7c45', '#5b7f9d', '#8b4c39', '#2f625d', '#7b5b8a'],
  bulbs: [0xffd36b, 0xff6f5e, 0x7fd6a0, 0x79b8ff, 0xffa24a],
};
// The places on the street. side: -1 left, 1 right, 0 the house that closes the alley.
const SPOTS = [
  { id: 'kiosk', side: -1, z: 6.8, sign: 'جرايد', color: '#e7d197' },
  { id: 'books', side: 1, z: 3.5, sign: 'سور الأزبكية', awning: ['#d8a23b', '#f1e4c6'], color: '#ead8b6' },
  { id: 'cafe', side: -1, z: -1.5, sign: 'قهوة الحارة', awning: ['#a94f36', '#f1e4c6'], color: '#d99b82' },
  { id: 'room', side: 1, z: -7.5, sign: 'أوضتي', color: '#d8b8c5' },
  { id: 'workshop', side: -1, z: -12.5, sign: 'الورشة', awning: ['#4f8f88', '#f1e4c6'], color: '#a8cabd' },
  { id: 'garden', side: 1, z: -17.5, sign: 'الجنينة', color: '#e6c29a' },
  { id: 'post', side: -1, z: -22, sign: 'البوستة', awning: ['#7d3624', '#f1e4c6'], color: '#e7d197' },
  { id: 'roof', side: 1, z: -26.5, sign: 'السطوح', color: '#bdcbd5' },
  { id: 'family', side: 0, z: -33, sign: 'بيت جدّو', color: '#e6c29a' },
];
const FACADE = 2.9, Z_FRONT = 15, Z_END = -33;
const WALK = { min: -20, max: 12.5, eye: 3.3, ahead: 11 };
const TIMES = ['day', 'maghrib', 'night'];
const TIME_NAMES = { day: 'العصر', maghrib: 'المغرب', night: 'بالليل' };

let st, ui = {}, off = [], amb = null;
// Where you stood when you went into a place (this session only), so coming back puts you at its door.
let lastZ = null, lastPlace = null;

export default {
  async mount(el, ctx) {
    await ctx.ui.css('css/alley.css');
    el.classList.add('alley');
    el.append(overlay(ctx));
    sound(ctx);
    if (ctx.quality === 'flat') { el.classList.add('alley-flat'); return; }
    // the 3D canvas sits under #view: let touches fall through except on the overlay's own controls
    try { build(el, ctx); el.style.pointerEvents = 'none'; } catch (e) { console.error(e); el.classList.add('alley-flat'); }
    welcome(ctx);
  },
  unmount() { off.forEach(f => f()); off = []; st = null; ui = {}; },
};

/** The first visit only: a short handwritten welcome letter. */
function welcome(ctx) {
  if (ctx.store.get('welcomed')) return;
  const t = setTimeout(() => {
    if (!st && ctx.quality !== 'flat') return;
    ctx.store.set('welcomed', true);
    const { close, el } = ctx.ui.sheet(`<div class="alley-letter">
      <p class="stamp">جواب</p>
      <h2>أهلاً بيك في زمان</h2>
      <p class="hand">دي حارتك. كل محل فيها حاجة مختلفة: نتيجة تقطعها كل يوم، وقهوة تقلب فيها موبايلك مع صحابك، وعجلة فخار، وكتب بأغلفة زمان.</p>
      <p class="hand">مفيش نقط ولا سباق ولا حد بيعدّ عليك. كل حاجة بتفضل على موبايلك وبس.</p>
      <p class="hand">والحارة عايشة على ساعتك: عصاري ومغربية وليل.</p>
      <button class="btn primary" type="button">يلا بينا</button></div>`, { label: 'أهلاً بيك' });
    el.querySelector('.alley-letter .btn').addEventListener('click', close);
  }, ctx.reduced ? 300 : 2700);
  off.push(() => clearTimeout(t));
}

// ---------- HTML overlay (also the whole UI when there is no WebGL) ----------
function overlay(ctx) {
  const d = calendarDates();
  const week = ctx.memories.week();
  const tickets = ctx.places.filter(p => !p.hub).map(p => `
    <a class="ticket ${p.status === 'soon' ? 'is-soon' : ''}" href="#/${esc(p.id)}" style="--c:${p.tint}" data-go="${esc(p.id)}">
      <b>${esc(p.name)}</b><small>${esc(p.blurb)}</small>${p.status === 'soon' ? '<i class="stamp">قريّب</i>' : ''}</a>`).join('');
  const wrap = h(`<div class="alley-ui">
    <header class="alley-top">
      <div class="alley-title"><h1>زمان</h1><p class="hand">${esc(d.weekday)} ${esc(d.day)} ${esc(d.month)}${d.hijri ? ` · ${esc(d.hijri)}` : ''}</p></div>
      <div class="alley-ctl">
        <button class="btn dark alley-time" type="button" aria-label="غيّر وقت اليوم في الحارة"></button>
        <button class="btn dark alley-sound" type="button" aria-pressed="false"></button>
      </div>
    </header>
    <p class="alley-back paper hand" title="الوقت اللي الموبايل رجّعه لحياتك الأسبوع ده">${week > 0 ? `رجعلك الأسبوع ده <b>${ar(week)}</b> دقيقة من عمرك` : 'اقلب الموبايل على وشّه في القهوة، والوقت يرجعلك'}</p>
    <p class="alley-hint hand" aria-hidden="true">اسحب لفوق عشان تتمشّى، ودوس على أي محل</p>
    <nav class="alley-tickets" aria-label="أماكن الحارة">${tickets}</nav>
  </div>`);
  ui.time = wrap.querySelector('.alley-time');
  ui.hint = wrap.querySelector('.alley-hint');
  ui.sound = wrap.querySelector('.alley-sound');
  return wrap;
}

/** «صوت الحارة»: off until you turn it on; silent whenever sound is off in the room's drawer. */
function sound(ctx) {
  const btn = ui.sound;
  if (!(window.AudioContext || window.webkitAudioContext)) { btn.hidden = true; return; }
  const allowed = () => store.get('room:sound', true) !== false;
  const want = () => ctx.store.get('ambience', false) === true;
  amb = makeAmbience({ allowed });
  const saved = ctx.store.get('time');
  amb.setTime(saved?.d === ctx.util.dayKey() ? saved.n : timeOfDay());
  const paint = () => { const on = want() && allowed(); btn.setAttribute('aria-pressed', String(on)); btn.textContent = on ? 'الصوت: شغّال' : 'الصوت: مقفول'; };
  paint();
  btn.addEventListener('click', () => {
    if (!allowed()) { ctx.ui.toast('الصوت مقفول من درج الأوضة'); return; }
    const on = !want(); ctx.store.set('ambience', on); paint();
    if (on) amb.start(); else amb.pause();
  });
  // it was on last time: browsers need a click before sound, so start with the first one anywhere
  const first = () => { if (want() && !amb?.on) amb?.start(); };
  if (want()) document.addEventListener('click', first, { once: true, capture: true });
  const vis = () => { if (document.hidden) amb?.pause(); else if (want() && amb?.ready) amb.start(); };
  document.addEventListener('visibilitychange', vis);
  off.push(() => { document.removeEventListener('click', first, { capture: true }); document.removeEventListener('visibilitychange', vis); amb?.stop(); amb = null; });
}

// ---------- the 3D alley ----------
/** Camera position and target in front of a place's door. */
function doorView(spot) {
  const s = spot.side;
  return s === 0 ? [[0, 2.2, spot.z + 5.5], [0, 1.8, spot.z]] : [[s * 0.2, 2.3, spot.z + 3.4], [s * FACADE, 1.6, spot.z]];
}

function build(el, ctx) {
  st = stage({ fov: 40, far: 140 });
  const { scene, camera } = st;
  const rnd = seeded('alley-v1');
  const hi = st.quality === 'high';
  // a manual time-of-day choice lasts until the end of the day, then the real clock rules again
  const saved = ctx.store.get('time');
  let now = saved?.d === ctx.util.dayKey() ? saved.n : timeOfDay();
  const light = lights(st, now, { size: 22, center: [0, 0, -8] });
  light.sun.shadow.camera.far = 90;

  // textures: plaster bump, cobbles, wood planks, mashrabiya lattice
  const plaster = st.tex((g, w) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, w); for (let i = 0; i < 2600; i++) { const v = 100 + rnd() * 80 | 0; g.fillStyle = `rgba(${v},${v},${v},.5)`; const r = 1 + rnd() * 5; g.beginPath(); g.arc(rnd() * w, rnd() * w, r, 0, 7); g.fill(); } }, 256);
  plaster.colorSpace = THREE.NoColorSpace; plaster.wrapS = plaster.wrapT = THREE.RepeatWrapping;
  const cobble = st.tex((g, w) => {
    g.fillStyle = '#6a5038'; g.fillRect(0, 0, w, w);
    const rows = 16, cw = w / 8;
    for (let r = 0; r < rows; r++) for (let c = -1; c < 9; c++) {
      const x = c * cw + (r % 2) * cw / 2 + (rnd() - .5) * 4, y = r * (w / rows);
      const l = 58 + rnd() * 16, sat = 22 + rnd() * 10;
      g.fillStyle = `hsl(${26 + rnd() * 10},${sat}%,${l}%)`;
      const pad = 3 + rnd() * 2, ww = cw - pad * 2, hh = w / rows - pad * 2, rr = 7;
      g.beginPath(); g.roundRect(x + pad, y + pad, ww, hh, rr); g.fill();
    }
  }, 512);
  cobble.wrapS = cobble.wrapT = THREE.RepeatWrapping; cobble.repeat.set(1.3, 12);
  const planks = st.tex((g, w) => { g.fillStyle = '#6e4a32'; g.fillRect(0, 0, w, w); for (let i = 0; i < 8; i++) { g.fillStyle = `hsl(24,${30 + rnd() * 10}%,${24 + rnd() * 8}%)`; g.fillRect(i * w / 8 + 2, 0, w / 8 - 4, w); } g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, w - 20); g.strokeRect(w * .18, w * .14, w * .64, w * .3); g.strokeRect(w * .18, w * .56, w * .64, w * .3); }, 128);
  const lattice = st.tex((g, w) => { g.fillStyle = '#6b4a30'; g.fillRect(0, 0, w, w); g.fillStyle = '#b08458'; const n = 8, s = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.beginPath(); g.arc(i * s + s / 2, j * s + s / 2, s * .3, 0, 7); g.fill(); g.fillRect(i * s + s * .44, j * s, s * .12, s); g.fillRect(i * s, j * s + s * .44, s, s * .12); } }, 128);

  const mats = new Map();
  const wall = color => { if (!mats.has(color)) mats.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.93, bumpMap: plaster, bumpScale: 1.2 })); return mats.get(color); };
  const M = {
    trim: st.clay(PAL.trim), wood: st.clay(PAL.wood), woodD: st.clay(PAL.woodD), metal: st.clay(PAL.metal, { rough: 0.6 }),
    stone: wall(PAL.stone), curb: st.clay(PAL.curb), pot: st.clay(PAL.pot), leaf: st.clay(PAL.leaf, { flat: true }), leaf2: st.clay(PAL.leaf2, { flat: true }), bloom: st.clay(PAL.bloom, { flat: true }),
    door: new THREE.MeshStandardMaterial({ map: planks, roughness: 0.85 }),
    lattice: new THREE.MeshStandardMaterial({ map: lattice, roughness: 0.85 }),
    street: new THREE.MeshStandardMaterial({ map: cobble, bumpMap: cobble, bumpScale: 2.2, roughness: 0.95 }),
    winLit: new THREE.MeshStandardMaterial({ color: '#2b2433', roughness: 0.35, emissive: '#ffb45e', emissiveIntensity: 0 }),
    winDark: new THREE.MeshStandardMaterial({ color: '#2b2433', roughness: 0.35 }),
    inside: new THREE.MeshStandardMaterial({ color: '#2a1a10', emissive: '#d9822e', emissiveIntensity: 0.3 }),
    lamp: new THREE.MeshStandardMaterial({ color: '#fff0c8', emissive: '#ffcc6e', emissiveIntensity: 1.2 }),
  };

  const B = st.batch();                         // casts and receives shadows
  const F = st.batch({ cast: false });          // flat things on the ground: receive only
  const box = (w, hh, d, r = 0.06) => st.box(w, hh, d, r);

  // ground: street, sidewalks, gutter
  const street = new THREE.Mesh(new THREE.PlaneGeometry(FACADE * 2, Z_FRONT - Z_END + 8), M.street);
  street.rotation.x = -Math.PI / 2; street.position.set(0, 0, (Z_FRONT + Z_END - 8) / 2); street.receiveShadow = true; scene.add(street);
  for (const s of [-1, 1]) F.add(box(0.7, 0.16, Z_FRONT - Z_END + 4, 0.05), M.curb, { at: [s * (FACADE - 0.35), 0.08, (Z_FRONT + Z_END - 4) / 2] });

  // ---- buildings along both sides ----
  const spotsOn = s => SPOTS.filter(p => p.side === s);
  const hotspots = new THREE.Group(); scene.add(hotspots);
  const signs = [];
  const windows = [];
  // which places are open: soon ones get a «قريّب» plank and a rolled-down shutter, open ones a sign that lights up at night
  const soon = new Set(ctx.places.filter(p => p.status === 'soon').map(p => p.id));
  const signMats = [], signLamps = [];

  for (const side of [-1, 1]) {
    let z = Z_FRONT;
    let ci = side > 0 ? 0 : 4;
    while (z > Z_END + 1.5) {
      let w = 3.6 + rnd() * 1.6;
      let spot = spotsOn(side).find(p => p.z <= z && p.z > z - w - 1.2);
      if (spot) w = Math.max(w, (z - spot.z) * 2 > 7 ? 4.4 : Math.max(3.8, (z - spot.z) * 2));
      if (spot) w = Math.min(Math.max(w, 4.2), 5.4);
      if (z - w < Z_END + 1) w = z - (Z_END + 0.2);
      const zc = z - w / 2;
      const color = spot?.color || PAL.walls[ci++ % PAL.walls.length];
      if (spot?.id === 'garden') gardenWall(side, zc, w, spot);
      else house(side, zc, w, color, spot);
      z -= w + 0.02;
    }
  }
  endHouse(SPOTS.find(p => p.id === 'family'));

  function house(side, zc, w, color, spot) {
    const rot = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    const base = st.frame(side * FACADE, 0, zc, rot);
    const floors = spot?.id === 'roof' ? 2 : 2 + (rnd() < 0.55 ? 1 : 0);
    const gH = 3.1, fH = 2.6, H = gH + fH * (floors - 1), D = 4.2;
    const wm = wall(color);
    B.add(box(w, H, D, 0.14), wm, { at: [0, H / 2, -D / 2] }, base);
    // base band, string courses, parapet
    B.add(box(w + 0.04, 0.55, 0.12, 0.04), M.stone, { at: [0, 0.27, 0.02] }, base);
    for (let f = 1; f < floors; f++) B.add(box(w + 0.1, 0.14, 0.26, 0.04), M.trim, { at: [0, gH + fH * (f - 1), 0.06] }, base);
    B.add(box(w + 0.16, 0.34, 0.34, 0.06), M.trim, { at: [0, H + 0.12, -0.05] }, base);
    // upper floor windows with shutters; one balcony on the second floor
    const n = Math.max(1, Math.floor(w / 1.55));
    const shutter = st.clay(PAL.shutters[(rnd() * PAL.shutters.length) | 0]);
    const balconyAt = rnd() < 0.6 || spot?.id === 'room' ? (rnd() * n) | 0 : -1;
    for (let f = 1; f < floors; f++) {
      const y = gH + fH * (f - 1) + 1.25;
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * (w / n);
        const lit = spot?.id === 'room' && f === 1 ? true : rnd() < 0.55;
        windowAt(base, x, y, shutter, lit, f === 1 && i === balconyAt, rnd() < 0.25 && f === floors - 1);
      }
    }
    // ground floor
    if (spot) shop(side, zc, w, base, spot);
    else {
      const dx = (rnd() - 0.5) * (w - 2);
      door(base, dx, rnd() < 0.5);
      if (w > 4) windowAt(base, dx > 0 ? dx - 1.6 : dx + 1.6, 1.7, shutter, rnd() < 0.4, false, false, 0.8);
    }
    if (spot?.id === 'roof') pigeonCoop(base, H);
    if (spot?.id === 'room') { pots(base, 1.4, 0.2, 3); }
  }

  function windowAt(base, x, y, shutter, lit, balcony, mashrabiya, s = 1) {
    if (mashrabiya) {
      B.add(box(1.25, 1.7, 0.55, 0.05), M.lattice, { at: [x, y, 0.26] }, base);
      B.add(box(1.4, 0.14, 0.62, 0.04), M.woodD, { at: [x, y + 0.92, 0.27] }, base);
      B.add(box(1.4, 0.14, 0.62, 0.04), M.woodD, { at: [x, y - 0.92, 0.27] }, base);
      return;
    }
    const gw = 0.82 * s, gh = 1.3 * s;
    B.add(box(gw + 0.2, gh + 0.2, 0.08, 0.03), M.trim, { at: [x, y, 0.02] }, base);
    B.add(box(gw, gh, 0.06, 0.02), lit ? M.winLit : M.winDark, { at: [x, y, 0.05] }, base);
    B.add(box(0.06, gh, 0.04, 0.01), M.trim, { at: [x, y, 0.09] }, base);
    B.add(box(gw + 0.34, 0.09, 0.24, 0.03), M.trim, { at: [x, y - gh / 2 - 0.12, 0.1] }, base);
    // shutters swung open against the wall
    for (const sx of [-1, 1]) B.add(box(gw / 2, gh, 0.05, 0.015), shutter, { at: [x + sx * (gw / 2 + 0.16 + gw / 4), y, 0.07] }, base);
    if (lit) windows.push(base.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, 0.4)));
    if (balcony) {
      const by = y - gh / 2 - 0.25;
      B.add(box(2.0, 0.14, 0.95, 0.05), M.stone, { at: [x, by, 0.47] }, base);
      B.add(box(2.0, 0.06, 0.06, 0.02), M.metal, { at: [x, by + 0.85, 0.92] }, base);
      for (let i = 0; i <= 8; i++) B.add(box(0.035, 0.8, 0.035, 0.01), M.metal, { at: [x - 0.98 + i * 0.245, by + 0.45, 0.92] }, base);
      for (const ex of [-1, 1]) B.add(box(0.05, 0.85, 0.9, 0.01), M.metal, { at: [x + ex * 0.98, by + 0.45, 0.48] }, base);
      pots(base, x - 0.6, by + 0.07, 2, 0.6);
    }
  }

  function door(base, x, arch) {
    B.add(box(1.36, 2.36, 0.1, 0.03), M.stone, { at: [x, 1.18, 0.02] }, base);
    B.add(box(1.1, 2.2, 0.08, 0.02), M.door, { at: [x, 1.1, 0.06] }, base);
    B.add(box(0.07, 0.07, 0.08, 0.02), M.metal, { at: [x - 0.35, 1.1, 0.12] }, base);
    if (arch) B.add(new THREE.TorusGeometry(0.62, 0.09, 6, 14, Math.PI), M.stone, { at: [x, 2.3, 0.05] }, base);
    B.add(box(1.6, 0.14, 0.5, 0.04), M.stone, { at: [x, 0.07, 0.25] }, base);
  }

  function pots(base, x, y, count = 3, spread = 0.55) {
    for (let i = 0; i < count; i++) {
      const px = x + i * spread, s = 0.8 + rnd() * 0.4;
      B.add(new THREE.CylinderGeometry(0.16 * s, 0.11 * s, 0.26 * s, 8), M.pot, { at: [px, y + 0.13 * s, 0.25] }, base);
      B.add(new THREE.IcosahedronGeometry(0.24 * s, 0), rnd() < 0.5 ? M.leaf : M.leaf2, { at: [px, y + 0.36 * s, 0.25], rot: [rnd(), rnd(), 0] }, base);
      if (rnd() < 0.5) B.add(new THREE.IcosahedronGeometry(0.08, 0), M.bloom, { at: [px + 0.08, y + 0.5 * s, 0.34] }, base);
    }
  }

  function awning(base, x, wdt, colors) {
    const stripes = 7, sw = wdt / stripes;
    for (let i = 0; i < stripes; i++) B.add(box(sw + 0.005, 0.05, 1.15, 0.01), st.clay(colors[i % 2]), { at: [x - wdt / 2 + sw * (i + 0.5), 3.0, 0.5], rot: [0.42, 0, 0] }, base);
    for (let i = 0; i < stripes; i++) B.add(box(sw + 0.005, 0.22, 0.04, 0.01), st.clay(colors[i % 2]), { at: [x - wdt / 2 + sw * (i + 0.5), 2.66, 1.03] }, base);
  }

  function shop(side, zc, w, base, spot) {
    const lx = side * (spot.z - zc);
    const id = spot.id;
    if (spot.awning) {
      // shop front: lit interior (or a closed shutter if it is not open yet), frame, awning
      if (soon.has(id)) shutterDown(base, lx);
      else B.add(box(2.5, 2.3, 0.1, 0.03), M.inside, { at: [lx, 1.35, 0.03] }, base);
      B.add(box(2.8, 0.22, 0.16, 0.04), M.woodD, { at: [lx, 2.55, 0.08] }, base);
      for (const ex of [-1, 1]) B.add(box(0.16, 2.5, 0.16, 0.04), M.woodD, { at: [lx + ex * 1.32, 1.25, 0.08] }, base);
      awning(base, lx, 3.0, spot.awning);
    } else if (id === 'room') door(base, lx, true);
    else if (id === 'roof') { door(base, lx, false); }
    if (id === 'kiosk') kioskBooth(side, spot.z);
    if (id === 'books') bookStall(base, lx);
    if (id === 'cafe') cafe(side, spot.z);
    if (id === 'workshop') workshop(base, lx);
    if (id === 'post') mailbox(side, spot.z);
    bladeSign(side, spot.z + (side > 0 ? -1.3 : 1.3), spot.sign, spot.awning?.[0] || '#7d3624', spot.id);
    hotspot(side * (FACADE - 0.7), 1.5, spot.z, 1.6, 3, 3, spot.id);
  }

  function bladeSign(side, z, text, bg, id) {
    const x = side * (FACADE - 0.85), y = 3.75;
    B.add(box(1.2, 0.05, 0.05, 0.01), M.metal, { at: [x + side * 0.15, y + 0.42, z] });
    B.add(box(1.66, 0.62, 0.08, 0.03), M.woodD, { at: [x, y, z] });
    for (const r of [0, Math.PI]) {
      const s = st.label(text, { w: 1.5, h: 0.5, bg, at: [x, y, z + (r ? -0.045 : 0.045)], rot: [0, r, 0] });
      s.userData.place = id; signs.push(s);
      if (!soon.has(id)) litSign(s);
    }
    if (soon.has(id)) soonPlank(x, y - 0.62, z, id);
    else {
      // a little hooded lamp over the sign
      B.add(box(0.05, 0.05, 0.3, 0.01), M.metal, { at: [x, y + 0.42, z] });
      B.add(new THREE.ConeGeometry(0.13, 0.12, 6), M.metal, { at: [x, y + 0.5, z] });
      B.add(new THREE.SphereGeometry(0.06, 8, 6), M.lamp, { at: [x, y + 0.41, z] });
      signLamps.push(new THREE.Vector3(x, y + 0.36, z));
    }
  }

  /** At night an open shop's sign glows with its own colours. */
  function litSign(mesh) {
    const m = mesh.material;
    m.emissive = new THREE.Color('#ffffff'); m.emissiveMap = m.map; m.emissiveIntensity = 0;
    signMats.push(m);
  }

  /** A small board hung on two strings under the sign of a place that is not open yet. */
  function soonPlank(x, y, z, id) {
    for (const dx of [-0.28, 0.28]) B.add(box(0.012, 0.3, 0.012, 0.004), M.metal, { at: [x + dx, y + 0.16, z] });
    B.add(box(0.8, 0.36, 0.09, 0.02), M.woodD, { at: [x, y - 0.06, z] });
    for (const r of [0, Math.PI]) {
      const s = st.label('قريّب', { w: 0.7, h: 0.28, bg: '#e9dcbc', color: '#7d3624', border: '#7d3624', font: 'Ruqaa', at: [x, y - 0.06, z + (r ? -0.052 : 0.052)], rot: [0, r, 0] });
      s.userData.place = id; signs.push(s);
    }
  }

  /** A shop that is not open yet: the corrugated iron shutter is down, with a padlock. */
  function shutterDown(base, x) {
    B.add(box(2.5, 2.3, 0.1, 0.02), st.clay('#7f8c8a'), { at: [x, 1.35, 0.06] }, base);
    for (let i = 0; i < 14; i++) B.add(box(2.5, 0.025, 0.12, 0.005), st.clay('#5f6c6a'), { at: [x, 0.3 + i * 0.16, 0.08] }, base);
    B.add(box(2.6, 0.12, 0.14, 0.02), M.metal, { at: [x, 0.24, 0.09] }, base);
    B.add(box(0.12, 0.14, 0.06, 0.02), st.clay('#b08a3a', { rough: 0.4 }), { at: [x, 0.36, 0.16] }, base);
  }

  function hotspot(x, y, z, w, hh, d, id) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), new THREE.MeshBasicMaterial());
    m.visible = false; m.position.set(x, y, z); m.userData.place = id; hotspots.add(m);
  }

  function bookStall(base, x) {
    // wooden table with stacks of old books; the covers are colour blocks in the faded print palette
    B.add(box(2.6, 0.1, 0.9, 0.03), M.wood, { at: [x, 0.85, 0.9] }, base);
    for (const ex of [-1.2, 1.2]) B.add(box(0.1, 0.85, 0.8, 0.02), M.woodD, { at: [x + ex, 0.42, 0.9] }, base);
    const covers = ['#a94f36', '#4f8f88', '#d8a23b', '#2f625d', '#7d3624', '#6b4e71', '#7d8648', '#e9dcc0'].map(c => st.clay(c));
    for (let i = 0; i < 9; i++) {
      let y = 0.9;
      const bx = x - 1.1 + i * 0.27, n = 2 + (rnd() * 4 | 0);
      for (let k = 0; k < n; k++) { const t = 0.06 + rnd() * 0.05; B.add(box(0.22, t, 0.32, 0.01), covers[(rnd() * covers.length) | 0], { at: [bx, y + t / 2, 0.8 + rnd() * 0.15], rot: [0, (rnd() - 0.5) * 0.3, 0] }, base); y += t; }
    }
    // a leaning shelf of spines against the wall
    for (let i = 0; i < 16; i++) B.add(box(0.11, 0.42 + rnd() * 0.14, 0.3, 0.01), covers[(rnd() * covers.length) | 0], { at: [x - 0.95 + i * 0.125, 1.65, 0.2] }, base);
    B.add(box(2.2, 0.05, 0.36, 0.01), M.woodD, { at: [x, 1.42, 0.2] }, base);
  }

  function cafe(side, z) {
    const x0 = side * (FACADE - 1.3);
    for (const dz of [-1.0, 1.0]) {
      const tx = x0, tz = z + dz;
      B.add(new THREE.CylinderGeometry(0.38, 0.38, 0.05, 16), M.trim, { at: [tx, 0.78, tz] });
      B.add(new THREE.CylinderGeometry(0.04, 0.06, 0.76, 6), M.metal, { at: [tx, 0.38, tz] });
      B.add(new THREE.CylinderGeometry(0.045, 0.035, 0.12, 8), st.clay('#c8741e', { rough: 0.3 }), { at: [tx + 0.1, 0.87, tz] });
      B.add(new THREE.CylinderGeometry(0.045, 0.035, 0.12, 8), st.clay('#c8741e', { rough: 0.3 }), { at: [tx - 0.12, 0.87, tz + 0.08] });
      for (const cx of [-0.62, 0.62]) chair(tx + cx, tz, cx > 0 ? -Math.PI / 2 : Math.PI / 2);
      F.add(new THREE.CircleGeometry(0.7, 16), st.clay('#5c4a3a'), { at: [tx, 0.011, tz], rot: [-Math.PI / 2, 0, 0] });
    }
    // backgammon board on the first table
    B.add(box(0.36, 0.03, 0.26, 0.01), st.clay('#8a5a35'), { at: [x0, 0.82, z - 1.0] });
  }
  function chair(x, z, ry) {
    const base = st.frame(x, 0, z, ry);
    B.add(box(0.42, 0.05, 0.42, 0.02), M.wood, { at: [0, 0.46, 0] }, base);
    B.add(box(0.42, 0.42, 0.04, 0.02), M.wood, { at: [0, 0.7, -0.2] }, base);
    for (const [a, b] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) B.add(box(0.04, 0.46, 0.04, 0.01), M.woodD, { at: [a, 0.23, b] }, base);
  }

  function workshop(base, x) {
    // half-rolled shutter, a bicycle wheel hanging, a crate of tools
    B.add(box(2.5, 0.9, 0.12, 0.02), st.clay('#7f8c8a'), { at: [x, 2.05, 0.12] }, base);
    for (let i = 0; i < 6; i++) B.add(box(2.5, 0.025, 0.14, 0.005), st.clay('#5f6c6a'), { at: [x, 1.66 + i * 0.15, 0.13] }, base);
    B.add(new THREE.TorusGeometry(0.42, 0.04, 6, 24), M.metal, { at: [x + 0.7, 1.15, 0.35] }, base);
    for (let i = 0; i < 6; i++) B.add(box(0.84, 0.012, 0.012, 0.004), st.clay('#b0b0b0'), { at: [x + 0.7, 1.15, 0.35], rot: [0, 0, i * Math.PI / 6] }, base);
    B.add(box(0.7, 0.4, 0.45, 0.03), M.wood, { at: [x - 0.7, 0.2, 0.5] }, base);
    potBench(base, x + 0.45);
  }

  /** Your own pots from the workshop, drying on a plank outside its door (two plain ones until you make some). */
  function potBench(base, x) {
    B.add(box(1.5, 0.06, 0.4, 0.02), M.wood, { at: [x, 0.42, 0.75] }, base);
    for (const ex of [-0.6, 0.6]) B.add(box(0.2, 0.39, 0.3, 0.02), M.stone, { at: [x + ex, 0.195, 0.75] }, base);
    let list = store.ns('workshop').get('pots', []);
    if (!Array.isArray(list)) list = [];
    const mine = list.map(p => p && typeof p === 'object' ? { m: unpack(p), hex: glazeById(p.g).hex } : {}).filter(p => p.m).slice(-3);
    const show = mine.length ? mine : [0.62, 0.45].map((k, i) => ({ m: unpack({ r: Array.from({ length: 28 }, (_, j) => { const t = j / 27; return 0.07 + 0.12 * Math.sin(Math.PI * (0.15 + t * 0.7)) * k - (t > 0.85 ? (t - 0.85) * 0.5 : 0); }), H: 0.3 + i * 0.12, o: 1 }), hex: '#cf8a5c' }));
    const step = 1.4 / show.length;
    show.forEach((p, i) => {
      const k = 1.15, mat = st.clay(p.hex, { rough: p.hex === '#cf8a5c' ? 0.9 : 0.35 });
      B.add(potGeometry(p.m, hi ? 16 : 10), mat, { at: [x - 0.7 + step * (i + 0.5), 0.45, 0.75], rot: [0, rnd() * 6, 0], scale: [k, k, k] }, base);
    });
  }

  /** A lathe from the workshop's clay model: outside wall up, then (if opened) the inside wall back down. */
  function potGeometry(m, seg) {
    const n = m.r.length, pts = [new THREE.Vector2(0.001, 0)];
    for (let i = 0; i < n; i++) pts.push(new THREE.Vector2(m.r[i], (i / (n - 1)) * m.H));
    if (m.open > 0.5) {
      for (let i = n - 1; i >= 0; i--) {
        const y = (i / (n - 1)) * m.H;
        if (y < POT_FLOOR) break;
        pts.push(new THREE.Vector2(Math.max(m.r[i] - WALL_T, 0.004), y));
      }
      pts.push(new THREE.Vector2(0.001, POT_FLOOR));
    } else pts.push(new THREE.Vector2(0.001, m.H));
    return new THREE.LatheGeometry(pts, seg);
  }

  function kioskBooth(side, z) {
    // a wooden newspaper booth standing on the pavement, papers pegged on a string
    const base = st.frame(side * (FACADE - 0.75), 0, z, side < 0 ? Math.PI / 2 : -Math.PI / 2);
    B.add(box(1.7, 1.1, 0.9, 0.05), M.wood, { at: [0, 0.55, 0] }, base);
    B.add(box(1.8, 0.08, 1.0, 0.03), M.woodD, { at: [0, 1.12, 0.02] }, base);
    for (const ex of [-0.82, 0.82]) B.add(box(0.08, 1.3, 0.08, 0.02), M.woodD, { at: [ex, 1.75, 0.38] }, base);
    B.add(box(2.0, 0.1, 1.25, 0.04), st.clay('#a94f36'), { at: [0, 2.45, 0.1], rot: [-0.12, 0, 0] }, base);
    B.add(box(1.7, 1.25, 0.08, 0.02), M.wood, { at: [0, 1.75, -0.4] }, base);
    const papers = ['#efe3c6', '#e9dcbc', '#f3e7cd', '#d8b8c5', '#bdcbd5', '#e7d197'].map(c => st.clay(c));
    for (let i = 0; i < 6; i++) B.add(box(0.24, 0.32, 0.01, 0.004), papers[i], { at: [-0.62 + i * 0.25, 2.05, 0.4], rot: [0, 0, (rnd() - 0.5) * 0.2] }, base);
    B.add(box(1.5, 0.012, 0.012, 0.004), M.metal, { at: [0, 2.22, 0.4] }, base);
    for (let i = 0; i < 4; i++) B.add(box(0.32, 0.03 + i * 0.01, 0.42, 0.01), papers[(i + 2) % 6], { at: [-0.5 + i * 0.34, 1.18, 0.1], rot: [0, (rnd() - 0.5) * 0.4, 0] }, base);
  }

  function mailbox(side, z) {
    const x = side * (FACADE - 0.45);
    B.add(st.box(0.5, 0.95, 0.42, 0.12), st.clay('#a3362a', { rough: 0.55 }), { at: [x, 0.95, z + 1.4] });
    B.add(st.box(0.58, 0.12, 0.5, 0.05), st.clay('#7d2a20'), { at: [x, 1.48, z + 1.4] });
    B.add(box(0.06, 0.5, 0.06, 0.02), M.metal, { at: [x, 0.25, z + 1.4] });
    B.add(box(0.3, 0.04, 0.03, 0.01), M.metal, { at: [x - side * 0.25, 1.2, z + 1.4], rot: [0, Math.PI / 2, 0] });
  }

  function pigeonCoop(base, H) {
    B.add(box(2.2, 1.3, 1.8, 0.05), M.wood, { at: [0.4, H + 0.9, -1.6] }, base);
    B.add(box(2.6, 0.12, 2.2, 0.04), M.woodD, { at: [0.4, H + 1.62, -1.6] }, base);
    for (let i = 0; i < 4; i++) B.add(box(0.34, 0.3, 0.06, 0.02), M.woodD, { at: [-0.35 + i * 0.5, H + 1.0, -0.69] }, base);
    B.add(box(0.06, 2.2, 0.06, 0.02), M.woodD, { at: [-0.9, H + 1.1, -0.4] }, base);
  }

  function gardenWall(side, zc, w, spot) {
    const rot = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    const base = st.frame(side * FACADE, 0, zc, rot);
    const lx = side * (spot.z - zc);
    B.add(box(w, 1.9, 0.4, 0.08), wall(spot.color), { at: [0, 0.95, -0.2] }, base);
    B.add(box(w + 0.1, 0.16, 0.5, 0.05), M.trim, { at: [0, 1.95, -0.2] }, base);
    // green iron gate
    B.add(box(1.7, 2.4, 0.1, 0.02), st.clay('#2a2a24'), { at: [lx, 1.2, 0.02] }, base);
    for (let i = 0; i < 9; i++) B.add(box(0.04, 2.2, 0.05, 0.01), st.clay('#3f6b4c'), { at: [lx - 0.72 + i * 0.18, 1.2, 0.07] }, base);
    B.add(new THREE.TorusGeometry(0.8, 0.05, 6, 16, Math.PI), st.clay('#3f6b4c'), { at: [lx, 2.35, 0.07] }, base);
    for (const ex of [-1, 1]) B.add(box(0.36, 2.7, 0.46, 0.06), M.stone, { at: [lx + ex * 1.04, 1.35, -0.05] }, base);
    // trees and a bougainvillea spilling over the wall
    for (const [tx, tz, s] of [[lx - 1.6, -2.2, 1.3], [lx + 1.7, -2.8, 1.1], [lx, -3.6, 1.5]]) {
      B.add(new THREE.CylinderGeometry(0.12 * s, 0.18 * s, 2.6 * s, 6), st.clay('#6d4c35'), { at: [tx, 1.3 * s, tz] }, base);
      for (let k = 0; k < 4; k++) B.add(new THREE.IcosahedronGeometry((0.8 + rnd() * 0.5) * s, 0), k % 2 ? M.leaf : M.leaf2, { at: [tx + (rnd() - 0.5) * 1.2 * s, 2.6 * s + rnd() * 0.8 * s, tz + (rnd() - 0.5) * 1.2 * s], rot: [rnd() * 3, rnd() * 3, 0] }, base);
    }
    for (let k = 0; k < 7; k++) B.add(new THREE.IcosahedronGeometry(0.3 + rnd() * 0.18, 0), rnd() < 0.6 ? M.bloom : M.leaf2, { at: [-w / 2 + 0.4 + rnd() * (w - 0.8), 2.0 + rnd() * 0.3, 0.05 + rnd() * 0.2], rot: [rnd() * 3, rnd() * 3, 0] }, base);
    bladeSign(side, spot.z + (side > 0 ? -1.4 : 1.4), spot.sign, '#4f6b3a', spot.id);
    hotspot(side * (FACADE - 0.5), 1.4, spot.z, 1.4, 2.8, 2.4, spot.id);
  }

  function endHouse(spot) {
    const z = spot.z, w = FACADE * 2 + 2, H = 8.6;
    const base = st.frame(0, 0, z, 0);
    B.add(box(w, H, 4, 0.16), wall(spot.color), { at: [0, H / 2, -2] }, base);
    B.add(box(w + 0.2, 0.36, 0.36, 0.06), M.trim, { at: [0, H + 0.1, -0.05] }, base);
    B.add(box(w + 0.1, 0.14, 0.26, 0.04), M.trim, { at: [0, 3.6, 0.06] }, base);
    // big double door under a stone arch
    B.add(box(2.4, 3.1, 0.12, 0.04), M.stone, { at: [0, 1.55, 0.03] }, base);
    B.add(new THREE.TorusGeometry(1.15, 0.16, 6, 18, Math.PI), M.stone, { at: [0, 3.05, 0.06] }, base);
    for (const ex of [-0.5, 0.5]) B.add(box(0.95, 2.9, 0.1, 0.02), M.door, { at: [ex, 1.45, 0.1] }, base);
    B.add(box(2.6, 0.18, 0.7, 0.04), M.stone, { at: [0, 0.09, 0.35] }, base);
    // mashrabiya windows upstairs
    const shutter = st.clay('#2f625d');
    windowAt(base, -2.1, 5.3, shutter, true, false, true);
    windowAt(base, 2.1, 5.3, shutter, true, false, true);
    windowAt(base, 0, 5.4, shutter, true, false, false);
    const s = st.label(spot.sign, { w: 2.0, h: 0.55, bg: '#2f625d', at: [0, 3.85, 0.15] });
    s.userData.place = spot.id; signs.push(s);
    hotspot(0, 1.6, z + 0.6, 2.6, 3.2, 1.4, spot.id);
    // a palm and a far minaret silhouette, just for the skyline
    palm(-4.6, z - 3.5, 1.2); palm(5.2, z - 6, 0.95);
    const far = st.batch({ cast: false, receive: false });
    const sil = new THREE.MeshBasicMaterial({ color: '#5a4660', fog: false });
    const mx = 7, mz = z - 22;
    far.add(new THREE.CylinderGeometry(0.9, 1.1, 12, 8), sil, { at: [mx, 6, mz] });
    far.add(new THREE.CylinderGeometry(1.4, 1.4, 0.4, 10), sil, { at: [mx, 11, mz] });
    far.add(new THREE.CylinderGeometry(0.65, 0.8, 4, 8), sil, { at: [mx, 13.8, mz] });
    far.add(new THREE.CylinderGeometry(1.05, 1.05, 0.3, 10), sil, { at: [mx, 15.6, mz] });
    far.add(new THREE.ConeGeometry(0.5, 2.2, 8), sil, { at: [mx, 17.6, mz] });
    far.add(new THREE.SphereGeometry(4.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), sil, { at: [mx - 8, 4, mz - 4] });
    for (let i = 0; i < 9; i++) far.add(box(3 + rnd() * 3, 4 + rnd() * 6, 2, 0.1), sil, { at: [-16 + i * 4.2, 2, z - 14 - rnd() * 6] });
    const [m1] = far.flush(); m1 && (m1.renderOrder = -1);
    st.skyline = sil;
  }

  function palm(x, z, s) {
    for (let i = 0; i < 7; i++) B.add(new THREE.CylinderGeometry(0.14 * s, 0.18 * s, 0.9 * s, 6), st.clay('#7a5a3e'), { at: [x + i * 0.05 * s, (0.45 + i * 0.86) * s, z], rot: [0, 0, -0.04] });
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      B.add(new THREE.ConeGeometry(0.28 * s, 2.4 * s, 4), st.clay(k % 2 ? '#5f7d38' : '#6f8f40', { flat: true }), { at: [x + 0.35 + Math.cos(a) * 0.9 * s, 6.3 * s, z + Math.sin(a) * 0.9 * s], rot: [Math.sin(a) * 1.7, 0, -Math.cos(a) * 1.7] });
    }
  }

  // ---- street lamps (wall brackets with lanterns) ----
  const lampPts = [];
  for (const [side, z] of [[-1, 9], [1, 0.5], [-1, -6], [1, -12.5], [-1, -17], [1, -23], [-1, -28]]) {
    const x = side * (FACADE - 0.05);
    B.add(box(0.06, 0.06, 0.7, 0.02), M.metal, { at: [x - side * 0.35, 4.1, z], rot: [0, Math.PI / 2, 0] });
    B.add(box(0.06, 0.4, 0.06, 0.02), M.metal, { at: [x - side * 0.7, 3.92, z] });
    B.add(new THREE.ConeGeometry(0.26, 0.2, 4), M.metal, { at: [x - side * 0.7, 3.66, z], rot: [0, Math.PI / 4, 0] });
    B.add(box(0.28, 0.36, 0.28, 0.04), M.lamp, { at: [x - side * 0.7, 3.4, z] });
    lampPts.push(new THREE.Vector3(x - side * 0.7, 3.4, z));
  }
  const pointLights = [];
  for (const z of [7, -6, -19, -30]) { const pl = new THREE.PointLight(0xffb866, 0, 11, 1.6); pl.position.set(0, 3.6, z); scene.add(pl); pointLights.push(pl); }

  // ---- wires, string lights (زينة) and laundry ----
  const wireMat = st.clay('#241c18');
  const bulbs = [];
  const sag = (a, b, drop) => new THREE.QuadraticBezierCurve3(a, new THREE.Vector3((a.x + b.x) / 2, (a.y + b.y) / 2 - drop, (a.z + b.z) / 2), b);
  for (let i = 0; i < 7; i++) {
    const z = 6.5 - i * 5.2, s = i % 2 ? 1 : -1;
    const curve = sag(new THREE.Vector3(s * FACADE, 6.0, z), new THREE.Vector3(-s * FACADE, 5.7, z - 3.2), 0.7);
    B.add(new THREE.TubeGeometry(curve, 14, 0.014, 3, false), wireMat, {});
    for (let k = 1; k < 12; k++) bulbs.push(curve.getPoint(k / 12).add(new THREE.Vector3(0, -0.1, 0)));
  }
  for (const [z, y] of [[-3.5, 7.3], [-15, 7.1], [-27, 6.8]]) B.add(new THREE.TubeGeometry(sag(new THREE.Vector3(-FACADE, y, z), new THREE.Vector3(FACADE, y + 0.2, z + 1.5), 0.5), 10, 0.018, 3, false), wireMat, {});

  B.flush(); F.flush();

  // bulbs: one instanced mesh, unlit so they read as light
  const bulbMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), bulbs.length);
  const tmp = new THREE.Object3D(), col = new THREE.Color();
  bulbs.forEach((p, i) => { tmp.position.copy(p); tmp.updateMatrix(); bulbMesh.setMatrixAt(i, tmp.matrix); bulbMesh.setColorAt(i, col.setHex(PAL.bulbs[i % PAL.bulbs.length])); });
  scene.add(bulbMesh);

  // glows: one Points cloud for lamps and windows, one for bulbs (two draw calls for all the bloom)
  const glowTex = st.tex((g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }, 64);
  const glowCloud = (pts, color, size) => {
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.PointsMaterial({ map: glowTex, color, size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
    const p = new THREE.Points(geo, mat); scene.add(p); return p;
  };
  const winPts = windows.map(m => new THREE.Vector3().setFromMatrixPosition(m));
  const lampGlow = glowCloud([...lampPts], 0xffc27a, 2.6);
  const signGlow = glowCloud(signLamps, 0xffd690, 1.2);
  const winGlow = glowCloud(winPts, 0xff9f4a, 1.8);
  const bulbGlow = glowCloud(bulbs, 0xffd690, 0.9);

  // dust motes floating in the warm light
  const motes = new THREE.Points(
    new THREE.BufferGeometry().setFromPoints(Array.from({ length: hi ? 160 : 60 }, () => new THREE.Vector3((rnd() - 0.5) * 5.4, 0.3 + rnd() * 5, 12 - rnd() * 40))),
    new THREE.PointsMaterial({ map: glowTex, color: 0xffe2a8, size: 0.09, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 }));
  scene.add(motes);

  // laundry on two lines (separate meshes, they sway)
  const cloths = [];
  const clothCols = ['#f1e4c6', '#d48b77', '#8fb3c4', '#d8a23b', '#ffffff', '#9cc7bd'];
  for (const [z, y] of [[-3.5, 7.3], [-15, 7.1]]) {
    for (let i = 0; i < 6; i++) {
      const t = (i + 1) / 7, x = -FACADE + t * FACADE * 2;
      const yy = y + 0.2 * t - 0.5 * 4 * t * (1 - t);
      const g = new THREE.Group(); g.position.set(x, yy, z + 1.5 * t); scene.add(g);
      const w = 0.4 + rnd() * 0.3, hh = 0.5 + rnd() * 0.45;
      st.mesh(st.box(w, hh, 0.03, 0.01), st.clay(clothCols[(rnd() * clothCols.length) | 0]), { at: [0, -hh / 2, 0], parent: g });
      cloths.push({ g, ph: rnd() * 6 });
    }
  }

  // pigeons circling over the roof (one instanced mesh)
  const roofSpot = SPOTS.find(p => p.id === 'roof');
  const pg = new THREE.InstancedMesh(new THREE.ConeGeometry(0.13, 0.5, 4), st.clay('#e9e4dc'), 7);
  pg.castShadow = true; scene.add(pg);
  const pigeonC = new THREE.Vector3(FACADE + 2.2, 8.4, roofSpot.z - 1.5);

  // a sleeping cat on the café step, tail swinging
  const cafeSpot = SPOTS.find(p => p.id === 'cafe');
  const cat = new THREE.Group(); cat.position.set(-FACADE + 0.42, 0.16, cafeSpot.z + 2.5); cat.rotation.y = 0.6; scene.add(cat);
  const fur = st.clay('#c98a4b');
  st.mesh(new THREE.SphereGeometry(0.26, 12, 8), fur, { at: [0, 0.14, 0], scale: [1.3, 0.62, 0.85], parent: cat });
  st.mesh(new THREE.SphereGeometry(0.15, 10, 8), fur, { at: [0.3, 0.2, 0.03], parent: cat });
  for (const ez of [-0.07, 0.08]) st.mesh(new THREE.ConeGeometry(0.05, 0.1, 4), fur, { at: [0.33, 0.34, ez], parent: cat });
  const tail = new THREE.Group(); tail.position.set(-0.3, 0.08, 0); cat.add(tail);
  st.mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.45, 6), fur, { at: [-0.2, 0, 0.08], rot: [0, 0, Math.PI / 2.4], parent: tail });
  st.blob(0.9, 0.6, { at: [cat.position.x, 0.17, cat.position.z], opacity: 0.25 });

  // ---------- time of day ----------
  function applyTime(name) {
    now = name;
    const p = light.set(name);
    const win = p.windows;
    M.winLit.emissiveIntensity = 0.15 + win * 1.6;
    M.inside.emissiveIntensity = 0.12 + win * 0.55;
    M.lamp.emissiveIntensity = 0.4 + win * 1.8;
    lampGlow.material.opacity = win * 0.95;
    signGlow.material.opacity = win * 0.8;
    signMats.forEach(m => (m.emissiveIntensity = win * 0.55));
    winGlow.material.opacity = win * 0.5;
    bulbGlow.material.opacity = 0.15 + win * 0.75;
    bulbMesh.material.color.setScalar(0.55 + win * 0.6);
    motes.material.opacity = name === 'night' ? 0.15 : 0.55;
    pointLights.forEach(pl => (pl.intensity = win * 7));
    st.skyline.color.set(name === 'night' ? '#241d36' : name === 'maghrib' ? '#5a4060' : '#9aa7b0');
    if (ui.time) ui.time.textContent = `الوقت: ${TIME_NAMES[name]}`;
    amb?.setTime(name);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', p.sky[0]);
  }
  applyTime(now);
  if (ui.time) {
    const onTime = () => { const n = TIMES[(TIMES.indexOf(now) + 1) % TIMES.length]; ctx.store.set('time', n === timeOfDay() ? null : { n, d: ctx.util.dayKey() }); applyTime(n); };
    ui.time.addEventListener('click', onTime);
  }

  // ---------- walking ----------
  let camZ = lastZ ?? WALK.max, vel = 0, yaw = 0, yawT = 0, flying = true, t0 = 0;
  const look = st.target;
  const back = SPOTS.find(p => p.id === lastPlace);
  if (back) {
    // coming back out of a shop: start at its door and step back into the street
    const [pos, tgt] = doorView(back);
    camera.position.set(...pos); look.set(...tgt); camera.lookAt(look);
    st.flyTo([0, WALK.eye, camZ], [0, 1.9, camZ - WALK.ahead], ctx.reduced ? 0 : 1.1, 'power2.out').then(() => (flying = false));
    ui.hint?.classList.add('gone');
  } else {
    camera.position.set(0, 12, Z_FRONT + 10);
    look.set(0, 2, -4);
    camera.lookAt(look);
    st.flyTo([0, WALK.eye, camZ], [0, 1.9, camZ - WALK.ahead], ctx.reduced ? 0 : 2.4, 'power3.inOut').then(() => (flying = false));
  }

  const fit = () => { const a = innerWidth / innerHeight; camera.fov = a < 1 ? clamp(2 * Math.atan(Math.tan((38 * Math.PI / 180) / 2) / a) * 180 / Math.PI, 40, 72) : 42; camera.updateProjectionMatrix(); };
  st.onResize = fit; fit();

  const dummy = new THREE.Object3D();
  st.onFrame((dt, t) => {
    t0 = t;
    if (!flying) {
      camZ = clamp(camZ + vel * dt, WALK.min, WALK.max);
      if (camZ === WALK.min || camZ === WALK.max) vel *= 0.5;
      vel *= Math.pow(0.04, dt);
      yaw += (yawT - yaw) * Math.min(1, dt * 6);
      const bob = Math.sin(t * 1.3) * 0.03 + Math.abs(Math.sin(camZ * 1.6)) * 0.04 * Math.min(1, Math.abs(vel) / 3);
      camera.position.set(Math.sin(t * 0.21) * 0.08, WALK.eye + bob, camZ);
      look.set(Math.sin(yaw) * WALK.ahead, 1.9 + Math.sin(t * 0.33) * 0.04, camZ - Math.cos(yaw) * WALK.ahead);
      camera.lookAt(look);
    }
    for (const c of cloths) c.g.rotation.x = Math.sin(t * 1.4 + c.ph) * 0.12;
    tail.rotation.y = Math.sin(t * 1.8) * 0.5;
    for (let i = 0; i < 7; i++) {
      const a = t * 0.55 + (i / 7) * Math.PI * 2;
      dummy.position.set(pigeonC.x + Math.cos(a) * (2.2 + (i % 3) * 0.5), pigeonC.y + Math.sin(a * 2 + i) * 0.4, pigeonC.z + Math.sin(a) * (2.2 + (i % 3) * 0.5));
      dummy.rotation.set(Math.PI / 2, 0, -a + Math.PI);
      dummy.scale.set(1 + Math.sin(t * 14 + i) * 0.35, 1, 0.55);
      dummy.updateMatrix(); pg.setMatrixAt(i, dummy.matrix);
    }
    pg.instanceMatrix.needsUpdate = true;
    const mp = motes.geometry.attributes.position;
    for (let i = 0; i < mp.count; i++) { let y = mp.getY(i) + dt * 0.12; if (y > 5.5) y = 0.3; mp.setY(i, y); mp.setX(i, mp.getX(i) + Math.sin(t + i) * dt * 0.05); }
    mp.needsUpdate = true;
    bulbGlow.material.size = 0.9 + Math.sin(t * 2.2) * 0.08;
  });

  // ---------- input ----------
  const cv = st.canvas;
  let down = null, lastY = 0, lastX = 0, lastT = 0;
  const onDown = e => { down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 }; lastY = e.clientY; lastX = e.clientX; lastT = down.t; cv.setPointerCapture?.(e.pointerId); };
  const onMove = e => {
    if (!down || flying) return;
    const dy = e.clientY - lastY, dx = e.clientX - lastX, nowT = performance.now(), dtt = Math.max(8, nowT - lastT);
    down.moved += Math.abs(dx) + Math.abs(dy);
    camZ = clamp(camZ + dy * 0.045, WALK.min, WALK.max);
    vel = (dy * 0.045) / (dtt / 1000) * 0.6;
    yawT = clamp(yawT - dx * 0.004, -0.75, 0.75);
    lastY = e.clientY; lastX = e.clientX; lastT = nowT;
    if (down.moved > 30) ui.hint?.classList.add('gone');
  };
  const onUp = e => {
    if (!down) return;
    const tap = down.moved < 10 && performance.now() - down.t < 450;
    down = null;
    if (tap && !flying) enterAt(e.clientX, e.clientY);
  };
  const onWheel = e => { e.preventDefault(); vel -= e.deltaY * 0.02; ui.hint?.classList.add('gone'); };
  const onKey = e => {
    if (flying) return;
    if (e.key === 'ArrowUp') vel -= 6; else if (e.key === 'ArrowDown') vel += 6;
    else if (e.key === 'ArrowLeft') yawT = clamp(yawT + 0.25, -0.75, 0.75); else if (e.key === 'ArrowRight') yawT = clamp(yawT - 0.25, -0.75, 0.75);
  };
  cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove);
  cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', () => (down = null));
  cv.addEventListener('wheel', onWheel, { passive: false });
  addEventListener('keydown', onKey);
  off.push(() => { cv.removeEventListener('pointerdown', onDown); cv.removeEventListener('pointermove', onMove); cv.removeEventListener('pointerup', onUp); cv.removeEventListener('wheel', onWheel); removeEventListener('keydown', onKey); });

  const pickRoot = new THREE.Group(); // signs + hotspots
  async function enterAt(x, y) {
    const hit = st.pick(x, y, 'place', hotspots) || signs.map(s => st.pick(x, y, 'place', s)).find(Boolean);
    if (!hit) return;
    enter(hit.value);
  }
  async function enter(id) {
    const spot = SPOTS.find(p => p.id === id);
    if (!spot || flying) return;
    flying = true;
    lastZ = clamp(spot.z + 4, WALK.min, WALK.max); lastPlace = id;
    const [pos, tgt] = doorView(spot);
    await st.flyTo(pos, tgt, ctx.reduced ? 0 : 1.15, 'power2.inOut');
    ctx.go(id);
  }
  // tickets fly to the place first (when 3D is on), so the street stays the map
  el.querySelectorAll('[data-go]').forEach(a => a.addEventListener('click', e => {
    if (!st || flying) return;
    e.preventDefault(); enter(a.dataset.go);
  }));
  void pickRoot; void t0;
}
