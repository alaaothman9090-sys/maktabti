// «وقت رجعلك» and the album. This replaces XP, levels and streaks on purpose (ADR 0005):
// we count time the phone gave back to real life, and keep small memories. Nothing is lost by missing a day.
import { store } from './store.js';
import { bus } from './bus.js';
import { dayKey, weekStart } from './util.js';

const S = store.ns('mem');
export const KINDS = { facedown: 'الموبايل مقلوب', instrument: 'الموبايل أداة', outside: 'برّه الشاشة' };

/** Add minutes the phone was face-down or used as a tool in the real world. */
export function addMinutes(min, kind = 'facedown') {
  min = Math.round(Math.min(Number(min) || 0, 240));
  if (min <= 0) return 0;
  const days = S.get('days', {}), k = dayKey();
  const d = days[k] || { m: 0, k: {} };
  d.m += min; d.k[kind] = (d.k[kind] || 0) + min; days[k] = d;
  const keys = Object.keys(days).sort(); while (keys.length > 400) delete days[keys.shift()];
  S.set('days', days);
  bus.emit('memories:minutes', { min, kind, today: d.m });
  return d.m;
}
export function minutesOn(k = dayKey()) { return S.get('days', {})[k]?.m || 0; }
/** Minutes given back since Saturday. */
export function week(d = new Date()) {
  const days = S.get('days', {}), from = dayKey(weekStart(d)), to = dayKey(d);
  return Object.entries(days).reduce((s, [k, v]) => (k >= from && k <= to ? s + v.m : s), 0);
}
export function days() { return S.get('days', {}); }

/** Mark something that happens once a day (tearing the calendar sheet...). Returns false if already marked today. */
export function markDay(what) {
  const k = dayKey(), m = S.get('marks', {});
  const list = m[what] || [];
  if (list.includes(k)) return false;
  list.push(k); if (list.length > 400) list.shift(); m[what] = list; S.set('marks', m);
  bus.emit('memories:mark', { what, day: k });
  return true;
}
export const marked = (what, k = dayKey()) => (S.get('marks', {})[what] || []).includes(k);
/** How many days ever, not a streak. */
export const markCount = what => (S.get('marks', {})[what] || []).length;

/** Keep a small memory (a photo-like card in the album). entry: {place, title, text, tint?} */
export function remember(entry) {
  const a = S.get('album', []);
  a.unshift({ ...entry, at: Date.now() });
  if (a.length > 300) a.length = 300;
  S.set('album', a);
  bus.emit('memories:album', entry);
}
export const album = () => S.get('album', []);
