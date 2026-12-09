// «جوابات زمان»: the letter codec. The whole letter travels inside the link's hash and nothing else does.
// payload = base64url(deflate-raw(JSON)), or base64url(UTF-8 JSON) where CompressionStream is missing.
// Every decoded payload is untrusted: clean() rebuilds it from known fields, ids from our own lists only.
export const V = 1;
export const MAX_PAYLOAD = 6000;   // chars, checked before decoding
const MAX_JSON = 8192;             // bytes after inflating (no zip bombs)
export const LIM = { name: 40, body: 700 };

export const MOTIFS = ['palm', 'felucca', 'pigeon', 'minaret', 'cat', 'lantern', 'tea', 'sun'];
export const MOTIF_NAMES = { palm: 'نخلة', felucca: 'فلوكة', pigeon: 'حمامة', minaret: 'مدنة', cat: 'قطة', lantern: 'فانوس', tea: 'كوباية شاي', sun: 'شمس على النيل' };
export const COLOURS = ['brick', 'teal', 'mustard', 'olive', 'dusk', 'night'];
export const COLOUR_VARS = { brick: 'var(--brick)', teal: 'var(--teal-d)', mustard: 'var(--mustard-d)', olive: 'var(--olive)', dusk: 'var(--dusk)', night: 'var(--night-2)' };
export const COLOUR_NAMES = { brick: 'طوبي', teal: 'فيروزي', mustard: 'مستردة', olive: 'زيتوني', dusk: 'بنفسجي', night: 'كحلي' };
export const VALUES = ['t', 'm', 'q', 's', 'b'];
export const VALUE_TEXT = { t: 'تعريفة', m: '١٠ مليم', q: 'قرش صاغ', s: 'شلن', b: 'بريزة' };
export const WHEN = ['now', 'morning', 'week'];

const MIN = 60000, DAY = 864e5;
const EPOCH_MIN = Date.UTC(2024, 0, 1) / MIN, EPOCH_MAX = Date.UTC(2200, 0, 1) / MIN;

// Test hook: ?now=<ms> shifts this place's clock (the link never carries it).
const fixed = Number(new URLSearchParams(location.search).get('now'));
const skew = fixed > 0 ? fixed - Date.now() : 0;
export const now = () => Date.now() + skew;

/** When a letter sent at t arrives: now, tomorrow at 8 in the morning, or in a week. */
export function arrival(when, t = now()) {
  if (when === 'week') return t + 7 * DAY;
  if (when === 'morning') { const d = new Date(t); d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); return d.getTime(); }
  return t;
}

// C0/C1 controls (but \n and \t) and bidi overrides/isolates are dropped from every text.
const CTRL = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F‪-‮⁦-⁩]/g;
function text(v, max, lines = false) {
  if (v === undefined || v === null) return '';
  if (typeof v !== 'string' || v.length > max) return null;
  let s = v.replace(/\r\n?/g, '\n').replace(CTRL, '');
  if (!lines) s = s.replace(/[\n\t]+/g, ' ');
  return s.trim();
}
export const cleanName = v => text(v, LIM.name) || '';

/** A valid letter rebuilt from known fields, or null. */
export function clean(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o) || o.v !== V) return null;
  const t = text(o.t, LIM.name), f = text(o.f, LIM.name), b = text(o.b, LIM.body, true);
  if (t === null || f === null || !b) return null;
  if (!MOTIFS.includes(o.m) || !COLOURS.includes(o.c) || !VALUES.includes(o.p)) return null;
  const { s, a } = o;
  if (!Number.isInteger(s) || !Number.isInteger(a) || s < EPOCH_MIN || s > EPOCH_MAX || a < s || a - s > 8 * 1440) return null;
  return { v: V, t, b, f, m: o.m, c: o.c, p: o.p, s, a };
}

/** Build a letter from the form; times in minutes since 1970 keep the link short. */
export function make({ t, b, f, m, c, p, when }, at = now()) {
  const s = Math.floor(at / MIN);
  return clean({ v: V, t, b, f, m, c, p, s, a: when === 'now' ? s : Math.max(s, Math.ceil(arrival(when, at) / MIN)) });
}
export const arrivesAt = L => L.a * MIN;
export const sentAt = L => L.s * MIN;
export const letterId = L => (hashStr(JSON.stringify([L.t, L.b, L.f, L.m, L.c, L.p, L.s, L.a])) >>> 0).toString(36);
function hashStr(s) { let x = 2166136261; for (const c of s) { x ^= c.codePointAt(0); x = Math.imul(x, 16777619); } return x; }

// ---------- bytes <-> base64url ----------
function b64u(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64u(str) {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4));
  return Uint8Array.from(s, c => c.charCodeAt(0));
}
async function pipe(bytes, stream, cap = Infinity) {
  const w = stream.writable.getWriter();
  w.write(bytes).catch(() => {}); w.close().catch(() => {});
  const r = stream.readable.getReader(), parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await r.read();
    if (done) break;
    n += value.length;
    if (n > cap) { r.cancel().catch(() => {}); throw new Error('too big'); }
    parts.push(value);
  }
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

/** Letter → payload for #/post/open/<payload>. */
export async function encode(letter) {
  const L = clean(letter);
  if (!L) throw new Error('bad letter');
  const bytes = new TextEncoder().encode(JSON.stringify(L));
  if (typeof CompressionStream === 'function') {
    try { return b64u(await pipe(bytes, new CompressionStream('deflate-raw'))); } catch {}
  }
  return b64u(bytes);
}

/** Payload → letter, or null for anything broken or tampered. Never throws. */
export async function decode(payload) {
  if (typeof payload !== 'string' || !payload || payload.length > MAX_PAYLOAD || !/^[A-Za-z0-9_-]+$/.test(payload)) return null;
  let bytes;
  try { bytes = unb64u(payload); } catch { return null; }
  const tries = [async () => bytes];
  if (typeof DecompressionStream === 'function') tries.unshift(() => pipe(bytes, new DecompressionStream('deflate-raw'), MAX_JSON));
  if (bytes[0] === 0x7b) tries.reverse(); // starts with "{": plain JSON first
  for (const t of tries) {
    try {
      const raw = await t();
      if (raw.length > MAX_JSON) continue;
      const L = clean(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw)));
      if (L) return L;
    } catch {}
  }
  return null;
}

// ---------- dates in Arabic digits ----------
export function dateText(ms, o = { day: 'numeric', month: 'long', year: 'numeric' }) {
  try { return new Intl.DateTimeFormat('ar-EG-u-nu-arab', o).format(new Date(ms)); } catch { return ''; }
}
