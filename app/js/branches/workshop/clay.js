// The clay: one model shared by the 3D wheel and the 2D fallback (no DOM, no three.js here).
// A lump is N control radii from the foot (s = 0) to the top (s = 1), a wall height H and an «open» amount
// (0 = a solid lump with a domed top, 1 = a hollow vessel whose walls are T thick). Shaping pushes the radii
// around one height with a soft falloff. The clay keeps its volume: squeezing makes it rise, widening lowers it.

export const N = 28;
export const T = 0.028;          // wall thickness once opened
export const FLOOR = 0.036;      // floor thickness
export const R_MAX = 0.26;
export const H_MIN = 0.1;
export const H_MAX = 0.6;
export const PER_DAY = 3;        // lumps of clay per day
const FOOT_MAX = 0.2;

// Speed rule, in screen-widths per second: below SLOW the hands shape; above FLICK it is a scroll flick.
export const SLOW = 1.3;
export const FLICK = 3.2;

/** Glazes from the vintage print palette. css points at tokens.css; hex is the 3D colour. */
export const GLAZES = [
  { id: 'mustard', name: 'مستردة', css: 'var(--mustard)', hex: '#d29a2e' },
  { id: 'teal', name: 'فيروزي', css: 'var(--teal)', hex: '#2f8f88' },
  { id: 'brick', name: 'طوبي', css: 'var(--brick)', hex: '#a94f36' },
  { id: 'rose', name: 'بمبي', css: 'var(--rose)', hex: '#d98a78' },
  { id: 'olive', name: 'زيتي', css: 'var(--olive)', hex: '#77823f' },
  { id: 'paper', name: 'سُكّري', css: 'var(--paper)', hex: '#efe3c6' },
  { id: 'night', name: 'كحلي', css: 'var(--night)', hex: '#2c2547' },
];
export const BISQUE = { id: 'bisque', name: 'من غير طلا', css: 'var(--rose)', hex: '#cf8a5c' };
export const glazeById = id => GLAZES.find(g => g.id === id) || BISQUE;
export const WET = '#9a5434';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ease = x => x * x * (3 - 2 * x);

/** A fresh lump: a low, slightly lumpy mound, a little off centre. */
export function newLump(seed = Math.random()) {
  const r = new Float32Array(N);
  for (let i = 0; i < N; i++) { const s = i / (N - 1); r[i] = 0.152 * (1 - 0.34 * s * s) + 0.01 * Math.sin(s * 3.1 + seed * 6); }
  const m = { r, H: 0.17, open: 0, ecc: seed * Math.PI * 2, center: 0.2, wobble: 0, slump: 0, V: 0, dirty: true };
  m.V = m.H * unit(m);
  return m;
}

/** Radius at height s (0..1), Catmull-Rom through the control radii. */
export function at(m, s) {
  const f = clamp(s, 0, 1) * (N - 1), i = Math.min(Math.floor(f), N - 2), t = f - i, r = m.r;
  const p0 = r[Math.max(i - 1, 0)], p1 = r[i], p2 = r[i + 1], p3 = r[Math.min(i + 2, N - 1)];
  const t2 = t * t, t3 = t2 * t;
  return Math.max(0.004, 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3));
}

/** Clay volume per unit of height (outer minus the hollow). */
function unit(m) {
  let a = 0, b = 0;
  const K = 32;
  for (let k = 0; k < K; k++) { const r = at(m, (k + 0.5) / K); a += r * r; const ri = Math.max(r - T, 0); b += ri * ri; }
  return Math.PI * (a - ease(m.open) * b) / K;
}

/** Push (dr < 0) or pull (dr > 0) the clay around height s. */
export function shape(m, s, dr, sigma = 0.12) {
  const rMin = m.open > 0.5 ? T + 0.016 : 0.04;
  for (let i = 0; i < N; i++) {
    const d = (i / (N - 1) - s) / sigma, w = Math.exp(-0.5 * d * d);
    if (w < 0.003) continue;
    m.r[i] = clamp(m.r[i] + dr * w, rMin, i < 2 ? FOOT_MAX : R_MAX);
  }
  // no cliffs: neighbouring rings cannot differ too much
  const step = 2.4 * Math.max(m.H, 0.14) / (N - 1);
  for (let i = 1; i < N; i++) m.r[i] = clamp(m.r[i], m.r[i - 1] - step, m.r[i - 1] + step);
  m.dirty = true;
}

