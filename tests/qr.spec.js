// The QR encoder (app/js/lib/qr.js): every code is drawn as SVG, rendered by the browser into an <img>, drawn on a
// canvas, and the pixels are read back by jsQR (a devDependency, used only here). The structure checks run in Node.
import { test, expect } from '@playwright/test';
import { createRequire } from 'node:module';
import { qrMatrix, qrSvg } from '../app/js/lib/qr.js';

const JSQR = createRequire(import.meta.url).resolve('jsqr');
const LEVELS = ['L', 'M', 'Q', 'H'];
// ISO/IEC 18004 table 7: byte-mode capacity of versions 1–10 (an independent check of the block tables).
const CAP = {
  L: [17, 32, 53, 78, 106, 134, 154, 192, 230, 271],
  M: [14, 26, 42, 62, 84, 106, 122, 152, 180, 213],
  Q: [11, 20, 32, 46, 60, 74, 86, 108, 130, 151],
  H: [7, 14, 24, 34, 44, 58, 64, 84, 98, 119],
};
const CAFE = 'https://example.github.io/maktabti/app/#/cafe/tea/4821';
const LONG = Array.from({ length: 120 }, (_, i) => 'zaman-1954/ahwa?'[i % 16]).join('');
// deterministic text of n ASCII characters, different for each seed (so different masks win)
function sample(n, seed) {
  const A = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_./:#?=&%';
  let s = seed * 7919 + 17, out = '';
  for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; out += A[s % A.length]; }
  return out;
}

/** Open the app, load jsQR and the encoder into it; return a function that renders + decodes many cases. */
async function lab(page) {
  await page.goto('./?q=flat#/');
  await page.addScriptTag({ path: JSQR });
  await page.evaluate(async () => { globalThis.__qr = await import(new URL('js/lib/qr.js', document.baseURI).href); });
  return cases => page.evaluate(async list => {
    const out = [];
    for (const { text, ecc, px } of list) {
      try {
        const img = new Image();
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(globalThis.__qr.qrSvg(text, { ecc, px }));
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height);
        const r = globalThis.jsQR(d.data, d.width, d.height, { inversionAttempts: 'dontInvert' });
        out.push(r ? { text: r.data, bytes: Array.from(r.binaryData), version: r.version } : { error: 'jsQR found no code' });
      } catch (e) { out.push({ error: String(e.message) }); }
    }
    return out;
  }, cases);
}
const utf8 = s => Array.from(new TextEncoder().encode(s));

test('short ASCII, the café URL, Arabic and a 120-character string decode at every level', async ({ page }) => {
  const decode = await lab(page);
  const inputs = ['Hi', 'zaman', CAFE, 'زمان', 'اللي يرفع موبايله يدفع الشاي ☕', LONG];
  const cases = [];
  for (const ecc of LEVELS) for (const text of inputs) {
    if (ecc === 'H' && text === LONG) continue; // 120 bytes do not fit in version 10-H (119): see the next test
    cases.push({ text, ecc, px: 256 });
  }
  cases.push({ text: LONG.slice(0, 119), ecc: 'H', px: 256 });
  const got = await decode(cases);
  cases.forEach((c, i) => {
    const label = `${c.ecc} «${c.text.slice(0, 24)}»`;
    expect(got[i].error, label).toBeUndefined();
    expect(got[i].text, label).toBe(c.text);
    expect(got[i].bytes, label).toEqual(utf8(c.text));
    expect(got[i].version, label).toBe(qrMatrix(c.text, { ecc: c.ecc }).version);
  });
  expect(qrMatrix(LONG.slice(0, 119), { ecc: 'H' }).version).toBe(10);
  expect(qrMatrix(CAFE, { ecc: 'M' }).version).toBe(4);
});

