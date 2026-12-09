// الجنينة: the rules shared by the 3D garden and the 2D one. Habits without guilt: a total, never a streak, and a
// plant that is not watered for a few days only rests; it never dies, shrinks or disappears.
import { store } from '../../core/store.js';

export const KINDS = ['jasmine', 'basil', 'mango'];
export const KIND_NAME = { jasmine: 'فُل', basil: 'ريحان', mango: 'شجرة مانجا' };
/** Waterings needed for each of the 6 stages. */
export const STEPS = [1, 3, 6, 10, 15, 21];
export const stageOf = w => STEPS.filter(s => w >= s).length;
export const MAX_HABIT = 40;
export const SUGGEST = ['اشرب مية', 'امشي ربع ساعة', 'اتصل بحد بتحبه', 'اقرا صفحتين', 'نام بدري', 'افطر قبل ما تنزل'];
export const STAGE_TEXT = {
  jasmine: ['لسه بذرة في التراب', 'طلعت ورقتين', 'ورقها بيكتر', 'بقت شجيرة صغيرة', 'طلع أول فل', 'الفل بيكتر', 'مليانة فل'],
  basil: ['لسه بذرة في التراب', 'طلعت ورقتين', 'ورقها بيكتر', 'ريحانة صغيرة', 'ريحان كتير', 'ريحانة كبيرة ريحتها حلوة', 'ريحان مزهّر'],
  mango: ['لسه نواية في التراب', 'طلعت ورقتين', 'ساقها بتطول', 'بقت شجرة صغيرة', 'فروعها كترت', 'بقت بتضلّل', 'طلع فيها مانجا!'],
};
export const clip = s => Array.from(String(s ?? '').replace(/\s+/g, ' ').trim()).slice(0, MAX_HABIT).join('');

/** «اتسقت ٣ مرات»: a total in Arabic digits, with Egyptian number agreement. */
export function timesText(n, ar) {
  if (n <= 0) return 'لسه ما اتسقتش';
  if (n === 1) return 'اتسقت مرة';
  if (n === 2) return 'اتسقت مرتين';
  return `اتسقت ${ar(n)} ${n <= 10 ? 'مرات' : 'مرة'}`;
}

/** Today's local date; ?day=YYYY-MM-DD fixes it for tests (read only by the garden). */
export function today(util) {
  const q = new URLSearchParams(location.search).get('day') || '';
  return /^\d{4}-\d{2}-\d{2}$/.test(q) ? q : util.dayKey();
}
export const daysBetween = (a, b, util) => Math.round((util.fromKey(b) - util.fromKey(a)) / 864e5);

/** The alley's manual time of day lasts until the end of that day; ?time= for checking; else the real clock. */
export function timeOf(util) {
  const ok = ['day', 'maghrib', 'night'];
  const q = new URLSearchParams(location.search).get('time');
  if (ok.includes(q)) return q;
  const saved = store.get('alley:time', null);
  return saved && saved.d === util.dayKey() && ok.includes(saved.n) ? saved.n : util.timeOfDay();
}

/** Three pots, null when empty. Anything odd in storage is repaired, never thrown away silently. */
export function normalize(raw) {
  const list = Array.isArray(raw) ? raw : [];
  return [0, 1, 2].map(i => {
    const p = list[i];
    if (!p || typeof p !== 'object') return null;
    const habit = clip(p.habit);
    if (!habit) return null;
    const w = Number(p.waterings);
    return {
      habit,
      kind: KINDS.includes(p.kind) ? p.kind : KINDS[i],
      waterings: Number.isFinite(w) && w > 0 ? Math.floor(w) : 0,
      last: typeof p.last === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.last) ? p.last : null,
    };
  });
}
