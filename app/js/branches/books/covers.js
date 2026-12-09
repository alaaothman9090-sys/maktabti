// Procedural vintage covers. Every book id gives the same cover on every phone (seeded RNG): a layout family,
// a faded print palette from tokens.css, a small painted motif, a made-up series and a price in قروش, then the
// years: sun fade, foxing, rubbed corners, a tea ring, sometimes a torn corner or a lending-library stamp.
// Original designs only: no real publisher's layout, logo or name. No religious symbols.
import { seeded, esc, ar, pick } from '../../core/util.js';

const W = 300, H = 450;
const V = n => `var(--${n})`;
const F = (c, o) => `style="fill:${V(c)}${o != null ? `;opacity:${o}` : ''}"`;
const S = (c, w, o, more = '') => `style="fill:none;stroke:${V(c)};stroke-width:${w}${o != null ? `;opacity:${o}` : ''}${more}"`;
const n1 = x => Math.round(x * 10) / 10;
const FAM = { poster: 'Rakkas', hand: 'Ruqaa', ui: 'Messiri', read: 'Amiri' };
const CSSF = { Rakkas: 'var(--f-poster)', Ruqaa: 'var(--f-hand)', Messiri: 'var(--f-ui)', Amiri: 'var(--f-read)' };

// ---------- palettes (token names). g ground, d darker, fg title on ground, lt light panel, acc ornament, tt title on panel
const P = {
  teal: { g: 'teal', d: 'teal-d', fg: 'paper', lt: 'paper', acc: 'mustard', tt: 'teal-d' },
  brick: { g: 'brick', d: 'brick-d', fg: 'paper', lt: 'paper', acc: 'mustard', tt: 'brick-d' },
  mustard: { g: 'mustard', d: 'mustard-d', fg: 'ink', lt: 'paper', acc: 'brick-d', tt: 'brick-d' },
  rose: { g: 'rose', d: 'brick', fg: 'night', lt: 'paper', acc: 'teal-d', tt: 'night' },
  olive: { g: 'olive', d: 'ink', fg: 'paper', lt: 'paper-2', acc: 'mustard', tt: 'ink' },
  night: { g: 'night', d: 'night-2', fg: 'lamp', lt: 'paper', acc: 'mustard', tt: 'night' },
  dusk: { g: 'dusk', d: 'night', fg: 'paper', lt: 'paper', acc: 'rose', tt: 'dusk' },
  paper: { g: 'paper-2', d: 'paper-3', fg: 'brick-d', lt: 'paper', acc: 'teal-d', tt: 'brick-d' },
  tealD: { g: 'teal-d', d: 'night', fg: 'paper', lt: 'paper-2', acc: 'rose', tt: 'teal-d' },
  sky: { g: 'sky', d: 'teal-d', fg: 'night', lt: 'paper', acc: 'brick', tt: 'night' },
  maroon: { g: 'brick-d', d: 'ink', fg: 'mustard', lt: 'paper', acc: 'mustard', tt: 'brick-d' },
};
const PALS = {
  deco: ['teal', 'night', 'brick', 'olive', 'dusk', 'tealD', 'maroon', 'mustard'],
  geo: ['brick', 'teal', 'olive', 'night', 'maroon', 'tealD', 'dusk', 'mustard'],
  poster: ['mustard', 'rose', 'teal', 'brick', 'sky', 'paper', 'dusk'],
  cloth: ['maroon', 'tealD', 'olive', 'night', 'dusk'],
  panel: ['paper', 'mustard', 'teal', 'brick', 'rose', 'olive', 'night', 'sky'],
  pulp: ['mustard', 'rose', 'sky', 'teal', 'brick', 'paper'],
  cameo: ['teal', 'brick', 'olive', 'rose', 'dusk', 'night', 'maroon', 'tealD', 'paper'],
};
const FAMS = {
  novel: ['deco', 'geo', 'poster', 'cloth', 'panel', 'pulp'],
  bio: ['cameo', 'cameo', 'cameo', 'cloth', 'deco'],
  engine: ['cloth', 'panel', 'deco', 'geo', 'poster'],
};
const SERIES = {
  novel: ['سلسلة روايات الحارة', 'روايات المغربية', 'مكتبة الفانوس', 'كتاب القرش', 'روايات الترام', 'حكايات آخر الليل'],
  bio: ['سلسلة ناس عاشوا بجد', 'أعلام وحكايات', 'مكتبة السِّيَر الصغيرة'],
  engine: ['روايات من ورا البحر', 'حكايات بلاد برّه', 'مترجمات الحارة'],
};
export const MOTIFS = ['nile', 'palms', 'moon', 'city', 'lamp', 'tram', 'sea', 'pyramids'];
const HINTS = [[/إسكندري|بحري|ترام|سليم/, 'tram'], [/مراي|سراب|صدى/, 'moon'], [/إمبابة|جنيه|منى/, 'nile'], [/هولمز|شرلوك|لغز/, 'lamp'], [/بطوطة|رحل|سفر/, 'sea'], [/بنك|شركات|اقتصاد/, 'city']];

export const splitTitle = t => { const i = String(t).search(/[:：]/); return i > 0 ? [t.slice(0, i).trim(), t.slice(i + 1).trim()] : [String(t).trim(), '']; };
const price = r => { const n = pick([3, 5, 5, 7, 10, 10, 12, 15, 15, 20, 25], r); return `التمن ${ar(n)} ${n <= 10 ? 'قروش' : 'قرش'}`; };

const cache = new Map();
/** The deterministic design of one book's cover and spine. */
export function spec(book) {
  if (cache.has(book.id)) return cache.get(book.id);
  const r = seeded(`cover:${book.id}`);
  const kind = FAMS[book.src] ? book.src : 'novel';
  const fam = pick(FAMS[kind], r);
  const p = P[pick(PALS[fam], r)];
  const hint = HINTS.find(([re]) => re.test(`${book.t} ${book.blurb || ''}`));
  const s = {
    fam, p, kind, r,
    motif: hint && r() < 0.75 ? hint[1] : pick(MOTIFS, r),
    series: pick(SERIES[kind], r),
    num: 3 + Math.floor(r() * 140),
    price: price(r),
    torn: r() < 0.28 ? (r() < 0.5 ? 'tl' : 'bl') : '',
    tornA: 34 + r() * 40, tornB: 30 + r() * 46,
    stamp: r() < 0.34, stampNo: 100 + Math.floor(r() * 880), stampAt: [70 + r() * 160, 250 + r() * 140, -20 + r() * 40],
    ring: r() < 0.3, ringAt: [60 + r() * 180, 60 + r() * 330, 26 + r() * 14],
    fade: 0.07 + r() * 0.13,
    fox: Array.from({ length: 7 + Math.floor(r() * 16) }, () => [r() * W, r() * H, 2 + r() * r() * 11]),
    label: r() < 0.45,
    // spine
    sh: 0.8 + r() * 0.18,
    call: r() < 0.4,
    bands: 2 + Math.floor(r() * 3),
  };
  // thicker books for more chapters; never thinner than a 44px touch target
  s.sw = Math.round(Math.min(64, (kind === 'bio' ? 44 : kind === 'engine' ? 46 : 42) + (kind === 'bio' ? 0 : (book.chapters || 1) * 1.4) + r() * 6));
  cache.set(book.id, s);
  return s;
}

