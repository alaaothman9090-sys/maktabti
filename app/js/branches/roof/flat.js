// السطوح without WebGL: the same roof as a printed SVG panorama. The skyline is a 360° strip laid out by
// azimuth (the minaret sits where it sits in 3D), the real moon is placed by azimuth and altitude, pigeons
// circle the coop and the kite flies on the same little model. Same API as the 3D view (scene.js).
import { moonSVG } from './moonart.js';
import { KITE_AZ, visAlt } from './scene-math.js';

const W = 390, HZ = 512, PX = W / 100, LIFT = -100;   // the roof is drawn for y≈700 and lifted        // 100° across the screen
const STRIP = 360 * PX;
const ang = d => ((d % 360) + 540) % 360 - 180;
const NS = 'http://www.w3.org/2000/svg';

const TONES = {
  day: { far: '#d8c4a6', far2: '#cdb08e', near: '#c09a78', nearTop: '#d2ae88', wall: '#e2c6a0', cap: '#efe2c4', floor: '#cdb894', ink: '#4b321f', win: 'none', bird: '#eef0f2', string: '#3a2a1c', stars: 0 },
  maghrib: { far: '#b48a8e', far2: '#9b7381', near: '#7d5a6a', nearTop: '#8f6a78', wall: '#cf9f86', cap: '#e8c6a6', floor: '#b48f7c', ink: '#3b2630', win: '#ffd98f', bird: '#f5e6dc', string: '#3a2a1c', stars: 0.25 },
  night: { far: '#3d3358', far2: '#342b4c', near: '#262038', nearTop: '#2f2846', wall: '#4b4262', cap: '#5d5476', floor: '#3a3350', ink: '#1a1426', win: '#ffd98f', bird: '#c9c6da', string: '#d9ccb0', stars: 0.9 },
};

