// Drawn pieces shared by the room and its views. Everything is inline SVG coloured with the tokens in
// css/tokens.css (through the --rm-* mixes in css/room.css), so nothing here hard-codes a colour.
export const F = (c, o) => `style="fill:var(--${c})${o != null ? `;opacity:${o}` : ''}"`;
export const S = (c, w = 1, o) => `style="fill:none;stroke:var(--${c});stroke-width:${w}${o != null ? `;opacity:${o}` : ''}"`;

/** The little printed picture on the calendar board: a felucca on the Nile at sunset. */
export function feluccaPrint(id = 'a') {
  return `<svg viewBox="0 0 120 80" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="room-fsky-${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" style="stop-color:var(--dusk)"/><stop offset=".55" style="stop-color:var(--rose)"/><stop offset="1" style="stop-color:var(--mustard)"/></linearGradient></defs>
    <rect width="120" height="80" fill="url(#room-fsky-${id})"/>
    <circle cx="82" cy="52" r="11" ${F('lamp', 0.9)}/>
    <path d="M0 54 Q20 50 40 53 T80 52 T120 54 V60 H0Z" ${F('rm-palm')}/>
    ${[8, 17, 101, 110].map((x, i) => `<path d="M${x} 55 q1 -9 -1 -17" ${S('rm-palm', 1.4)}/><path d="M${x - 1} 38 q-6 -1 -9 3 M${x - 1} 38 q6 -2 9 2 M${x - 1} 38 q-4 -5 -9 -4 M${x - 1} 38 q4 -5 8 -5 M${x - 1} 38 q0 -4 2 -6" ${S('rm-palm', 1.3)}/>`).join('')}
    <rect y="58" width="120" height="22" ${F('teal-d')}/>
    <path d="M70 62 h24 M74 66 h16 M78 70 h10 M66 74 h6 M96 74 h8" ${S('mustard', 1.2, 0.8)}/>
    <path d="M24 70 q14 6 30 0 l-3 4 q-12 3 -24 0z" ${F('rm-palm')}/>
    <path d="M38 70 L38 30" ${S('rm-palm', 1)}/>
    <path d="M38 31 Q50 44 58 66 L39 66 Z" ${F('paper')}/>
    <path d="M38 31 L20 52" ${S('rm-palm', 0.9)}/>
    <path d="M37 34 Q28 50 27 63 L37 63 Z" ${F('paper-2')}/>
  </svg>`;
}

/** Scalloped (deckle-edged) rectangle path, like the border of an old photo print. */
export function deckle(w, h, step = 7, r = 2.2) {
  let d = `M0 0`;
  const side = (x0, y0, x1, y1) => {
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(len / step)), dx = (x1 - x0) / n, dy = (y1 - y0) / n;
    for (let i = 1; i <= n; i++) d += ` A${r} ${r} 0 0 1 ${(x0 + dx * i).toFixed(1)} ${(y0 + dy * i).toFixed(1)}`;
  };
  side(0, 0, w, 0); side(w, 0, w, h); side(w, h, 0, h); side(0, h, 0, 0);
  return d + 'Z';
}

