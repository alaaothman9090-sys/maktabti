// The room, drawn as layered inline SVG on a 390×844 artboard (1 unit = --u in css/room.css). Wall things
// (window, calendar, shelf) sit on the back layer, furniture (radio, commode, TV) in the middle, the hanging
// lamp in front; the layers drift a little with the finger or the phone's tilt.
import { esc, ar, calendarDates } from '../../core/util.js';
import { F, S, feluccaPrint } from './art.js';

/** The room's calendar shows today's sheet, or tomorrow's (faded) once today's is torn. */
export function sheetDates(now = new Date()) {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12);
  return { ...calendarDates(now), next: ar(next.getDate()) };
}

const pos = (x, y, w, h) => `style="--x:${x};--y:${y};--w:${w};--h:${h}"`;

/** Shared gradients and patterns (one hidden SVG, referenced by id from every piece). */
export const defs = () => `<svg class="room-defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>
  <linearGradient id="room-g-wood" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--rm-wood-hi)"/><stop offset=".45" style="stop-color:var(--rm-wood)"/><stop offset="1" style="stop-color:var(--rm-wood-dk)"/></linearGradient>
  <linearGradient id="room-g-woodv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--rm-wood-hi)"/><stop offset="1" style="stop-color:var(--rm-wood)"/></linearGradient>
  <linearGradient id="room-g-glass" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" style="stop-color:var(--rm-glass-hi)"/><stop offset=".5" style="stop-color:var(--rm-glass)"/><stop offset="1" style="stop-color:var(--rm-glass-dk)"/></linearGradient>
  <radialGradient id="room-g-knob" cx=".35" cy=".3" r=".8"><stop offset="0" style="stop-color:var(--rm-bake-hi)"/><stop offset="1" style="stop-color:var(--rm-bake)"/></radialGradient>
  <radialGradient id="room-g-cream" cx=".35" cy=".3" r=".8"><stop offset="0" style="stop-color:var(--paper)"/><stop offset="1" style="stop-color:var(--paper-3)"/></radialGradient>
  <radialGradient id="room-g-brass" cx=".35" cy=".3" r=".8"><stop offset="0" style="stop-color:var(--lamp)"/><stop offset="1" style="stop-color:var(--mustard-d)"/></radialGradient>
  <linearGradient id="room-g-clay" x1="0" y1="0" x2="1" y2="0"><stop offset="0" style="stop-color:var(--rm-clay-hi)"/><stop offset="1" style="stop-color:var(--rm-clay)"/></linearGradient>
  <linearGradient id="room-g-enamel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" style="stop-color:var(--rm-dado)"/><stop offset=".35" style="stop-color:var(--teal)"/><stop offset="1" style="stop-color:var(--rm-dado)"/></linearGradient>
  <pattern id="room-p-roll" width="30" height="36" patternUnits="userSpaceOnUse">
    <path d="M0 0 L15 18 L0 36 M30 0 L15 18 L30 36" ${S('rm-wall-ink', 0.7, 0.35)} stroke-dasharray="1.5 2.5"/>
    <g transform="translate(15 18)" ${F('rm-wall-ink', 0.55)}><ellipse rx="2" ry="5" cy="-5"/><ellipse rx="2" ry="5" cy="5"/><ellipse rx="5" ry="2" cx="-5"/><ellipse rx="5" ry="2" cx="5"/></g>
    <circle cx="15" cy="18" r="1.6" ${F('rm-wall-hi')}/>
    <g ${F('rm-wall-ink', 0.45)}><circle cx="0" cy="0" r="1.8"/><circle cx="30" cy="0" r="1.8"/><circle cx="0" cy="36" r="1.8"/><circle cx="30" cy="36" r="1.8"/></g>
  </pattern>
  <pattern id="room-p-cloth" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" ${F('rm-cloth')}/><path d="M0 0 L4 4 M4 0 L0 4" ${S('rm-cloth-dk', 0.6, 0.6)}/></pattern>
  <pattern id="room-p-frieze" width="40" height="18" patternUnits="userSpaceOnUse">
    <rect width="40" height="18" ${F('rm-frieze')}/>
    <path d="M0 9 Q10 0 20 9 T40 9" ${S('rm-frieze-ink', 1.4)}/>
    <circle cx="10" cy="9" r="2" ${F('rm-frieze-ink')}/><circle cx="30" cy="9" r="2" ${F('mustard', 0.8)}/>
  </pattern>
  <clipPath id="room-cp-screen"><rect x="20" y="126" width="112" height="90" rx="18"/></clipPath>
</defs></svg>`;

