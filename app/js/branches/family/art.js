// Drawn pieces of grandpa's living room: wallpaper, wall clock, family photo, the tear-off calendar, the little
// recorder on the cabinet, a vase, cassettes and cassette cases. Original drawings; user text only via esc().
import { esc, ar, calendarDates } from '../../core/util.js';
import { tint, tilt } from './bits.js';

const f1 = n => n.toFixed(1);

/** Faded floral wallpaper; sits behind every page (one page at a time, so one pattern id). */
export const wallpaper = () => `<svg class="family-paper" aria-hidden="true" focusable="false"><defs>
  <pattern id="family-wp" width="56" height="72" patternUnits="userSpaceOnUse">
    <rect class="family-wp-bg" width="56" height="72"/>
    <rect class="family-wp-band" width="7" height="72"/><rect class="family-wp-line" x="10" width="1" height="72"/>
    <g transform="translate(32 20)"><path class="family-wp-leaf" d="M0 7q-7-3-10 3q6 3 10-3zM0 7q7-3 10 3q-6 3-10-3z"/><path class="family-wp-stem" d="M0 4v12"/>
      <circle class="family-wp-rose" r="5"/><path class="family-wp-curl" d="M-2.6 .6a2.6 2.6 0 1 1 5.2 0M-1 1.4a1.1 1.1 0 1 1 2.2 0"/></g>
    <g transform="translate(32 56)"><circle class="family-wp-dot" cx="0" cy="-3" r="1.6"/><circle class="family-wp-dot" cx="3" cy="0" r="1.6"/><circle class="family-wp-dot" cx="0" cy="3" r="1.6"/><circle class="family-wp-dot" cx="-3" cy="0" r="1.6"/></g>
  </pattern></defs><rect width="100%" height="100%" fill="url(#family-wp)"/></svg>`;

/** Clock hands for the local time (also used to move them every half minute). */
export function clockHands(d = new Date()) {
  const m = d.getMinutes(), hr = (d.getHours() % 12) + m / 60;
  const hand = (deg, len, cls) => { const a = deg * Math.PI / 180; return `<line class="${cls}" x1="40" y1="60" x2="${f1(40 + Math.sin(a) * len)}" y2="${f1(60 - Math.cos(a) * len)}"/>`; };
  return hand(hr * 30, 10, 'family-ck-hr') + hand(m * 6, 15.5, 'family-ck-mn');
}

/** A wooden pendulum wall clock with Arabic numerals. */
export function clock() {
  const nums = [['١٢', 0], ['٣', 90], ['٦', 180], ['٩', 270]].map(([t, deg]) => { const a = deg * Math.PI / 180; return `<text x="${f1(40 + Math.sin(a) * 14.5)}" y="${f1(60 - Math.cos(a) * 14.5 + 2.6)}">${t}</text>`; }).join('');
  const ticks = Array.from({ length: 12 }, (_, i) => i % 3 ? (a => `<circle cx="${f1(40 + Math.sin(a) * 15)}" cy="${f1(60 - Math.cos(a) * 15)}" r=".9"/>`)(i * Math.PI / 6) : '').join('');
  return `<svg class="family-clock" viewBox="0 0 80 178" role="img" aria-label="ساعة الحيطة">
    <path class="family-wood-d" d="M4 34Q40 -2 76 34z"/><circle class="family-brass" cx="40" cy="8" r="4"/>
    <rect class="family-wood" x="7" y="30" width="66" height="138" rx="4"/>
    <rect class="family-wood-line" x="12" y="35" width="56" height="128" rx="2"/>
    <circle class="family-brass" cx="40" cy="60" r="24"/><circle class="family-ck-face" cx="40" cy="60" r="20.5"/>
    <g class="family-ck-num">${nums}${ticks}</g><g data-family-hands>${clockHands()}</g><circle class="family-ink" cx="40" cy="60" r="1.8"/>
    <rect class="family-glass" x="19" y="92" width="42" height="64" rx="3"/>
    <g class="family-pend"><line class="family-pend-rod" x1="40" y1="92" x2="40" y2="140"/><circle class="family-brass" cx="40" cy="142" r="8"/><circle class="family-shine" cx="37.5" cy="139.5" r="2.4"/></g>
    <rect class="family-glass-sheen" x="19" y="92" width="42" height="64" rx="3"/>
    <rect class="family-wood-d" x="3" y="166" width="74" height="9" rx="2"/>
  </svg>`;
}

