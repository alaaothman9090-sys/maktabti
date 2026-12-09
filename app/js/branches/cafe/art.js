// Drawings for «القهوة», as SVG strings. Colours come from tokens.css through style="fill:var(--…)" (SVG
// presentation attributes do not read CSS variables). The camera looks down at about 33°, so things lying on
// the table are drawn from above and squashed to 0.55 in height; upright things (glasses, steam) stand up.
import { ar } from '../../core/util.js';

let uid = 0;
const F = c => `style="fill:${c}"`;
const S = (c, w = 1.2, more = '') => `style="fill:none;stroke:${c};stroke-width:${w}${more}"`;
const mix = (a, b, p) => `color-mix(in srgb, ${a} ${p}%, ${b})`;
const INK = 'var(--ink)';
const LINE = mix('var(--ink)', 'transparent', 70);
const r1 = n => Math.round(n * 10) / 10;

// ---------- small pieces ----------
/** A tea glass on its saucer. (x, y) = where the saucer touches the table. fill 0..1, brew 0..1. */
export function teaGlass(x, y, { h = 40, top = 12, bottom = 9, fill = 0.82, brew = 1, steam = true, spoon = true, saucer = true, id = 'g' } = {}) {
  const yb = y - 3, yt = yb - h, f = Math.max(0, Math.min(1, fill));
  const lv = yb - 3 - (h - 7) * f, wl = bottom + (top - bottom) * ((yb - lv) / h);
  const tea = mix('var(--brick-d)', 'var(--mustard)', Math.round(35 + brew * 60));
  const teaTop = mix('var(--brick)', 'var(--mustard)', Math.round(30 + brew * 45));
  let s = '';
  if (saucer) {
    s += `<ellipse cx="${x + 2}" cy="${y + 2}" rx="${bottom * 2.3}" ry="${bottom * 1.05}" ${F('rgba(40,22,10,.28)')}/>`;
    s += `<ellipse cx="${x}" cy="${y}" rx="${bottom * 2.15}" ry="${bottom * 1.0}" ${F('var(--paper)')} ${S(LINE, 0.8)}/>`;
    s += `<ellipse cx="${x}" cy="${y - 0.6}" rx="${bottom * 1.7}" ry="${bottom * 0.72}" ${S(mix('var(--teal-d)', 'transparent', 75), 1.4)}/>`;
  }
  // glass body (clear)
  s += `<path d="M${x - top} ${yt}L${x - bottom} ${yb}A${bottom} ${bottom * .42} 0 0 0 ${x + bottom} ${yb}L${x + top} ${yt}Z" ${F('rgba(255,250,235,.22)')} ${S(LINE, 0.9)}/>`;
  if (f > 0.02) {
    s += `<path d="M${r1(x - wl)} ${r1(lv)}L${x - bottom + .6} ${yb - 2}A${bottom - .6} ${(bottom - .6) * .42} 0 0 0 ${x + bottom - .6} ${yb - 2}L${r1(x + wl)} ${r1(lv)}Z" ${F(`url(#tea-${id})`)}/>`;
    s += `<ellipse cx="${x}" cy="${r1(lv)}" rx="${r1(wl)}" ry="${r1(wl * .4)}" ${F(teaTop)}/>`;
    s += `<ellipse cx="${x - wl * .25}" cy="${r1(lv - .3)}" rx="${r1(wl * .45)}" ry="${r1(wl * .12)}" ${F('rgba(255,235,190,.45)')}/>`;
  }
  // heavy glass bottom, rim, highlights
  s += `<ellipse cx="${x}" cy="${yb - 1.5}" rx="${bottom - 1}" ry="${(bottom - 1) * .4}" ${F('rgba(255,255,255,.22)')}/>`;
  s += `<ellipse cx="${x}" cy="${yt}" rx="${top}" ry="${r1(top * .4)}" ${F('rgba(255,255,255,.12)')} ${S('rgba(255,252,240,.85)', 1)}/>`;
  s += `<path d="M${x - top + 2.6} ${yt + 3}L${x - bottom + 2} ${yb - 3}" ${S('rgba(255,255,255,.7)', 2, ';stroke-linecap:round')}/>`;
  s += `<path d="M${x + top - 3.5} ${yt + 5}L${x + bottom - 2.6} ${yb - 6}" ${S('rgba(255,255,255,.3)', 1.2, ';stroke-linecap:round')}/>`;
  if (spoon) s += `<path d="M${x + 2} ${r1(lv + 4)}L${x + top + 5} ${yt - 9}" ${S('var(--paper-edge)', 1.8, ';stroke-linecap:round')}/><path d="M${x + 2} ${r1(lv + 4)}L${x + top + 5} ${yt - 9}" ${S('rgba(255,255,255,.5)', .6)}/>`;
  if (steam) {
    const k = h / 40;
    s += `<g class="cafe-steam" ${S('rgba(255,248,230,.75)', 2.2 * k, ';stroke-linecap:round')}>
      <path d="M${x - 4 * k} ${yt - 5}c${-6 * k} ${-7 * k} ${6 * k} ${-12 * k} 0 ${-20 * k}c${-5 * k} ${-6 * k} ${4 * k} ${-11 * k} 0 ${-17 * k}"/>
      <path d="M${x + 4 * k} ${yt - 8}c${6 * k} ${-6 * k} ${-5 * k} ${-11 * k} 0 ${-18 * k}c${5 * k} ${-6 * k} ${-4 * k} ${-10 * k} ${1 * k} ${-15 * k}"/></g>`;
  }
  const defs = `<linearGradient id="tea-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${tea}"/><stop offset="1" style="stop-color:var(--brick-d)"/></linearGradient>`;
  return { defs, body: s };
}

function waterGlass(x, y, id) {
  const h = 50, top = 13, bottom = 10.5, yb = y - 2, yt = yb - h, lv = yt + 14, wl = top - (top - bottom) * (14 / h);
  return `<ellipse cx="${x + 2}" cy="${y + 1.5}" rx="${bottom + 3}" ry="${bottom * .5}" ${F('rgba(40,22,10,.25)')}/>
    <path d="M${x - top} ${yt}L${x - bottom} ${yb}A${bottom} ${bottom * .42} 0 0 0 ${x + bottom} ${yb}L${x + top} ${yt}Z" ${F('rgba(255,252,240,.16)')} ${S(LINE, .9)}/>
    <path d="M${r1(x - wl)} ${lv}L${x - bottom + .5} ${yb - 1.5}A${bottom} ${bottom * .42} 0 0 0 ${x + bottom - .5} ${yb - 1.5}L${r1(x + wl)} ${lv}Z" ${F(`url(#water-${id})`)}/>
    <ellipse cx="${x}" cy="${lv}" rx="${r1(wl)}" ry="${r1(wl * .4)}" ${F('rgba(220,238,240,.55)')} ${S('rgba(255,255,255,.6)', .6)}/>
    <ellipse cx="${x}" cy="${yt}" rx="${top}" ry="${r1(top * .4)}" ${S('rgba(255,252,240,.9)', 1)}/>
    <path d="M${x - top + 3} ${yt + 4}L${x - bottom + 2.2} ${yb - 4}" ${S('rgba(255,255,255,.75)', 2.2, ';stroke-linecap:round')}/>`;
}

/** A phone lying face-down: you only see its back and the camera. */
function phoneDown(cx, cy, rot, tint = 'var(--night-2)') {
  return `<g transform="translate(${cx} ${cy}) scale(1 .55) rotate(${rot})">
    <rect x="-17" y="-33" width="34" height="68" rx="7" ${F('rgba(40,22,10,.35)')} transform="translate(2 5)"/>
    <rect x="-17" y="-35" width="34" height="68" rx="7" ${F(mix(tint, 'var(--ink)', 70))}/>
    <rect x="-17" y="-37" width="34" height="68" rx="7" ${F(tint)} ${S('rgba(255,255,255,.18)', 1)}/>
    <rect x="-12" y="-32" width="14" height="16" rx="4" ${F(mix(tint, 'var(--ink)', 60))}/>
    <circle cx="-8" cy="-28" r="2.6" ${F('var(--ink)')} ${S('rgba(255,255,255,.35)', .8)}/><circle cx="-8" cy="-20.5" r="2.6" ${F('var(--ink)')} ${S('rgba(255,255,255,.35)', .8)}/>
    <path d="M-12 26H12" ${S('rgba(255,255,255,.12)', 1)}/></g>`;
}

/** A small die standing on the table (iso cube), with pips on top. */
function die(x, y, s, n) {
  const t = `M${x} ${y - s}l${s} ${s * .5}l${-s} ${s * .5}l${-s} ${-s * .5}Z`;
  const l = `M${x - s} ${y - s * .5}l${s} ${s * .5}v${s * .95}l${-s} ${-s * .5}Z`;
  const r = `M${x} ${y}l${s} ${-s * .5}v${s * .95}l${-s} ${s * .5}Z`;
  const pips = { 1: [[0, 0]], 2: [[-.45, 0], [.45, 0]], 3: [[-.5, 0], [0, 0], [.5, 0]], 4: [[-.45, -.45], [.45, -.45], [-.45, .45], [.45, .45]], 5: [[-.5, -.5], [.5, -.5], [0, 0], [-.5, .5], [.5, .5]], 6: [[-.5, -.5], [0, -.5], [.5, -.5], [-.5, .5], [0, .5], [.5, .5]] }[n];
  const dot = ([u, v]) => { const px = x + (u - v) * s * .42, py = y - s * .5 + (u + v) * s * .21; return `<ellipse cx="${r1(px)}" cy="${r1(py)}" rx="${r1(s * .12)}" ry="${r1(s * .07)}" ${F(n === 1 ? 'var(--brick)' : INK)}/>`; };
  return `<ellipse cx="${x + 2}" cy="${y + s * .5}" rx="${s * 1.1}" ry="${s * .45}" ${F('rgba(40,22,10,.25)')}/>
    <path d="${l}" ${F('var(--paper-3)')} ${S(LINE, .7)}/><path d="${r}" ${F('var(--paper-edge)')} ${S(LINE, .7)}/><path d="${t}" ${F('var(--paper)')} ${S(LINE, .7)}/>${pips.map(dot).join('')}`;
}

/** The backgammon board (طاولة) lying open, wood with mother-of-pearl dots. */
function backgammon(cx, cy, rot, id) {
  const W = 150, H = 104, fw = 62, fh = 88;
  let tri = '';
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? -W / 2 + 7 : 6;
    for (let i = 0; i < 6; i++) {
      const xa = x0 + i * (fw / 6), xb = xa + fw / 6, xm = (xa + xb) / 2;
      const c1 = i % 2 ? 'var(--brick)' : 'var(--teal-d)', c2 = i % 2 ? 'var(--teal-d)' : 'var(--brick)';
      tri += `<path d="M${r1(xa)} ${-fh / 2}L${r1(xb)} ${-fh / 2}L${r1(xm)} -6Z" ${F(c1)} opacity=".82"/>`;
      tri += `<path d="M${r1(xa)} ${fh / 2}L${r1(xb)} ${fh / 2}L${r1(xm)} 6Z" ${F(c2)} opacity=".82"/>`;
    }
  }
  let pearls = '';
  for (let i = -70; i <= 70; i += 7) pearls += `<circle cx="${i}" cy="-49" r="1.1"/><circle cx="${i}" cy="49" r="1.1"/>`;
  for (let i = -42; i <= 42; i += 7) pearls += `<circle cx="-72" cy="${i}" r="1.1"/><circle cx="72" cy="${i}" r="1.1"/>`;
  // checkers in screen space so they keep their thickness
  const a = rot * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  const at = (px, py) => [cx + px * ca - py * sa, cy + (px * sa + py * ca) * .55];
  const stacks = [[-65, -40, 3, 'w'], [-34, -40, 2, 'd'], [-55, 40, 4, 'd'], [14, -40, 2, 'w'], [57, 40, 3, 'w'], [35, 40, 2, 'd'], [-13, 38, 1, 'w'], [46, -40, 2, 'd']];
  let ck = '';
  for (const [px, py, n, c] of stacks) for (let k = 0; k < n; k++) {
    const [sx, sy] = at(px, py + (py < 0 ? k * 9.5 : -k * 9.5));
    const top = c === 'w' ? 'var(--paper)' : mix('var(--ink)', 'var(--brick-d)', 70), side = c === 'w' ? 'var(--paper-3)' : 'var(--ink)';
    ck += `<ellipse cx="${r1(sx)}" cy="${r1(sy + 1.6)}" rx="4.9" ry="2.9" ${F(side)}/><ellipse cx="${r1(sx)}" cy="${r1(sy)}" rx="4.9" ry="2.9" ${F(top)} ${S(LINE, .5)}/>`;
  }
  return `<g transform="translate(${cx} ${cy}) scale(1 .55) rotate(${rot})">
      <rect x="${-W / 2 + 4}" y="${-H / 2 + 10}" width="${W}" height="${H}" rx="5" ${F('rgba(40,22,10,.32)')}/>
      <rect x="${-W / 2}" y="${-H / 2 + 5}" width="${W}" height="${H}" rx="5" ${F('var(--ink)')}/>
      <rect x="${-W / 2}" y="${-H / 2}" width="${W}" height="${H}" rx="5" ${F(`url(#wood-${id})`)}/>
      <g ${F('rgba(255,250,235,.75)')}>${pearls}</g>
      <rect x="${-W / 2 + 7}" y="${-fh / 2}" width="${fw}" height="${fh}" ${F(mix('var(--paper-3)', 'var(--mustard-d)', 70))}/>
      <rect x="6" y="${-fh / 2}" width="${fw}" height="${fh}" ${F(mix('var(--paper-3)', 'var(--mustard-d)', 70))}/>
      ${tri}
      <rect x="-3" y="${-H / 2}" width="6" height="${H}" ${F(mix('var(--ink)', 'var(--brick-d)', 60))}/>
    </g>${ck}`;
}

/** A wooden café chair seen from behind (its back towards us), standing at the bottom of the scene. */
function chairBack(x, y, w, flip = false) {
  const p = 7, top = y, sx = flip ? -1 : 1;
  return `<g transform="translate(${x} 0) scale(${sx} 1)">
    <path d="M${-w / 2 + p / 2} ${top + 6}V470M${w / 2 - p / 2} ${top + 6}V470" ${S(mix('var(--ink)', 'var(--brick-d)', 65), p, ';stroke-linecap:round')}/>
    <path d="M${-w / 2 + p / 2 + 2} ${top + 4}V470" ${S('rgba(255,220,160,.25)', 1.5)}/>
    <path d="M${-w / 2 - 2} ${top + 8}Q0 ${top - 6} ${w / 2 + 2} ${top + 8}L${w / 2 + 2} ${top + 22}Q0 ${top + 8} ${-w / 2 - 2} ${top + 22}Z" ${F(mix('var(--ink-2)', 'var(--brick-d)', 70))} ${S('var(--ink)', 1)}/>
    <path d="M${-w / 2 + 2} ${top + 11}Q0 ${top - 1} ${w / 2 - 2} ${top + 11}" ${S('rgba(255,220,160,.35)', 1.2)}/>
    <path d="M${-w / 2 + 3} ${top + 44}Q0 ${top + 36} ${w / 2 - 3} ${top + 44}" ${S(mix('var(--ink-2)', 'var(--brick-d)', 70), 6, ';stroke-linecap:round')}/>
  </g>`;
}

/** A chair across the table, facing us, half hidden by the table. */
function chairFar(x, y, w) {
  const wood = mix('var(--ink-2)', 'var(--brick-d)', 70);
  return `<g>
    <path d="M${x - w / 2 + 3} ${y}V${y + 70}M${x + w / 2 - 3} ${y}V${y + 70}" ${S(wood, 5.5, ';stroke-linecap:round')}/>
    <path d="M${x - w / 2 - 1} ${y + 4}Q${x} ${y - 6} ${x + w / 2 + 1} ${y + 4}L${x + w / 2 + 1} ${y + 15}Q${x} ${y + 5} ${x - w / 2 - 1} ${y + 15}Z" ${F(wood)} ${S('var(--ink)', .8)}/>
    <path d="M${x - w / 2 + 3} ${y + 32}Q${x} ${y + 26} ${x + w / 2 - 3} ${y + 32}" ${S(wood, 4.5, ';stroke-linecap:round')}/>
    <path d="M${x - w / 2 - 4} ${y + 56}L${x + w / 2 + 4} ${y + 56}L${x + w / 2 + 10} ${y + 70}L${x - w / 2 - 10} ${y + 70}Z" ${F(mix('var(--mustard)', 'var(--paper-3)', 55))} ${S(wood, 1.5)}/>
  </g>`;
}

// ---------- the café table: the place's home screen ----------
/** The whole scene (viewBox 400×440). day: today's day number for the wall calendar. */
export function cafeScene({ day = 1 } = {}) {
  const id = `s${++uid}`;
  const g1 = teaGlass(167, 300, { id: `${id}a`, fill: .8 });
  const g2 = teaGlass(118, 322, { id: `${id}b`, fill: .7 });
  const g3 = teaGlass(334, 262, { id: `${id}c`, fill: .45, h: 36, top: 11, bottom: 8 });
  // marble veins
  const veins = `<g ${S('rgba(120,100,80,.16)', 1.1, ';stroke-linecap:round')}><path d="M40 300c40-10 60 18 110 6s70-30 120-14 60 6 100-6"/><path d="M70 360c30-20 70 0 100-10s40-24 90-20"/><path d="M230 240c20 10 30 30 60 30s50 16 70 10"/><path d="M60 270c20 6 30-6 50 0"/></g>
    <g ${S('rgba(120,100,80,.1)', 2.5, ';stroke-linecap:round')}><path d="M90 390c40-8 90 4 140-6s60-8 100 2"/><path d="M150 232c30 6 60-4 90 4"/></g>`;
  // floor tiles: the old cement tiles (بلاط) of Cairo cafés
  const tile = `<pattern id="tile-${id}" width="46" height="46" patternUnits="userSpaceOnUse" patternTransform="translate(10 176) scale(1 .5)">
      <rect width="46" height="46" ${F('var(--paper-2)')}/>
      <g opacity=".55"><circle cx="0" cy="0" r="15" ${F('var(--brick)')}/><circle cx="46" cy="0" r="15" ${F('var(--brick)')}/><circle cx="0" cy="46" r="15" ${F('var(--brick)')}/><circle cx="46" cy="46" r="15" ${F('var(--brick)')}/>
      <path d="M23 9L37 23L23 37L9 23Z" ${F('var(--teal-d)')}/><circle cx="23" cy="23" r="4.5" ${F('var(--mustard)')}/></g>
      <rect width="46" height="46" ${S(mix('var(--paper-edge)', 'transparent', 60), 1.5)}/></pattern>`;
  const defs = `<defs>${tile}${g1.defs}${g2.defs}${g3.defs}
    <linearGradient id="wall-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${mix('var(--paper-3)', 'var(--brick-d)', 82)}"/><stop offset=".55" style="stop-color:var(--paper-2)"/><stop offset="1" style="stop-color:var(--paper-3)"/></linearGradient>
    <linearGradient id="dado-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${mix('var(--teal)', 'var(--paper-2)', 62)}"/><stop offset="1" style="stop-color:${mix('var(--teal-d)', 'var(--paper-3)', 70)}"/></linearGradient>
    <radialGradient id="marble-${id}" cx=".46" cy=".38" r=".7"><stop offset="0" style="stop-color:${mix('var(--paper)', 'white', 55)}"/><stop offset=".6" style="stop-color:var(--paper)"/><stop offset="1" style="stop-color:var(--paper-3)"/></radialGradient>
    <radialGradient id="brass-${id}" cx=".38" cy=".3" r=".8"><stop offset="0" style="stop-color:var(--lamp)"/><stop offset=".35" style="stop-color:var(--mustard)"/><stop offset="1" style="stop-color:var(--mustard-d)"/></radialGradient>
    <linearGradient id="wood-${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:${mix('var(--brick-d)', 'var(--ink)', 70)}"/><stop offset=".5" style="stop-color:${mix('var(--ink-2)', 'var(--brick-d)', 60)}"/><stop offset="1" style="stop-color:var(--ink)"/></linearGradient>
    <linearGradient id="water-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:rgba(200,228,232,.38)"/><stop offset="1" style="stop-color:rgba(143,179,196,.5)"/></linearGradient>
    <radialGradient id="glow-${id}" cx=".5" cy=".5" r=".5"><stop offset="0" style="stop-color:var(--lamp);stop-opacity:.95"/><stop offset=".25" style="stop-color:var(--lamp);stop-opacity:.4"/><stop offset="1" style="stop-color:var(--lamp);stop-opacity:0"/></radialGradient>
    <radialGradient id="pool-${id}" cx=".5" cy=".42" r=".6"><stop offset="0" style="stop-color:var(--lamp);stop-opacity:.38"/><stop offset="1" style="stop-color:var(--lamp);stop-opacity:0"/></radialGradient>
    <radialGradient id="dark-${id}" cx=".5" cy=".42" r=".75"><stop offset=".55" style="stop-color:var(--ink);stop-opacity:0"/><stop offset="1" style="stop-color:var(--ink);stop-opacity:.55"/></radialGradient>
    <clipPath id="top-${id}"><ellipse cx="200" cy="312" rx="176" ry="97"/></clipPath>
    <filter id="soft-${id}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
  </defs>`;

  const wall = `<rect width="400" height="180" ${F(`url(#wall-${id})`)}/>
    <g ${F('rgba(150,100,50,.09)')}><ellipse cx="60" cy="40" rx="40" ry="22"/><ellipse cx="330" cy="150" rx="50" ry="18"/><ellipse cx="190" cy="100" rx="26" ry="14"/></g>
    <rect y="112" width="400" height="66" ${F(`url(#dado-${id})`)}/>
    <rect y="110" width="400" height="3" ${F('var(--teal-d)')} opacity=".8"/><rect y="115" width="400" height="1.2" ${F('var(--paper)')} opacity=".55"/>
    <rect y="171" width="400" height="9" ${F(mix('var(--ink-2)', 'var(--brick-d)', 70))}/>`;

  // the framed picture (Nile, a felucca, a palm) and the radio on its shelf
  const picture = `<g transform="translate(40 16)">
    <rect x="-5" y="-5" width="80" height="56" rx="2" ${F(mix('var(--mustard-d)', 'var(--ink-2)', 60))} ${S('var(--ink)', 1)}/>
    <rect width="70" height="46" ${F(mix('var(--sky)', 'var(--paper)', 55))}/>
    <rect y="28" width="70" height="18" ${F(mix('var(--teal)', 'var(--paper-2)', 55))}/>
    <circle cx="52" cy="13" r="6" ${F(mix('var(--mustard)', 'var(--paper)', 60))}/>
    <path d="M18 34L30 34L27 38L21 38Z" ${F('var(--ink-2)')}/><path d="M24 33L24 10L34 31Z" ${F('var(--paper)')} ${S(LINE, .6)}/>
    <path d="M58 30q-1-10 1-16" ${S('var(--ink-2)', 1.6)}/><path d="M59 14q-8-2-10 4M59 14q6-4 10 1M59 14q-3-6-9-5M59 14q6-5 9-3" ${S(mix('var(--olive)', 'var(--ink-2)', 70), 1.6, ';stroke-linecap:round')}/>
    <rect width="70" height="46" ${F('rgba(150,100,50,.12)')}/></g>`;
  const radio = `<g>
    <rect x="22" y="128" width="104" height="6" rx="1" ${F(mix('var(--ink-2)', 'var(--brick-d)', 70))}/>
    <path d="M32 134l8 10h-8Z M116 134l-8 10h8Z" ${F('var(--ink-2)')}/>
    <path d="M34 128V96Q34 72 75 72Q116 72 116 96V128Z" ${F(`url(#wood-${id})`)} ${S('var(--ink)', 1)}/>
    <path d="M43 104V97Q43 81 75 81Q107 81 107 97V104Z" ${F(mix('var(--paper-3)', 'var(--mustard-d)', 70))}/>
    <path d="M51 84V104M59 82V104M67 81V104M75 81V104M83 81V104M91 82V104M99 84V104" ${S('rgba(56,40,27,.45)', 1.2)}/>
    <rect x="44" y="108" width="62" height="8" rx="2" ${F('var(--lamp)')} opacity=".85"/>
    <path d="M50 108v4M58 108v3M66 108v4M74 108v3M82 108v4M90 108v3M98 108v4" ${S('var(--ink-2)', .8)}/><path d="M77 107v10" ${S('var(--brick)', 1.4)}/>
    <circle cx="52" cy="122" r="3.6" ${F('var(--paper-3)')} ${S('var(--ink)', .8)}/><circle cx="98" cy="122" r="3.6" ${F('var(--paper-3)')} ${S('var(--ink)', .8)}/></g>`;
  // the wall calendar (نتيجة) with today's date
  const calendar = `<g transform="translate(140 30)">
    <path d="M18 -10L18 -2" ${S('var(--ink-2)', 1)}/><circle cx="18" cy="-11" r="1.6" ${F('var(--ink-2)')}/>
    <rect x="1.5" y="1.5" width="34" height="46" ${F('rgba(40,22,10,.2)')}/>
    <rect width="34" height="46" ${F('var(--paper)')} ${S(LINE, .6)}/>
    <rect width="34" height="11" ${F('var(--brick)')}/>
    <text x="17" y="36" text-anchor="middle" class="cafe-cal-day" ${F('var(--ink)')}>${ar(day)}</text></g>`;
  const lamp = `<g>
    <circle cx="205" cy="64" r="120" ${F(`url(#glow-${id})`)} class="cafe-glow"/>
    <path d="M205 0V38" ${S('var(--ink)', 1.4)}/>
    <path d="M198 38H212L230 62H180Z" ${F('var(--teal-d)')} ${S('var(--ink)', 1)}/>
    <path d="M200 40H210" ${S('rgba(255,255,255,.3)', 1.2)}/>
    <ellipse cx="205" cy="62" rx="25" ry="5" ${F('var(--paper)')}/>
    <ellipse cx="205" cy="63" rx="9" ry="5" ${F('var(--lamp)')}/></g>`;

  const floor = `<rect y="180" width="400" height="260" ${F(`url(#tile-${id})`)}/>
    <rect y="180" width="400" height="260" ${F('rgba(56,40,27,.12)')}/>`;

  const table = `<ellipse cx="204" cy="338" rx="190" ry="104" ${F('rgba(40,22,10,.45)')} filter="url(#soft-${id})"/>
    <ellipse cx="200" cy="324" rx="176" ry="97" ${F(mix('var(--ink-2)', 'var(--brick-d)', 60))}/>
    <ellipse cx="200" cy="318" rx="176" ry="97" ${F(mix('var(--ink-2)', 'var(--brick-d)', 60))}/>
    <ellipse cx="200" cy="312" rx="176" ry="97" ${F(`url(#marble-${id})`)}/>
    <g clip-path="url(#top-${id})">${veins}</g>
    <ellipse cx="200" cy="312" rx="176" ry="97" ${S('rgba(255,255,255,.45)', 1.2)}/>`;

  const tray = `<ellipse cx="156" cy="322" rx="86" ry="46" ${F('rgba(40,22,10,.3)')} filter="url(#soft-${id})"/>
    <ellipse cx="150" cy="316" rx="82" ry="45" ${F('var(--mustard-d)')}/>
    <ellipse cx="150" cy="312" rx="82" ry="45" ${F(`url(#brass-${id})`)} ${S(mix('var(--mustard-d)', 'var(--ink)', 70), .8)}/>
    <ellipse cx="150" cy="313" rx="72" ry="39" ${F('rgba(168,120,31,.25)')} ${S('rgba(255,230,160,.6)', 1)}/>
    <ellipse cx="150" cy="312" rx="77" ry="42" ${S('rgba(125,54,36,.45)', 1.4, ';stroke-dasharray:.1 5;stroke-linecap:round')}/>
    <g transform="translate(150 313) scale(1 .55)" ${S('rgba(125,70,20,.55)', 1.2)}>
      <circle r="52"/><circle r="30"/><rect x="-21" y="-21" width="42" height="42"/><rect x="-21" y="-21" width="42" height="42" transform="rotate(45)"/><circle r="8"/></g>`;

  const sugar = `<g transform="translate(110 292)">
    <ellipse cx="2" cy="2" rx="13" ry="5" ${F('rgba(40,22,10,.28)')}/>
    <path d="M-11 -2Q-12 -18 0 -18Q12 -18 11 -2A11 4 0 0 1 -11 -2Z" ${F(mix('var(--paper-3)', 'var(--ink-3)', 55))} ${S(LINE, .8)}/>
    <ellipse cx="0" cy="-18" rx="9" ry="3.4" ${F(mix('var(--paper)', 'var(--ink-3)', 60))} ${S(LINE, .7)}/>
    <circle cx="0" cy="-22" r="2.6" ${F(mix('var(--paper-3)', 'var(--ink-3)', 55))} ${S(LINE, .7)}/>
    <path d="M-7 -14Q-8 -6 -6 -3" ${S('rgba(255,255,255,.55)', 1.6, ';stroke-linecap:round')}/></g>`;

  const pool = `<ellipse cx="200" cy="300" rx="190" ry="120" ${F(`url(#pool-${id})`)}/>`;
  const dark = `<rect width="400" height="440" ${F(`url(#dark-${id})`)}/>`;

  return `<svg class="cafe-scene-svg" viewBox="0 0 400 440" preserveAspectRatio="xMidYMid slice" role="img" aria-label="ترابيزة قهوة رخام عليها صينية نحاس وكوبايات شاي وطاولة زهر، وموبايلات مقلوبة على وشّها">
    ${defs}${wall}${picture}${radio}${calendar}
    <path d="M311 4L242 16M311 4L380 16" ${S('var(--ink-2)', 1)}/><circle cx="311" cy="4" r="2.2" ${F('var(--ink)')}/>
    ${floor}${chairFar(330, 178, 58)}${chairFar(72, 184, 54)}${table}
    ${phoneDown(64, 360, 24)}${tray}${sugar}${g1.body}${g2.body}${waterGlass(196, 336, id)}
    ${backgammon(294, 314, -12, id)}${g3.body}${die(240, 372, 8, 5)}${die(258, 380, 8, 2)}${phoneDown(338, 378, -18, 'var(--dusk)')}
    ${pool}${lamp}${chairBack(60, 404, 82)}${chairBack(344, 412, 78, true)}${dark}
  </svg>`;
}

// ---------- the big tea glass of the game ----------
/** viewBox 0 0 200 260. fill and brew 0..1. */
export function bigGlass({ fill = 0.1, brew = 0, steam = true } = {}) {
  const id = `b${++uid}`;
  const g = teaGlass(100, 228, { id, h: 150, top: 46, bottom: 34, fill, brew, steam, spoon: false, saucer: false });
  const mint = fill > 0.25 ? `<g transform="translate(${88} ${228 - 3 - (150 - 7) * fill + 2}) rotate(-18)"><path d="M0 0q10-8 20 0q-10 8-20 0Z" ${F(mix('var(--olive)', 'var(--teal-d)', 70))} ${S('var(--ink-2)', .6)}/><path d="M1 0H19" ${S('rgba(255,255,255,.35)', .6)}/></g>` : '';
  return `<svg class="cafe-bigglass" viewBox="0 0 200 260" aria-hidden="true"><defs>${g.defs}</defs>
    <ellipse cx="104" cy="236" rx="92" ry="20" ${F('rgba(20,12,6,.45)')}/>
    <ellipse cx="100" cy="232" rx="88" ry="22" ${F('var(--paper-3)')}/>
    <ellipse cx="100" cy="229" rx="88" ry="22" ${F('var(--paper)')} ${S(LINE, 1)}/>
    <ellipse cx="100" cy="229" rx="72" ry="16" ${S('var(--teal-d)', 2.2)}/>
    <ellipse cx="100" cy="229" rx="80" ry="19.5" ${S('var(--brick)', 1)} opacity=".6"/>
    <path d="M128 236Q160 232 186 214" ${S('var(--paper-edge)', 4, ';stroke-linecap:round')}/><ellipse cx="186" cy="213" rx="7" ry="4" transform="rotate(-30 186 213)" ${F('var(--paper-edge)')}/>
    ${g.body}${mint}</svg>`;
}

// ---------- the brass alarm clock (منبّه) ----------
/** viewBox 0 0 220 236. The hands are <g> with data-hand="h|m|s|alarm" rotated around (110,130). */
export function alarmClock() {
  const id = `c${++uid}`;
  let ticks = '';
  for (let i = 0; i < 60; i++) {
    const a = i * 6 * Math.PI / 180, big = i % 5 === 0, r0 = big ? 58 : 62, r = 66;
    ticks += `<path d="M${r1(110 + Math.sin(a) * r0)} ${r1(130 - Math.cos(a) * r0)}L${r1(110 + Math.sin(a) * r)} ${r1(130 - Math.cos(a) * r)}" ${S('var(--ink)', big ? 2.4 : .9)}/>`;
  }
  let nums = '';
  for (let i = 1; i <= 12; i++) {
    const a = i * 30 * Math.PI / 180;
    nums += `<text x="${r1(110 + Math.sin(a) * 47)}" y="${r1(130 - Math.cos(a) * 47 + 6)}" text-anchor="middle">${ar(i)}</text>`;
  }
  const bell = (x, rot) => `<g transform="rotate(${rot} ${x} 56)"><path d="M${x - 30} 62Q${x - 30} 26 ${x} 26Q${x + 30} 26 ${x + 30} 62Z" ${F(`url(#cb-${id})`)} ${S(mix('var(--mustard-d)', 'var(--ink)', 60), 1.2)}/><rect x="${x - 32}" y="60" width="64" height="5" rx="2" ${F('var(--mustard-d)')}/><circle cx="${x}" cy="23" r="4" ${F('var(--mustard)')} ${S('var(--mustard-d)', 1)}/></g>`;
  return `<svg class="cafe-clock" viewBox="0 0 220 236" aria-hidden="true">
    <defs>
      <radialGradient id="cb-${id}" cx=".35" cy=".3" r=".9"><stop offset="0" style="stop-color:var(--lamp)"/><stop offset=".4" style="stop-color:var(--mustard)"/><stop offset="1" style="stop-color:var(--mustard-d)"/></radialGradient>
      <radialGradient id="cf-${id}" cx=".45" cy=".4" r=".7"><stop offset="0" style="stop-color:${mix('var(--paper)', 'white', 60)}"/><stop offset=".8" style="stop-color:var(--paper)"/><stop offset="1" style="stop-color:var(--paper-3)"/></radialGradient>
    </defs>
    <ellipse cx="112" cy="226" rx="80" ry="7" ${F('rgba(20,12,6,.45)')}/>
    <path d="M62 196L44 224M158 196L176 224" ${S('var(--mustard-d)', 7, ';stroke-linecap:round')}/>
    <g class="cafe-bells">${bell(58, -24)}${bell(162, 24)}
      <path d="M110 48V30" ${S('var(--mustard-d)', 3)}/><circle cx="110" cy="27" r="5.5" ${F('var(--mustard)')} ${S('var(--mustard-d)', 1)}/></g>
    <circle cx="110" cy="130" r="84" ${F('var(--mustard-d)')}/>
    <circle cx="110" cy="128" r="84" ${F(`url(#cb-${id})`)} ${S(mix('var(--mustard-d)', 'var(--ink)', 60), 1.2)}/>
    <circle cx="110" cy="130" r="71" ${F(`url(#cf-${id})`)} ${S('var(--mustard-d)', 3)}/>
    ${ticks}<g class="cafe-clock-nums" ${F('var(--ink)')}>${nums}</g>
    <text x="110" y="160" text-anchor="middle" class="cafe-clock-brand" ${F('var(--brick-d)')}>قهوة الحارة</text>
    <g data-hand="alarm"><path d="M110 130V80" ${S('var(--brick)', 2)}/><path d="M104 84L110 72L116 84Z" ${F('var(--brick)')}/></g>
    <g data-hand="h"><path d="M110 138L106 120L110 88L114 120Z" ${F('var(--ink)')}/></g>
    <g data-hand="m"><path d="M110 140L107 118L110 72L113 118Z" ${F('var(--ink)')}/></g>
    <g data-hand="s"><path d="M110 146V68" ${S('var(--brick-d)', 1.3)}/><circle cx="110" cy="146" r="3" ${F('var(--brick-d)')}/></g>
    <circle cx="110" cy="130" r="5" ${F('var(--mustard)')} ${S('var(--mustard-d)', 1)}/>
    <path d="M60 86A62 62 0 0 1 104 68" ${S('rgba(255,255,255,.55)', 3, ';stroke-linecap:round')}/>
  </svg>`;
}
/** Point the clock hands at a time; alarm: the start time. */
export function setClock(svg, now, alarm) {
  if (!svg) return;
  const d = new Date(now), h = d.getHours() % 12, m = d.getMinutes(), s = d.getSeconds();
  const rot = (k, deg) => svg.querySelector(`[data-hand="${k}"]`)?.setAttribute('transform', `rotate(${r1(deg)} 110 130)`);
  rot('h', (h + m / 60) * 30); rot('m', (m + s / 60) * 6); rot('s', s * 6);
  if (alarm) { const a = new Date(alarm); rot('alarm', ((a.getHours() % 12) + a.getMinutes() / 60) * 30); }
}

// ---------- a wooden café chair (seat picker) ----------
export function chair(n) {
  const wood = mix('var(--ink-2)', 'var(--brick-d)', 70);
  return `<svg class="cafe-chair" viewBox="0 0 120 150" aria-hidden="true">
    <ellipse cx="62" cy="144" rx="46" ry="6" ${F('rgba(20,12,6,.35)')}/>
    <path d="M34 96L30 142M86 96L90 142M40 104L42 132M80 104L78 132" ${S(wood, 5, ';stroke-linecap:round')}/>
    <path d="M32 124H88" ${S(wood, 3)}/>
    <path d="M36 10V100M84 10V100" ${S(wood, 6, ';stroke-linecap:round')}/>
    <path d="M30 12Q60 0 90 12L90 26Q60 16 30 26Z" ${F(wood)} ${S('var(--ink)', 1)}/>
    <path d="M38 50Q60 44 82 50" ${S(wood, 5, ';stroke-linecap:round')}/>
    <path d="M38 70Q60 64 82 70" ${S(wood, 4, ';stroke-linecap:round')}/>
    <path d="M24 92L96 92L92 110L28 110Z" ${F(mix('var(--mustard)', 'var(--paper-3)', 60))} ${S(wood, 2)}/>
    <path d="M30 96L90 106M30 106L90 96M44 93L40 109M56 93L54 109M68 93L68 109M80 93L82 109" ${S('rgba(125,70,20,.35)', 1)}/>
    <text x="60" y="22" text-anchor="middle" class="cafe-chair-n" ${F('var(--paper)')}>${ar(n)}</text>
  </svg>`;
}