// ---------- the window: sky for the time of day, rooftops, shutters, sill with a qulla and basil ----------
function skyline(cls) {
  return `<g class="${cls}">
    <path d="M0 252 V200 h14 v-10 h10 v10 h12 v-24 h22 v24 h8 v-36 h4 v-10 l3 -14 l3 14 v10 h4 v36 h12 v-18 q14 -16 28 0 v18 h12 v52 Z"/>
    <path d="M70 154 v-12 h2 v-4 h-2 v-6 l3 -7 l3 7 v6 h-2 v4 h2 v12 z"/>
    <path d="M14 190 l6 -10 l6 10 M100 196 h16 v-14 h-16 z M103 182 l5 -8 l5 8"/>
  </g>`;
}
function windowArt() {
  const louvres = (x, y, w, h) => {
    let d = '';
    for (let yy = y + 10; yy < y + h - 8; yy += 6) if (Math.abs(yy - (y + h / 2)) > 6) d += `M${x + 5} ${yy} h${w - 10} `;
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" ${F('rm-shutter')}/>
      <rect x="${x + 3}" y="${y + 3}" width="${w - 6}" height="${h - 6}" ${S('rm-shutter-dk', 1.2)}/>
      <path d="${d}" ${S('rm-shutter-dk', 2.2)}/><path d="${d.replace(/M(\S+) (\S+)/g, (m, a, b) => `M${a} ${+b + 1.6}`)}" ${S('rm-shutter-hi', 0.8, 0.7)}/>
      <rect x="${x + 3}" y="${y + h / 2 - 5}" width="${w - 6}" height="10" ${F('rm-shutter-dk')}/>`;
  };
  const rail = [];
  for (let x = 232; x < 348; x += 8) rail.push(`M${x} 306 V350`);
  const stars = [[12, 18], [40, 10], [70, 26], [96, 12], [110, 40], [22, 52], [58, 62], [88, 74], [30, 92], [104, 96]];
  return `<g class="room-window">
    <rect x="182" y="96" width="210" height="266" ${F('rm-shadow', 0.12)}/>
    <g transform="translate(184 100)">${louvres(0, 0, 34, 252)}</g>
    <g transform="translate(356 100)">${louvres(0, 0, 34, 252)}</g>
    <rect x="218" y="90" width="140" height="272" rx="2" ${F('rm-plaster')}/>
    <rect x="218" y="90" width="140" height="272" rx="2" ${S('rm-wall-ink', 1, 0.5)}/>
    <rect x="223" y="96" width="130" height="260" ${F('rm-plaster-dk')}/>
    <svg x="227" y="100" width="122" height="252" viewBox="0 0 122 252" class="room-sky">
      <g class="room-sky-day">
        <rect width="122" height="252" fill="url(#room-g-skyday)"/>
        <defs><linearGradient id="room-g-skyday" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--rm-sky-day)"/><stop offset="1" style="stop-color:var(--rm-sky-day-lo)"/></linearGradient></defs>
        <g ${F('paper', 0.85)}><ellipse cx="30" cy="70" rx="20" ry="6"/><ellipse cx="44" cy="66" rx="12" ry="7"/><ellipse cx="92" cy="40" rx="18" ry="5"/><ellipse cx="102" cy="36" rx="9" ry="5"/></g>
      </g>
      <g class="room-sky-maghrib">
        <defs><linearGradient id="room-g-skymg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--dusk)"/><stop offset=".55" style="stop-color:var(--rose)"/><stop offset=".9" style="stop-color:var(--mustard)"/></linearGradient></defs>
        <rect width="122" height="252" fill="url(#room-g-skymg)"/>
        <circle cx="84" cy="196" r="16" ${F('lamp', 0.95)}/>
        <g ${F('rose', 0.7)}><ellipse cx="26" cy="96" rx="22" ry="3"/><ellipse cx="96" cy="120" rx="26" ry="3"/></g>
      </g>
      <g class="room-sky-night">
        <defs><linearGradient id="room-g-skynt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--rm-night-dk)"/><stop offset="1" style="stop-color:var(--night-2)"/></linearGradient></defs>
        <rect width="122" height="252" fill="url(#room-g-skynt)"/>
        <g ${F('paper')}>${stars.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 0.8 : 1.3}" class="room-star" style="--i:${i}"/>`).join('')}</g>
        <path d="M86 52 a14 14 0 1 0 12 22 a11 11 0 1 1 -12 -22z" ${F('lamp')}/>
      </g>
      ${skyline('room-roofs')}
      <g class="room-roofs-lit" ${F('lamp')}><rect x="40" y="214" width="4" height="5"/><rect x="18" y="224" width="4" height="5"/><rect x="100" y="230" width="4" height="5"/><rect x="88" y="214" width="4" height="5"/></g>
      <path d="M0 222 Q40 230 80 222" ${S('rm-roof', 0.6)}/>
      <path d="M14 224 v6 h6 v-5 M34 227 v7 h5 v-6 M56 226 v6 h7 v-6" ${F('rm-roof', 0.8)}/>
    </svg>
    <g ${F('rm-frame')}>
      <rect x="225" y="98" width="126" height="5"/><rect x="225" y="98" width="5" height="256"/><rect x="346" y="98" width="5" height="256"/>
      <rect x="225" y="150" width="126" height="5"/><rect x="286" y="150" width="4" height="204"/>
    </g>
    <path d="M288 152 L232 104 M288 152 L250 101 M288 152 L270 101 M288 152 L288 101 M288 152 L306 101 M288 152 L326 101 M288 152 L344 104" ${S('rm-frame', 2.2)}/>
    <path d="M232 106 L262 150 M300 160 L340 250" ${S('paper', 6, 0.08)}/>
    <path d="M230 304 H348 M230 350 H348 ${rail.join(' ')}" ${S('rm-iron', 1.6)}/>
    <path d="M250 328 q6 -10 0 -16 q-6 6 0 16 M300 328 q6 -10 0 -16 q-6 6 0 16" ${S('rm-iron', 1.2)}/>
    <rect x="210" y="352" width="156" height="10" rx="1.5" ${F('rm-marble')}/>
    <rect x="210" y="359" width="156" height="3.5" ${F('rm-marble-dk')}/>
    <path d="M222 355 q20 2 34 -1 M300 356 q16 2 40 -1" ${S('rm-marble-dk', 0.6, 0.6)}/>
    <rect x="212" y="362" width="152" height="8" ${F('rm-shadow', 0.18)}/>
    <g class="room-qulla">
      <ellipse cx="246" cy="351" rx="14" ry="2.6" ${F('rm-clay-dk')}/>
      <path d="M240 316 h12 l-1 8 q12 6 11 18 q-1 9 -10 9 h-12 q-9 0 -10 -9 q-1 -12 11 -18z" fill="url(#room-g-clay)"/>
      <ellipse cx="246" cy="316" rx="7" ry="2" ${F('rm-clay-dk')}/>
      <path d="M238 334 q8 3 16 0" ${S('rm-clay-dk', 0.8, 0.6)}/><path d="M240 330 q-2 8 1 14" ${S('paper', 1.4, 0.35)}/>
    </g>
    <g class="room-basil">
      <path d="M322 334 h22 l-3 18 h-16 z" ${F('rm-clay')}/><rect x="320" y="331" width="26" height="5" rx="1" ${F('rm-clay-dk')}/>
      ${[[-9, -8], [-3, -14], [4, -16], [10, -9], [0, -6], [-7, -18], [8, -21], [1, -24], [-12, -2], [13, -3]].map(([x, y], i) => `<ellipse cx="${333 + x}" cy="${331 + y}" rx="4.5" ry="3" transform="rotate(${x * 6} ${333 + x} ${331 + y})" ${F(i % 3 ? 'rm-leaf' : 'rm-leaf-hi')}/>`).join('')}
    </g>
  </g>`;
}

// ---------- objects ----------
export function calendarArt(d, torn) {
  const fri = !torn && /الجمعة/.test(d.weekday);
  const pad = torn
    ? `<rect x="19" y="124" width="78" height="90" ${F('rm-sheet', 0.75)}/>
       <text x="58" y="176" text-anchor="middle" font-size="40" style="font-family:var(--f-poster);fill:var(--ink-3);opacity:.35">${esc(d.next)}</text>
       <g transform="rotate(-12 58 172)"><rect x="30" y="160" width="56" height="22" rx="2" ${S('brick', 2)}/><text x="58" y="177" text-anchor="middle" font-size="15" style="font-family:var(--f-hand);font-weight:700;fill:var(--brick)">بكرة</text></g>
       <path d="M19 126 l4 4 l4 -3 l4 4 l4 -4 l4 3 l4 -3 l4 4 l4 -4 l4 3 l4 -3 l4 4 l4 -4 l4 3 l4 -3 l4 4 l4 -4 l4 3 l4 -2 v-6 h-78z" ${F('rm-sheet')}/>`
    : `<rect x="19" y="124" width="78" height="90" ${F('rm-sheet')}/>
       <text x="58" y="143" text-anchor="middle" font-size="9" style="font-family:var(--f-ui);font-weight:700;fill:var(--ink-2)">${esc(d.month)} ${esc(d.year)}</text>
       <text x="58" y="188" text-anchor="middle" font-size="50" style="font-family:var(--f-poster);fill:var(--${fri ? 'brick' : 'ink'})">${esc(d.day)}</text>
       <text x="58" y="206" text-anchor="middle" font-size="10" style="font-family:var(--f-ui);font-weight:700;fill:var(--${fri ? 'brick' : 'ink-2'})">${esc(d.weekday)}</text>`;
  return `<svg viewBox="0 0 116 226" aria-hidden="true">
    <path d="M58 9 L16 38 M58 9 L100 38" ${S('ink-2', 1.1)}/>
    <rect x="12" y="38" width="98" height="186" rx="3" ${F('rm-shadow', 0.25)}/>
    <rect x="9" y="34" width="98" height="186" rx="3" ${F('rm-card')}/>
    <rect x="13" y="38" width="90" height="178" rx="2" ${S('brick', 0.8, 0.8)}/>
    <svg x="16" y="41" width="84" height="56">${feluccaPrint('r')}</svg>
    <rect x="16" y="41" width="84" height="56" ${S('rm-wood-dk', 1)}/>
    <text x="58" y="112" text-anchor="middle" font-size="12" style="font-family:var(--f-poster);fill:var(--brick)">نتيجة ${esc(d.year)}</text>
    <rect x="21" y="216" width="76" height="3" ${F('rm-sheet-dk')}/><rect x="20" y="213" width="77" height="3" ${F('rm-sheet')}/>
    ${pad}
    <rect x="17" y="118" width="82" height="8" rx="1" ${F('brick')}/><rect x="17" y="118" width="82" height="2" ${F('paper', 0.25)}/>
    <rect x="34" y="120" width="5" height="3" ${F('paper-3')}/><rect x="77" y="120" width="5" height="3" ${F('paper-3')}/>
    <circle cx="58" cy="8" r="3.3" fill="url(#room-g-brass)"/>
  </svg>`;
}

function shelfArt() {
  const books = [[130, 22, 10, 'teal-d'], [141, 28, 11, 'mustard-d'], [153, 18, 9, 'brick-d']];
  return `<svg viewBox="0 0 170 108" aria-hidden="true">
    <path d="M18 82 v18 q0 4 4 4 h2 l14 -22z M150 82 v18 q0 4 -4 4 h-2 l-14 -22z" ${F('rm-wood-dk')}/>
    <g>
      <rect x="6" y="28" width="38" height="46" rx="2" fill="url(#room-g-brass)"/>
      <rect x="10" y="32" width="30" height="38" ${F('rm-sep-4')}/>
      <ellipse cx="25" cy="51" rx="11" ry="15" ${F('rm-sep-3')}/>
      <path d="M17 62 q8 -6 16 0 v8 h-16z" ${F('rm-sep-0')}/><ellipse cx="25" cy="50" rx="5" ry="6" ${F('rm-sep-1')}/>
      <path d="M20 45 h10 l-1 -7 h-8z" ${F('rm-sep-0')}/><path d="M29 38 l3 -2" ${S('rm-sep-0', 0.8)}/>
    </g>
    <path d="M52 74 h12 l-2 -18 q4 -4 0 -6 h-8 q-4 2 0 6z" ${F('teal')}/><path d="M58 50 q-2 -14 4 -22 M58 50 q4 -10 -2 -18" ${S('rm-leaf', 1)}/>
    <circle cx="62" cy="28" r="3" ${F('rose')}/><circle cx="56" cy="32" r="2.5" ${F('mustard')}/>
    <g class="room-album-cover">
      <path d="M72 74 L76 8 L126 10 L124 74 Z" ${F('paper-2')}/>
      <path d="M70 74 L74 6 L122 8 L120 74 Z" ${F('rm-album')}/>
      <path d="M76 70 L79 12 L117 13.5 L116 70 Z" ${S('mustard', 1)}/>
      <path d="M79 66 L81 16 L114 17 L113 66 Z" ${S('mustard', 0.5)}/>
      <text x="96" y="46" text-anchor="middle" font-size="12" style="font-family:var(--f-hand);font-weight:700;fill:var(--mustard)" transform="rotate(1.5 96 44)">ذكريات</text>
      <path d="M88 54 q8 -5 16 0 q-8 5 -16 0z M96 24 l3 4 l-3 4 l-3 -4z" ${F('mustard')}/>
      <rect x="70" y="6" width="5" height="68" ${F('rm-wood-dk', 0.35)}/>
    </g>
    ${books.map(([x, y, w, c]) => `<rect x="${x}" y="${y}" width="${w}" height="${74 - y}" rx="1" ${F(c)}/><path d="M${x} ${y + 8} h${w} M${x} ${y + 12} h${w} M${x} ${70} h${w}" ${S('mustard', 0.8, 0.8)}/>`).join('')}
    <rect x="0" y="74" width="170" height="5" ${F('rm-wood-hi')}/>
    <rect x="0" y="79" width="170" height="5" ${F('rm-wood')}/>
    <rect x="2" y="84" width="166" height="4" ${F('rm-shadow', 0.2)}/>
  </svg>`;
}

function radioArt() {
  const ticks = Array.from({ length: 17 }, (_, i) => `M${24 + i * 4.8} 62 v${i % 4 ? 2 : 4}`).join(' ');
  return `<svg viewBox="0 0 124 92" aria-hidden="true">
    <ellipse cx="62" cy="89" rx="58" ry="3.5" ${F('rm-shadow', 0.3)}/>
    <rect x="16" y="84" width="10" height="5" ${F('rm-wood-dk')}/><rect x="98" y="84" width="10" height="5" ${F('rm-wood-dk')}/>
    <path d="M6 85 V34 Q6 6 34 6 H90 Q118 6 118 34 V85 Z" fill="url(#room-g-wood)"/>
    <path d="M12 82 V36 Q12 12 36 12 H88 Q112 12 112 36 V82 Z" ${S('rm-wood-hi', 1.2, 0.8)}/>
    <path d="M18 52 V38 Q18 18 38 18 H86 Q106 18 106 38 V52 Z" fill="url(#room-p-cloth)"/>
    <path d="M40 52 V22 M62 52 V18 M84 52 V22" ${S('rm-wood', 3.2)}/>
    <ellipse cx="62" cy="21" rx="9" ry="4" fill="url(#room-g-brass)"/>
    <text x="62" y="23.4" text-anchor="middle" font-size="5" style="font-family:var(--f-hand);font-weight:700;fill:var(--rm-wood-dk)">زمان</text>
    <rect x="18" y="56" width="88" height="14" rx="3" class="room-dial" ${F('rm-dial')}/>
    <path d="${ticks}" ${S('ink', 0.7, 0.8)}/>
    <path d="M58 57 v12" ${S('brick', 1.2)} class="room-needle"/>
    <circle cx="30" cy="77" r="5.5" fill="url(#room-g-cream)"/><circle cx="94" cy="77" r="5.5" fill="url(#room-g-cream)"/>
    <path d="M30 73 v3 M94 73 v3" ${S('ink-2', 1)}/>
    <path d="M10 34 Q12 12 34 10" ${S('paper', 2, 0.18)}/>
  </svg>`;
}

function commodeArt() {
  const drawer = (y, open) => `<g ${open ? 'class="room-drawer-top"' : ''}>
    ${open ? `<rect x="14" y="${y - 3}" width="150" height="5" ${F('rm-wood-dk')}/><path d="M118 ${y - 2} l16 -6 l9 5 z" ${F('paper')}/>` : ''}
    <rect x="14" y="${y}" width="150" height="44" rx="2" fill="url(#room-g-woodv)"/>
    <rect x="20" y="${y + 6}" width="138" height="32" rx="2" ${S('rm-wood-dk', 1, 0.7)}/>
    <path d="M22 ${y + 37} h134" ${S('rm-wood-hi', 1, 0.6)}/>
    ${[48, 130].map(x => `<path d="M${x - 9} ${y + 22} q9 9 18 0" ${S('mustard-d', 2.2)}/><circle cx="${x - 9}" cy="${y + 22}" r="2.2" fill="url(#room-g-brass)"/><circle cx="${x + 9}" cy="${y + 22}" r="2.2" fill="url(#room-g-brass)"/>`).join('')}
    <path d="M89 ${y + 16} a3 3 0 1 1 0.1 0 l2 8 h-4z" fill="url(#room-g-brass)"/>
  </g>`;
  let lace = 'M24 16 ';
  for (let x = 24; x < 154; x += 10) lace += `q5 12 10 0 `;
  return `<svg viewBox="0 0 178 206" aria-hidden="true">
    <ellipse cx="89" cy="200" rx="92" ry="7" ${F('rm-shadow', 0.35)}/>
    <rect x="6" y="16" width="166" height="164" fill="url(#room-g-wood)"/>
    ${drawer(26, true)}${drawer(76)}${drawer(126)}
    <rect x="2" y="178" width="174" height="10" rx="2" ${F('rm-wood-dk')}/>
    <path d="M10 188 h14 l-3 14 h-8z M154 188 h14 l-3 14 h-8z" ${F('rm-wood-dk')}/>
    <rect x="0" y="6" width="178" height="11" rx="2" ${F('rm-wood-hi')}/>
    <rect x="0" y="14" width="178" height="3" ${F('rm-wood-dk', 0.5)}/>
    <path d="${lace} V8 H24Z" ${F('rm-lace')}/>
    <path d="${lace}" ${S('paper-3', 0.8)}/>
    ${Array.from({ length: 13 }, (_, i) => `<circle cx="${29 + i * 10}" cy="18" r="1.4" ${F('rm-wood', 0.5)}/>`).join('')}
  </svg>`;
}

function tvArt() {
  return `<svg viewBox="0 0 190 418" aria-hidden="true">
    <ellipse cx="95" cy="410" rx="98" ry="7" ${F('rm-shadow', 0.35)}/>
    <path d="M95 98 L36 6 M95 98 L160 14" ${S('rm-iron', 2.8)}/>
    <path d="M95 98 L36 6 M95 98 L160 14" ${S('rm-metal', 1, 0.9)}/>
    <path d="M77 70 L66 53 M113 72 L124 56" ${S('rm-iron', 4.2)}/>
    <circle cx="36" cy="6" r="3.2" ${F('rm-iron')}/><circle cx="160" cy="14" r="3.2" ${F('rm-iron')}/>
    <path d="M60 104 q3 -8 6 0 q3 -8 6 0 q3 -8 6 0 q3 -8 6 0 q3 -8 6 0 q3 -8 6 0 q3 -8 6 0 q3 -8 6 0 q3 -8 6 0 q3 -8 6 0z" ${F('rm-lace')}/>
    <path d="M80 104 q15 -16 30 0z" ${F('rm-bake')}/>
    <path d="M24 330 L12 408 h7 L36 330z M166 330 L178 408 h-7 L154 330z" ${F('rm-wood-dk')}/>
    <path d="M48 330 L44 392 h5 L58 330z M142 330 L146 392 h-5 L132 330z" ${F('rm-wood-dk', 0.7)}/>
    <rect x="10" y="400" width="10" height="7" fill="url(#room-g-brass)"/><rect x="170" y="400" width="10" height="7" fill="url(#room-g-brass)"/>
    <rect x="2" y="104" width="186" height="228" rx="10" fill="url(#room-g-wood)"/>
    <rect x="7" y="109" width="176" height="218" rx="7" ${S('rm-wood-hi', 1.2, 0.7)}/>
    <rect x="12" y="116" width="128" height="110" rx="20" ${F('rm-bezel')}/>
    <rect x="12" y="116" width="128" height="110" rx="20" ${S('mustard-d', 1.2)}/>
    <rect x="20" y="126" width="112" height="90" rx="18" fill="url(#room-g-glass)" class="room-tv-glass"/>
    <g clip-path="url(#room-cp-screen)">
      <rect x="20" y="126" width="112" height="90" class="room-tv-glow" ${F('paper', 0)}/>
      <path d="M30 140 Q50 128 82 130" ${S('paper', 5, 0.16)}/>
      <rect x="96" y="150" width="22" height="34" rx="2" ${S('paper', 1.2, 0.1)}/>
    </g>
    <circle cx="164" cy="140" r="11" ${F('mustard-d')}/><circle cx="164" cy="140" r="9.5" fill="url(#room-g-knob)"/><path d="M164 132 v6" ${S('paper-2', 1.6)}/>
    <circle cx="164" cy="174" r="9" ${F('mustard-d')}/><circle cx="164" cy="174" r="7.6" fill="url(#room-g-knob)"/><path d="M158 170 l4 3" ${S('paper-2', 1.4)}/>
    <rect x="152" y="198" width="24" height="10" rx="2" fill="url(#room-g-brass)"/>
    <text x="164" y="206" text-anchor="middle" font-size="6.5" style="font-family:var(--f-hand);font-weight:700;fill:var(--rm-wood-dk)">زمان</text>
    <rect x="14" y="238" width="162" height="80" rx="4" fill="url(#room-p-cloth)"/>
    ${Array.from({ length: 11 }, (_, i) => `<rect x="${18 + i * 14.6}" y="238" width="5" height="80" ${F('rm-wood')}/>`).join('')}
    <rect x="14" y="238" width="162" height="80" rx="4" ${S('rm-wood-dk', 1.5)}/>
    <path d="M10 112 Q12 106 20 106" ${S('paper', 2, 0.2)}/>
  </svg>`;
}

function lampArt() {
  return `<svg viewBox="0 0 72 80" aria-hidden="true">
    <rect x="33" y="0" width="6" height="8" fill="url(#room-g-brass)"/>
    <path d="M28 8 h16 l2 8 h-20z" fill="url(#room-g-brass)"/>
    <path d="M26 16 h20 Q48 26 66 44 Q36 52 6 44 Q24 26 26 16z" fill="url(#room-g-enamel)"/>
    <path d="M27 18 Q26 28 12 42" ${S('paper', 1.4, 0.3)}/>
    <ellipse cx="36" cy="44" rx="30" ry="5.5" class="room-lamp-rim" ${F('rm-lamp-in')}/>
    <circle cx="36" cy="47" r="7" class="room-bulb" ${F('rm-bulb')}/>
  </svg>`;
}

/** The full room markup. */
export function roomHTML({ tod, lamp, dates, torn, greet }) {
  return `<section class="room" data-room-root data-tod="${tod}" data-lamp="${lamp ? 'on' : 'off'}" aria-label="أوضتي">
  ${defs()}
  <div class="room-scene">
    <div class="room-pl room-wall" style="--d:.35">
      <div class="room-ceiling"></div>
      <svg class="room-wallpaper" aria-hidden="true"><rect width="100%" height="100%" fill="url(#room-p-roll)"/></svg>
      <svg class="room-frieze" aria-hidden="true"><rect width="100%" height="100%" fill="url(#room-p-frieze)"/></svg>
      <div class="room-stains"></div>
      <div class="room-dado"></div>
    </div>
    <div class="room-floor" aria-hidden="true"><div class="room-floor-plane"><div class="room-rug"></div></div></div>
    <div class="room-pl room-board" style="--d:.35">
      <svg class="room-wallart" viewBox="0 0 390 844" aria-hidden="true">${windowArt()}</svg>
      <a class="room-obj" data-obj="calendar" href="#/room/calendar" ${pos(14, 88, 116, 226)} aria-label="النتيجة: ${torn ? 'ورقة النهارده اتقطعت' : 'اقطع ورقة النهارده'}">${calendarArt(dates, torn)}</a>
      <a class="room-obj" data-obj="album" href="#/room/album" ${pos(14, 318, 170, 108)} aria-label="ألبوم الصور">${shelfArt()}</a>
    </div>
    <div class="room-shaft" aria-hidden="true">${Array.from({ length: 8 }, (_, i) => `<i class="room-mote" style="--i:${i}"></i>`).join('')}</div>
    <div class="room-pl room-board" style="--d:.65;--dy:.5">
      <a class="room-obj" data-obj="drawer" href="#/room/drawer" ${pos(6, 500, 178, 206)} aria-label="الدُّرج: الإعدادات">${commodeArt()}</a>
      <button class="room-obj" type="button" data-obj="radio" ${pos(32, 422, 124, 92)} aria-label="الراديو">${radioArt()}</button>
      <a class="room-obj" data-obj="tv" href="#/room/tv" ${pos(194, 296, 190, 418)} aria-label="التليفزيون: إرسال النهارده">${tvArt()}</a>
    </div>
    <div class="room-shade" aria-hidden="true"></div>
    <div class="room-glow" aria-hidden="true"></div>
    <div class="room-pl room-board room-fore" style="--d:1;--dy:1">
      <i class="room-cord" aria-hidden="true"></i>
      <button class="room-obj room-lamp" type="button" data-obj="lamp" ${pos(126, 104, 72, 80)} aria-pressed="${lamp}" aria-label="النجفة">${lampArt()}</button>
    </div>
  </div>
  <header class="room-top">
    <div class="room-title"><h1>أوضتي</h1><p class="hand">${esc(greet)}</p></div>
    <a class="btn dark back" href="#/">ارجع للحارة ←</a>
  </header>
  <p class="room-hint hand" aria-hidden="true">دوس على أي حاجة في الأوضة</p>
  <div class="room-stagehost"></div>
</section>`;
}
