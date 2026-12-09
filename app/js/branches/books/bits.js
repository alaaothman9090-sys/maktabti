// Small shared pieces for سور الأزبكية: a cleanup scope, Arabic counting words, and a few drawn ornaments.
import { ar } from '../../core/util.js';

/** Everything a view adds (listeners, timers, frames, observers) goes through a scope, so leaving cleans it all. */
export function scope() {
  const offs = [];
  let dead = false;
  return {
    get dead() { return dead; },
    on(t, ev, fn, o) { t.addEventListener(ev, fn, o); offs.push(() => t.removeEventListener(ev, fn, o)); },
    later(fn, ms) { const id = setTimeout(fn, ms); offs.push(() => clearTimeout(id)); return id; },
    wait(ms) { return new Promise(res => { this.later(res, ms); }); },
    frame(fn) { const id = requestAnimationFrame(fn); offs.push(() => cancelAnimationFrame(id)); return id; },
    add(off) { offs.push(off); },
    dispose() { dead = true; while (offs.length) { try { offs.pop()(); } catch { /* already gone */ } } },
  };
}

const ORD = ['الأول', 'التاني', 'التالت', 'الرابع', 'الخامس', 'السادس', 'السابع', 'التامن', 'التاسع', 'العاشر'];
export const chapterName = i => (i < ORD.length ? `الفصل ${ORD[i]}` : `الفصل ${ar(i + 1)}`);
/** Where a reader stopped: the chapter for long books, how far in for one-chapter books. */
export const whereAt = (book, pos) => ((book.chapters || 1) > 1 ? chapterName(pos.ch | 0)
  : pos.f > 0.02 ? `وصلت لـ ${ar(Math.round(pos.f * 100))}٪` : 'لسه في الأول');

/** Egyptian counting: «فصل واحد»، «فصلين»، «٣ فصول»، «١٢ فصل». */
export function count(n, [one, two, few, many]) {
  if (n === 1) return one;
  if (n === 2) return two;
  return `${ar(n)} ${n >= 3 && n <= 10 ? few : many}`;
}
export const chapters = n => count(n, ['فصل واحد', 'فصلين', 'فصول', 'فصل']);

/** A printer's ornament: a row of small diamonds with a flourish, in the current text colour. */
export const ornament = (w = 120) => `<svg class="books-orn" viewBox="0 0 120 14" width="${w}" height="${Math.round(w * 14 / 120)}" aria-hidden="true" focusable="false"><path d="M6 7H44M76 7H114" stroke="currentColor" stroke-width="1" opacity=".55"/><path d="M60 1L66 7L60 13L54 7Z M48 7L51 4L54 7L51 10Z M66 7L69 4L72 7L69 10Z" fill="currentColor"/><circle cx="3" cy="7" r="1.6" fill="currentColor"/><circle cx="117" cy="7" r="1.6" fill="currentColor"/></svg>`;

/** A kerosene table lamp, the reader's night switch. */
export const lampIcon = `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="M9 3h6l-1 2h-4z" fill="currentColor"/><path d="M12 5c-3.5 2.5-5 5-5 7.5a5 5 0 0 0 10 0C17 10 15.5 7.5 12 5z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 9.5c-1.2 1.4-1.6 2.4-1.6 3.2a1.6 1.6 0 0 0 3.2 0c0-.8-.4-1.8-1.6-3.2z" fill="currentColor"/><path d="M7 19h10l1.5 2h-13z" fill="currentColor"/></svg>`;