// ---------- text fitting with the real fonts (canvas measure), balanced lines ----------
let mc;
const tw = (text, font) => { mc ||= document.createElement('canvas').getContext('2d'); mc.font = font; return mc.measureText(text).width; };
function partition(words, font, w, n) {
  const ww = words.map(x => tw(x, font)), sp = tw(' ', font), N = words.length;
  const width = (i, j) => { let s = sp * (j - i - 1); for (let k = i; k < j; k++) s += ww[k]; return s; };
  // dp[k][j]: best max width for the first j words in k lines
  const dp = Array.from({ length: n + 1 }, () => Array(N + 1).fill(Infinity)), cut = Array.from({ length: n + 1 }, () => Array(N + 1).fill(0));
  dp[0][0] = 0;
  for (let k = 1; k <= n; k++) for (let j = k; j <= N; j++) for (let i = k - 1; i < j; i++) {
    const v = Math.max(dp[k - 1][i], width(i, j));
    if (v < dp[k][j]) { dp[k][j] = v; cut[k][j] = i; }
  }
  if (dp[n][N] > w) return null;
  const out = []; let j = N;
  for (let k = n; k > 0; k--) { const i = cut[k][j]; out.unshift(words.slice(i, j).join(' ')); j = i; }
  return out;
}
/** Fit text into width w with at most `lines` lines; returns { fs, ls }. */
export function fit(text, { fam = FAM.poster, max = 40, min = 14, w = 240, lines = 3, weight = 400 } = {}) {
  const words = String(text).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return { fs: min, ls: [] };
  for (let fs = max; fs >= min; fs--) {
    const font = `${weight} ${fs}px ${fam}`;
    for (let n = 1; n <= Math.min(lines, words.length); n++) { const ls = partition(words, font, w, n); if (ls) return { fs, ls }; }
  }
  const font = `${weight} ${min}px ${fam}`;
  return { fs: min, ls: partition(words, font, Infinity, Math.min(lines, words.length)) || [text] };
}
export const measure = (text, fs, fam = FAM.poster, weight = 400) => tw(text, `${weight} ${fs}px ${fam}`);

/** Lines of text centred on (x, cy). */
function txt(ls, { x = 150, cy, fs, lh = 1.2, fam = FAM.poster, fill, weight, o, anchor = 'middle', more = '' }) {
  const step = fs * lh, y0 = cy - ((ls.length - 1) * step) / 2 + fs * 0.3;
  const st = `font-family:${CSSF[fam] || fam};font-size:${n1(fs)}px;${weight ? `font-weight:${weight};` : ''}fill:${V(fill)}${o != null ? `;opacity:${o}` : ''}`;
  return ls.map((l, i) => `<text x="${n1(x)}" y="${n1(y0 + i * step)}" text-anchor="${anchor}" style="${st}" ${more}>${esc(l)}</text>`).join('');
}
const line = (s, o) => txt([s], o);

// ---------- ornaments ----------
function fan(cx, cy, a0, R, c) {
  let o = '';
  for (let i = 0; i <= 6; i++) {
    const a = ((a0 + i * 15) * Math.PI) / 180, c1 = Math.cos(a), s1 = Math.sin(a);
    o += `<line x1="${n1(cx + c1 * R * 0.3)}" y1="${n1(cy + s1 * R * 0.3)}" x2="${n1(cx + c1 * R * (i % 2 ? 0.78 : 1))}" y2="${n1(cy + s1 * R * (i % 2 ? 0.78 : 1))}" ${S(c, 1.6)}/>`;
  }
  const arc = rr => { const a = (a0 * Math.PI) / 180, b = ((a0 + 90) * Math.PI) / 180; return `<path d="M${n1(cx + Math.cos(a) * rr)} ${n1(cy + Math.sin(a) * rr)} A${rr} ${rr} 0 0 1 ${n1(cx + Math.cos(b) * rr)} ${n1(cy + Math.sin(b) * rr)}" ${S(c, 1.2)}/>`; };
  return o + arc(R * 0.3) + arc(R * 1.08) + `<circle cx="${cx}" cy="${cy}" r="${n1(R * 0.18)}" ${F(c)}/>`;
}
function stepped(x, y, w, h, st) {
  return `M${x + st} ${y}H${x + w - st}V${y + st}H${x + w}V${y + h - st}H${x + w - st}V${y + h}H${x + st}V${y + h - st}H${x}V${y + st}H${x + st}Z`;
}
function scallop(cx, cy, rx, ry, n) {
  const pt = i => { const a = (i / n) * Math.PI * 2 - Math.PI / 2; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; };
  let d = `M${pt(0).map(n1).join(' ')}`;
  for (let i = 0; i < n; i++) { const [x0, y0] = pt(i), [x1, y1] = pt(i + 1), r = Math.hypot(x1 - x0, y1 - y0) / 2; d += `A${n1(r)} ${n1(r)} 0 0 1 ${n1(x1)} ${n1(y1)}`; }
  return d + 'Z';
}
function fleuron(cx, cy, c, k = 1) {
  const s = (dx) => `M${cx + dx * 12 * k} ${cy}C${cx + dx * 26 * k} ${cy - 14 * k} ${cx + dx * 46 * k} ${cy - 8 * k} ${cx + dx * 44 * k} ${cy + 3 * k}C${cx + dx * 42 * k} ${cy + 12 * k} ${cx + dx * 30 * k} ${cy + 9 * k} ${cx + dx * 33 * k} ${cy + 2 * k}`;
  return `<path d="${s(1)}" ${S(c, 2 * k, null, ';stroke-linecap:round')}/><path d="${s(-1)}" ${S(c, 2 * k, null, ';stroke-linecap:round')}/>`
    + `<path d="M${cx} ${cy - 7 * k}L${cx + 7 * k} ${cy}L${cx} ${cy + 7 * k}L${cx - 7 * k} ${cy}Z" ${F(c)}/>`
    + `<circle cx="${cx + 54 * k}" cy="${cy}" r="${2.4 * k}" ${F(c)}/><circle cx="${cx - 54 * k}" cy="${cy}" r="${2.4 * k}" ${F(c)}/>`;
}
function ribbon(cy, w, h, fill, edge) {
  const x0 = 150 - w / 2, x1 = 150 + w / 2, t = 12;
  return `<path d="M${x0 - t} ${cy - h / 2 + 6}H${x0 + 4}V${cy + h / 2 + 6}H${x0 - t}L${x0 - t + 8} ${cy + 3}Z" ${F(edge)}/>`
    + `<path d="M${x1 + t} ${cy - h / 2 + 6}H${x1 - 4}V${cy + h / 2 + 6}H${x1 + t}L${x1 + t - 8} ${cy + 3}Z" ${F(edge)}/>`
    + `<rect x="${x0}" y="${cy - h / 2}" width="${w}" height="${h}" ${F(fill)}/>`;
}
function sunrise(cx, cy, R, c) {
  let o = '';
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI + (i / 12) * Math.PI, l = i % 2 ? R * 1.25 : R * 1.6;
    o += `<line x1="${n1(cx + Math.cos(a) * (R + 5))}" y1="${n1(cy + Math.sin(a) * (R + 5))}" x2="${n1(cx + Math.cos(a) * l)}" y2="${n1(cy + Math.sin(a) * l)}" ${S(c, 2)}/>`;
  }
  return o + `<path d="M${cx - R} ${cy}A${R} ${R} 0 0 1 ${cx + R} ${cy}Z" ${F(c)}/><line x1="${cx - R * 1.9}" y1="${cy + 0.5}" x2="${cx + R * 1.9}" y2="${cy + 0.5}" ${S(c, 2)}/>`;
}

