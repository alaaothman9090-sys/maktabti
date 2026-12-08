// بيت الحكمة — shared foundation. Read house/CONTRACT.md before changing anything here.
// Only the shell owner edits this file; wing modules import from it and never modify it.

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const gsap = window.gsap;            // classic script in index.html (may be undefined offline-first: always guard)

// ---------- storage (per device, private) ----------
export const store = {
  get(k, d) { try { const v = localStorage.getItem('bh:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('bh:' + k, JSON.stringify(v)); } catch (e) {} },
};

// ---------- events ----------
const handlers = {};
export const bus = {
  on(ev, fn) { (handlers[ev] ||= new Set()).add(fn); return () => handlers[ev].delete(fn); },
  emit(ev, payload) { (handlers[ev] || []).forEach(fn => { try { fn(payload); } catch (e) { console.error(e); } }); },
};

// ---------- content ----------
let content = null;
export async function data() {
  if (!content) content = await (await fetch('data/content.json')).json();
  return content;
}
export const today = () => new Date().toISOString().slice(0, 10);

// ---------- XP, levels and progress (all modules report here) ----------
export const xp = {
  total() { return store.get('xp', 0); },
  level() { return Math.floor(Math.sqrt(this.total() / 50)) + 1; },
  forLevel(l) { return 50 * (l - 1) ** 2; },
  add(n, reason) {
    const total = this.total() + n, before = this.level();
    store.set('xp', total);
    const log = store.get('xplog', []); log.unshift({ n, reason, at: Date.now() }); store.set('xplog', log.slice(0, 300));
    const days = store.get('activeDays', []); if (!days.includes(today())) { days.push(today()); store.set('activeDays', days.slice(-400)); }
    bus.emit('xp', { n, reason, total });
    if (this.level() > before) bus.emit('levelup', { level: this.level() });
  },
};
// finished books land on the user's shelf in the hall and in the journey
export const shelf = {
  all() { return store.get('shelf', []); },
  add(book) { // {id, title, color?, kind}
    const s = this.all(); if (s.some(b => b.id === book.id)) return;
    s.push({ ...book, at: Date.now() }); store.set('shelf', s); bus.emit('shelf', book);
  },
};

// ---------- books converted by the engine (served from the repo root /books) ----------
const pad = (n, w) => String(n).padStart(w, '0');
export const books = {
  async index() { try { return await (await fetch('../books/index.json', { cache: 'no-cache' })).json(); } catch (e) { return { books: [] }; } },
  async meta(id) { return (await fetch(`../books/${encodeURIComponent(id)}/meta.json`, { cache: 'no-cache' })).json(); },
  async piece(id, k) {
    const r = await fetch(`../books/${encodeURIComponent(id)}/p${pad(k, 4)}.json.gz`);
    if (!r.ok) throw new Error(r.status);
    const buf = new Uint8Array(await r.arrayBuffer());
    if (buf[0] === 0x1f && buf[1] === 0x8b) {
      const ds = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
      return JSON.parse(await new Response(ds).text());
    }
    return JSON.parse(new TextDecoder().decode(buf));
  },
};

// ---------- small UI helpers ----------
export const ui = {
  toast(msg) {
    const t = document.createElement('div'); t.className = 'bh-toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.append(t); setTimeout(() => t.classList.add('out'), 2400); setTimeout(() => t.remove(), 3000);
  },
  sheet(html, { onClose } = {}) {
    const wrap = document.createElement('div'); wrap.className = 'bh-sheet-wrap';
    wrap.innerHTML = `<div class="bh-sheet" role="dialog" aria-modal="true"><button class="bh-sheet-x" aria-label="اقفل">×</button>${html}</div>`;
    const close = () => { wrap.remove(); onClose && onClose(); };
    wrap.addEventListener('click', e => { if (e.target === wrap || e.target.closest('.bh-sheet-x')) close(); });
    document.body.append(wrap); return { el: wrap.querySelector('.bh-sheet'), close };
  },
  css(href) { // modules load their own stylesheet once
    if (!document.querySelector(`link[href="${href}"]`)) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.append(l); }
  },
};

// ---------- wings and routing ----------
export const WINGS = [
  { route: 'stories', name: 'قاعة الحكايات', short: 'حكايات', color: 'var(--wing-stories)', hint: 'طلّة النهارده والمسلسل' },
  { route: 'library', name: 'المكتبة الكبرى', short: 'المكتبة', color: 'var(--wing-library)', hint: 'روايات وسير وكتب العالم بالعامية' },
  { route: 'soul', name: 'ركن الروح', short: 'الروح', color: 'var(--wing-soul)', hint: 'أذكار وورد وأسماء الله الحسنى' },
  { route: 'workshop', name: 'ورشة الإنسان', short: 'الورشة', color: 'var(--wing-workshop)', hint: 'مهمات تغيّرك في ٧ أيام' },
  { route: 'focus', name: 'صالة التركيز', short: 'التركيز', color: 'var(--wing-focus)', hint: 'درّب عضلة التركيز' },
  { route: 'journey', name: 'رحلتي', short: 'رحلتي', color: 'var(--wing-journey)', hint: 'مستواك ورفّك وجنينتك' },
];
const MODULES = {
  '': () => import('./hall3d.js'),
  stories: () => import('./stories.js'),
  library: () => import('./library.js'),
  book: () => import('./library.js'),
  read: () => import('./reader.js'),
  soul: () => import('./soul.js'),
  workshop: () => import('./workshop.js'),
  focus: () => import('./focus.js'),
  journey: () => import('./journey.js'),
  challenge: () => import('./challenges.js'),
};
export const go = path => { location.hash = '#/' + path; };

const placeholder = name => ({
  mount(el) { el.innerHTML = `<section class="bh-soon"><h1>الجناح ده بيتبني دلوقتي</h1><p>«${esc(name)}» هيفتح قريب.</p><a class="bh-btn" href="#/">ارجع للصالة</a></section>`; },
});

let current = null, seq = 0;
export const ctx = { data, store, bus, xp, shelf, books, ui, go, gsap, reduced, WINGS, esc, AR, $, $$ };

export async function route() {
  const my = ++seq;
  const [name = '', ...params] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  const loader = MODULES[name] ?? MODULES[''];
  let mod;
  try { mod = (await loader()).default; } catch (e) { console.warn('module not ready:', name, e); mod = placeholder(name); }
  if (my !== seq) return;                       // a newer navigation won
  try { current?.unmount?.(); } catch (e) { console.error(e); }
  const view = $('#view');
  view.innerHTML = ''; view.dataset.route = name || 'hall';
  document.documentElement.dataset.route = name || 'hall';
  current = mod;
  try { await mod.mount(view, ctx, params); } catch (e) { console.error(e); view.innerHTML = '<p class="bh-soon">حصلت مشكلة وإحنا بنفتح الجناح ده.</p>'; }
  bus.emit('route', { name: name || 'hall', params });
}
