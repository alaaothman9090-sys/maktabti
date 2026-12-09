// الجنينة without WebGL: the same courtyard as a painted SVG (lime wall, blue-green gate, morning glory, jasmine,
// a زير, glazed tiles, three pots on the bench). Same view API as scene.js, so the rules and the watering are shared.
import { POT_X as X3 } from './scene-const.js';

const VW = 390, VH = 844, BENCH_Y = 552, U = 200; // 1 metre of the 3D garden = 200 px here
const PX = X3.map(x => 195 + x * 160);
const POTH = [64, 62, 72], POTR = [40, 40, 46];
const S = [1, 0.84, 0.89, 0.93, 0.96, 0.985, 1];

const LEAF = {
  j: 'M0 0C6 -4 6.5 -13 0 -19C-6.5 -13 -6 -4 0 0Z',
  b: 'M0 0C10 -3 10 -16 0 -20C-10 -16 -10 -3 0 0Z',
  m: 'M0 0C5 -8 4.5 -24 0 -32C-4.5 -24 -5 -8 0 0Z',
  h: 'M0 0C9 -5 13 -15 6 -19C3 -20 1 -18 0 -16C-1 -18 -3 -20 -6 -19C-13 -15 -9 -5 0 0Z',
  p: 'M0 0C5 -3 5 -10 0 -12C-5 -10 -5 -3 0 0Z',
};