// ---------- small painted scenes (also the backdrops of صندوق الدنيا) ----------
// c: { sky1, sky2, sun, far, near, lt, water, acc } token names. Draws in a w×h box at the origin.
export function motif(name, w, h, c, r, u) {
  const g = `${u}g`, sky = c.sky1 ? `<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${V(c.sky1)}"/><stop offset="1" style="stop-color:${V(c.sky2 || c.sky1)}"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#${g})"/>` : '';
  const R = (a, b) => a + r() * (b - a);
  const hz = h * R(0.58, 0.68);
  const clouds = (n, y0, y1) => { let o = ''; for (let i = 0; i < n; i++) { const x = R(0, w), y = R(y0, y1), s = R(0.6, 1.3); o += `<g ${F(c.lt, R(0.25, 0.5))}><ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(26 * s)}" ry="${n1(6 * s)}"/><ellipse cx="${n1(x + 10 * s)}" cy="${n1(y - 5 * s)}" rx="${n1(14 * s)}" ry="${n1(7 * s)}"/></g>`; } return o; };
  const sunDisc = (x, y, rr, stripes) => {
    let o = `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(rr * 1.7)}" ${F(c.sun, 0.18)}/><circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(rr)}" ${F(c.sun)}/>`;
    if (stripes) for (let i = 1; i <= 3; i++) o += `<rect x="${n1(x - rr)}" y="${n1(y + rr * (0.15 + i * 0.22))}" width="${n1(rr * 2)}" height="${n1(rr * 0.07 + i * 0.6)}" ${F(c.sky2 || c.sky1)}/>`;
    return o;
  };
  const palm = (x, y, hh, lean, col) => {
    const tx = x + lean, ty = y - hh;
    let o = `<path d="M${n1(x - 3)} ${n1(y)}Q${n1(x + lean * 0.2)} ${n1(y - hh * 0.5)} ${n1(tx - 1.5)} ${n1(ty)}L${n1(tx + 1.5)} ${n1(ty)}Q${n1(x + lean * 0.2 + 4)} ${n1(y - hh * 0.5)} ${n1(x + 3)} ${n1(y)}Z" ${F(col)}/>`;
    const L = hh * 0.42;
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + (i - 3.5) * 0.42 + R(-0.1, 0.1), ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.7 + L * 0.35;
      const mx = tx + Math.cos(a) * L * 0.55, my = ty + Math.sin(a) * L * 0.55 - 4;
      o += `<path d="M${n1(tx)} ${n1(ty)}Q${n1(mx)} ${n1(my - 4)} ${n1(ex)} ${n1(ey)}Q${n1(mx)} ${n1(my + 3)} ${n1(tx)} ${n1(ty + 2)}Z" ${F(col)}/>`;
    }
    return o;
  };
  const roofs = (y, col, lit, tall = 0.35) => {
    let o = '', x = -6;
    while (x < w + 6) {
      const bw = R(26, 54), bh = R(h * 0.12, h * tall);
      o += `<rect x="${n1(x)}" y="${n1(y - bh)}" width="${n1(bw + 1)}" height="${n1(bh + 2)}" ${F(col)}/>`;
      if (r() < 0.45) o += `<rect x="${n1(x + bw * 0.2)}" y="${n1(y - bh - 9)}" width="11" height="9" ${F(col)}/><ellipse cx="${n1(x + bw * 0.2 + 5.5)}" cy="${n1(y - bh - 9)}" rx="5.5" ry="2" ${F(col)}/>`;
      if (r() < 0.4) { const ax = x + bw * 0.7; o += `<path d="M${n1(ax)} ${n1(y - bh)}V${n1(y - bh - 16)}M${n1(ax - 7)} ${n1(y - bh - 13)}H${n1(ax + 7)}M${n1(ax - 5)} ${n1(y - bh - 9)}H${n1(ax + 5)}" ${S(col, 1.2)}/>`; }
      if (lit) for (let k = 0; k < 3; k++) if (r() < 0.45) o += `<rect x="${n1(x + R(4, bw - 9))}" y="${n1(y - bh + R(6, bh - 10))}" width="5" height="7" ${F(lit)}/>`;
      x += bw + R(-2, 4);
    }
    return o;
  };
  let o = sky;
  if (name === 'nile') {
    o += clouds(2, h * 0.1, h * 0.35) + sunDisc(R(w * 0.2, w * 0.8), hz - h * 0.08, h * 0.1, true);
    o += `<path d="M0 ${n1(hz)}Q${n1(w * 0.3)} ${n1(hz - 7)} ${n1(w * 0.6)} ${n1(hz - 3)}T${w} ${n1(hz - 4)}V${n1(hz + 3)}H0Z" ${F(c.far)}/>`;
    for (let i = 0; i < 4; i++) o += palm(R(0, w), hz - 2, R(h * 0.12, h * 0.2), R(-5, 5), c.far);
    o += `<rect y="${n1(hz + 2)}" width="${w}" height="${n1(h - hz)}" ${F(c.water)}/>`;
    for (let i = 0; i < 9; i++) o += `<rect x="${n1(R(0, w - 30))}" y="${n1(R(hz + 8, h - 6))}" width="${n1(R(10, 34))}" height="1.6" ${F(c.lt, 0.45)}/>`;
    const mx = R(w * 0.35, w * 0.65), hy = hz + (h - hz) * 0.45, s = h / 220;
    o += `<path d="M${n1(mx - 40 * s)} ${n1(hy - 6 * s)}Q${n1(mx)} ${n1(hy + 10 * s)} ${n1(mx + 42 * s)} ${n1(hy - 8 * s)}L${n1(mx + 30 * s)} ${n1(hy + 4 * s)}Q${n1(mx)} ${n1(hy + 11 * s)} ${n1(mx - 30 * s)} ${n1(hy + 2 * s)}Z" ${F(c.near)}/>`;
    o += `<path d="M${n1(mx + 2 * s)} ${n1(hy - 4 * s)}V${n1(hy - 78 * s)}" ${S(c.near, 2.2 * s)}/>`;
    o += `<path d="M${n1(mx + 34 * s)} ${n1(hy - 10 * s)}L${n1(mx - 34 * s)} ${n1(hy - 118 * s)}Q${n1(mx - 46 * s)} ${n1(hy - 60 * s)} ${n1(mx - 36 * s)} ${n1(hy - 12 * s)}Z" ${F(c.lt)}/>`;
    o += `<path d="M${n1(mx - 14 * s)} ${n1(hy - 85 * s)}L${n1(mx - 20 * s)} ${n1(hy - 14 * s)}M${n1(mx + 8 * s)} ${n1(hy - 48 * s)}L${n1(mx + 4 * s)} ${n1(hy - 12 * s)}" ${S(c.near, 0.9 * s, 0.35)}/>`;
    o += `<path d="M${n1(mx + 36 * s)} ${n1(hy - 9 * s)}L${n1(mx - 36 * s)} ${n1(hy - 122 * s)}" ${S(c.near, 1.6 * s)}/>`;
  } else if (name === 'palms') {
    o += sunDisc(R(w * 0.25, w * 0.75), hz - h * 0.15, h * 0.13, false) + clouds(2, h * 0.08, h * 0.3);
    o += `<path d="M0 ${n1(hz)}Q${n1(w * 0.5)} ${n1(hz - 16)} ${w} ${n1(hz + 2)}V${h}H0Z" ${F(c.far)}/>`;
    for (let i = 0; i < 3; i++) o += palm(R(w * 0.1, w * 0.9), hz + 4, R(h * 0.12, h * 0.2), R(-4, 4), c.far);
    o += `<path d="M0 ${n1(h * 0.86)}Q${n1(w * 0.4)} ${n1(h * 0.8)} ${w} ${n1(h * 0.88)}V${h}H0Z" ${F(c.near)}/>`;
    o += palm(w * R(0.12, 0.3), h * 0.88, h * 0.62, R(6, 18), c.near) + palm(w * R(0.66, 0.86), h * 0.9, h * 0.5, R(-16, -6), c.near) + palm(w * R(0.45, 0.55), h * 0.9, h * 0.36, R(-6, 6), c.near);
  } else if (name === 'moon') {
    for (let i = 0; i < 26; i++) o += `<circle cx="${n1(R(0, w))}" cy="${n1(R(0, hz * 0.85))}" r="${n1(R(0.5, 1.5))}" ${F(c.lt, R(0.4, 0.9))}/>`;
    const mx = R(w * 0.25, w * 0.75), my = h * R(0.2, 0.32), mr = h * 0.11;
    o += `<circle cx="${n1(mx)}" cy="${n1(my)}" r="${n1(mr * 2.2)}" ${F(c.sun, 0.12)}/><circle cx="${n1(mx)}" cy="${n1(my)}" r="${n1(mr * 1.5)}" ${F(c.sun, 0.16)}/><circle cx="${n1(mx)}" cy="${n1(my)}" r="${n1(mr)}" ${F(c.sun)}/>`;
    o += `<circle cx="${n1(mx - mr * 0.3)}" cy="${n1(my - mr * 0.2)}" r="${n1(mr * 0.22)}" ${F(c.sky2 || c.far, 0.25)}/><circle cx="${n1(mx + mr * 0.35)}" cy="${n1(my + mr * 0.3)}" r="${n1(mr * 0.14)}" ${F(c.sky2 || c.far, 0.25)}/>`;
    o += clouds(2, h * 0.3, h * 0.45);
    o += roofs(h * 0.86, c.far, null, 0.48) + roofs(h + 2, c.near, c.acc || 'lamp', 0.32);
    const ly = h * 0.74, lx = R(w * 0.1, w * 0.4);
    o += `<path d="M${n1(lx)} ${n1(ly)}Q${n1(lx + 40)} ${n1(ly + 10)} ${n1(lx + 80)} ${n1(ly)}" ${S(c.near, 1)}/>`;
    for (let i = 0; i < 4; i++) o += `<rect x="${n1(lx + 10 + i * 16)}" y="${n1(ly + 3 + (i === 1 || i === 2 ? 2 : 0))}" width="8" height="${n1(R(8, 13))}" ${F(pick(['rose', 'lt', 'sky', 'mustard'], r) === 'lt' ? c.lt : pick(['rose', 'sky', 'mustard'], r))}/>`;
  } else if (name === 'city') {
    o += sunDisc(R(w * 0.2, w * 0.8), h * R(0.22, 0.36), h * 0.1, false) + clouds(3, h * 0.08, h * 0.4);
    o += roofs(h * 0.78, c.far, null, 0.4);
    const tx = R(w * 0.2, w * 0.8), th = h * R(0.6, 0.72), tb = h * 0.9;
    o += `<path d="M${n1(tx - 8)} ${n1(tb)}L${n1(tx - 5)} ${n1(tb - th)}H${n1(tx + 5)}L${n1(tx + 8)} ${n1(tb)}Z" ${F(c.near)}/>`;
    for (let i = 1; i < 9; i++) o += `<path d="M${n1(tx - 7)} ${n1(tb - th * i / 9)}L${n1(tx + 7)} ${n1(tb - th * (i - 0.5) / 9)}" ${S(c.lt, 0.7, 0.4)}/>`;
    o += `<path d="M${n1(tx - 14)} ${n1(tb - th)}H${n1(tx + 14)}L${n1(tx + 9)} ${n1(tb - th - 12)}H${n1(tx - 9)}Z" ${F(c.near)}/><rect x="${n1(tx - 5)}" y="${n1(tb - th - 22)}" width="10" height="10" ${F(c.near)}/><path d="M${n1(tx)} ${n1(tb - th - 22)}V${n1(tb - th - 40)}" ${S(c.near, 1.2)}/>`;
    o += roofs(h + 2, c.near, c.acc || 'lamp', 0.26);
  } else if (name === 'lamp') {
    for (let i = 0; i < 14; i++) o += `<circle cx="${n1(R(0, w))}" cy="${n1(R(0, h * 0.5))}" r="${n1(R(0.5, 1.3))}" ${F(c.lt, 0.6)}/>`;
    o += roofs(h * 0.8, c.far, c.acc || 'lamp', 0.5);
    const lx = R(w * 0.3, w * 0.7), top = h * 0.24, gy = h * 0.92;
    o += `<circle cx="${n1(lx)}" cy="${n1(top + 14)}" r="${n1(h * 0.3)}" ${F(c.sun, 0.12)}/><circle cx="${n1(lx)}" cy="${n1(top + 14)}" r="${n1(h * 0.16)}" ${F(c.sun, 0.2)}/>`;
    o += `<ellipse cx="${n1(lx)}" cy="${n1(gy)}" rx="${n1(w * 0.3)}" ry="${n1(h * 0.05)}" ${F(c.sun, 0.25)}/>`;
    o += `<rect y="${n1(gy)}" width="${w}" height="${n1(h - gy)}" ${F(c.near)}/>`;
    o += `<path d="M${n1(lx - 3)} ${n1(gy)}V${n1(top + 30)}H${n1(lx + 3)}V${n1(gy)}Z M${n1(lx - 9)} ${n1(gy)}h18v-8h-18Z M${n1(lx - 6)} ${n1(gy - 8)}h12v-10h-12Z" ${F(c.near)}/>`;
    o += `<path d="M${n1(lx - 11)} ${n1(top + 4)}H${n1(lx + 11)}L${n1(lx + 7)} ${n1(top + 28)}H${n1(lx - 7)}Z" ${F(c.sun)}/><path d="M${n1(lx - 14)} ${n1(top + 4)}H${n1(lx + 14)}L${n1(lx)} ${n1(top - 8)}Z M${n1(lx - 8)} ${n1(top + 28)}h16v4h-16Z" ${F(c.near)}/>`;
    o += `<path d="M${n1(lx)} ${n1(top + 4)}V${n1(top + 28)}M${n1(lx - 9)} ${n1(top + 16)}H${n1(lx + 9)}" ${S(c.near, 1)}/>`;
    const bx = lx + (lx > w / 2 ? -w * 0.32 : w * 0.18);
    o += `<path d="M${n1(bx)} ${n1(gy - 12)}h${n1(w * 0.16)}M${n1(bx)} ${n1(gy - 20)}h${n1(w * 0.16)}M${n1(bx + 3)} ${n1(gy - 20)}v20M${n1(bx + w * 0.16 - 3)} ${n1(gy - 20)}v20" ${S(c.near, 2.4)}/>`;
  } else if (name === 'tram') {
    o += sunDisc(R(w * 0.15, w * 0.85), h * 0.25, h * 0.09, false) + clouds(2, h * 0.08, h * 0.3) + roofs(h * 0.62, c.far, null, 0.32);
    o += `<path d="M0 ${n1(h * 0.16)}H${w}" ${S(c.near, 1)}/>`;
    const tw0 = w * 0.78, tx = (w - tw0) / 2 + R(-w * 0.08, w * 0.08), ty = h * 0.42, th = h * 0.36;
    o += `<rect y="${n1(ty + th + 6)}" width="${w}" height="${n1(h - ty - th)}" ${F(c.far)}/><path d="M0 ${n1(ty + th + 12)}H${w}M0 ${n1(ty + th + 18)}H${w}" ${S(c.near, 1.4)}/>`;
    o += `<path d="M${n1(tx + tw0 * 0.55)} ${n1(ty)}L${n1(tx + tw0 * 0.35)} ${n1(h * 0.16)}" ${S(c.near, 1.6)}/>`;
    o += `<rect x="${n1(tx)}" y="${n1(ty)}" width="${n1(tw0)}" height="${n1(th)}" rx="8" ${F(c.lt)}/><rect x="${n1(tx)}" y="${n1(ty + th * 0.55)}" width="${n1(tw0)}" height="${n1(th * 0.45)}" rx="4" ${F(c.acc || 'teal')}/>`;
    o += `<rect x="${n1(tx - 3)}" y="${n1(ty - 5)}" width="${n1(tw0 + 6)}" height="7" rx="3" ${F(c.near)}/>`;
    const nw = 6, gap = (tw0 - 16) / nw;
    for (let i = 0; i < nw; i++) o += `<rect x="${n1(tx + 8 + i * gap + 2)}" y="${n1(ty + th * 0.12)}" width="${n1(gap - 5)}" height="${n1(th * 0.34)}" rx="2" ${F(c.near, 0.85)}/>`;
    o += `<rect x="${n1(tx + tw0 * 0.1)}" y="${n1(ty + th * 0.62)}" width="${n1(tw0 * 0.8)}" height="3" ${F(c.lt, 0.7)}/>`;
    for (const k of [0.2, 0.8]) o += `<circle cx="${n1(tx + tw0 * k)}" cy="${n1(ty + th + 4)}" r="6" ${F(c.near)}/>`;
  } else if (name === 'sea') {
    o += sunDisc(R(w * 0.2, w * 0.8), hz - h * 0.05, h * 0.1, true) + clouds(2, h * 0.06, h * 0.3);
    o += `<rect y="${n1(hz)}" width="${w}" height="${n1(h - hz)}" ${F(c.water)}/>`;
    for (let i = 0; i < 6; i++) { const y = hz + 8 + i * ((h - hz) / 6); let d = `M-10 ${n1(y)}`; for (let x = -10; x < w + 20; x += 20) d += `q5 -4 10 0t10 0`; o += `<path d="${d}" ${S(c.lt, 1.2, 0.35 + i * 0.05)}/>`; }
    const bx = R(w * 0.15, w * 0.6), by = hz + (h - hz) * 0.25;
    o += `<path d="M${n1(bx)} ${n1(by)}h26l-5 6h-16Z" ${F(c.near)}/><path d="M${n1(bx + 12)} ${n1(by)}V${n1(by - 26)}L${n1(bx + 26)} ${n1(by - 3)}Z" ${F(c.lt)}/>`;
    for (let i = 0; i < 4; i++) { const gx = R(w * 0.1, w * 0.9), gy = R(h * 0.12, hz * 0.8), gs = R(4, 7); o += `<path d="M${n1(gx - gs)} ${n1(gy)}q${n1(gs / 2)} ${n1(-gs / 2)} ${n1(gs)} 0q${n1(gs / 2)} ${n1(-gs / 2)} ${n1(gs)} 0" ${S(c.near, 1.3)}/>`; }
    const ry = h * 0.86;
    o += `<rect y="${n1(ry)}" width="${w}" height="${n1(h - ry)}" ${F(c.near)}/><rect y="${n1(ry - 14)}" width="${w}" height="4" ${F(c.near)}/>`;
    for (let x = 4; x < w; x += 12) o += `<path d="M${x} ${n1(ry)}v-10q3 -3 6 0v10Z" ${F(c.near)}/>`;
  } else if (name === 'pyramids') {
    o += sunDisc(R(w * 0.2, w * 0.8), h * R(0.22, 0.34), h * 0.12, true) + clouds(1, h * 0.08, h * 0.25);
    const base = h * 0.72;
    const pyr = (x, s, k) => `<path d="M${n1(x - s)} ${n1(base)}L${n1(x)} ${n1(base - s * 0.9)}L${n1(x + s)} ${n1(base)}Z" ${F(c.lt, k)}/><path d="M${n1(x)} ${n1(base - s * 0.9)}L${n1(x + s)} ${n1(base)}H${n1(x + s * 0.15)}Z" ${F(c.far)}/>`;
    const px = R(w * 0.3, w * 0.6);
    o += pyr(px + w * 0.28, h * 0.16, 0.8) + pyr(px, h * 0.27, 0.95) + pyr(px - w * 0.3, h * 0.12, 0.75);
    o += `<path d="M0 ${n1(base - 2)}Q${n1(w * 0.3)} ${n1(base - 8)} ${n1(w * 0.6)} ${n1(base)}T${w} ${n1(base - 3)}V${h}H0Z" ${F(c.far)}/>`;
    o += `<path d="M0 ${n1(h * 0.88)}Q${n1(w * 0.5)} ${n1(h * 0.8)} ${w} ${n1(h * 0.9)}V${h}H0Z" ${F(c.near)}/>`;
    o += palm(w * (px > w / 2 ? 0.14 : 0.86), h * 0.9, h * 0.42, R(-8, 8), c.near);
  }
  return o;
}
/** The colours a motif uses on a cover with palette p. */
function motifColors(p) {
  const nightish = ['night', 'dusk', 'tealD', 'maroon'].some(k => P[k] === p);
  return nightish
    ? { sky1: 'night', sky2: 'dusk', sun: 'lamp', far: 'night-2', near: 'ink', lt: 'paper', water: 'night-2', acc: 'lamp' }
    : { sky1: 'sky', sky2: 'paper-2', sun: 'mustard', far: 'teal-d', near: 'ink', lt: 'paper', water: 'teal', acc: 'brick' };
}

