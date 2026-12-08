// Small helpers shared by every place. No DOM state lives here.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Build one element from an HTML string. Escape every dynamic value with esc(). */
export function h(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }

const AR = '٠١٢٣٤٥٦٧٨٩';
/** Arabic-Indic digits, the way numbers were printed on old calendars. */
export const ar = n => String(n).replace(/\d/g, d => AR[d]);

/** Local calendar day as YYYY-MM-DD. Never use toISOString() for this: it is UTC (audit #13). */
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
/** The Egyptian week starts on Saturday. */
export function weekStart(d = new Date()) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12); x.setDate(x.getDate() - ((x.getDay() + 1) % 7)); return x; }

/** The three dates an old Egyptian wall calendar (النتيجة) prints: Gregorian, Hijri and Coptic. */
export function calendarDates(d = new Date()) {
  const f = (cal, o) => { try { return new Intl.DateTimeFormat(`ar-EG-u-ca-${cal}-nu-arab`, o).format(d); } catch { return ''; } };
  return {
    weekday: f('gregory', { weekday: 'long' }),
    day: ar(d.getDate()),
    month: f('gregory', { month: 'long' }),
    year: ar(d.getFullYear()),
    hijri: f('islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }),
    coptic: f('coptic', { day: 'numeric', month: 'long' }),
  };
}

/** Time of day in the alley: 'day' | 'maghrib' | 'night', from the local clock. */
export function timeOfDay(d = new Date()) { const h = d.getHours() + d.getMinutes() / 60; return h >= 5.5 && h < 16.5 ? 'day' : h >= 16.5 && h < 19 ? 'maghrib' : 'night'; }

// Deterministic randomness: the same seed gives the same sequence on every phone (used for shared games).
export function hash(s) { let x = 2166136261; for (const c of String(s)) { x ^= c.codePointAt(0); x = Math.imul(x, 16777619); } return x >>> 0; }
export function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const seeded = key => mulberry32(hash(key));
export const pick = (arr, rnd = Math.random) => arr[Math.floor(rnd() * arr.length)];
export function shuffle(arr, rnd = Math.random) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/** Vibrate if the phone can; silently ignored elsewhere. */
export const buzz = p => { try { navigator.vibrate?.(p); } catch {} };
