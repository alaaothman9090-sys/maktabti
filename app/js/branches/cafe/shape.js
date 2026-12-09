// «فزورة اللمّة»: a small shape of 4–7 cubes in a 3×3×3 grid, the same on every phone for the same day and
// code. Each seat sees one shadow of it; four drawings are offered and only one casts all three shadows.
// The decoys are built so that, when possible, each one differs from the answer in exactly one shadow:
// every seat can rule out one decoy alone, and only the three together find the answer.
// Axes: x to the right, y up, z towards the viewer (the "front"). Cells are [x, y, z] with 0 ≤ each ≤ 2.

export const VIEWS = ['top', 'front', 'side'];
const N = 3;
const key = c => c.join('');
const has = (set, x, y, z) => set.has(`${x}${y}${z}`);
const inside = ([x, y, z]) => x >= 0 && y >= 0 && z >= 0 && x < N && y < N && z < N;
const NB = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

/** Cells sorted, as a stable string like "000,010,…". */
export const cellsKey = cells => cells.map(key).sort().join(',');
export const parseCells = s => s.split(',').filter(Boolean).map(t => [...t].map(Number));

function connected(cells) {
  if (!cells.length) return false;
  const set = new Set(cells.map(key)), seen = new Set([key(cells[0])]), todo = [cells[0]];
  while (todo.length) {
    const [x, y, z] = todo.pop();
    for (const [a, b, c] of NB) { const k = `${x + a}${y + b}${z + c}`; if (set.has(k) && !seen.has(k)) { seen.add(k); todo.push([x + a, y + b, z + c]); } }
  }
  return seen.size === cells.length;
}

/**
 * The shadow seen from one seat, as 3 rows of 3 cells (row 0 is the top of the drawing, column 0 the left).
 * top:   looking down, the front (z = 2) is the bottom row, x to the right.
 * front: looking from the front, y up, x to the right.
 * side:  looking from the left (−x, the side face you see in the drawing), y up; the front (z = 2) is on the right.
 */
export function shadow(cells, view) {
  const g = Array.from({ length: N }, () => Array(N).fill(0));
  for (const [x, y, z] of cells) {
    if (view === 'top') g[z][x] = 1;
    else if (view === 'front') g[N - 1 - y][x] = 1;
    else g[N - 1 - y][z] = 1;
  }
  return g;
}
export const shadowKey = (cells, view) => shadow(cells, view).map(r => r.join('')).join('/');
/** The three shadows as 9-bit masks (fast, for the search). */
function masks(cells) {
  let t = 0, f = 0, sd = 0;
  for (const [x, y, z] of cells) { t |= 1 << (z * 3 + x); f |= 1 << ((2 - y) * 3 + x); sd |= 1 << ((2 - y) * 3 + z); }
  return [t, f, sd];
}
const sig = cells => { const [t, f, sd] = masks(cells); return t | (f << 9) | (sd << 18); };
const bits = m => { let n = 0; for (; m; m &= m - 1) n++; return n; };

// ---------- projection used for drawing (orthographic, yaw around y then pitch around x) ----------
export const ISO = { yaw: -Math.PI / 4, pitch: Math.atan(1 / Math.SQRT2) };
export function projector(yaw = ISO.yaw, pitch = ISO.pitch) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  return (x, y, z) => {
    const x1 = x * cy - z * sy, z1 = x * sy + z * cy;
    return [x1, -(y * cp - z1 * sp), y * sp + z1 * cp]; // screen x, screen y (down), depth (towards the eye)
  };
}

const CORNERS = [];
for (const a of [0, 1]) for (const b of [0, 1]) for (const c of [0, 1]) CORNERS.push([a, b, c]);
function hull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 1e-9) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 1e-9) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
const inHull = (h, x, y) => h.every((a, i) => { const b = h[(i + 1) % h.length]; return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) >= 0; });

/** In the isometric drawing, every cube must show a fair part of itself (no cube hidden behind others). */
const P0 = projector();
const HULLS = new Map();
function cubeHull(x, y, z) {
  const k = `${x}${y}${z}`;
  if (!HULLS.has(k)) {
    const h = hull(CORNERS.map(([a, b, c]) => P0(x + a, y + b, z + c)));
    const xs = h.map(p => p[0]), ys = h.map(p => p[1]);
    HULLS.set(k, { h, d: P0(x + 0.5, y + 0.5, z + 0.5)[2], box: [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] });
  }
  return HULLS.get(k);
}
function visible(cells) {
  const set = new Set(cells.map(key));
  if (cells.some(([x, y, z]) => has(set, x + 1, y + 1, z + 1))) return false; // exactly behind another cube
  const cubes = cells.map(c => ({ ...cubeHull(...c), n: 0, total: 0 }));
  const step = 0.11;
  for (const c of cubes) {
    for (let sx = c.box[0] + step / 2; sx < c.box[1]; sx += step) for (let sy = c.box[2] + step / 2; sy < c.box[3]; sy += step) {
      if (!inHull(c.h, sx, sy)) continue;
      c.total++;
      if (cubes.every(o => o === c || o.d < c.d || o.box[0] > sx || o.box[1] < sx || o.box[2] > sy || o.box[3] < sy || !inHull(o.h, sx, sy))) c.n++;
    }
  }
  return cubes.every(c => c.total > 0 && c.n / c.total > 0.3);
}