// a cameo portrait in profile, drawn in a 100×150 box (neck, head, nose to the right)
const PROFILE = 'M30 122V100C22 92 17 80 19 66C17 40 33 18 56 18C74 18 85 30 85 44L87 52L93 62L87 65L88 70L85 72L87 76L83 80C83 86 79 90 71 90L67 96V122Z';
const SHOULDERS = 'M-6 156C-2 128 20 116 40 114H68C88 116 104 128 108 156Z';

// ---------- the layout families ----------
const FAMILIES = {
  deco(s, u, b) {
    const { g, d, fg, lt, acc, tt } = s.p;
    let o = `<rect width="${W}" height="${H}" ${F(g)}/>`;
    for (let x = 30; x < W; x += 24) o += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" ${S(d, 1, 0.18)}/>`;
    o += `<rect x="14" y="14" width="272" height="422" ${S(acc, 2.4)}/><rect x="21" y="21" width="258" height="408" ${S(acc, 1)}/>`;
    for (const [cx, cy, a0] of [[21, 21, 0], [279, 21, 90], [279, 429, 180], [21, 429, 270]]) o += fan(cx, cy, a0, 44, acc);
    o += line(s.series, { cy: 50, fs: 13, fam: FAM.ui, fill: acc, weight: 600 });
    o += `<path d="${stepped(38, 82, 224, 178, 12)}" ${F(lt)}/><path d="${stepped(44, 88, 212, 166, 9)}" ${S(acc, 1.6)}/>`;
    const [main, sub] = splitTitle(b.t);
    const t = fit(main, { max: 46, min: 20, w: 176, lines: 3 });
    o += txt(t.ls, { cy: sub ? 158 : 170, fs: t.fs, lh: 1.15, fill: tt });
    if (sub) { const st = fit(sub, { fam: FAM.ui, max: 15, min: 11, w: 180, lines: 2, weight: 600 }); o += txt(st.ls, { cy: 228, fs: st.fs, fam: FAM.ui, fill: d, weight: 600 }); }
    o += sunrise(150, 344, 30, acc);
    const au = fit(b.author || b.kind || '', { fam: FAM.ui, max: 16, min: 11, w: 210, lines: 1, weight: 600 });
    o += txt(au.ls, { cy: 382, fs: au.fs, fam: FAM.ui, fill: fg, weight: 600 });
    o += `<rect x="94" y="398" width="112" height="22" ${S(acc, 1.2)}/>` + line(s.price, { cy: 409, fs: 12, fam: FAM.ui, fill: acc, weight: 600 });
    return o;
  },
  geo(s, u, b) {
    const { g, d, fg, lt, acc, tt } = s.p;
    const defs = `<pattern id="${u}p" width="28" height="28" patternUnits="userSpaceOnUse"><rect width="28" height="28" ${F(d)}/><path d="M14 3L25 14L14 25L3 14Z" ${S(acc, 1.6)}/><path d="M14 9L19 14L14 19L9 14Z" ${F(lt, 0.85)}/><circle cx="0" cy="0" r="3" ${F(acc)}/><circle cx="28" cy="0" r="3" ${F(acc)}/><circle cx="0" cy="28" r="3" ${F(acc)}/><circle cx="28" cy="28" r="3" ${F(acc)}/></pattern>`;
    let o = `<defs>${defs}</defs><rect width="${W}" height="${H}" ${F(g)}/>`;
    o += `<path d="M10 10H290V440H10Z M38 38V412H262V38Z" fill="url(#${u}p)" fill-rule="evenodd"/>`;
    o += `<rect x="10" y="10" width="280" height="430" ${S(acc, 1.6)}/><rect x="38" y="38" width="224" height="374" ${S(acc, 1.6)}/><rect x="43" y="43" width="214" height="364" ${S(lt, 0.8, 0.5)}/>`;
    o += `<path d="${scallop(150, 214, 92, 112, 18)}" ${F(lt)}/><path d="${scallop(150, 214, 92, 112, 18)}" ${S(acc, 2.4)}/><ellipse cx="150" cy="214" rx="76" ry="96" ${S(d, 1, 0.5)}/>`;
    const [main, sub] = splitTitle(b.t);
    const t = fit(main, { fam: FAM.hand, max: 44, min: 20, w: 138, lines: 3, weight: 700 });
    o += txt(t.ls, { cy: sub ? 200 : 212, fs: t.fs, lh: 1.25, fam: FAM.hand, fill: tt, weight: 700 });
    if (sub) { const st = fit(sub, { fam: FAM.ui, max: 13, min: 10, w: 130, lines: 2, weight: 600 }); o += txt(st.ls, { cy: 272, fs: st.fs, fam: FAM.ui, fill: d, weight: 600 }); }
    o += `<rect x="78" y="56" width="144" height="26" rx="13" ${F(d)}/><rect x="78" y="56" width="144" height="26" rx="13" ${S(acc, 1.4)}/>` + line(s.series, { cy: 69, fs: 12, fam: FAM.ui, fill: lt, weight: 600 });
    o += `<rect x="64" y="352" width="172" height="30" rx="15" ${F(lt)}/><rect x="64" y="352" width="172" height="30" rx="15" ${S(acc, 1.4)}/>`;
    const au = fit(b.author || b.kind || '', { fam: FAM.ui, max: 14, min: 10, w: 150, lines: 1, weight: 600 });
    o += txt(au.ls, { cy: 367, fs: au.fs, fam: FAM.ui, fill: 'ink', weight: 600 });
    o += line(s.price, { cy: 397, fs: 11.5, fam: FAM.ui, fill: fg, weight: 600, o: 0.9 });
    return o;
  },
  poster(s, u, b) {
    const { g, d, fg, lt, acc } = s.p;
    const cx = 150, cy = 330;
    let o = `<rect width="${W}" height="${H}" ${F(g)}/>`;
    for (let i = 0; i < 36; i += 2) {
      const a0 = (i / 36) * Math.PI * 2, a1 = ((i + 1) / 36) * Math.PI * 2, R = 600;
      o += `<path d="M${cx} ${cy}L${n1(cx + Math.cos(a0) * R)} ${n1(cy + Math.sin(a0) * R)}L${n1(cx + Math.cos(a1) * R)} ${n1(cy + Math.sin(a1) * R)}Z" ${F(lt, 0.13)}/>`;
    }
    o += `<defs><pattern id="${u}h" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="3" cy="3" r="1.3" ${F(d, 0.55)}/></pattern></defs>`;
    o += `<circle cx="${cx}" cy="${cy}" r="66" ${F(acc)}/><path d="M${cx - 66} ${cy}A66 66 0 0 0 ${cx + 66} ${cy}Z" fill="url(#${u}h)"/>`;
    o += `<g transform="translate(0 ${cy + 26})">${motif(s.motif === 'sea' || s.motif === 'nile' ? 'pyramids' : 'moon', W, H - cy - 26, { far: d, near: 'ink', lt: lt, sun: acc, acc: 'lamp' }, seeded(`m:${b.id}`), u).replace(/<circle[^>]*>/g, '')}</g>`;
    o += `<rect y="${cy + 26}" width="${W}" height="3" ${F('ink')}/>`;
    const [main, sub] = splitTitle(b.t);
    const t = fit(main, { max: 64, min: 26, w: 250, lines: 3 });
    const ty = 136;
    o += txt(t.ls, { x: 153, cy: ty + 3, fs: t.fs, lh: 1.08, fill: s.p === P.paper ? 'teal' : 'ink', o: 0.55 });
    o += txt(t.ls, { cy: ty, fs: t.fs, lh: 1.08, fill: fg });
    if (sub) { const st = fit(sub, { fam: FAM.ui, max: 15, min: 11, w: 220, lines: 2, weight: 700 }); o += txt(st.ls, { cy: 226, fs: st.fs, fam: FAM.ui, fill: fg, weight: 700 }); }
    o += `<circle cx="46" cy="44" r="26" ${F(fg)}/><circle cx="46" cy="44" r="22" ${S(g, 1)}/>` + line('العدد', { x: 46, cy: 35, fs: 9, fam: FAM.ui, fill: g, weight: 700 }) + line(ar(s.num), { x: 46, cy: 52, fs: 17, fill: g });
    o += line(s.series, { x: 280, cy: 34, fs: 12.5, fam: FAM.ui, fill: fg, weight: 700, anchor: 'start' });
    o += ribbon(264, 196, 30, fg, d);
    const au = fit(b.author || b.kind || '', { fam: FAM.ui, max: 15, min: 10, w: 180, lines: 1, weight: 700 });
    o += txt(au.ls, { cy: 264, fs: au.fs, fam: FAM.ui, fill: g === 'paper-2' ? 'paper' : g, weight: 700 });
    o += `<rect x="18" y="420" width="94" height="20" ${F('paper')}/>` + line(s.price, { x: 65, cy: 430, fs: 11, fam: FAM.ui, fill: 'ink', weight: 700 });
    return o;
  },
  cloth(s, u, b) {
    const { g, d, lt } = s.p;
    const gold = `url(#${u}gd)`;
    const defs = `<pattern id="${u}w" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 2H4" ${S('ink', 1, 0.12)}/><path d="M2 0V4" ${S('paper', 0.8, 0.07)}/></pattern>`
      + `<linearGradient id="${u}gd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--mustard)"/><stop offset=".42" style="stop-color:var(--lamp)"/><stop offset=".62" style="stop-color:var(--mustard)"/><stop offset="1" style="stop-color:var(--lamp)"/></linearGradient>`;
    let o = `<defs>${defs}</defs><rect width="${W}" height="${H}" ${F(g)}/><rect width="${W}" height="${H}" fill="url(#${u}w)"/>`;
    for (let i = 0; i < 4; i++) o += `<ellipse cx="${n1(s.r() * W)}" cy="${n1(s.r() * H)}" rx="${n1(50 + s.r() * 80)}" ry="${n1(40 + s.r() * 70)}" ${F(i % 2 ? 'paper' : 'ink', 0.06)}/>`;
    o += `<rect x="24" y="24" width="252" height="402" ${S('ink', 2.4, 0.3)}/><rect x="25.5" y="25.5" width="252" height="402" ${S('paper', 1.2, 0.16)}/>`;
    o += `<rect x="31" y="31" width="238" height="388" ${S('ink', 1, 0.22)}/>`;
    const [main, sub] = splitTitle(b.t);
    if (s.label) {
      o += `<rect x="62" y="82" width="176" height="138" ${F(lt)}/><rect x="62" y="82" width="176" height="138" ${S('ink', 0.8, 0.4)}/><rect x="68" y="88" width="164" height="126" ${S(d === 'ink' ? 'ink-2' : d, 1.6, 0.8)}/>`;
      const t = fit(main, { max: 38, min: 18, w: 140, lines: 3 });
      o += txt(t.ls, { cy: sub ? 142 : 152, fs: t.fs, lh: 1.15, fill: s.p.tt });
      if (sub) { const st = fit(sub, { fam: FAM.ui, max: 12, min: 9.5, w: 140, lines: 2, weight: 600 }); o += txt(st.ls, { cy: 196, fs: st.fs, fam: FAM.ui, fill: 'ink-2', weight: 600 }); }
    } else {
      o += `<rect x="48" y="90" width="204" height="${sub ? 136 : 124}" rx="4" ${F('ink', 0.42)}/><rect x="49.5" y="91.5" width="204" height="${sub ? 136 : 124}" rx="4" ${S('paper', 1, 0.14)}/><rect x="54" y="96" width="192" height="${sub ? 124 : 112}" rx="2" style="fill:none;stroke:${gold};stroke-width:1.2"/>`;
      o += `<path d="M70 78H230M70 83H230" ${`style="fill:none;stroke:${gold};stroke-width:1.4"`}/>`;
      const t = fit(main, { fam: FAM.hand, max: 42, min: 20, w: 176, lines: 3, weight: 700 });
      o += txt(t.ls, { cy: sub ? 140 : 152, fs: t.fs, lh: 1.25, fam: FAM.hand, fill: 'ink', weight: 700, o: 0.6, more: 'transform="translate(1.2 1.8)"' });
      o += txt(t.ls, { cy: sub ? 140 : 152, fs: t.fs, lh: 1.25, fam: FAM.hand, fill: 'mustard', weight: 700 }).replace(/fill:var\(--mustard\)/g, `fill:${gold}`);
      if (sub) { const st = fit(sub, { fam: FAM.ui, max: 13, min: 10, w: 176, lines: 2, weight: 600 }); o += txt(st.ls, { cy: 200, fs: st.fs, fam: FAM.ui, fill: 'lamp', weight: 600 }); }
      o += `<path d="M70 ${sub ? 238 : 226}H230M70 ${sub ? 243 : 231}H230" ${`style="fill:none;stroke:${gold};stroke-width:1.4"`}/>`;
    }
    o += fleuron(150, 272, 'mustard', 1).replace(/var\(--mustard\)/g, gold);
    const au = fit(b.author || b.kind || '', { fam: FAM.ui, max: 15, min: 10, w: 200, lines: 1, weight: 600 });
    o += txt(au.ls, { cy: 318, fs: au.fs, fam: FAM.ui, fill: 'mustard', weight: 600 }).replace(/fill:var\(--mustard\)/g, `fill:${gold}`);
    o += line(s.series, { cy: 396, fs: 11, fam: FAM.ui, fill: 'mustard', weight: 600, o: 0.75 });
    return o;
  },
  panel(s, u, b) {
    const { g, d, fg, lt, acc } = s.p;
    let o = `<rect width="${W}" height="${H}" ${F(g)}/>`;
    const [main, sub] = splitTitle(b.t);
    const t = fit(main, { max: 50, min: 22, w: 250, lines: 2 });
    o += txt(t.ls, { cy: sub ? 66 : 76, fs: t.fs, lh: 1.1, fill: fg });
    if (sub) { const st = fit(sub, { fam: FAM.ui, max: 14, min: 10, w: 240, lines: 1, weight: 700 }); o += txt(st.ls, { cy: 120, fs: st.fs, fam: FAM.ui, fill: fg, weight: 700, o: 0.9 }); }
    o += `<path d="M26 134H274" ${S(acc, 2)}/><path d="M26 139H274" ${S(acc, 0.8)}/>`;
    const bx = 30, by = 148, bw = 240, bh = 206;
    o += `<defs><clipPath id="${u}c"><rect x="${bx}" y="${by}" width="${bw}" height="${bh}"/></clipPath><pattern id="${u}h" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r=".9" ${F('ink', 0.3)}/></pattern></defs>`;
    o += `<g clip-path="url(#${u}c)"><g transform="translate(${bx} ${by})">${motif(s.motif, bw, bh, motifColors(s.p), seeded(`m:${b.id}`), u)}</g><rect x="${bx}" y="${by}" width="${bw}" height="${bh * 0.45}" fill="url(#${u}h)" opacity=".5"/></g>`;
    o += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" ${S('ink', 3)}/><rect x="${bx + 5}" y="${by + 5}" width="${bw - 10}" height="${bh - 10}" ${S(lt, 1.2, 0.7)}/>`;
    const au = fit(b.author || b.kind || '', { fam: FAM.ui, max: 16, min: 10, w: 230, lines: 1, weight: 700 });
    o += txt(au.ls, { cy: 380, fs: au.fs, fam: FAM.ui, fill: fg, weight: 700 });
    o += `<path d="M26 398H274" ${S(acc, 0.8)}/>`;
    o += line(s.series, { x: 272, cy: 418, fs: 11.5, fam: FAM.ui, fill: fg, weight: 600, anchor: 'start', o: 0.9 }) + line(s.price, { x: 28, cy: 418, fs: 11.5, fam: FAM.ui, fill: fg, weight: 600, anchor: 'end', o: 0.9 });
    return o;
  },
  pulp(s, u, b) {
    const { g, d, fg, lt, acc } = s.p;
    let o = `<rect width="${W}" height="${H}" ${F(g)}/>`;
    const mc = motifColors(s.p);
    o += `<g transform="translate(0 232)" opacity=".95">${motif(s.motif, W, H - 232, { ...mc, sky1: null, far: d, near: 'ink', water: d, lt, sun: lt }, seeded(`m:${b.id}`), u)}</g>`;
    o += `<path d="M0 150L300 92V196L0 256Z" ${F('ink', 0.25)} transform="translate(4 6)"/><path d="M0 150L300 92V196L0 256Z" ${F(acc)}/><path d="M0 160L300 102M0 246L300 186" ${S(lt, 1.4, 0.8)}/>`;
    const [main, sub] = splitTitle(b.t);
    const t = fit(main, { max: 48, min: 20, w: 250, lines: 2 });
    o += `<g transform="rotate(-11 150 174)">${txt(t.ls, { cy: sub ? 166 : 174, fs: t.fs, lh: 1.08, fill: acc === 'brick-d' || acc === 'brick' || acc === 'teal-d' ? 'paper' : 'ink' })}`;
    if (sub) { const st = fit(sub, { fam: FAM.ui, max: 13, min: 10, w: 220, lines: 1, weight: 700 }); o += txt(st.ls, { cy: 210, fs: st.fs, fam: FAM.ui, fill: acc === 'brick-d' || acc === 'brick' || acc === 'teal-d' ? 'paper' : 'ink', weight: 700 }); }
    o += '</g>';
    o += line(s.series, { x: 276, cy: 38, fs: 13, fam: FAM.ui, fill: fg, weight: 700, anchor: 'start' });
    o += `<path d="M276 50H150" ${S(fg, 1.5)}/>`;
    o += `<circle cx="52" cy="52" r="30" ${F(acc)}/><circle cx="52" cy="52" r="25" ${S(lt, 1.2)}/>` + line('العدد', { x: 52, cy: 42, fs: 9.5, fam: FAM.ui, fill: lt, weight: 700 }) + line(ar(s.num), { x: 52, cy: 61, fs: 19, fill: lt });
    o += `<rect x="40" y="404" width="220" height="28" ${F(lt)}/>`;
    const au = fit(b.author || b.kind || '', { fam: FAM.ui, max: 14, min: 10, w: 200, lines: 1, weight: 700 });
    o += txt(au.ls, { cy: 418, fs: au.fs, fam: FAM.ui, fill: 'ink', weight: 700 });
    o += line(s.price, { x: 280, cy: 390, fs: 11, fam: FAM.ui, fill: lt, weight: 700, anchor: 'start' });
    return o;
  },
  cameo(s, u, b) {
    const { g, d, fg, lt, acc } = s.p;
    let o = `<rect width="${W}" height="${H}" ${F(g)}/>`;
    o += `<rect x="12" y="12" width="276" height="426" ${S(acc, 2)}/><rect x="18" y="18" width="264" height="414" ${S(acc, 0.8)}/>`;
    for (const [x, y] of [[18, 18], [282, 18], [18, 432], [282, 432]]) o += `<path d="M${x} ${y - 6}L${x + 6} ${y}L${x} ${y + 6}L${x - 6} ${y}Z" ${F(acc)}/>`;
    o += line(s.series, { cy: 44, fs: 12.5, fam: FAM.ui, fill: acc, weight: 700 });
    const cx = 150, cy = 172, rx = 74, ry = 92;
    o += `<defs><clipPath id="${u}o"><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/></clipPath><radialGradient id="${u}og" cx=".45" cy=".35" r=".7"><stop offset="0" style="stop-color:var(--paper)"/><stop offset="1" style="stop-color:var(--paper-3)"/></radialGradient></defs>`;
    o += `<ellipse cx="${cx}" cy="${cy}" rx="${rx + 9}" ry="${ry + 9}" ${F(d)}/><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#${u}og)"/>`;
    const sil = s.p.tt === 'night' || g === 'paper-2' || d === 'ink' ? 'ink-2' : d;
    const tf = s.r() < 0.5 ? `translate(${cx + 69} ${cy - 80}) scale(-1.25 1.25)` : `translate(${cx - 69} ${cy - 80}) scale(1.25)`;
    o += `<g clip-path="url(#${u}o)"><g transform="${tf}"><path d="${PROFILE}" ${F(sil)}/><path d="${SHOULDERS}" ${F(sil)}/><path d="M38 115Q53 126 70 115" ${S('paper', 1.6, 0.45)}/><path d="M33 60Q40 50 52 48" ${S('paper', 1.2, 0.18)}/></g></g>`;
    o += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" ${S(acc, 3)}/><ellipse cx="${cx}" cy="${cy}" rx="${rx + 9}" ry="${ry + 9}" ${S(acc, 1)}/>`;
    for (const side of [-1, 1]) {
      let path = '';
      for (let i = 0; i < 9; i++) {
        const a = Math.PI / 2 + side * (0.35 + i * 0.17), px = cx + Math.cos(a) * (rx + 16), py = cy + Math.sin(a) * (ry + 14);
        const rot = (a * 180) / Math.PI + (side > 0 ? 60 : -60);
        path += `<ellipse cx="${n1(px)}" cy="${n1(py)}" rx="8" ry="3.2" transform="rotate(${n1(rot)} ${n1(px)} ${n1(py)})"/>`;
      }
      o += `<g ${F(acc)}>${path}</g>`;
    }
    const [main, sub] = splitTitle(b.t);
    const t = fit(main, { max: 40, min: 20, w: 240, lines: 2 });
    o += txt(t.ls, { cy: 310, fs: t.fs, lh: 1.1, fill: fg });
    const sb = fit(b.sub || sub, { fam: FAM.ui, max: 13, min: 10, w: 226, lines: 3, weight: 600 });
    o += txt(sb.ls, { cy: 366, fs: sb.fs, lh: 1.35, fam: FAM.ui, fill: fg, weight: 600, o: 0.85 });
    o += `<path d="M110 402H190" ${S(acc, 1)}/>` + line(s.price, { cy: 418, fs: 11, fam: FAM.ui, fill: acc, weight: 700 });
    return o;
  },
};