/** Smooth the profile a little (the spinning clay under steady hands evens out). s < 0: everywhere. */
export function relax(m, k, s = -1, sigma = 0.22) {
  const r = m.r, p = Array.from(r);
  for (let i = 1; i < N - 1; i++) {
    const w = s < 0 ? 1 : Math.exp(-0.5 * ((i / (N - 1) - s) / sigma) ** 2);
    r[i] = p[i] + k * w * ((p[i - 1] + p[i + 1]) / 2 - p[i]);
  }
  r[N - 1] = p[N - 1] + k * 0.5 * (p[N - 2] - p[N - 1]);
  m.dirty = true;
}

/** Let the height follow the volume (called every frame while shaping). */
export function settle(m, dt) {
  const u = unit(m), target = m.V / u;
  const t = clamp(target, H_MIN, H_MAX);
  if (t !== target) m.V = t * u;          // hit a limit: the clay gives instead
  if (Math.abs(t - m.H) > 1e-5) { m.H += (t - m.H) * (1 - Math.exp(-dt * 10)); m.dirty = true; }
}

/** Open the centre a bit more; opening keeps the height (the volume is re-measured). */
export function openMore(m, amount) {
  m.open = Math.min(1, m.open + amount);
  const rMin = T + 0.016 * ease(m.open);
  for (let i = 0; i < N; i++) m.r[i] = Math.max(m.r[i], rMin);
  m.V = m.H * unit(m);
  m.dirty = true;
}

/** Height of the very top (with the dome of an unopened lump). */
export const capOf = m => Math.min(at(m, 1) * 0.5, 0.075) * (1 - ease(m.open));
export const topY = m => m.H + capOf(m) + T * 0.42 * ease(m.open);
export function maxR(m) { let x = 0; for (let k = 0; k <= 20; k++) x = Math.max(x, at(m, k / 20)); return x; }

// Point counts of the lathe path: underside, outer wall, top (dome or lip), inner wall, floor.
export const SEG_HI = { base: 3, wall: 44, lip: 9, inner: 24, floor: 4 };
export const SEG_LO = { base: 2, wall: 16, lip: 5, inner: 7, floor: 2 };
export const pointsIn = g => g.base + g.wall + g.lip + g.inner + g.floor;
export const innerFrom = g => g.base + g.wall + g.lip;

/** The lathe path as [r0, y0, r1, y1, ...], always pointsIn(g) points. */
export function outline(m, g = SEG_HI, out = new Float32Array(pointsIn(g) * 2)) {
  let k = 0;
  const put = (x, y) => { out[k++] = Math.max(x, 0.0004); out[k++] = y; };
  const H = m.H, o = ease(clamp(m.open, 0, 1));
  const r0 = at(m, 0), rt = at(m, 1);
  for (let j = 0; j < g.base; j++) put(r0 * 0.97 * (j / g.base) ** 0.7, 0);
  for (let j = 0; j < g.wall; j++) { const s = j / (g.wall - 1); put(at(m, s), s * H); }
  // top: a domed cap (solid lump) that morphs into a rounded lip (opened vessel)
  const capH = Math.min(rt * 0.5, 0.075), lipH = T * 0.42;
  for (let j = 1; j <= g.lip; j++) {
    const a = j / g.lip;
    const dx = rt * Math.cos(a * Math.PI / 2), dy = H + capH * Math.sin(a * Math.PI / 2);
    const lx = rt - T / 2 + (T / 2) * Math.cos(a * Math.PI), ly = H + lipH * Math.sin(a * Math.PI);
    put(dx + (lx - dx) * o, dy + (ly - dy) * o);
  }
  const depth = o * (H - FLOOR);
  let ri = 0, yb = H;
  for (let j = 1; j <= g.inner; j++) {
    const u = j / g.inner, y = H - depth * u, rr = at(m, y / H);
    ri = Math.max(rr - (T + (1 - o) * rr), 0);
    // round the inside corner where the wall meets the floor
    const c = u > 0.8 ? (u - 0.8) / 0.2 : 0;
    put(ri * (1 - 0.35 * c * c), y + depth * 0.04 * c * c); yb = y;
  }
  ri *= 0.65;
  for (let j = 1; j <= g.floor; j++) put(ri * (1 - j / g.floor), yb + depth * 0.04);
  return out;
}