const shapeOk = cells => cells.length >= 4 && cells.length <= 7 && connected(cells);

/** Grow a random connected shape. */
function grow(rnd) {
  const n = Math.min(7, 4 + Math.floor(rnd() * 4) + (rnd() < 0.35 ? 1 : 0));
  const cells = [[Math.floor(rnd() * N), 0, Math.floor(rnd() * N)]];
  const set = new Set([key(cells[0])]);
  let guard = 0;
  while (cells.length < n && guard++ < 200) {
    const [x, y, z] = cells[Math.floor(rnd() * cells.length)];
    // lean towards the floor so the shapes look like they could stand on a table
    const d = NB[Math.floor(rnd() * 6)];
    if (d[1] === 1 && rnd() < 0.45) continue;
    const c = [x + d[0], y + d[1], z + d[2]];
    if (!inside(c) || set.has(key(c))) continue;
    cells.push(c); set.add(key(c));
  }
  return cells;
}

function empties(cells) {
  const set = new Set(cells.map(key)), out = [];
  for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) for (let z = 0; z < N; z++) if (!has(set, x, y, z)) out.push([x, y, z]);
  return out;
}
/** One random change: move a cube, add one, remove one, or move two. */
function mutate(cells, rnd) {
  const r = rnd(), out = cells.map(c => c.slice()), free = () => empties(out);
  const take = () => out.splice(Math.floor(rnd() * out.length), 1);
  const put = () => { const e = free(); out.push(e[Math.floor(rnd() * e.length)]); };
  if (r < 0.3 && out.length < 7) put();
  else if (r < 0.55 && out.length > 4) take();
  else if (r < 0.8) { take(); put(); }
  else { take(); take(); put(); put(); }
  return out;
}

function baseShape(rnd) {
  for (let i = 0; i < 400; i++) {
    const c = grow(rnd);
    if (!shapeOk(c)) continue;
    const s = VIEWS.map(v => shadowKey(c, v));
    // three different shadows, each with at least two squares: otherwise one seat would know too much or too little
    if (new Set(s).size < 3 || masks(c).some(m => bits(m) < 2) || !visible(c)) continue;
    return c;
  }
  return [[0, 0, 0], [1, 0, 0], [1, 1, 0], [1, 0, 1], [2, 0, 1]];
}

/** Decoys that each differ from the shape in exactly one shadow (one per view when the shape allows it). */
function oneViewDecoys(cells, rnd, tries) {
  const target = masks(cells);
  const used = new Set([sig(cells)]), out = [];
  for (let vi = 0; vi < VIEWS.length; vi++) {
    for (let i = 0; i < tries; i++) {
      const d = mutate(cells, rnd);
      const s = masks(d);
      if (!s.every((x, j) => (j === vi ? x !== target[j] : x === target[j]))) continue;
      if (!shapeOk(d) || used.has(sig(d)) || !visible(d)) continue;
      out.push(d); used.add(sig(d)); break;
    }
  }
  return { out, used };
}

/**
 * The puzzle for a seed (a function from util.seeded). Returns
 * { cells, options: [{cells, ok}] (4, in a fixed order), shadows: {top, front, side} }.
 */
export function makePuzzle(rnd) {
  // try a few shapes and keep the first that allows one decoy per seat; otherwise the one that came closest
  let best = null;
  for (let k = 0; k < 10; k++) {
    const cells = baseShape(rnd);
    const r = oneViewDecoys(cells, rnd, k < 9 ? 900 : 2500);
    if (!best || r.out.length > best.decoys.length) best = { cells, decoys: r.out, used: r.used };
    if (r.out.length === 3) break;
  }
  const { cells, decoys, used } = best;
  // fill up with any decoy that casts at least one different shadow
  for (let i = 0; decoys.length < 3 && i < 3000; i++) {
    const d = mutate(i % 2 ? cells : grow(rnd), rnd);
    if (shapeOk(d) && !used.has(sig(d)) && visible(d)) { decoys.push(d); used.add(sig(d)); }
  }
  const all = [{ cells, ok: true }, ...decoys.map(d => ({ cells: d, ok: false }))];
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  const shadows = Object.fromEntries(VIEWS.map(v => [v, shadow(cells, v)]));
  return { cells, options: all, shadows };
}

// ---------- drawing ----------
const FACES = [
  // normal, the 4 corners (unit cube from 0 to 1), class
  { n: [0, 1, 0], c: [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]], k: 'top' },
  { n: [0, -1, 0], c: [[0, 0, 0], [0, 0, 1], [1, 0, 1], [1, 0, 0]], k: 'top' },
  { n: [0, 0, 1], c: [[0, 0, 1], [0, 1, 1], [1, 1, 1], [1, 0, 1]], k: 'front' },
  { n: [0, 0, -1], c: [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], k: 'front' },
  { n: [1, 0, 0], c: [[1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0]], k: 'side' },
  { n: [-1, 0, 0], c: [[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]], k: 'side' },
];
const f2 = n => (Math.round(n * 100) / 100).toString();