// ---------- the years ----------
function shape(s) {
  const r = 7, a = s.tornA, b = s.tornB, jag = (x0, y0, x1, y1) => {
    let d = ''; const n = 9;
    for (let i = 1; i < n; i++) { const t = i / n, j = (s.r() - 0.5) * 7; d += `L${n1(x0 + (x1 - x0) * t + j)} ${n1(y0 + (y1 - y0) * t + j)}`; }
    return d + `L${n1(x1)} ${n1(y1)}`;
  };
  let d = `M${r} 0H${W - r}Q${W} 0 ${W} ${r}V${H - r}Q${W} ${H} ${W - r} ${H}`;
  d += s.torn === 'bl' ? `H${n1(a)}${jag(a, H, 0, H - b)}` : `H${r}Q0 ${H} 0 ${H - r}`;
  d += s.torn === 'tl' ? `V${n1(b)}${jag(0, b, a, 0)}` : `V${r}Q0 0 ${r} 0`;
  return d + 'Z';
}
function age(s, u) {
  let o = `<rect width="${W}" height="${H}" ${F('paper', n1(s.fade * (s.fam === 'cloth' ? 45 : 100)) / 100)}/>`;
  o += `<rect x="${W - 30}" width="30" height="${H}" ${F('paper', 0.07)}/><rect x="${W - 17}" width="2.2" height="${H}" ${F('ink', 0.22)}/><rect x="${W - 14.6}" width="1.3" height="${H}" ${F('paper', 0.25)}/>`;
  for (const [x, y, rr] of s.fox) o += `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(rr)}" fill="url(#${u}f)"/>`;
  if (s.ring) { const [x, y, rr] = s.ringAt; o += `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(rr)}" ${S('ink-2', 3, 0.16)}/><path d="M${n1(x - rr)} ${n1(y)}A${n1(rr)} ${n1(rr)} 0 0 1 ${n1(x + rr * 0.7)} ${n1(y - rr * 0.7)}" ${S('ink-2', 1.6, 0.2)}/>`; }
  if (s.stamp) {
    const [x, y, rot] = s.stampAt;
    o += `<g transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(rot)})" style="opacity:.55;mix-blend-mode:multiply"><circle r="34" ${S('dusk', 2.6)}/><circle r="24" ${S('dusk', 1)}/>`
      + `<path id="${u}sp" d="M-29 0A29 29 0 1 1 29 0A29 29 0 1 1 -29 0" fill="none"/><text style="font-family:var(--f-ui);font-size:8.4px;font-weight:700;fill:var(--dusk)"><textPath href="#${u}sp">مكتبة الحارة العمومية ✦ ممنوع الاستعارة لأكتر من أسبوع ✦</textPath></text>`
      + `<text y="-3" text-anchor="middle" style="font-family:var(--f-hand);font-size:9px;fill:var(--dusk)">رقم</text><text y="12" text-anchor="middle" style="font-family:var(--f-hand);font-size:14px;font-weight:700;fill:var(--dusk)">${ar(s.stampNo)}</text></g>`;
  }
  for (const [x, y] of [[0, 0], [0, H], [W, 0], [W, H]]) o += `<circle cx="${x}" cy="${y}" r="${x ? 18 : 30}" fill="url(#${u}w)"/>`;
  o += `<rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="6" ${S('paper', 3, 0.22)}/>`;
  o += `<rect width="${W}" height="${H}" fill="url(#${u}v)"/>`;
  o += `<path d="M${n1(30 + s.r() * 60)} ${n1(60 + s.r() * 300)}l${n1(40 + s.r() * 60)} ${n1(-4 + s.r() * 8)}" ${S('paper', 0.8, 0.25)}/>`;
  return o;
}