/**
 * Where an outline point (r, y) sits at angle th of the spinning clay, with the off-centre sway, the wobble of
 * fast flicks and the slump of a collapse. Writes [x, y, z] into out.
 */
export function deform(m, r, y, th, time, out) {
  const top = m.H + 0.04, hn = clamp(y / top, 0, 1);
  const w = m.wobble, p = m.slump;
  let rr = r, yy = y;
  if (w > 0.001) rr *= 1 + w * hn * (0.075 * Math.sin(3 * th + hn * 8 + time * 3.3) + 0.04 * Math.sin(5 * th - hn * 13 + time * 2.1));
  if (p > 0) {
    rr *= 1 + p * (0.4 * (1 - hn) ** 2 + 0.08 * Math.sin(7 * th + hn * 11) * hn);
    yy = y * (1 - 0.5 * p) - p * hn * hn * (0.08 + 0.07 * Math.cos(th - m.ecc)) * top;
  }
  let x = rr * Math.sin(th), z = rr * Math.cos(th);
  const e = ((1 - m.center) * 0.016 + w * 0.028) * hn ** 1.4 + p * 0.11 * hn * hn;
  x += e * Math.sin(m.ecc); z += e * Math.cos(m.ecc);
  out[0] = x; out[1] = Math.max(yy, 0); out[2] = z;
  return out;
}

/** What the pot is called, from its shape. */
export function kindOf(m) {
  const w = maxR(m), H = m.H, rt = at(m, 1);
  if (H < w * 0.7) return 'طبق';
  if (rt < w * 0.68) return 'قُلّة';
  if (H < w * 1.5 && rt >= w * 0.9) return 'سلطانية';
  return 'كوز';
}

const r3 = v => Math.round(v * 1000) / 1000;
/** Plain data for ctx.store. */
export const pack = m => ({ r: Array.from(m.r, r3), H: r3(m.H), o: Math.round(m.open * 100) / 100, c: Math.round(m.center * 100) / 100, V: Math.round(m.V * 1e6) / 1e6, e: r3(m.ecc) });
export function unpack(d) {
  if (!d || !Array.isArray(d.r) || d.r.length !== N) return null;
  const m = { r: Float32Array.from(d.r, v => clamp(Number(v) || 0.1, 0.03, R_MAX)), H: clamp(Number(d.H) || 0.2, H_MIN, H_MAX), open: clamp(Number(d.o) || 0, 0, 1), ecc: Number(d.e) || 0, center: clamp(Number(d.c) || 0.5, 0, 1), wobble: 0, slump: 0, V: 0, dirty: true };
  m.V = Number(d.V) > 0 ? Number(d.V) : m.H * unit(m);
  return m;
}

/** A finished, still model (used for shelf pots and decoration). */
export function still(d) { const m = unpack({ ...d, o: d.o ?? 1, c: 1 }); if (m) m.center = 1; return m; }

/** Decorative shapes for the shelves: radius as a function of s, and a height. */
export function preset(kind, k = 1) {
  const f = {
    qulla: s => 0.035 + 0.075 * Math.exp(-(((s - 0.38) / 0.24) ** 2)) + 0.018 * smooth(0.82, 1, s),
    bowl: s => 0.06 + 0.1 * Math.sqrt(s),
    vase: s => 0.04 + 0.045 * Math.exp(-(((s - 0.25) / 0.2) ** 2)) + 0.02 * smooth(0.7, 1, s),
    jar: s => 0.07 + 0.035 * Math.sin(Math.min(s, 0.8) / 0.8 * Math.PI) - 0.025 * smooth(0.8, 0.95, s),
  }[kind];
  const H = { qulla: 0.24, bowl: 0.08, vase: 0.2, jar: 0.17 }[kind];
  return still({ r: Array.from({ length: N }, (_, i) => f(i / (N - 1)) * k), H: H * k, o: 1 });
}
