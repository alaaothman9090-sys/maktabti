// Small shared pieces for the café views: header, Egyptian wording of numbers and times.
import { esc, ar } from '../../core/util.js';

/** The café header: a painted sign and a «back» ticket. */
export function head({ title = 'قهوة الحارة', sub = 'من سنة ١٩٥٤', back = '#/cafe', backText = 'ارجع للترابيزة' } = {}) {
  return `<header class="cafe-head">
    <div class="cafe-sign"><h1>${esc(title)}</h1>${sub ? `<span class="hand">${esc(sub)}</span>` : ''}</div>
    <a class="btn dark back cafe-back" href="${esc(back)}">${esc(backText)} ←</a></header>`;
}
/** «دقيقة / دقيقتين / ٣ دقايق / ١٥ دقيقة» */
export function mins(n) {
  n = Math.max(0, Math.round(n));
  if (n === 0) return 'ولا دقيقة';
  if (n === 1) return 'دقيقة';
  if (n === 2) return 'دقيقتين';
  if (n <= 10) return `${ar(n)} دقايق`;
  return `${ar(n)} دقيقة`;
}
/** The duration of a session: «ربع ساعة» reads nicer than «١٥ دقيقة». */
export const durName = d => ({ 15: 'ربع ساعة', 30: 'نص ساعة', 45: 'ساعة إلا ربع', 60: 'ساعة' }[d] || mins(d));
const fmt = new Intl.DateTimeFormat('ar-EG', { hour: 'numeric', minute: '2-digit' });
/** «٩:٤٢ م» */
export const clockTime = ms => fmt.format(new Date(ms));
/** «٠١:٢٤» or «١:٠٢:٠٥» */
export function mmss(ms) {
  const t = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  const p = n => String(n).padStart(2, '0');
  return ar(h ? `${h}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`);
}
export const isFake = () => /[?&]fake\b/.test(location.search);