/**
 * Draw cells as an SVG string. Faces get the classes cafe-f-top / cafe-f-front / cafe-f-side, so the
 * colours come from css/cafe.css (and match the colour of each seat's shadow card).
 * opts: yaw, pitch, floor (draw the 3×3 floor), label (aria-label).
 */
export function drawShape(cells, { yaw = ISO.yaw, pitch = ISO.pitch, floor = true, label = '', frame = null } = {}) {
  const P = projector(yaw, pitch);
  const o = (N) / 2; // centre the grid on the origin
  const at = (x, y, z) => P(x - o, y - o, z - o);

  const set = new Set(cells.map(key));
  // which faces point at the eye: rotate the normal and look at its depth component
  const facing = FACES.map(f => { const a = P(0, 0, 0), b = P(...f.n); return b[2] - a[2] > 1e-6; });
  const parts = [];
  if (floor) {
    const fl = [];
    for (let i = 0; i <= N; i++) {
      const a = at(i, 0, 0), b = at(i, 0, N), c = at(0, 0, i), d = at(N, 0, i);
      fl.push(`M${f2(a[0])} ${f2(a[1])}L${f2(b[0])} ${f2(b[1])}M${f2(c[0])} ${f2(c[1])}L${f2(d[0])} ${f2(d[1])}`);
    }
    const q = [at(0, 0, 0), at(N, 0, 0), at(N, 0, N), at(0, 0, N)];
    parts.push(`<path class="cafe-floor" d="M${q.map(p => `${f2(p[0])} ${f2(p[1])}`).join('L')}Z"/><path class="cafe-floor-grid" d="${fl.join('')}"/>`);
    // a small mark on the front edge of the floor
    const m = at(N / 2, 0, N), m2 = at(N / 2, 0, N + 0.45);
    parts.push(`<path class="cafe-floor-mark" d="M${f2(m[0])} ${f2(m[1])}L${f2(m2[0])} ${f2(m2[1])}"/>`);
  }
  const order = cells.map(c => ({ c, d: at(c[0] + 0.5, c[1] + 0.5, c[2] + 0.5)[2] })).sort((a, b) => a.d - b.d);
  for (const { c: [x, y, z] } of order) {
    FACES.forEach((f, i) => {
      if (!facing[i] || has(set, x + f.n[0], y + f.n[1], z + f.n[2])) return;
      const pts = f.c.map(([a, b, cc]) => at(x + a, y + b, z + cc));
      parts.push(`<path class="cafe-f-${f.k}" d="M${pts.map(p => `${f2(p[0])} ${f2(p[1])}`).join('L')}Z"/>`);
    });
  }
  // framing: 'grid' = the whole 3×3×3 box (every option framed the same), 'fit' = just the cubes,
  // 'spin' = a circle that holds the box at any turn (no jumping while it rotates)
  frame ||= yaw !== ISO.yaw ? 'spin' : floor ? 'grid' : 'fit';
  let box;
  if (frame === 'spin') { const r = Math.sqrt(3) * o + 0.12; box = [-r, -r, 2 * r, 2 * r]; }
  else {
    const pts = [];
    const src = frame === 'grid' ? [[0, 0, 0, N]] : cells.map(c => [...c, 1]);
    for (const [x, y, z, n] of src) for (const [a, b, c] of CORNERS) pts.push(at(x + a * n, y + b * n, z + c * n));
    if (frame === 'grid') pts.push(at(N / 2, 0, N + 0.45));
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), pad = 0.12;
    const x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad;
    box = [x0, y0, Math.max(...xs) + pad - x0, Math.max(...ys) + pad - y0];
  }
  return `<svg class="cafe-iso" viewBox="${box.map(f2).join(' ')}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}><g stroke-linejoin="round">${parts.join('')}</g></svg>`;
}

/** A 3×3 shadow drawn as squares on graph paper. */
export function drawShadow(grid, view) {
  const S = 30, pad = 6, W = S * N + pad * 2;
  let sq = '';
  grid.forEach((row, r) => row.forEach((v, c) => {
    const x = pad + c * S, y = pad + r * S;
    sq += v
      ? `<rect class="cafe-sh-on" x="${x + 1.5}" y="${y + 1.5}" width="${S - 3}" height="${S - 3}" rx="1.5"/>`
      : `<rect class="cafe-sh-off" x="${x + 3}" y="${y + 3}" width="${S - 6}" height="${S - 6}" rx="1"/>`;
  }));
  const ground = view === 'top' ? '' : `<path class="cafe-sh-ground" d="M${pad - 4} ${pad + S * N + 2.5}H${pad + S * N + 4}"/>`;
  return `<svg class="cafe-shadow" viewBox="0 0 ${W} ${W + 4}" aria-hidden="true">${sq}${ground}</svg>`;
}