test('every version 1–10 at every level: the fullest text of each version decodes, one byte more moves up', async ({ page }) => {
  const decode = await lab(page);
  const cases = [];
  for (const ecc of LEVELS) for (let v = 1; v <= 10; v++) {
    const n = CAP[ecc][v - 1], text = sample(n, v * 4 + LEVELS.indexOf(ecc));
    const m = qrMatrix(text, { ecc });
    expect(m.version, `${ecc} ${n} bytes`).toBe(v);
    expect(m.size).toBe(17 + 4 * v);
    expect(m.modules).toHaveLength(m.size);
    if (v < 10) expect(qrMatrix(sample(n + 1, 1), { ecc }).version, `${ecc} ${n + 1} bytes`).toBe(v + 1);
    if (v > 1) expect(qrMatrix(sample(CAP[ecc][v - 2] + 1, 2), { ecc }).version).toBe(v);
    cases.push({ text, ecc, v, px: (m.size + 8) * 4 });
    if (v === 10) cases.push({ text, ecc, v, px: 256 }); // also at the default size (under 4 px per module)
  }
  const got = await decode(cases);
  cases.forEach((c, i) => {
    const label = `${c.ecc} v${c.v} (${c.text.length} bytes, ${c.px}px)`;
    expect(got[i].error, label).toBeUndefined();
    expect(got[i].text, label).toBe(c.text);
    expect(got[i].version, label).toBe(c.v);
  });
});

test('each of the eight masks is chosen by some text, and each decodes', async ({ page }) => {
  const decode = await lab(page);
  const byMask = new Map();
  for (let seed = 0; byMask.size < 8 && seed < 2000; seed++) {
    const ecc = LEVELS[seed % 4], text = sample(10 + (seed % 60), seed);
    const { mask } = qrMatrix(text, { ecc });
    if (!byMask.has(mask)) byMask.set(mask, { text, ecc, px: 256, mask });
  }
  expect([...byMask.keys()].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  const cases = [...byMask.values()];
  const got = await decode(cases);
  cases.forEach((c, i) => expect(got[i].text, `mask ${c.mask}`).toBe(c.text));
});

test('too long text throws a clear error; the SVG is one path with a quiet zone', () => {
  expect(() => qrMatrix('x'.repeat(272), { ecc: 'L' })).toThrow(/too long.*272 bytes.*at most 271/);
  expect(() => qrMatrix('x'.repeat(214), { ecc: 'M' })).toThrow(/too long/);
  expect(() => qrMatrix('x'.repeat(152), { ecc: 'Q' })).toThrow(/too long/);
  expect(() => qrMatrix(LONG, { ecc: 'H' })).toThrow(/too long.*120 bytes.*at most 119/);
  expect(() => qrMatrix('ز'.repeat(107))).toThrow(/214 bytes/);           // Arabic letters are 2 bytes in UTF-8
  expect(qrMatrix('ز'.repeat(106)).version).toBe(10);
  expect(() => qrSvg(sample(300, 3))).toThrow(/too long/);
  expect(() => qrMatrix('x', { ecc: 'X' })).toThrow(/level/);

  const m = qrMatrix(CAFE);
  const svg = qrSvg(CAFE, { px: 300, fg: '"><script>alert(1)</script>', bg: '#f3e7cd' });
  const n = m.size + 8;
  expect(svg).toContain(`viewBox="0 0 ${n} ${n}"`);
  expect(svg).toContain('width="300" height="300"');
  expect(svg).toContain('shape-rendering="crispEdges"');
  expect(svg).toContain('role="img" aria-label="كود للانضمام"');
  expect(svg.match(/<path/g)).toHaveLength(1);
  expect(svg.match(/<rect/g)).toHaveLength(1);                             // the background, not one per module
  expect(svg).not.toContain('<script>');
  // the three finders sit inside the quiet zone: the path starts at (4, 4)
  expect(svg).toMatch(/ d="M4 4h7v1h-7z/);
  // the finder corners and the dark module
  expect(m.modules[0][0] && m.modules[0][m.size - 1] && m.modules[m.size - 1][0] && m.modules[m.size - 8][8]).toBe(true);
  expect(m.modules[7][7]).toBe(false);
});