/** An oval gilt frame with an old sepia studio photo: grandma, grandpa and a child. */
export const photo = () => `<svg class="family-photo" viewBox="0 0 120 146" role="img" aria-label="صورة العيلة القديمة">
  <defs><clipPath id="family-ph-clip"><ellipse cx="60" cy="76" rx="44" ry="56"/></clipPath>
    <radialGradient id="family-ph-bg" cx=".5" cy=".38" r=".7"><stop class="family-ph-s1" offset="0"/><stop class="family-ph-s2" offset="1"/></radialGradient></defs>
  <path class="family-cord" d="M30 30L60 4L90 30"/><circle class="family-brass" cx="60" cy="4" r="3"/>
  <ellipse class="family-brass" cx="60" cy="76" rx="56" ry="68"/>
  <ellipse class="family-frame-beads" cx="60" cy="76" rx="51" ry="63"/>
  <ellipse class="family-brass-d" cx="60" cy="76" rx="46.5" ry="58.5"/>
  <g clip-path="url(#family-ph-clip)">
    <rect x="10" y="14" width="100" height="126" fill="url(#family-ph-bg)"/>
    <path class="family-ph-3" d="M10 112q50-14 100 0v30H10z"/>
    <path class="family-ph-2" d="M18 140c1-26 9-36 26-38c17 2 25 12 26 38z"/>
    <path class="family-ph-1" d="M31 86c-1-17 26-17 26 0c0 9-5 17-13 17s-13-8-13-17z"/>
    <ellipse class="family-ph-skin" cx="44" cy="86" rx="8.2" ry="9.5"/>
    <path class="family-ph-1" d="M54 140c1-28 9-38 25-40c16 2 24 12 25 40z"/>
    <path class="family-ph-skin" d="M74 100l5 9l5-9z"/>
    <ellipse class="family-ph-skin" cx="79" cy="85" rx="9.5" ry="11"/>
    <path class="family-ph-1" d="M69.5 82c0-11 19-11 19 0c-3-4-16-4-19 0z"/>
    <path class="family-ph-line" d="M74 91.5q5 2.6 10 0M71.5 84.5h6M80.5 84.5h6"/>
    <path class="family-ph-2" d="M46 140c1-14 6-20 14-21c8 1 13 7 14 21z"/>
    <ellipse class="family-ph-skin" cx="60" cy="110" rx="7" ry="8"/>
    <path class="family-ph-1" d="M53 108c0-9 14-9 14 0c-2-3-12-3-14 0z"/>
    <ellipse class="family-ph-glare" cx="44" cy="44" rx="20" ry="30"/>
  </g>
</svg>`;

/** The tear-off wall calendar («النتيجة») showing today. */
export function calendar(d = new Date()) {
  const c = calendarDates(d);
  return `<div class="family-cal" role="img" aria-label="${esc(`النتيجة: ${c.weekday} ${c.day} ${c.month}`)}">
    <span class="family-cal-top">${esc(c.month)}</span><b class="family-cal-day">${esc(c.day)}</b><span class="family-cal-wd">${esc(c.weekday)}</span>
  </div>`;
}