// ---- sepia photo scenes, one per place (viewBox 0 0 160 120) ----
const sky = `<rect width="160" height="120" ${F('rm-sep-3')}/>`;
const SCENES = {
  room: `${sky}<rect y="0" width="160" height="88" ${F('rm-sep-2')}/>
    <rect x="18" y="12" width="44" height="64" ${F('rm-sep-1')}/><rect x="22" y="16" width="36" height="56" ${F('rm-sep-4')}/>
    <path d="M40 16 V72 M22 40 H58" ${S('rm-sep-1', 2)}/>
    <rect x="92" y="18" width="34" height="46" ${F('rm-sep-4')}/><rect x="92" y="18" width="34" height="6" ${F('rm-sep-1')}/>
    <text x="109" y="54" text-anchor="middle" font-size="24" style="font-family:var(--f-poster);fill:var(--rm-sep-0)">٨</text>
    <path d="M109 8 L95 18 M109 8 L123 18" ${S('rm-sep-0', 0.8)}/><circle cx="109" cy="8" r="1.6" ${F('rm-sep-0')}/>
    <rect y="88" width="160" height="32" ${F('rm-sep-1')}/>
    <path d="M100 100 l26 8 l-4 10 l-28 -6z" ${F('rm-sep-4')}/>`,
  cafe: `${sky}<rect width="160" height="76" ${F('rm-sep-2')}/>
    <path d="M10 40 h40 v36 h-40z M112 30 h36 v46 h-36z" ${F('rm-sep-3')}/>
    <ellipse cx="80" cy="84" rx="56" ry="12" ${F('rm-sep-4')}/><rect x="77" y="88" width="6" height="32" ${F('rm-sep-0')}/>
    <path d="M70 56 h20 l-3 26 h-14z" ${F('rm-sep-4')} /><path d="M71 64 h18 l-2 17 h-14z" ${F('rm-sep-0', 0.85)}/>
    <ellipse cx="80" cy="83" rx="14" ry="3" ${F('rm-sep-1')}/>
    <path d="M76 52 q-4 -8 2 -14 q5 -6 0 -12 M84 50 q-3 -7 2 -12" ${S('rm-sep-4', 1.4, 0.8)}/>`,
  books: `${sky}<rect width="160" height="80" ${F('rm-sep-2')}/>
    ${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<rect x="${12 + i * 17}" y="${14 + (i % 3) * 4}" width="14" height="${56 - (i % 3) * 4}" ${F(i % 2 ? 'rm-sep-1' : 'rm-sep-0')}/>`).join('')}
    <rect y="74" width="160" height="46" ${F('rm-sep-1')}/>
    <path d="M30 104 Q56 92 80 100 Q104 92 130 104 L130 82 Q104 72 80 80 Q56 72 30 82Z" ${F('rm-sep-4')}/>
    <path d="M80 80 V100" ${S('rm-sep-0', 1)}/><path d="M40 86 h30 M40 90 h28 M40 94 h30 M90 86 h30 M92 90 h28 M90 94 h26" ${S('rm-sep-1', 0.8)}/>`,
  workshop: `${sky}<rect width="160" height="84" ${F('rm-sep-2')}/>
    <ellipse cx="80" cy="96" rx="50" ry="10" ${F('rm-sep-0')}/><rect y="96" width="160" height="24" ${F('rm-sep-1')}/>
    <path d="M66 88 q-10 -14 2 -30 q4 -6 4 -14 h16 q0 8 4 14 q12 16 2 30z" ${F('rm-sep-4')}/>
    <path d="M70 44 h20" ${S('rm-sep-0', 2)}/><path d="M68 60 q12 4 24 0" ${S('rm-sep-1', 1)}/>`,
  garden: `${sky}<rect width="160" height="84" ${F('rm-sep-2')}/>
    <rect y="84" width="160" height="36" ${F('rm-sep-1')}/>
    <path d="M62 86 h36 l-5 26 h-26z" ${F('rm-sep-0')}/>
    ${[[-16, -30], [-6, -42], [6, -44], [16, -32], [-22, -16], [22, -18], [0, -28]].map(([x, y]) => `<ellipse cx="${80 + x}" cy="${86 + y}" rx="9" ry="5" transform="rotate(${x * 2} ${80 + x} ${86 + y})" ${F('rm-sep-4')}/>`).join('')}
    <path d="M80 86 V50" ${S('rm-sep-0', 1.5)}/>`,
  roof: `<rect width="160" height="120" ${F('rm-sep-4')}/>
    <path d="M0 92 h40 v-18 h24 v18 h96 v28 h-160z" ${F('rm-sep-1')}/><rect x="110" y="60" width="26" height="22" ${F('rm-sep-0')}/>
    <path d="M0 40 Q80 60 160 36" ${S('rm-sep-0', 0.8)}/>
    ${[[30, 30], [52, 22], [76, 34], [100, 18], [120, 28]].map(([x, y]) => `<path d="M${x} ${y} q5 -6 10 0 q5 -6 10 0" ${S('rm-sep-0', 1.6)}/>`).join('')}`,
  post: `${sky}<rect width="160" height="120" ${F('rm-sep-2')}/>
    <g transform="rotate(-6 80 60)"><rect x="34" y="32" width="92" height="58" ${F('rm-sep-4')}/><path d="M34 32 L80 66 L126 32" ${S('rm-sep-1', 1.2)}/>
    <rect x="104" y="38" width="16" height="18" ${F('rm-sep-1')}/><path d="M46 76 h34 M46 82 h26" ${S('rm-sep-0', 1)}/></g>`,
  family: `${sky}<rect width="160" height="120" ${F('rm-sep-2')}/>
    <path d="M52 120 V46 q28 -28 56 0 V120z" ${F('rm-sep-0')}/><path d="M58 120 V50 q22 -22 44 0 V120z" ${F('rm-sep-1')}/>
    <path d="M80 30 v90" ${S('rm-sep-0', 1.5)}/><circle cx="74" cy="84" r="2" ${F('rm-sep-4')}/><circle cx="86" cy="84" r="2" ${F('rm-sep-4')}/>`,
  tv: `${sky}<rect width="160" height="88" ${F('rm-sep-2')}/><rect y="88" width="160" height="32" ${F('rm-sep-1')}/>
    <rect x="44" y="22" width="72" height="62" rx="5" ${F('rm-sep-0')}/><rect x="50" y="28" width="46" height="40" rx="8" ${F('rm-sep-4')}/>
    <path d="M56 36 h34 M56 44 h34 M56 52 h34 M56 60 h34" ${S('rm-sep-1', 2.5, 0.6)}/><circle cx="73" cy="48" r="9" ${S('rm-sep-0', 1.4)}/>
    <circle cx="106" cy="36" r="4" ${F('rm-sep-3')}/><circle cx="106" cy="52" r="4" ${F('rm-sep-3')}/>
    <path d="M50 84 l-4 20 M110 84 l4 20 M80 22 L60 4 M80 22 L104 6" ${S('rm-sep-0', 2)}/>`,
  any: `${sky}<rect width="160" height="120" ${F('rm-sep-2')}/>
    <path d="M80 0 V40" ${S('rm-sep-0', 1)}/><path d="M60 58 L68 40 h24 l8 18z" ${F('rm-sep-0')}/>
    <circle cx="80" cy="62" r="6" ${F('rm-sep-4')}/><ellipse cx="80" cy="110" rx="60" ry="8" ${F('rm-sep-1', 0.6)}/>`,
};
/** A sepia vignette for an album photo, by the place the memory came from. */
export function photoScene(place, n = 0) {
  const body = SCENES[place] || SCENES.any;
  return `<svg viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><radialGradient id="room-vig-${n}" cx="50%" cy="48%" r="70%"><stop offset=".55" style="stop-color:var(--rm-sep-0);stop-opacity:0"/><stop offset="1" style="stop-color:var(--rm-sep-0);stop-opacity:.7"/></radialGradient></defs>
    ${body}
    <rect width="160" height="120" fill="url(#room-vig-${n})"/>
    <path d="M${20 + (n * 37) % 120} 0 l-6 120 M${(n * 53) % 160} 0 l3 120" ${S('rm-sep-4', 0.5, 0.35)}/>
  </svg>`;
}

/** Our own end-of-broadcast test pattern (not any real channel's). */
export function testPattern() {
  const grid = [];
  for (let x = 20; x < 320; x += 25) grid.push(`M${x} 0 V240`);
  for (let y = 8; y < 240; y += 25) grid.push(`M0 ${y} H320`);
  const steps = [0, 1, 2, 3, 4, 5].map(i => `<rect x="${86 + i * 25}" y="96" width="25" height="30" style="fill:color-mix(in oklab, var(--paper) ${100 - i * 20}%, var(--ink))"/>`).join('');
  const grate = (x0, dir) => Array.from({ length: 9 }, (_, i) => `<rect x="${x0 + dir * i * 4 - (dir < 0 ? 2 : 0)}" y="132" width="${1.2 + i * 0.25}" height="28" ${F('paper')}/>`).join('');
  return `<svg class="room-tp" viewBox="0 0 320 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="320" height="240" style="fill:color-mix(in oklab, var(--paper) 46%, var(--ink))"/>
    <path d="${grid.join(' ')}" ${S('paper', 1.4, 0.85)}/>
    ${[[22, 22], [298, 22], [22, 218], [298, 218]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="14" ${F('ink')}/><circle cx="${x}" cy="${y}" r="7" ${F('paper')}/>`).join('')}
    <circle cx="160" cy="120" r="104" ${F('ink', 0.9)}/>
    <circle cx="160" cy="120" r="104" ${S('paper', 3)}/>
    <rect x="96" y="40" width="128" height="40" rx="4" ${F('paper')}/>
    <text x="160" y="70" text-anchor="middle" font-size="28" style="font-family:var(--f-poster);fill:var(--ink)">زمان</text>
    ${steps}
    ${grate(92, 1)}${grate(228, -1)}
    <circle cx="160" cy="146" r="12" ${S('paper', 2)}/><path d="M160 128 V164 M142 146 H178" ${S('paper', 1.5)}/>
    <rect x="104" y="170" width="112" height="26" rx="3" ${F('paper', 0.92)}/>
    <text x="160" y="189" text-anchor="middle" font-size="15" style="font-family:var(--f-ui);font-weight:700;fill:var(--ink)">تليفزيون الحارة</text>
  </svg>`;
}

/** The emblem shown when the set warms up (an antenna mast over a circle). */
export function ident() {
  return `<svg viewBox="0 0 120 120" class="room-ident-mark" aria-hidden="true">
    <circle cx="60" cy="64" r="44" ${S('paper', 2.5)}/><circle cx="60" cy="64" r="34" ${S('paper', 1, 0.6)}/>
    <path d="M60 18 V96 M46 96 L60 30 L74 96 M50 72 H70 M53 56 H67" ${S('paper', 2.5)}/>
    <path d="M38 34 q-8 8 -8 18 M82 34 q8 8 8 18 M30 26 q-12 12 -12 26 M90 26 q12 12 12 26" ${S('paper', 2)}/>
    <circle cx="60" cy="18" r="4" ${F('paper')}/>
  </svg>`;
}
