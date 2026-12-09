// The workshop without WebGL: the same clay model drawn as a 2D silhouette on an SVG wheel. Same API as the
// 3D view (scene.js), so the shaping rules, the speed rule, the kiln, the glaze and the shelf all still work.
import * as C from './clay.js';

const VW = 390, VH = 720, S = 560, AX = 195, BASE = 520;
const SHELF_Y = [214, 330, 446, 562], SHELF_X = [85, 195, 305];
export const FLAT_SLOTS = SHELF_Y.length * SHELF_X.length;

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), f = c => Math.round(Math.min(255, Math.max(0, k > 0 ? c + (255 - c) * k : c * (1 + k))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** SVG path of a pot silhouette, in model units (base at 0, up is -y). */
function silhouette(m, spin = 0, time = 0) {
  const g = C.SEG_HI, P = C.pointsIn(g), path = C.outline(m, g, new Float32Array(P * 2)), q = [0, 0, 0];
  const R = [], Lf = [];
  const ca = Math.cos(spin), sa = Math.sin(spin);
  const side = (j, th) => { C.deform(m, path[2 * j], path[2 * j + 1], th - spin, time, q); return [q[0] * ca + q[2] * sa, -q[1]]; };
  for (let j = g.base - 1; j < g.base + g.wall + g.lip; j++) { R.push(side(j, Math.PI / 2)); Lf.push(side(j, -Math.PI / 2)); }
  const f = p => `${p[0].toFixed(4)} ${p[1].toFixed(4)}`;
  const d = `M${f(Lf[0])}` + Lf.slice(1).map(p => `L${f(p)}`).join('') + R.slice().reverse().map(p => `L${f(p)}`).join('') + 'Z';
  const rt = C.at(m, 1), o = m.open;
  const lt = Lf[Lf.length - 1], rr = R[R.length - 1];
  return { d, hole: o > 0.15 ? { cx: (lt[0] + rr[0]) / 2, cy: -m.H - C.T * 0.3, rx: Math.max(0.004, (rt - C.T * (1 + (1 - o) * 3)) * Math.min(1, o * 1.4)), ry: Math.max(0.002, (rt - C.T) * 0.2 * o) } : null };
}

export function buildFlat(ctx, host) {
  const reduced = ctx.reduced;
  const wrap = document.createElement('div');
  wrap.className = 'workshop-flat';
  wrap.innerHTML = `<svg viewBox="0 0 ${VW} ${VH}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="عجلة الفخار">
    <defs>
      <linearGradient id="workshop-g-body" x1="0" x2="1"><stop offset="0"/><stop offset=".32"/><stop offset=".62"/><stop offset="1"/></linearGradient>
      <radialGradient id="workshop-g-hole"><stop offset="0" stop-color="#1c0e07"/><stop offset="1" stop-color="#4a2414"/></radialGradient>
      <linearGradient id="workshop-g-beam" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#fff1c8" stop-opacity=".55"/><stop offset="1" stop-color="#ffd08a" stop-opacity="0"/></linearGradient>
      <radialGradient id="workshop-g-fire"><stop offset="0" stop-color="#ffe2a0"/><stop offset=".45" stop-color="#ff8a2a"/><stop offset="1" stop-color="#ff5a10" stop-opacity="0"/></radialGradient>
      <pattern id="workshop-p-rings" width="10" height="0.012" patternUnits="userSpaceOnUse"><rect width="10" height="0.003" fill="#000" opacity=".07"/></pattern>
      <clipPath id="workshop-c-pot"><path/></clipPath>
    </defs>
    <rect class="workshop-f-win" x="40" y="40" width="120" height="150" rx="4"/>
    <path class="workshop-f-bars" d="M100 40V190M40 90H160M40 140H160"/>
    <polygon class="workshop-f-beam" points="40,40 160,40 330,620 120,620"/>
    <g class="workshop-f-wheel">
      <ellipse cx="${AX}" cy="${BASE + 175}" rx="170" ry="26" class="workshop-f-fly"/>
      <g class="workshop-f-spokes"></g>
      <rect x="${AX - 6}" y="${BASE + 20}" width="12" height="150" class="workshop-f-shaft"/>
      <ellipse cx="${AX}" cy="${BASE + 16}" rx="182" ry="40" class="workshop-f-pan"/>
      <ellipse cx="${AX}" cy="${BASE + 4}" rx="${0.2 * S}" ry="22" class="workshop-f-head"/>
    </g>
    <g class="workshop-f-kiln" opacity="0">
      <path d="M60 600V430Q60 250 195 250Q330 250 330 430V600Z" class="workshop-f-mud"/>
      <path d="M120 600V500A75 75 0 0 1 270 500V600Z" class="workshop-f-mouth"/>
      <ellipse cx="195" cy="545" rx="95" ry="70" fill="url(#workshop-g-fire)" class="workshop-f-fire" opacity="0"/>
    </g>
    <g class="workshop-f-glaze" opacity="0">
      <path d="M95 470H295L280 600H110Z" class="workshop-f-basin"/>
      <ellipse cx="195" cy="470" rx="100" ry="20" class="workshop-f-liquid"/>
      ${C.GLAZES.map((gz, i) => `<circle cx="${60 + i * 45}" cy="650" r="16" fill="${gz.css}" class="workshop-f-jar"/>`).join('')}
    </g>
    <g class="workshop-f-shelf" opacity="0">
      ${SHELF_Y.map(y => `<rect x="20" y="${y}" width="350" height="12" rx="2" class="workshop-f-plank"/>`).join('')}
      <g class="workshop-f-pots"></g>
    </g>
    <g class="workshop-f-pot">
      <path class="workshop-f-body" fill="url(#workshop-g-body)"/>
      <rect class="workshop-f-foot" x="-1" width="2" clip-path="url(#workshop-c-pot)"/>
      <rect class="workshop-f-rings" x="-1" y="-1" width="2" height="1" fill="url(#workshop-p-rings)" clip-path="url(#workshop-c-pot)"/>
      <ellipse class="workshop-f-hole" fill="url(#workshop-g-hole)"/>
    </g>
    <path class="workshop-f-panfront" d="M${AX - 182} ${BASE + 16}A182 40 0 0 0 ${AX + 182} ${BASE + 16}L${AX + 176} ${BASE + 44}A176 36 0 0 1 ${AX - 176} ${BASE + 44}Z"/>
  </svg>`;
  host.append(wrap);
  const svg = wrap.querySelector('svg');
  const q = s => svg.querySelector(s);
  const potG = q('.workshop-f-pot'), body = q('.workshop-f-body'), clipP = q('#workshop-c-pot path'), hole = q('.workshop-f-hole'), foot = q('.workshop-f-foot');
  const stops = [...q('#workshop-g-body').children], spokes = q('.workshop-f-spokes');
  const groups = { wheel: [q('.workshop-f-wheel'), q('.workshop-f-panfront')], kiln: [q('.workshop-f-kiln')], glaze: [q('.workshop-f-glaze')], shelf: [q('.workshop-f-shelf')] };
  const fireEl = q('.workshop-f-fire'), liquid = q('.workshop-f-liquid'), potsG = q('.workshop-f-pots');

  let model = null, spinOn = true, spinV = 1, spin = 0, clock = 0, view = 'wheel', raf = 0, last = 0;
  const pose = { x: AX, y: BASE, k: S, flip: 1 };
  const frames = new Set(), tweens = new Set();
  let color = C.WET, footColor = null, footY = -1;
  const setColor = hex => { color = hex; const ks = [-0.35, 0.25, 0, -0.55]; stops.forEach((s, i) => { s.setAttribute('offset', [0, 0.32, 0.62, 1][i]); s.setAttribute('stop-color', shade(hex, ks[i])); }); };
  setColor(C.WET);
  const applyPose = () => potG.setAttribute('transform', `translate(${pose.x} ${pose.y}) scale(${pose.k} ${pose.k * pose.flip})`);
  applyPose();

  function draw() {
    if (!model) { potG.style.display = 'none'; return; }
    potG.style.display = '';
    const s = silhouette(model, spin, clock);
    body.setAttribute('d', s.d); clipP.setAttribute('d', s.d);
    if (s.hole) { hole.style.display = ''; for (const k of ['cx', 'cy', 'rx', 'ry']) hole.setAttribute(k, s.hole[k].toFixed(4)); } else hole.style.display = 'none';
    if (footColor && footY > 0) { foot.style.display = ''; foot.setAttribute('y', (-footY).toFixed(4)); foot.setAttribute('height', footY.toFixed(4)); foot.setAttribute('fill', footColor); } else foot.style.display = 'none';
  }

  const loop = now => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now; clock += dt;
    for (const tw of tweens) { const k = Math.min(1, (now - tw.t0) / tw.dur); tw.fn(tw.ease(k)); if (k >= 1) { tweens.delete(tw); tw.res(); } }
    spinV += ((spinOn ? 1 : 0) - spinV) * Math.min(1, dt * 1.6); spin += spinV * dt * 2.6;
    let sp = '';
    for (let i = 0; i < 6; i++) { const a = spin + i * Math.PI / 3, x = Math.cos(a) * 160; sp += `<line x1="${AX}" y1="${BASE + 175}" x2="${(AX + x).toFixed(1)}" y2="${(BASE + 175 + Math.sin(a) * 24).toFixed(1)}"/>`; }
    spokes.innerHTML = sp;
    frames.forEach(fn => fn(dt, clock));
    if (model && (model.dirty || model.wobble > 0.002 || model.center < 1)) { model.dirty = false; draw(); }
  };
  raf = requestAnimationFrame(loop);

  const easeIO = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const tween = (dur, fn, ease = easeIO) => new Promise(res => tweens.add({ t0: performance.now(), dur: (reduced ? Math.min(dur, 0.12) : dur) * 1000, fn, ease, res }));
  const show = name => { view = name; for (const [k, els] of Object.entries(groups)) els.forEach(e => { e.style.transition = reduced ? 'none' : 'opacity .6s'; e.setAttribute('opacity', k === name ? '1' : '0'); }); };
  const moveTo = (x, y, k, dur, flip = pose.flip) => { const a = { ...pose }; return tween(dur, t => { pose.x = a.x + (x - a.x) * t; pose.y = a.y + (y - a.y) * t; pose.k = a.k + (k - a.k) * t; pose.flip = a.flip + (flip - a.flip) * t; applyPose(); }); };
  const potH = () => (model ? C.topY(model) : 0.3), potW = () => (model ? C.maxR(model) * 2 : 0.3);

  // shelf
  let shelfList = [], focused = -1;
  const slotXY = i => [SHELF_X[i % SHELF_X.length], SHELF_Y[Math.floor(i / SHELF_X.length)]];
  const shelfK = m => Math.min(S * 0.4, 95 / C.topY(m), 44 / C.maxR(m));
  function drawShelf() {
    potsG.innerHTML = shelfList.map(({ slot, pot }) => {
      const m = C.still(pot); if (!m) return '';
      const gz = C.glazeById(pot.g), s = silhouette(m), [x, y] = slotXY(slot), k = slot === focused ? Math.min(S * 0.9, 300 / C.topY(m), 150 / C.maxR(m)) : shelfK(m);
      const tx = slot === focused ? AX : x, ty = slot === focused ? 440 : y;
      return `<g transform="translate(${tx} ${ty}) scale(${k.toFixed(1)})" class="${slot === focused ? 'workshop-f-focus' : ''}"><path d="${s.d}" fill="${gz.css}" stroke="rgba(40,20,10,.35)" stroke-width="${(1.2 / k).toFixed(4)}"/></g>`;
    }).join('');
    q('.workshop-f-shelf').classList.toggle('workshop-f-dim', focused >= 0);
  }

  const api = {
    kind: 'flat',
    input: svg,
    onFrame: fn => (frames.add(fn), () => frames.delete(fn)),
    probe(x, y) {
      const ctm = svg.getScreenCTM(); if (!ctm) return { s: 0.5, dx: 0, ppu: S };
      const sx = (x - ctm.e) / ctm.a, sy = (y - ctm.f) / ctm.d;
      const H = potH() * S;
      return { s: Math.min(1, Math.max(0, (BASE - sy) / Math.max(20, H))), dx: (sx - AX) * ctm.a, ppu: S * ctm.a };
    },
    anchor() { const ctm = svg.getScreenCTM(); return { x: AX * ctm.a + ctm.e, bottom: BASE * ctm.d + ctm.f, top: (BASE - potH() * S) * ctm.d + ctm.f }; },
    setModel(m) { model = m; if (m) m.dirty = true; draw(); },
    resetSurface() { setColor(C.WET); footColor = null; footY = -1; Object.assign(pose, { x: AX, y: BASE, k: S, flip: 1 }); applyPose(); show('wheel'); },
    render() {},
    contact() {},
    spin(on) { spinOn = on; },
    get spinning() { return spinV; },
    async plop() { const k = pose.k; await tween(0.6, t => { pose.k = k * Math.max(0.01, 1 - (1 - t) * (1 - t) + Math.sin(t * Math.PI) * 0.1); applyPose(); }, t => t); pose.k = k; applyPose(); },
    view: () => view,
    async go(name) { if (name === 'wheel') { show('wheel'); potG.style.visibility = ''; } else if (name === 'shelf') { show('shelf'); potG.style.visibility = 'hidden'; } },
    async intro() { show('wheel'); },
    async fire(sound) {
      spinOn = false;
      await moveTo(AX, 580, Math.min(S * 0.75, 150 / potH(), 140 / potW()), 1.0);
      show('kiln');
      await moveTo(AX, 590, pose.k, 0.5);
      sound?.kiln(1);
      const a = color;
      await tween(3, t => { fireEl.setAttribute('opacity', (Math.sin(t * Math.PI) * (0.8 + Math.random() * 0.2)).toFixed(2)); setColor(mix(a, C.BISQUE.hex, t)); });
      sound?.kiln(0);
    },
    async toGlaze() { show('glaze'); await moveTo(AX, 380, Math.min(S * 0.65, 120 / potH(), 150 / potW()), 1.0); },
    async dip(glaze, sound) {
      liquid.setAttribute('fill', glaze.css);
      const h = potH() * pose.k;
      await moveTo(AX, 380 - h, pose.k, 0.5, -1);
      await moveTo(AX, 470 + h * 0.85 - h, pose.k, 0.6, -1);
      sound?.bloop();
      setColor(glaze.hex); footColor = C.BISQUE.hex; footY = model.H * 0.13; model.dirty = true;
      await moveTo(AX, 380 - h, pose.k, 0.6, -1);
      await moveTo(AX, 380, pose.k, 0.5, 1);
    },
    async place(slot) {
      show('shelf');
      const [x, y] = slotXY(slot);
      await moveTo(x, y, shelfK(model), 1.2);
      potG.style.visibility = 'hidden';
    },
    setShelf(list) { shelfList = list; drawShelf(); },
    focus(i) { focused = i; drawShelf(); },
    unfocus() { focused = -1; drawShelf(); },
    pick(x, y) {
      const ctm = svg.getScreenCTM(); if (!ctm) return -1;
      const sx = (x - ctm.e) / ctm.a, sy = (y - ctm.f) / ctm.d;
      let best = -1, bd = 70;
      for (const { slot } of shelfList) { const [px, py] = slotXY(slot); const d = Math.hypot(px - sx, py - 45 - sy); if (d < bd) { bd = d; best = slot; } }
      return best;
    },
    slots: FLAT_SLOTS,
    dispose() { cancelAnimationFrame(raf); tweens.clear(); frames.clear(); wrap.remove(); },
  };
  return api;
}

function mix(a, b, t) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
