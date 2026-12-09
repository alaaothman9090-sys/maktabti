// A small QR code encoder (ISO/IEC 18004), no dependencies. Byte mode (UTF-8), versions 1–10, levels L/M/Q/H.
// qrMatrix(text) gives the modules; qrSvg(text) draws them as one SVG path. Used by «القهوة» to join a game.
//   qrMatrix('زمان', { ecc: 'Q' }) → { size: 21, version: 1, ecc: 'Q', mask: 0…7, modules: boolean[row][col] }

const LEVELS = { L: 1, M: 0, Q: 3, H: 2 };           // the two format bits of each level
const MAX_VERSION = 10;
// Codewords in the whole symbol (data + error correction), versions 1–10.
const TOTAL = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346];
// Error correction codewords per block, and the number of blocks, by level and version.
const EC_PER_BLOCK = {
  L: [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18],
  M: [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26],
  Q: [0, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24],
  H: [0, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28],
};
const BLOCKS = {
  L: [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4],
  M: [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5],
  Q: [0, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8],
  H: [0, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8],
};
// Centres of the alignment patterns (rows and columns), versions 1–10.
const ALIGN = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

const dataCodewords = (v, ecc) => TOTAL[v] - EC_PER_BLOCK[ecc][v] * BLOCKS[ecc][v];
const countBits = v => (v < 10 ? 8 : 16);               // the length field of byte mode
const bit = (x, i) => ((x >>> i) & 1) === 1;

// ---------- Reed–Solomon over GF(256), polynomial x⁸+x⁴+x³+x²+1 (0x11d) ----------
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = x; LOG[x] = i;
  x <<= 1; if (x & 0x100) x ^= 0x11d;
}
for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

/** The generator (x − α⁰)(x − α¹)…(x − αⁿ⁻¹), highest power first, without its leading 1. */
function rsDivisor(n) {
  const g = new Array(n).fill(0);
  g[n - 1] = 1;
  for (let i = 0, root = 1; i < n; i++, root = mul(root, 2)) {
    for (let j = 0; j < n; j++) g[j] = mul(g[j], root) ^ (j + 1 < n ? g[j + 1] : 0);
  }
  return g;
}
/** The remainder of data·xⁿ divided by the generator: the error correction codewords. */
function rsRemainder(data, g) {
  const r = new Array(g.length).fill(0);
  for (const b of data) {
    const f = b ^ r.shift();
    r.push(0);
    for (let i = 0; i < g.length; i++) r[i] ^= mul(g[i], f);
  }
  return r;
}

// ---------- 1. the bit stream: mode, length, bytes, terminator, padding ----------
function encodeData(bytes, v, ecc) {
  const bits = [];
  const put = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push(bit(val, i) ? 1 : 0); };
  put(0b0100, 4);                                      // byte mode
  put(bytes.length, countBits(v));
  for (const b of bytes) put(b, 8);
  const cap = dataCodewords(v, ecc) * 8;
  put(0, Math.min(4, cap - bits.length));              // terminator
  put(0, (8 - (bits.length % 8)) % 8);                 // up to a whole byte
  const out = [];
  for (let i = 0; i < bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let pad = 0xec; out.length < cap / 8; pad ^= 0xec ^ 0x11) out.push(pad);
  return out;
}

// ---------- 2. split into blocks, add error correction, interleave ----------
function addEcc(data, v, ecc) {
  const nBlocks = BLOCKS[ecc][v], ecLen = EC_PER_BLOCK[ecc][v];
  const shortLen = Math.floor(TOTAL[v] / nBlocks), nShort = nBlocks - (TOTAL[v] % nBlocks);
  const g = rsDivisor(ecLen), blocks = [];
  for (let i = 0, k = 0; i < nBlocks; i++) {
    const len = shortLen - ecLen + (i < nShort ? 0 : 1);   // the later blocks hold one more data codeword
    const d = data.slice(k, k + len); k += len;
    blocks.push({ d, e: rsRemainder(d, g) });
  }
  const out = [];
  for (let i = 0; i <= shortLen - ecLen; i++) for (const b of blocks) if (i < b.d.length) out.push(b.d[i]);
  for (let i = 0; i < ecLen; i++) for (const b of blocks) out.push(b.e[i]);
  return out;
}

// ---------- 3. the fixed patterns ----------
function makeGrid(v) {
  const size = 17 + 4 * v;
  const dark = Array.from({ length: size }, () => new Array(size).fill(false));
  const fixed = Array.from({ length: size }, () => new Array(size).fill(false));
  const set = (x, y, on) => { dark[y][x] = on; fixed[y][x] = true; };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); } // timing
  // finders with their light separators
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy));
      if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, d !== 2 && d !== 4);
    }
  }
  // alignment patterns, except where they would sit on a finder
  const a = ALIGN[v], last = a.length - 1;
  for (let i = 0; i <= last; i++) for (let j = 0; j <= last; j++) {
    if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(a[i] + dx, a[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  // version information (7+): 6 bits + BCH(18,6), generator 0x1f25, in two 6×3 blocks
  if (v >= 7) {
    let r = v;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const bits = (v << 12) | r;
    for (let i = 0; i < 18; i++) {
      const p = size - 11 + (i % 3), q = Math.floor(i / 3);
      set(p, q, bit(bits, i)); set(q, p, bit(bits, i));
    }
  }
  drawFormat(dark, fixed, 0, 0);                       // reserve the format areas (redrawn after masking)
  return { size, dark, fixed };
}

/** Format information: level + mask, BCH(15,5) with generator 0x537, XOR 0x5412; two copies + the dark module. */
function drawFormat(dark, fixed, eccBits, mask) {
  const size = dark.length, d = (eccBits << 3) | mask;
  let r = d;
  for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
  const bits = ((d << 10) | r) ^ 0x5412;
  const set = (x, y, on) => { dark[y][x] = on; fixed[y][x] = true; };
  for (let i = 0; i <= 5; i++) set(8, i, bit(bits, i));
  set(8, 7, bit(bits, 6)); set(8, 8, bit(bits, 7)); set(7, 8, bit(bits, 8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(bits, i));
  for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(bits, i));
  for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(bits, i));
  set(8, size - 8, true);
}

// ---------- 4. the codewords in the zigzag, two columns at a time, from the bottom right ----------
function placeData(dark, fixed, codewords) {
  const size = dark.length;
  let i = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;                        // skip the vertical timing column
    const up = ((right + 1) & 2) === 0;
    for (let k = 0; k < size; k++) {
      const y = up ? size - 1 - k : k;
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        if (fixed[y][x]) continue;
        dark[y][x] = i < codewords.length * 8 && bit(codewords[i >>> 3], 7 - (i & 7));
        i++;                                           // the remainder bits stay light
      }
    }
  }
}