let uid = 0;
/** The whole front cover as an inline SVG string (fonts come from the page, so it is not an <img>). */
export function coverSVG(book, { w = 300, cls = '' } = {}) {
  const s = spec(book);
  s.r = seeded(`cover-draw:${book.id}`);
  const u = `bk${++uid}`;
  const body = FAMILIES[s.fam](s, u, book);
  const defs = `<clipPath id="${u}k"><path d="${shape(s)}"/></clipPath>`
    + `<radialGradient id="${u}f"><stop offset="0" style="stop-color:var(--brick-d);stop-opacity:.55"/><stop offset=".5" style="stop-color:var(--mustard-d);stop-opacity:.25"/><stop offset="1" style="stop-color:var(--mustard-d);stop-opacity:0"/></radialGradient>`
    + `<radialGradient id="${u}v" cx=".5" cy=".5" r=".75"><stop offset=".55" style="stop-color:var(--ink);stop-opacity:0"/><stop offset="1" style="stop-color:var(--ink);stop-opacity:.5"/></radialGradient>`
    + `<radialGradient id="${u}w"><stop offset="0" style="stop-color:var(--paper);stop-opacity:.5"/><stop offset="1" style="stop-color:var(--paper);stop-opacity:0"/></radialGradient>`;
  const page = s.torn ? `<rect x="2" y="3" width="${W - 4}" height="${H - 6}" rx="3" ${F('paper-2')}/><g ${S('ink-3', 1, 0.35)}>${Array.from({ length: 9 }, (_, i) => `<path d="M${s.torn === 'tl' ? 14 : 14} ${s.torn === 'tl' ? 14 + i * 7 : H - 16 - i * 7}h${n1(40 - i * 3)}"/>`).join('')}</g>` : '';
  return `<svg class="books-svg ${cls}" viewBox="0 0 ${W} ${H}" width="${w}" height="${Math.round(w * 1.5)}" role="img" aria-label="${esc(`غلاف «${book.t}»`)}" focusable="false"><defs>${defs}</defs>${page}<g clip-path="url(#${u}k)">${body}${age(s, u)}</g></svg>`;
}