export function buildFlat(ctx, host, { tod }) {
  const { util } = ctx;
  const reduced = ctx.reduced, gsap = window.gsap;
  const rnd = util.seeded('garden-flat-v1');
  const r = (a, b) => a + (b - a) * rnd();
  const wrap = document.createElement('div');
  wrap.className = 'garden-flat';
  wrap.dataset.tod = tod;
  const use = (id, x, y, a, s, cls) => `<use href="#garden-${id}" class="${cls}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(1)})${s !== 1 ? ` scale(${s.toFixed(2)})` : ''}"/>`;

  // wall plants
  let wallPlants = '';
  for (let k = 0; k < 46; k++) { const y = r(330, 600), x = r(-6, 64) + (y < 420 ? (y - 330) * -0.15 : 0); wallPlants += use('lf-j', x, y, r(-180, 180), r(0.9, 1.3), ['garden-f-leaf-a', 'garden-f-leaf-d', 'garden-f-leaf-b'][k % 3]); }
  for (let k = 0; k < 16; k++) wallPlants += use('fl', r(0, 62), r(340, 590), r(0, 70), r(0.8, 1.05), 'garden-f-flower');
  let glory = `<path class="garden-f-vine" d="M262 600C266 520 262 440 250 395C240 350 215 322 195 322C160 322 140 345 128 330C110 300 70 230 0 214"/>`;
  for (let k = 0; k < 30; k++) { const t = k / 30, pt = gloryAt(t); glory += use('lf-h', pt[0] + r(-7, 7), pt[1] + r(-6, 6), r(140, 220), r(0.8, 1.1), k % 2 ? 'garden-f-leaf-b' : 'garden-f-leaf-a'); }
  if (tod !== 'night') for (let k = 2; k < 30; k += 4) { const pt = gloryAt(k / 30); glory += `<g transform="translate(${(pt[0] + r(-4, 4)).toFixed(1)} ${(pt[1] - 6).toFixed(1)})"><circle r="8" class="garden-f-mg"/><circle r="2.6" class="garden-f-flower"/></g>`; }
  const tiles = `<pattern id="garden-tile" width="44" height="44" patternUnits="userSpaceOnUse" patternTransform="translate(195 600) scale(1 .52)">
      <rect width="44" height="44" class="garden-f-tile"/>${[[0, 0], [44, 0], [0, 44], [44, 44]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="13.5" class="garden-f-t1"/><circle cx="${x}" cy="${y}" r="9" class="garden-f-tile"/><circle cx="${x}" cy="${y}" r="5.5" class="garden-f-t2"/>`).join('')}
      ${[0, 1, 2, 3].map(k => `<circle cx="${22 + Math.cos(k * Math.PI / 2) * 5}" cy="${22 + Math.sin(k * Math.PI / 2) * 5}" r="4.6" class="garden-f-t3"/>`).join('')}<circle cx="22" cy="22" r="2" class="garden-f-tile"/>
      <path d="M0 0H44V44" class="garden-f-grout"/></pattern>`;

  wrap.innerHTML = `<svg viewBox="0 0 ${VW} ${VH}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="الجنينة: حيطة جير وباب أخضر وتلات أصص فخار على دكّة">
    <defs>
      ${Object.entries(LEAF).map(([k, d]) => `<path id="garden-lf-${k}" d="${d}"/>`).join('')}
      <g id="garden-fl">${[0, 1, 2, 3, 4].map(k => `<use href="#garden-lf-p" transform="rotate(${k * 72})"/>`).join('')}<circle r="2" class="garden-f-heart"/></g>
      ${tiles}
      <radialGradient id="garden-glow"><stop offset="0" class="garden-f-glow0"/><stop offset="1" class="garden-f-glow1"/></radialGradient>
    </defs>
    <g class="garden-f-sil"><path d="M300 215V92h-6l9-26 9 26h-6v123Z"/><rect x="286" y="118" width="26" height="6"/><path d="M-10 215V160h20a52 52 0 0 1 104 0h20v55Z"/><rect x="140" y="178" width="60" height="40"/><rect x="215" y="186" width="50" height="30"/></g>
    <g class="garden-f-palm"><path d="M52 330C56 270 62 210 58 150" class="garden-f-trunk"/>${[0, 1, 2, 3, 4, 5, 6, 7].map(k => use('lf-m', 58, 150, -150 + k * 40, 2.2, 'garden-f-leaf-b')).join('')}</g>
    <rect x="-40" y="206" width="470" height="396" class="garden-f-wall"/>
    <path d="M-40 520H430V602H-40Z" class="garden-f-dado"/><path d="M-40 520H430" class="garden-f-line"/>
    <ellipse cx="80" cy="300" rx="22" ry="12" class="garden-f-brick"/><ellipse cx="335" cy="420" rx="18" ry="10" class="garden-f-brick"/>
    <rect x="-40" y="196" width="470" height="16" rx="6" class="garden-f-coping"/>
    <g class="garden-f-gatewrap">
      <path d="M125 602V395A70 70 0 0 1 265 395V602Z" class="garden-f-stone"/>
      <path d="M137 602V395A58 58 0 0 1 253 395V602Z" class="garden-f-gate"/>
      <path d="M137 395A58 58 0 0 1 253 395Z" class="garden-f-gate-d"/>
      <path d="M195 395L195 337M195 395L154 354M195 395L236 354M195 395L141 375M195 395L249 375" class="garden-f-bars"/>
      ${[0, 1, 2, 3, 4, 5].map(k => `<rect x="${139 + k * 19.2}" y="397" width="17" height="203" rx="2" class="${k % 2 ? 'garden-f-gate' : 'garden-f-gate-l'}"/>`).join('')}
      ${[430, 505, 575].map(y => `<rect x="137" y="${y}" width="116" height="9" class="garden-f-gate-d"/>`).join('')}
      ${[430, 505, 575].map(y => [0, 1, 2, 3, 4].map(k => `<circle cx="${148 + k * 23.5}" cy="${y + 4.5}" r="2" class="garden-f-iron"/>`).join('')).join('')}
      <circle cx="207" cy="490" r="6" class="garden-f-ring"/>
      <rect x="110" y="598" width="170" height="8" rx="2" class="garden-f-coping"/>
    </g>
    <g class="garden-f-lamp"><circle cx="105" cy="372" r="46" fill="url(#garden-glow)" class="garden-f-halo"/><path d="M105 330v10M93 348h24l-4 34h-16Z" class="garden-f-lampbody"/><rect x="97" y="352" width="16" height="26" class="garden-f-lampglass"/></g>
    ${glory}
    <g class="garden-f-jasmine">${wallPlants}</g>
    <rect x="-40" y="600" width="470" height="260" fill="url(#garden-tile)"/>
    <rect x="-40" y="600" width="470" height="260" class="garden-f-floorshade"/>
    <g class="garden-f-zir"><ellipse cx="350" cy="660" rx="34" ry="7" class="garden-f-shadow"/><path d="M326 658L333 575M374 658L367 575M350 662V578" class="garden-f-stand"/><ellipse cx="350" cy="580" rx="27" ry="6" class="garden-f-standring"/>
      <path d="M350 470C395 470 392 548 366 584C358 595 342 595 334 584C308 548 305 470 350 470Z" class="garden-f-jar"/><path d="M334 584C320 566 314 545 314 528C330 560 370 560 386 528C386 545 380 566 366 584C358 595 342 595 334 584Z" class="garden-f-damp"/>
      <rect x="331" y="462" width="38" height="8" rx="3" class="garden-f-lid"/><rect x="343" y="448" width="12" height="15" rx="2" class="garden-f-tin"/></g>
    <g class="garden-f-bench"><ellipse cx="195" cy="672" rx="175" ry="14" class="garden-f-shadow"/>
      <path d="M38 548H352L362 562H28Z" class="garden-f-bench-t"/><rect x="28" y="562" width="334" height="12" class="garden-f-bench"/>
      ${[44, 336].map(x => `<rect x="${x}" y="574" width="10" height="96" class="garden-f-bench-d"/>`).join('')}${[60, 320].map(x => `<rect x="${x}" y="566" width="8" height="84" class="garden-f-bench-d"/>`).join('')}<rect x="54" y="640" width="282" height="6" class="garden-f-bench-d"/></g>
    <g class="garden-f-pots">${PX.map((x, i) => potSVG(x, i)).join('')}</g>
    <g class="garden-f-can" visibility="hidden"><path d="M-26 -6H26L22 34H-22Z" class="garden-f-brass"/><path d="M-26 -6C-26 -22 26 -22 26 -6Z" class="garden-f-brass-d"/>
      <path d="M-20 22L-58 -34L-52 -38L-12 12Z" class="garden-f-brass"/><path d="M-66 -46L-48 -30L-56 -26L-72 -40Z" class="garden-f-brass-d"/>
      <path d="M-16 -16C-16 -40 16 -40 16 -16" class="garden-f-handle"/><path d="M26 0C44 0 44 26 24 26" class="garden-f-handle"/></g>
    <g class="garden-f-drops">${Array.from({ length: 26 }, () => '<circle r="2.6" cx="-99" cy="-99" class="garden-f-drop"/>').join('')}</g>
    <rect x="-40" y="-40" width="470" height="924" class="garden-f-tint"/>
  </svg>`;
  host.append(wrap);
  const svg = wrap.querySelector('svg');
  const q = s => svg.querySelector(s);
  const potEls = PX.map((x, i) => ({ g: q(`[data-fpot="${i}"]`), plant: q(`[data-fpot="${i}"] .garden-f-plant`), wet: q(`[data-fpot="${i}"] .garden-f-wet`) }));
  const canEl = q('.garden-f-can'), dropEls = [...svg.querySelectorAll('.garden-f-drop')];
  const P = PX.map((x, i) => ({ info: null, wet: 0, wetTo: 0, top: 30, kind: null }));

  function setPot(i, info, { from = null } = {}) {
    const p = P[i], el = potEls[i];
    p.info = info; p.wetTo = info.wet ? 1 : 0;
    if (info.empty) { el.plant.innerHTML = ''; p.top = 6; return; }
    const parts = plant2D(info.kind, util.seeded(`garden-${info.kind}-${i}`), info.resting ? 1 : 0);
    el.plant.innerHTML = parts.map((html, s) => `<g data-s="${s}"${s > info.stage ? ' display="none"' : ''}>${html}</g>`).join('');
    const k = S[info.stage];
    el.plant.setAttribute('transform', `translate(${PX[i]} ${BENCH_Y - POTH[i] + 4}) scale(${k})`);
    try { const b = el.plant.getBBox(); p.top = Math.max(6, -b.y * k); } catch { p.top = 40; }
    if (!gsap || reduced || from == null) return;
    if (info.stage > from) {
      for (let s = from + 1; s <= info.stage; s++) {
        const g = el.plant.querySelector(`[data-s="${s}"]`), o = { k: 0.001 };
        gsap.to(o, { k: 1, duration: 1.5, delay: 0.1, ease: 'back.out(1.8)', onUpdate: () => g.setAttribute('transform', `scale(${o.k})`) });
      }
      const o = { k: S[from] };
      gsap.to(o, { k, duration: 1.3, ease: 'back.out(2.2)', onUpdate: () => el.plant.setAttribute('transform', `translate(${PX[i]} ${BENCH_Y - POTH[i] + 4}) scale(${o.k})`) });
    } else {
      const o = { y: 0.94 };
      gsap.to(o, { y: 1, duration: 1.1, ease: 'elastic.out(1, 0.45)', onUpdate: () => el.plant.setAttribute('transform', `translate(${PX[i]} ${BENCH_Y - POTH[i] + 4}) scale(${k} ${k * o.y})`) });
    }
  }

  // ---------- camera: the viewBox ----------
  const vb = { x: 0, y: 0, w: VW, h: VH };
  const applyVB = () => svg.setAttribute('viewBox', `${vb.x.toFixed(1)} ${vb.y.toFixed(1)} ${vb.w.toFixed(1)} ${vb.h.toFixed(1)}`);
  function focus(i, instant = false) {
    let to = { x: 0, y: 0, w: VW, h: VH };
    if (i >= 0) { const w = 236, h = w * VH / VW; to = { x: PX[i] - w / 2, y: BENCH_Y - h * 0.6, w, h }; }
    gsap?.killTweensOf(vb);
    if (instant || reduced || !gsap) { Object.assign(vb, to); applyVB(); return; }
    gsap.to(vb, { ...to, duration: 1.0, ease: 'power2.inOut', onUpdate: applyVB });
  }
  const toScreen = (x, y) => { const m = svg.getScreenCTM(); if (!m) return [0, 0]; const pt = svg.createSVGPoint(); pt.x = x; pt.y = y; const s = pt.matrixTransform(m); return [s.x, s.y]; };
  const toSvg = (x, y) => { const m = svg.getScreenCTM(); if (!m) return [0, 0]; const pt = svg.createSVGPoint(); pt.x = x; pt.y = y; const s = pt.matrixTransform(m.inverse()); return [s.x, s.y]; };

  // ---------- frame ----------
  const frames = new Set();
  let raf = 0, last = performance.now(), clock = 0, canPot = -1, tilt = 0, flowing = false, canK = 0;
  const drops = dropEls.map(() => ({ x: 0, y: -99, vx: 0, vy: 0, life: 0 }));
  const loop = now => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000); last = now; clock += dt;
    frames.forEach(fn => fn(dt, clock));
    P.forEach((p, i) => { if (Math.abs(p.wet - p.wetTo) > 0.002) { p.wet += (p.wetTo - p.wet) * Math.min(1, dt * (p.wetTo > p.wet ? 2.5 : 0.6)); potEls[i].wet.setAttribute('opacity', (p.wet * 0.7).toFixed(3)); } });
    canK += ((canPot >= 0 ? 1 : 0) - canK) * Math.min(1, dt * 7);
    let tip = null;
    if (canPot >= 0 && canK > 0.02) {
      const side = PX[canPot] > 196 ? -1 : 1, cx = PX[canPot] + side * 66, cy = BENCH_Y - POTH[canPot] - 52 - (1 - canK) * 40, a = -tilt * 52;
      canEl.setAttribute('visibility', 'visible');
      canEl.setAttribute('transform', `translate(${cx.toFixed(1)} ${cy.toFixed(1)}) scale(${(side * canK).toFixed(3)} ${canK.toFixed(3)}) rotate(${a.toFixed(1)})`);
      const th = a * Math.PI / 180, lx = -68, ly = -44;
      tip = [cx + side * (lx * Math.cos(th) - ly * Math.sin(th)), cy + lx * Math.sin(th) + ly * Math.cos(th), side];
    } else canEl.setAttribute('visibility', 'hidden');
    let spawn = flowing && tip ? 2 : 0;
    const floorY = canPot >= 0 ? BENCH_Y - POTH[canPot] + 2 : 0;
    drops.forEach((d, k) => {
      if (d.life > 0) {
        d.vy += 420 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt;
        if (d.y > floorY || d.life <= 0) { d.life = 0; d.y = -99; }
      } else if (spawn > 0) { spawn--; d.life = 1.2; d.x = tip[0] + (Math.random() - 0.5) * 6; d.y = tip[1]; d.vx = -tip[2] * (30 + Math.random() * 40); d.vy = 20 + Math.random() * 30; }
      dropEls[k].setAttribute('cx', d.x.toFixed(1)); dropEls[k].setAttribute('cy', d.y.toFixed(1));
    });
  };
  raf = requestAnimationFrame(loop);
  focus(-1, true);

  return {
    kind: 'flat',
    input: svg,
    onFrame: fn => { frames.add(fn); return () => frames.delete(fn); },
    setPot,
    focus,
    anchor(i) {
      const [x, y] = toScreen(PX[i], 574);
      const [tx, ty] = toScreen(PX[i], BENCH_Y - POTH[i] - P[i].top - 8);
      return { x, y, tx, ty };
    },
    pick(x, y) {
      const [sx, sy] = toSvg(x, y);
      for (let i = 0; i < 3; i++) if (Math.abs(sx - PX[i]) < 58 && sy < 600 && sy > BENCH_Y - POTH[i] - Math.max(60, P[i].top) - 20) return i;
      return -1;
    },
    pour(i, k, on) { canPot = i; tilt = k; flowing = on; },
    wet(i, k) { P[i].wetTo = Math.max(P[i].wetTo, k); },
    celebrate(i) {
      const g = potEls[i].g.querySelector('.garden-f-spark');
      if (!g || reduced) return;
      g.setAttribute('opacity', '1'); g.style.transition = 'none';
      requestAnimationFrame(() => { g.style.transition = 'opacity 1.4s'; g.setAttribute('opacity', '0'); });
    },
    debug: () => P.map((p, i) => ({ kind: p.info?.kind ?? null, stage: p.info?.stage ?? -1, height: +p.top.toFixed(1), parts: potEls[i].plant.querySelectorAll('g[data-s]:not([display]) use, g[data-s]:not([display]) path, g[data-s]:not([display]) ellipse').length, wet: +p.wet.toFixed(2) })),
    dispose() { cancelAnimationFrame(raf); gsap?.killTweensOf(vb); frames.clear(); },
  };
}

function gloryAt(t) {
  // points along the morning glory vine (same curve as the path in the SVG)
  const segs = [[262, 600, 266, 520, 262, 440, 250, 395], [250, 395, 240, 350, 215, 322, 195, 322], [195, 322, 160, 322, 140, 345, 128, 330], [128, 330, 110, 300, 70, 230, 0, 214]];
  const k = Math.min(3, Math.floor(t * 4)), u = t * 4 - k, s = segs[k], m = 1 - u;
  return [m * m * m * s[0] + 3 * m * m * u * s[2] + 3 * m * u * u * s[4] + u * u * u * s[6], m * m * m * s[1] + 3 * m * m * u * s[3] + 3 * m * u * u * s[5] + u * u * u * s[7]];
}

function potSVG(x, i) {
  const h = POTH[i], rr = POTR[i], top = BENCH_Y - h;
  return `<g data-fpot="${i}">
    <ellipse cx="${x}" cy="${BENCH_Y + 2}" rx="${rr + 6}" ry="6" class="garden-f-shadow"/>
    <path d="M${x - rr * 0.62} ${BENCH_Y}L${x - rr * 0.92} ${top + 12}H${x + rr * 0.92}L${x + rr * 0.62} ${BENCH_Y}Z" class="garden-f-pot"/>
    <path d="M${x + rr * 0.2} ${BENCH_Y}L${x + rr * 0.45} ${top + 12}H${x + rr * 0.92}L${x + rr * 0.62} ${BENCH_Y}Z" class="garden-f-potshade"/>
    <rect x="${x - rr * 1.04}" y="${top}" width="${rr * 2.08}" height="13" rx="3" class="garden-f-rim"/>
    <ellipse cx="${x}" cy="${top + 3}" rx="${rr * 0.92}" ry="5.5" class="garden-f-soil"/>
    <ellipse cx="${x}" cy="${top + 3}" rx="${rr * 0.92}" ry="5.5" class="garden-f-wet" opacity="0"/>
    <g class="garden-f-plant"></g>
    <circle class="garden-f-spark" cx="${x}" cy="${top - 40}" r="46" fill="url(#garden-glow)" opacity="0"/>
  </g>`;
}

/** One plant in 2D: an array of 7 stage layers (SVG strings), origin at the soil centre, up is −y. */
function plant2D(kind, rnd, droop) {
  const r = (a, b) => a + (b - a) * rnd();
  const L = Array.from({ length: 7 }, () => '');
  const dr = a => a + droop * (a >= 0 ? 1 : -1) * 24;
  const leaf = (s, id, x, y, a, sc, cls) => { L[s] += `<use href="#garden-lf-${id}" class="${cls}" transform="translate(${x.toFixed(1)} ${(y + droop * Math.abs(x) * 0.12).toFixed(1)}) rotate(${dr(a).toFixed(1)}) scale(${sc.toFixed(2)})"/>`; };
  const stem = (s, d, w, cls = 'garden-f-stem') => { L[s] += `<path d="${d}" class="${cls}" stroke-width="${w}"/>`; };
  L[0] = `<path d="M-14 4L-20 -26" class="garden-f-stick"/>`;
  if (kind === 'basil') {
    stem(1, 'M0 0V-10', 2.2); leaf(1, 'b', 0, -10, 60, 0.7, 'garden-f-leaf-c'); leaf(1, 'b', 0, -10, -60, 0.7, 'garden-f-leaf-c');
    stem(2, 'M0 0V-28', 2.6); for (const [y, a] of [[-18, 55], [-28, 30]]) { leaf(2, 'b', 0, y, a, 0.85, 'garden-f-leaf-c'); leaf(2, 'b', 0, y, -a, 0.85, 'garden-f-leaf-b'); }
    const layer = (s, n, R, cy, sc) => { for (let k = 0; k < n; k++) { const a = -85 + 170 * (k + r(0.2, 0.8)) / n, rad = a * Math.PI / 180; leaf(s, 'b', Math.sin(rad) * R, -cy - Math.cos(rad) * R * 0.85, a * 1.05, sc * r(0.9, 1.1), k % 3 ? 'garden-f-leaf-b' : 'garden-f-leaf-c'); } };
    layer(3, 9, 22, 10, 1.0); layer(3, 5, 10, 24, 0.9);
    layer(4, 11, 32, 12, 1.08); layer(4, 6, 16, 34, 1);
    layer(5, 13, 40, 14, 1.15); layer(5, 7, 22, 44, 1.05);
    layer(6, 7, 26, 56, 1.05);
    for (const x of [-18, 4, 22]) { stem(6, `M${x} -60V-${84 + (x % 5)}`, 2, 'garden-f-stem'); for (let j = 0; j < 4; j++) L[6] += `<ellipse cx="${x}" cy="${-64 - j * 6}" rx="${5 - j}" ry="2.4" class="garden-f-bloom"/>`; }
  } else if (kind === 'mango') {
    stem(1, 'M0 0C2 -12 -1 -24 0 -34', 2.4, 'garden-f-stem-b'); leaf(1, 'm', 0, -34, 62, 0.75, 'garden-f-bronze'); leaf(1, 'm', 0, -34, -58, 0.75, 'garden-f-bronze');
    stem(2, 'M0 -30C-2 -44 1 -54 0 -64', 2.2, 'garden-f-stem-b');
    const whorl = (s, x, y, n, sc, cls, bias = 0) => { for (let k = 0; k < n; k++) leaf(s, 'm', x, y, bias - 120 + 240 * (k + r(0.2, 0.8)) / n, sc * r(0.9, 1.1), typeof cls === 'string' ? cls : cls[k % cls.length]); };
    whorl(2, 0, -64, 5, 0.85, 'garden-f-bronze');
    stem(3, 'M0 4C3 -40 -3 -80 0 -124', 7, 'garden-f-trunk');
    const br = (s, y, dx, dy, n, cls = ['garden-f-leaf-a', 'garden-f-leaf-d']) => { stem(s, `M0 ${y}Q${dx * 0.4} ${y + dy * 0.6} ${dx} ${y + dy}`, 3.2, 'garden-f-trunk'); whorl(s, dx, y + dy, n, 1.05, cls, dx > 0 ? 20 : -20); };
    br(3, -86, 30, -24, 6); br(3, -96, -32, -26, 6); whorl(3, 0, -124, 6, 1, ['garden-f-leaf-a', 'garden-f-leaf-b']);
    br(4, -100, 50, -14, 7); br(4, -112, -50, -16, 7); br(4, -118, 18, -38, 6);
    br(5, -104, 66, 0, 7); br(5, -110, -68, -4, 7); br(5, -124, -26, -44, 6, 'garden-f-bronze'); br(5, -128, 40, -40, 6);
    br(6, -96, 74, 14, 6); br(6, -98, -76, 12, 6);
    for (const [x, y] of [[44, -100], [-46, -106], [70, -80], [-70, -84], [14, -128]]) { L[6] += `<path d="M${x} ${y - 6}V${y + 4}" class="garden-f-stem" stroke-width="1.4"/><ellipse cx="${x}" cy="${y + 12}" rx="7" ry="10" class="garden-f-mango"/><ellipse cx="${x + 2.5}" cy="${y + 15}" rx="4" ry="5.5" class="garden-f-blush"/>`; }
  } else {
    const plan = [null, [2, 22, 26, 0.35, 2], [3, 32, 42, 0.6, 3], [4, 44, 58, 0.85, 3, 'bud'], [4, 50, 66, 1.0, 3, 'fl'], [4, 54, 72, 1.1, 3, 'fl', 4], [4, 60, 80, 0.8, 2, 'fl', 7]];
    let az = r(0, 6);
    for (let s = 1; s <= 6; s++) {
      const [n, l0, l1, spread, pairs, tip, more] = plan[s];
      for (let k = 0; k < n; k++) {
        az += 2.4 + r(0, 0.5);
        const th = Math.sin(az) * spread * r(0.6, 1), len = r(l0, l1);
        const ex = Math.sin(th) * len, ey = -Math.cos(th) * len * 0.95, mx = ex * 0.45, my = ey * 0.55;
        stem(s, `M0 0Q${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`, 1.6);
        const deg = th * 180 / Math.PI;
        for (let j = 0; j < pairs; j++) {
          const u = 0.4 + 0.55 * (j + 1) / (pairs + 0.5), px = 2 * (1 - u) * u * mx + u * u * ex, py = 2 * (1 - u) * u * my + u * u * ey;
          leaf(s, 'j', px, py, deg + 52, r(0.85, 1.05), j % 2 ? 'garden-f-leaf-a' : 'garden-f-leaf-d');
          leaf(s, 'j', px, py, deg - 52, r(0.85, 1.05), 'garden-f-leaf-a');
        }
        if (tip === 'bud') L[s] += `<ellipse cx="${ex.toFixed(1)}" cy="${(ey - 3).toFixed(1)}" rx="2.6" ry="4" class="garden-f-bud"/>`;
        if (tip === 'fl') L[s] += `<use href="#garden-fl" class="garden-f-flower" transform="translate(${ex.toFixed(1)} ${(ey - 2).toFixed(1)}) rotate(${r(0, 72).toFixed(0)}) scale(1.05)"/>`;
      }
      for (let k = 0; k < (more || 0); k++) L[s] += `<use href="#garden-fl" class="garden-f-flower" transform="translate(${r(-40, 40).toFixed(1)} ${r(-62, -18).toFixed(1)}) rotate(${r(0, 72).toFixed(0)}) scale(${r(0.85, 1.05).toFixed(2)})"/>`;
    }
  }
  return L;
}