// ---------- 5. the eight masks and the four penalty rules ----------
const MASKS = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x, y) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];
function applyMask(dark, fixed, m) {
  for (let y = 0; y < dark.length; y++) for (let x = 0; x < dark.length; x++) if (!fixed[y][x] && MASKS[m](x, y)) dark[y][x] = !dark[y][x];
}
const FINDER_A = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], FINDER_B = FINDER_A.slice().reverse();
function penalty(dark) {
  const n = dark.length, lines = [];
  for (let i = 0; i < n; i++) { lines.push(dark[i]); lines.push(dark.map(row => row[i])); }
  let score = 0;
  for (const line of lines) {
    // rule 1: five or more of the same colour in a row: 3 + (run − 5)
    for (let i = 0, run = 1; i < n; i++, run++) {
      if (i === n - 1 || line[i] !== line[i + 1]) { if (run >= 5) score += run - 2; run = 0; }
    }
    // rule 3: something that looks like a finder (1:1:3:1:1 with four light modules on one side): 40
    for (let i = 0; i + 11 <= n; i++) {
      if (FINDER_A.every((b, k) => line[i + k] === !!b) || FINDER_B.every((b, k) => line[i + k] === !!b)) score += 40;
    }
  }
  // rule 2: every 2×2 block of one colour: 3
  for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) {
    const c = dark[y][x];
    if (c === dark[y][x + 1] && c === dark[y + 1][x] && c === dark[y + 1][x + 1]) score += 3;
  }
  // rule 4: 10 for every 5% that the share of dark modules is away from 50%
  const total = n * n, darkN = dark.reduce((s, row) => s + row.filter(Boolean).length, 0);
  score += (Math.ceil(Math.abs(darkN * 20 - total * 10) / total) - 1) * 10;
  return score;
}

/** Encode text (UTF-8, byte mode) in the smallest version 1–10 that fits. Throws if the text is too long. */
export function qrMatrix(text, { ecc = 'M' } = {}) {
  if (!(ecc in LEVELS)) throw new Error(`QR: unknown error correction level "${ecc}" (use L, M, Q or H)`);
  const bytes = [...new TextEncoder().encode(String(text ?? ''))];
  let v = 1;
  while (v <= MAX_VERSION && 4 + countBits(v) + 8 * bytes.length > dataCodewords(v, ecc) * 8) v++;
  if (v > MAX_VERSION) {
    const max = Math.floor((dataCodewords(MAX_VERSION, ecc) * 8 - 4 - countBits(MAX_VERSION)) / 8);
    throw new Error(`QR: text too long, ${bytes.length} bytes in UTF-8; at most ${max} bytes fit at level ${ecc} (version ${MAX_VERSION})`);
  }
  const codewords = addEcc(encodeData(bytes, v, ecc), v, ecc);
  const { size, dark, fixed } = makeGrid(v);
  placeData(dark, fixed, codewords);
  // try the eight masks, keep the one with the lowest penalty
  let best = 0, bestScore = Infinity;
  for (let m = 0; m < 8; m++) {
    applyMask(dark, fixed, m);
    drawFormat(dark, fixed, LEVELS[ecc], m);
    const s = penalty(dark);
    if (s < bestScore) { best = m; bestScore = s; }
    applyMask(dark, fixed, m);                         // XOR again: back to unmasked
  }
  applyMask(dark, fixed, best);
  drawFormat(dark, fixed, LEVELS[ecc], best);
  return { size, version: v, ecc, mask: best, modules: dark };
}

const attr = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** The code as an SVG string: one path for the dark modules, a quiet zone of `margin` modules, px wide. */
export function qrSvg(text, { ecc = 'M', px = 256, fg = '#38281b', bg = '#f3e7cd', margin = 4 } = {}) {
  const { size, modules } = qrMatrix(text, { ecc });
  const m = Math.max(0, Math.floor(Number(margin) || 0)), n = size + 2 * m, w = Math.max(1, Number(px) || 256);
  let d = '';
  modules.forEach((row, y) => {                        // one rectangle per horizontal run of dark modules
    for (let x = 0; x < size; x++) {
      if (!row[x]) continue;
      let e = x;
      while (e + 1 < size && row[e + 1]) e++;
      d += `M${x + m} ${y + m}h${e - x + 1}v1h${x - e - 1}z`;
      x = e;
    }
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" width="${w}" height="${w}" shape-rendering="crispEdges" role="img" aria-label="كود للانضمام">`
    + `<rect width="${n}" height="${n}" fill="${attr(bg)}"/><path fill="${attr(fg)}" d="${d}"/></svg>`;
}