/** A spine for the shelf: CSS paints it from the same spec, so the spine matches the cover. */
const TOP = { deco: 28, geo: 30, poster: 32, cloth: 22, panel: 42, pulp: 40, cameo: 36 };
export function spineHTML(book, { h = 172, done = false, reading = false } = {}) {
  const s = spec(book), p = s.p;
  const height = Math.round(h * s.sh), width = s.sw;
  const [main] = splitTitle(book.t);
  const t0 = (TOP[s.fam] || 30) + (s.label ? 6 : 0) + (book.src === 'engine' ? 8 : 0), t1 = s.call ? 50 : 32;
  const avail = height - t0 - t1 - 8;
  const fam = s.fam === 'geo' || s.fam === 'cloth' ? FAM.hand : FAM.poster, weight = fam === FAM.hand ? 700 : 400;
  const room = width - (s.label ? 14 : 8);
  let ls = [main], fs = Math.min(17, avail / Math.max(1, measure(main, 1, fam, weight)), room * 0.62);
  if (fs < 12.5 && width >= 40 && main.includes(' ')) {
    const t = fit(main, { fam, weight, max: 16, min: 9, w: avail, lines: 2 });
    const f2 = Math.min(t.fs, room / 2.5);
    if (f2 > fs) { ls = t.ls; fs = f2; }
  }
  fs = Math.max(9, fs);
  const style = `--g:${V(p.g)};--d:${V(p.d)};--fg:${V(p.fg)};--lt:${V(p.lt)};--acc:${V(p.acc)};--tt:${V(p.tt)};--sw:${width}px;--sh:${height}px;--fs:${n1(fs)}px;--t0:${t0}px;--t1:${t1}px`;
  return `<button class="books-spine books-sp-${s.fam}${s.label ? ' books-sp-label' : ''}${reading ? ' is-reading' : ''}" type="button" data-book="${esc(book.id)}" style="${style}" aria-label="${esc(book.t)}">`
    + (reading ? '<span class="books-sp-rib" aria-hidden="true"></span>' : '')
    + `<span class="books-sp-title" style="font-family:${CSSF[fam]};font-weight:${weight}">${ls.map(l => `<span>${esc(l)}</span>`).join('')}</span>`
    + `<span class="books-sp-num">${ar(s.num)}</span>`
    + (s.call ? `<span class="books-sp-call">${ar(s.stampNo)}</span>` : '')
    + (done ? '<span class="books-sp-done" title="خلّصته"></span>' : '')
    + (book.src === 'engine' ? '<span class="books-sp-auto">آلي</span>' : '')
    + '</button>';
}