/** The small recorder that sits on the cabinet (tap it to record). */
export function smallRecorder() {
  const dots = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) dots.push(`<circle cx="${18 + c * 8.4}" cy="${40 + r * 8.4}" r="2.1"/>`);
  return `<svg class="family-mini" viewBox="0 0 160 104" aria-hidden="true">
    <path class="family-chrome-line" d="M44 24V14q0-7 7-7h58q7 0 7 7v10"/>
    <rect class="family-bake" x="3" y="20" width="154" height="80" rx="11"/>
    <rect class="family-brass" x="3" y="20" width="154" height="9" rx="4"/>
    <rect class="family-chrome" x="10" y="33" width="58" height="50" rx="6"/><g class="family-grille-dots">${dots.join('')}</g>
    <rect class="family-mini-door" x="76" y="34" width="74" height="40" rx="4"/>
    <rect class="family-mini-label" x="82" y="39" width="62" height="30" rx="2"/>
    <rect class="family-mini-win" x="94" y="47" width="38" height="14" rx="2"/>
    <circle class="family-mini-hub" cx="101" cy="54" r="4.5"/><circle class="family-mini-hub" cx="125" cy="54" r="4.5"/>
    <g class="family-mini-keys"><rect class="family-mini-rec" x="78" y="80" width="15" height="12" rx="2"/><rect x="96" y="80" width="15" height="12" rx="2"/><rect x="114" y="80" width="15" height="12" rx="2"/><rect x="132" y="80" width="15" height="12" rx="2"/></g>
    <rect class="family-bake" x="14" y="99" width="16" height="4" rx="2"/><rect class="family-bake" x="130" y="99" width="16" height="4" rx="2"/>
  </svg>`;
}

/** A pressed-glass vase with plastic flowers, very seventies. */
export const vase = () => `<svg class="family-vase" viewBox="0 0 44 96" aria-hidden="true">
  <path class="family-stem" d="M22 60C20 40 12 30 8 18M22 60C22 40 24 26 22 8M22 60C26 42 32 32 37 22"/>
  <path class="family-leaf" d="M15 38q-9-2-10 6q7 1 10-6zM28 40q9-4 11 3q-7 2-11-3z"/>
  <circle class="family-flower-a" cx="8" cy="17" r="6"/><circle class="family-flower-c" cx="8" cy="17" r="2.2"/>
  <circle class="family-flower-b" cx="22" cy="8" r="7"/><circle class="family-flower-c" cx="22" cy="8" r="2.5"/>
  <circle class="family-flower-a" cx="37" cy="21" r="5.5"/><circle class="family-flower-c" cx="37" cy="21" r="2"/>
  <path class="family-vase-glass" d="M13 58h18c0 8 7 12 7 22c0 10-7 15-16 15S6 90 6 80c0-10 7-14 7-22z"/>
  <path class="family-vase-shine" d="M11 76q0-8 5-12"/>
</svg>`;

export const PACK = [11.5, 29];
/** Radius of the wound tape for a fraction f of the tape (area grows with the length of tape). */
export const packR = f => f1(Math.sqrt(PACK[0] ** 2 + Math.max(0, Math.min(1, f)) * (PACK[1] ** 2 - PACK[0] ** 2)));

const hub = (cx, cy) => `<g class="family-c-hub" style="transform-origin:${cx}px ${cy}px">
  <circle class="family-c-hub-ring" cx="${cx}" cy="${cy}" r="9.5"/><circle class="family-c-hub-hole" cx="${cx}" cy="${cy}" r="5.4"/>
  ${[0, 60, 120, 180, 240, 300].map(a => { const r = a * Math.PI / 180; return `<line x1="${f1(cx + Math.sin(r) * 3)}" y1="${f1(cy - Math.cos(r) * 3)}" x2="${f1(cx + Math.sin(r) * 5.8)}" y2="${f1(cy - Math.cos(r) * 5.8)}"/>`; }).join('')}
</g>`;