export function buildFlat(ctx, host, { tod }) {
  const rnd = ctx.util.seeded('roof-flat-v1');
  const T = TONES[tod] || TONES.maghrib, P = ctx.kit.SKIES[tod] || ctx.kit.SKIES.maghrib;
  const reduced = ctx.reduced;
  const wrap = document.createElement('div');
  wrap.className = 'roof-flat';
  wrap.style.background = `linear-gradient(180deg, ${P.sky[0]} 0%, ${P.sky[1]} 60%, ${P.sky[2]} 100%)`;

  // ---------- the skyline strip (drawn once, twice side by side) ----------
  let strip = '';
  const at = az => ((az % 360) + 360) % 360 * PX;
  for (let x = 0; x < STRIP;) {
    const w = 26 + rnd() * 40, top = HZ - 30 - rnd() * 55;
    strip += `<rect x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${(w + 1).toFixed(1)}" height="${(HZ + 140 - top).toFixed(1)}" fill="${rnd() < 0.5 ? T.far : T.far2}"/>`;
    if (rnd() < 0.3) strip += `<rect x="${(x + w * 0.3).toFixed(1)}" y="${(top - 9).toFixed(1)}" width="9" height="9" rx="2" fill="${T.far2}"/>`;
    if (rnd() < 0.25) strip += `<path d="M${(x + w * 0.7).toFixed(1)} ${top}v-14m-6 4h12m-10 4h8" stroke="${T.far2}" stroke-width="1.2" fill="none"/>`;
    x += w;
  }
  const minaret = (x, s, c) => `<g fill="${c}" transform="translate(${x.toFixed(1)} ${HZ - 30}) scale(${s})">
    <rect x="-9" y="-70" width="18" height="100"/><path d="M-7 -70 L-6 -128 L6 -128 L7 -70Z"/><rect x="-11" y="-134" width="22" height="6"/>
    <path d="M-5 -134 L-4.5 -168 L4.5 -168 L5 -134Z"/><rect x="-8.5" y="-172" width="17" height="4"/><rect x="-4" y="-186" width="8" height="14"/>
    <ellipse cx="0" cy="-192" rx="5.2" ry="7.5"/><rect x="-0.6" y="-206" width="1.2" height="9"/>
    <path d="M3.5 -213a4.5 4.5 0 1 1 -7 0a3.4 3.4 0 1 0 7 0z" fill="${T.cap}" opacity=".85"/></g>`;
  strip += minaret(at(172), 1, T.far2) + minaret(at(236), 0.7, T.far) + minaret(at(38), 0.65, T.far);
  strip += `<path d="M${at(196) - 46} ${HZ - 26}a46 42 0 0 1 92 0z" fill="${T.far2}"/><rect x="${at(196) - 50}" y="${HZ - 28}" width="100" height="60" fill="${T.far2}"/>`;
  let near = '';
  for (let x = 0; x < STRIP;) {
    const w = 44 + rnd() * 60, top = HZ + 6 + rnd() * 40;
    near += `<rect x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${(w + 1).toFixed(1)}" height="${(240).toFixed(1)}" fill="${T.near}"/><rect x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${(w + 1).toFixed(1)}" height="5" fill="${T.nearTop}"/>`;
    if (T.win !== 'none') for (let k = 0; k < 3; k++) if (rnd() < 0.55) near += `<rect x="${(x + 8 + rnd() * (w - 20)).toFixed(1)}" y="${(top + 16 + k * 24).toFixed(1)}" width="6" height="9" fill="${T.win}" opacity="${(0.55 + rnd() * 0.4).toFixed(2)}"/>`;
    if (rnd() < 0.35) near += `<rect x="${(x + w * 0.6).toFixed(1)}" y="${(top - 13).toFixed(1)}" width="14" height="13" rx="3" fill="${T.near}"/>`;
    x += w;
  }

  // ---------- our roof (fixed foreground) ----------
  const slats = Array.from({ length: 11 }, (_, i) => `<rect x="${22 + i * 10.5}" y="498" width="5.5" height="84" fill="#4f8a80"/>`).join('');
  const cloths = [['#f1e4c6', 40, 52], ['#d48b77', 30, 40], ['#8fb3c4', 46, 62], ['#d8a23b', 28, 34], ['#f7f1e3', 36, 70], ['#9cc7bd', 30, 38]];
  let laundry = '<path d="M150 470 Q270 498 390 478" stroke="#3b3431" stroke-width="1.4" fill="none"/>';
  cloths.forEach(([c, w, hh], i) => { const x = 165 + i * 37, y = 474 + Math.sin((i + 0.5) / 6 * Math.PI) * 13; laundry += `<g class="roof-f-cloth" data-i="${i}" transform="translate(${x} ${y.toFixed(1)})"><rect x="${-w / 2}" y="0" width="${w}" height="${hh}" rx="2" fill="${c}"/><rect x="${-w / 2}" y="0" width="${w}" height="4" fill="#000" opacity=".08"/></g>`; });
  const pots = [270, 300, 330, 358].map((x, i) => `<path d="M${x - 11} 690 l3 -24 h16 l3 24z" fill="${i % 2 ? '#c98a5a' : '#b45a3c'}"/><circle cx="${x}" cy="660" r="13" fill="${i % 2 ? '#8fa94c' : '#6c8a3c'}"/>${i % 2 ? '' : `<circle cx="${x - 5}" cy="653" r="3.5" fill="#c94f4f"/><circle cx="${x + 6}" cy="657" r="3" fill="#c94f4f"/>`}`).join('');
  const roof = `
    <g class="roof-f-tank"><rect x="306" y="596" width="4" height="70" fill="${T.ink}"/><rect x="350" y="596" width="4" height="70" fill="${T.ink}"/>
      <rect x="298" y="540" width="64" height="58" rx="6" fill="#a3aaa8"/><rect x="298" y="552" width="64" height="4" fill="#3b3431" opacity=".5"/><rect x="298" y="584" width="64" height="4" fill="#3b3431" opacity=".5"/><path d="M314 540 q16 -10 32 0z" fill="#a3aaa8"/></g>
    <g class="roof-f-coop">
      <rect x="146" y="300" width="4" height="400" fill="${T.ink}"/>
      <path class="roof-f-flag" d="M150 304 q20 -6 34 2 q-14 8 -34 16z" fill="#a94f36"/>
      <rect x="26" y="582" width="7" height="118" fill="${T.ink}"/><rect x="124" y="582" width="7" height="118" fill="${T.ink}"/>
      <rect x="14" y="494" width="128" height="90" fill="#21170f"/>${slats}
      <rect x="14" y="494" width="128" height="8" fill="#3d7068"/><rect x="14" y="536" width="128" height="6" fill="#3d7068"/><rect x="14" y="580" width="128" height="6" fill="#3d7068"/>
      <path d="M4 496 L152 486 L152 478 L4 488Z" fill="#4b321f"/><rect x="6" y="584" width="146" height="7" fill="#7a5234"/><rect x="0" y="598" width="160" height="5" fill="#7a5234"/>
    </g>
    <g class="roof-f-laundry">${laundry}</g>
    <rect x="-700" y="700" width="1790" height="80" fill="${T.wall}"/><rect x="-700" y="692" width="1790" height="12" fill="${T.cap}"/>
    <path d="M60 720 l8 14 l-4 10 M250 712 l-6 18" stroke="#000" stroke-opacity=".15" fill="none"/>
    ${pots}
    <rect x="-700" y="780" width="1790" height="400" fill="${T.floor}"/>`;

  // stars
  let stars = '';
  for (let i = 0; i < 90; i++) stars += `<circle cx="${(rnd() * 1200 - 405).toFixed(1)}" cy="${(rnd() * 470 + 10).toFixed(1)}" r="${(0.5 + rnd() * (i % 9 ? 0.8 : 1.6)).toFixed(2)}"/>`;

  wrap.innerHTML = `<svg class="roof-flat-svg" viewBox="0 0 ${W} 844" preserveAspectRatio="xMidYMax meet" role="img" aria-label="السطوح والسما">
    <defs>
      <radialGradient id="roof-f-glow"><stop offset="0" stop-color="#fff6dc" stop-opacity=".9"/><stop offset=".25" stop-color="#ffd9a0" stop-opacity=".45"/><stop offset="1" stop-color="#ffb070" stop-opacity="0"/></radialGradient>
      <radialGradient id="roof-f-halo"><stop offset="0" stop-color="#e8e8ff" stop-opacity=".45"/><stop offset="1" stop-color="#e8e8ff" stop-opacity="0"/></radialGradient>
    </defs>
    <g class="roof-f-stars" fill="#fff4de" opacity="${T.stars}">${stars}</g>
    <circle class="roof-f-sun" r="70" fill="url(#roof-f-glow)" visibility="hidden"/>
    <g class="roof-f-moon" visibility="hidden"><circle r="44" fill="url(#roof-f-halo)"/><g class="roof-f-moon-art"></g></g>
    <circle class="roof-f-venus" r="2.6" fill="#fffbe8" visibility="hidden"/>
    <g class="roof-f-far"><g>${strip}</g><g transform="translate(${STRIP} 0)">${strip}</g></g>
    <g class="roof-f-kite" visibility="hidden">
      <path class="roof-f-string" fill="none" stroke="${T.string}" stroke-width="1.2" opacity=".85"/>
      <path class="roof-f-tail" fill="none" stroke="${T.string}" stroke-width="1.1"/>
      <g class="roof-f-bows">${['#a94f36', '#d8a23b', '#4f8f88', '#f1e4c6', '#d48b77'].map(c => `<path d="M0 0 L-6 -4 L-6 4Z M0 0 L6 -4 L6 4Z" fill="${c}"/>`).join('')}</g>
      <g class="roof-f-kitebody"><path d="M0 -30 L20 -6 L0 0Z" fill="#a94f36"/><path d="M0 -30 L-20 -6 L0 0Z" fill="#d8a23b"/><path d="M-20 -6 L0 34 L0 0Z" fill="#4f8f88"/><path d="M20 -6 L0 34 L0 0Z" fill="#f1e4c6"/>
        <path d="M0 -30 L20 -6 L0 34 L-20 -6Z M0 -30 V34 M-20 -6 H20" fill="none" stroke="#4b321f" stroke-width="1.2"/><circle cx="0" cy="-6" r="5" fill="#f3e7cd"/><circle cx="0" cy="-6" r="2.6" fill="#d8a23b"/></g>
    </g>
    <g class="roof-f-near"><g>${near}</g><g transform="translate(${STRIP} 0)">${near}</g></g>
    <g class="roof-f-birds" fill="${T.bird}"></g>
    <g class="roof-f-roof" transform="translate(0 ${LIFT})">${roof}</g>
  </svg>`;
  host.prepend(wrap);
  const $ = s => wrap.querySelector(s);
  const svg = $('svg'), far = $('.roof-f-far'), nearG = $('.roof-f-near'), moonG = $('.roof-f-moon'), moonArt = $('.roof-f-moon-art');
  const sunEl = $('.roof-f-sun'), venusEl = $('.roof-f-venus'), kiteG = $('.roof-f-kite'), kiteBody = $('.roof-f-kitebody');
  const stringEl = $('.roof-f-string'), tailEl = $('.roof-f-tail'), bowEls = [...wrap.querySelectorAll('.roof-f-bows path')], flagEl = $('.roof-f-flag');
  const clothEls = [...wrap.querySelectorAll('.roof-f-cloth')], birdsG = $('.roof-f-birds');

  // pigeons: a few circle over the coop, the rest sit on its roof
  const NB = 7, birds = [];
  for (let i = 0; i < NB; i++) {
    const g = document.createElementNS(NS, 'path');
    birdsG.append(g);
    birds.push({ g, sit: reduced || i < 3, ph: rnd() * 6.3, r: 40 + rnd() * 40, y: 250 + rnd() * 60, sp: 0.5 + rnd() * 0.2, perch: 30 + i * 18 });
  }
  const wingUp = 'M-9 -1 Q-4 -9 0 -1 Q4 -9 9 -1 Q4 -3 0 2 Q-4 -3 -9 -1Z', wingDown = 'M-9 3 Q-4 -2 0 -1 Q4 -2 9 3 Q4 1 0 2 Q-4 1 -9 3Z', sitting = 'M-6 0 Q-6 -7 1 -7 Q5 -10 7 -6 Q8 -1 4 1 Z';

  // ---------- state ----------
  let mode = 'roof', viewAz = 200, viewT = 200, sky = null, kitePose = null, slept = false, raf = 0, last = performance.now(), t = 0;
  const frames = new Set();
  function placeSky() {
    if (!sky) return;
    const pos = (az, alt) => [W / 2 + ang(az - viewAz) * PX, HZ - 40 - visAlt(alt) * 7.4];
    const m = sky.moon, mUp = m.alt > -0.5;
    moonG.setAttribute('visibility', mUp ? 'visible' : 'hidden');
    if (mUp) { const [x, y] = pos(m.az, Math.max(m.alt, 1)); moonG.setAttribute('transform', `translate(${x.toFixed(1)} ${Math.max(40, y).toFixed(1)})`); }
    const s = sky.sun, sUp = s.alt > -6 && tod !== 'night';
    sunEl.setAttribute('visibility', sUp ? 'visible' : 'hidden');
    if (sUp) { const [x, y] = pos(s.az, Math.max(s.alt, -1)); sunEl.setAttribute('cx', x.toFixed(1)); sunEl.setAttribute('cy', y.toFixed(1)); }
    const v = sky.venus, vUp = v && v.alt > 1 && s.alt < -3;
    venusEl.setAttribute('visibility', vUp ? 'visible' : 'hidden');
    if (vUp) { const [x, y] = pos(v.az, v.alt); venusEl.setAttribute('cx', x.toFixed(1)); venusEl.setAttribute('cy', y.toFixed(1)); }
    const off = ((W / 2 - at(viewAz)) % STRIP + STRIP) % STRIP - STRIP;
    far.setAttribute('transform', `translate(${off.toFixed(1)} 0)`);
    nearG.setAttribute('transform', `translate(${(off * 1).toFixed(1)} 0)`);
  }

  function tick(now) {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    if (slept) return;
    frames.forEach(fn => fn(dt, t));
    if (Math.abs(ang(viewT - viewAz)) > 0.05) { viewAz += ang(viewT - viewAz) * (reduced ? 1 : Math.min(1, dt * 4)); placeSky(); }
    // laundry and flag
    if (!reduced) {
      clothEls.forEach((c, i) => { const base = c.getAttribute('transform').replace(/ rotate\(.*$/, ''); c.setAttribute('transform', `${base} rotate(${(Math.sin(t * 1.4 + i) * 5).toFixed(2)})`); });
      flagEl.setAttribute('transform', `translate(150 304) scale(1 ${(1 + Math.sin(t * 3) * 0.12).toFixed(3)}) translate(-150 -304)`);
    }
    // pigeons
    birds.forEach((b, i) => {
      if (b.sit) { b.g.setAttribute('d', sitting); b.g.setAttribute('transform', `translate(${b.perch} ${480 + LIFT - (i % 2) * 0.5})`); return; }
      const a = t * b.sp + b.ph, x = 90 + Math.cos(a) * b.r * 1.6, y = b.y + Math.sin(a) * b.r * 0.5;
      b.g.setAttribute('d', Math.sin(t * 14 + b.ph) > 0 ? wingUp : wingDown);
      b.g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(0.8 + Math.sin(a) * 0.2).toFixed(2)})`);
    });
    // the kite
    const kv = mode === 'kite' && kitePose && kitePose.visible;
    kiteG.setAttribute('visibility', kv ? 'visible' : 'hidden');
    if (kv) {
      const p = kitePose, s = 1 - Math.max(0, p.alt) * 0.35, x = W / 2 + p.x * 150, y = HZ - 30 - p.alt * 370;
      kiteBody.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(-p.roll * 57.3).toFixed(1)}) scale(${s.toFixed(3)})`);
      const hx = W / 2 + 40, hy = 844, sag = (0.12 - p.energy * 0.08 + p.wobble * 0.05) * Math.hypot(x - hx, y - hy);
      stringEl.setAttribute('d', `M${hx} ${hy} Q${((hx + x) / 2).toFixed(1)} ${((hy + y) / 2 + sag).toFixed(1)} ${x.toFixed(1)} ${(y - 2 * s).toFixed(1)}`);
      const bx = x - Math.sin(p.roll) * 34 * s, by = y + Math.cos(p.roll) * 34 * s, wv = reduced ? 0.4 : 1;
      let d = `M${bx.toFixed(1)} ${by.toFixed(1)}`; const pts = [];
      for (let i = 1; i <= 12; i++) { const px = bx + Math.sin(p.t * 3.2 * wv - i * 0.55) * i * 1.6 * (1 + p.wobble * 2) * s, py = by + i * 9 * s; pts.push([px, py]); d += ` L${px.toFixed(1)} ${py.toFixed(1)}`; }
      tailEl.setAttribute('d', d);
      bowEls.forEach((el, j) => { const [px, py] = pts[1 + j * 2]; el.setAttribute('transform', `translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${(Math.sin(p.t * 4 * wv + j) * 25).toFixed(1)}) scale(${s.toFixed(2)})`); });
    }
  }
  raf = requestAnimationFrame(tick);

  return {
    input: wrap,
    onFrame: fn => { frames.add(fn); return () => frames.delete(fn); },
    setSky(S) {
      sky = S;
      moonArt.innerHTML = moonSVG({ fraction: S.phase.fraction, limbUp: S.limbUp, north: -S.moon.q }, 44, 'roof-fm').replace('<svg ', '<svg x="-22" y="-22" ');
      placeSky();
    },
    mode(m, { az, instant } = {}) {
      mode = m; wrap.dataset.mode = m;
      if (m === 'kite') viewT = KITE_AZ; else if (az != null) viewT = az;
      if (instant || reduced) { viewAz = viewT; placeSky(); }
    },
    intro(az) { viewAz = viewT = az; placeSky(); },
    drag(dx) { if (mode === 'roof') viewT -= dx * 0.25; },
    heading: () => viewAz,
    tap() { birds.forEach(b => (b.sit = reduced ? b.sit : false)); return false; },
    kite(pose) { kitePose = pose; },
    sleep(on) { slept = on; svg.style.visibility = on ? 'hidden' : ''; },
    stats: () => ({ calls: 0, triangles: 0 }),
    dispose() { cancelAnimationFrame(raf); frames.clear(); },
  };
}