/** A cassette with a hand-written paper label. p: how much of the tape has run (0 rewound, 1 at the end). */
export function cassette({ who = '', date = '', id = '', p = 0, big = false } = {}) {
  return `<span class="family-tape${big ? ' family-tape-big' : ''}" style="--tint:${tint(id || who || 'x')}">
    <svg viewBox="0 0 200 126" aria-hidden="true" focusable="false">
      <rect class="family-c-shell" x="2" y="2" width="196" height="122" rx="9"/>
      <rect class="family-c-back" x="40" y="38" width="120" height="44" rx="4"/>
      <circle class="family-c-pack" data-pack="a" cx="66" cy="60" r="${packR(1 - p)}"/><circle class="family-c-pack" data-pack="b" cx="134" cy="60" r="${packR(p)}"/>
      <path class="family-c-label" fill-rule="evenodd" d="M12 9h176v87H12zM50 44v32h100V44z"/>
      <rect class="family-c-stripe" x="12" y="9" width="176" height="7"/><rect class="family-c-stripe" x="12" y="89" width="176" height="3"/>
      <path class="family-c-rule" d="M22 39h156M24 84h152"/>
      <rect class="family-c-win" x="50" y="44" width="100" height="32" rx="3"/>
      <text class="family-c-side" x="26" y="70">A</text>
      ${hub(66, 60)}${hub(134, 60)}
      <path class="family-c-base" d="M42 124l7-21h102l7 21z"/>
      <circle class="family-c-hole" cx="72" cy="115" r="3.4"/><circle class="family-c-hole" cx="128" cy="115" r="3.4"/><rect class="family-c-hole" x="93" y="110" width="14" height="8" rx="2"/>
      <circle class="family-c-screw" cx="8" cy="8" r="2.4"/><circle class="family-c-screw" cx="192" cy="8" r="2.4"/><circle class="family-c-screw" cx="8" cy="118" r="2.4"/><circle class="family-c-screw" cx="192" cy="118" r="2.4"/>
    </svg>
    <span class="family-tape-who" data-family-who>${esc(who)}</span>
    ${big ? `<span class="family-tape-date" data-family-date>${esc(date)}</span>` : ''}
  </span>`;
}

/** A cassette case standing on the wall shelf in the room. */
export const caseLink = (t, date) => `<a class="family-case" href="#/family/tape/${esc(t.id)}" data-id="${esc(t.id)}" style="--tint:${tint(t.id)};--tilt:${tilt(t.id)}" aria-label="${esc(`شريط ${t.who}، ${date}`)}">
  <span class="family-case-card"><b>${esc(t.who)}</b><small>${esc(date)}</small></span></a>`;

export const ICON = {
  rec: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5l13 7.5-13 7.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5.5" y="4.5" width="4.6" height="15" rx="1"/><rect x="13.9" y="4.5" width="4.6" height="15" rx="1"/></svg>',
  stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="1.5"/></svg>',
};

/** The VU meter face; the needle turns around (70, 88). */
export function vuMeter() {
  const ticks = [-42, -32, -22, -12, -2, 8, 16, 24, 33, 42].map((deg, i) => { const a = deg * Math.PI / 180, r1 = 62, r2 = i % 2 ? 57 : 55; return `<line class="${deg > 20 ? 'family-vu-hot' : ''}" x1="${f1(70 + Math.sin(a) * r1)}" y1="${f1(88 - Math.cos(a) * r1)}" x2="${f1(70 + Math.sin(a) * r2)}" y2="${f1(88 - Math.cos(a) * r2)}"/>`; }).join('');
  const nums = [[-42, '٢٠'], [-22, '١٠'], [-2, '٥'], [16, '٠'], [33, '+٣']].map(([deg, t]) => { const a = deg * Math.PI / 180; return `<text x="${f1(70 + Math.sin(a) * 50)}" y="${f1(88 - Math.cos(a) * 50 + 2)}">${t}</text>`; }).join('');
  return `<svg class="family-vu-svg" viewBox="0 0 140 76" aria-hidden="true" focusable="false">
    <defs><clipPath id="family-vu-clip"><rect x="7" y="7" width="126" height="62" rx="3"/></clipPath></defs>
    <rect class="family-vu-bezel" x="1" y="1" width="138" height="74" rx="7"/>
    <rect class="family-vu-face" x="7" y="7" width="126" height="62" rx="3"/>
    <path class="family-vu-arc" d="M28.5 41.9A62 62 0 0 1 111.5 41.9"/>
    <path class="family-vu-red" d="M95.2 31.4A62 62 0 0 1 111.5 41.9"/>
    <g class="family-vu-ticks">${ticks}</g><g class="family-vu-nums">${nums}</g>
    <text class="family-vu-name" x="70" y="56">الصوت</text>
    <g clip-path="url(#family-vu-clip)"><g class="family-vu-needle" style="transform-origin:70px 88px;transform:rotate(-46deg)"><line x1="70" y1="88" x2="70" y2="20"/></g></g>
    <rect class="family-vu-base" x="7" y="62" width="126" height="7"/>
  </svg>`;
}
