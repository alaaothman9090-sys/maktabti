// أوضتي: a warm old Egyptian room at the real time of day. Every object is a door: the wall calendar
// (tear today's sheet), the black-and-white TV (nine programmes, then «انتهى الإرسال»), the photo album and
// the drawer (settings). Opening one zooms the room into it; #/room/<object> keeps the browser's back button.
import { timeOfDay, clamp } from '../../core/util.js';
import { roomHTML, calendarArt, sheetDates } from './scene.js';
import { makeSound } from './sound.js';
import { calendarView } from './calendar.js';
import { tvView } from './tv.js';
import { albumView } from './album.js';
import { drawerView } from './drawer.js';

const VIEWS = { calendar: calendarView, tv: tvView, album: albumView, drawer: drawerView };
const GREET = { day: 'نور العصر داخل من الشبّاك', maghrib: 'المغربية، والنجفة منوّرة', night: 'سهرة هادية في الأوضة' };

/** Everything a view or the room starts (listeners, timers, frames) is undone by clear(). */
export function life() {
  const fns = new Set();
  return {
    add(fn) { fns.add(fn); return fn; },
    on(t, ev, fn, o) { t.addEventListener(ev, fn, o); fns.add(() => t.removeEventListener(ev, fn, o)); },
    later(fn, ms) { const id = setTimeout(() => { fns.delete(stop); fn(); }, ms); const stop = () => clearTimeout(id); fns.add(stop); return stop; },
    wait(ms) { return new Promise(r => this.later(r, ms)); },
    clear() { fns.forEach(f => { try { f(); } catch {} }); fns.clear(); },
  };
}

let R = null; // the mounted room

export default {
  async mount(el, ctx, params) {
    await ctx.ui.css('css/room.css');
    const tod = timeOfDay();
    el.innerHTML = roomHTML({ tod, lamp: tod !== 'day', dates: sheetDates(), torn: ctx.memories.marked('calendar'), greet: GREET[tod] });
    const root = el.querySelector('[data-room-root]');
    root.dataset.q = ctx.quality;
    R = { el, ctx, root, scene: root.querySelector('.room-scene'), host: root.querySelector('.room-stagehost'), life: life(), sound: makeSound(ctx.store), view: null, name: null, seq: 0 };
    wire(R);
    show(params?.[0], true);
  },
  route(params) { if (R) show(params?.[0], false); },
  unmount() {
    if (!R) return;
    R.view?.destroy?.(); R.view?.life.clear();
    R.life.clear(); R.sound.close();
    R = null;
  },
};

// ---------- the room's own small things ----------
function wire(r) {
  const { root, ctx, life: L, sound } = r;
  // sound needs a gesture first: the first touch in the room creates the audio context (if sound is on)
  L.on(root, 'pointerdown', () => sound.unlock(), { passive: true });

  const lamp = root.querySelector('[data-obj="lamp"]');
  L.on(lamp, 'click', () => {
    const on = root.dataset.lamp !== 'on';
    root.dataset.lamp = on ? 'on' : 'off';
    lamp.setAttribute('aria-pressed', String(on));
    sound.unlock(); sound.click();
  });

  const radio = root.querySelector('[data-obj="radio"]');
  let radioOff = null;
  L.on(radio, 'click', () => {
    sound.unlock();
    if (root.classList.contains('room-radio-on')) { root.classList.remove('room-radio-on'); radioOff?.(); sound.click(); return; }
    root.classList.add('room-radio-on'); sound.click(); sound.hiss(1.4, 0.035);
    ctx.ui.toast('الراديو بيسخّن… بس لسه عند الأسطى بيتصلّح، قريّب يتكلّم');
    radioOff = L.later(() => root.classList.remove('room-radio-on'), 6000);
  });

  // a gentle hint the first few visits
  const hint = root.querySelector('.room-hint');
  const seen = ctx.store.get('visits', 0);
  ctx.store.set('visits', seen + 1);
  if (seen < 3) { root.classList.add('room-hinting'); L.later(() => root.classList.remove('room-hinting'), 5200); }
  L.on(root, 'pointerdown', () => root.classList.remove('room-hinting'), { once: true, passive: true });
  void hint;

  L.on(document, 'keydown', e => { if (e.key === 'Escape' && r.name && !document.querySelector('.sheet-wrap')) ctx.go('room'); });

  // parallax: the wall, the furniture and the lamp drift apart a little with the finger or the phone's tilt
  if (!ctx.reduced && ctx.quality !== 'flat') {
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
    const tick = () => {
      cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
      root.style.setProperty('--px', cx.toFixed(3)); root.style.setProperty('--py', cy.toFixed(3));
      raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.002 ? requestAnimationFrame(tick) : 0;
    };
    const kick = () => { if (!raf && !r.name) raf = requestAnimationFrame(tick); };
    L.on(root, 'pointermove', e => { if (e.pointerType === 'mouse' || !e.isPrimary) { tx = clamp((e.clientX / innerWidth - 0.5) * 2, -1, 1); ty = clamp((e.clientY / innerHeight - 0.5) * 2, -1, 1); kick(); } }, { passive: true });
    L.on(window, 'deviceorientation', e => { if (e.gamma == null) return; tx = clamp(e.gamma / 22, -1, 1); ty = clamp(((e.beta ?? 45) - 45) / 22, -1, 1); kick(); });
    L.add(() => cancelAnimationFrame(raf));
  }
}

/** Refresh the calendar object after the sheet was torn. */
function refreshCalendar() {
  if (!R) return;
  const a = R.root.querySelector('[data-obj="calendar"]');
  const torn = R.ctx.memories.marked('calendar');
  a.innerHTML = calendarArt(sheetDates(), torn);
  a.setAttribute('aria-label', `النتيجة: ${torn ? 'ورقة النهارده اتقطعت' : 'اقطع ورقة النهارده'}`);
}

// ---------- opening objects: zoom the room into the object, then lay its view on top ----------
function zoomTo(obj, instant) {
  const sc = R.scene;
  const old = sc.style.transform;
  sc.style.transition = 'none'; sc.style.transform = 'none';
  const b = obj.getBoundingClientRect();
  sc.style.transform = old; void sc.offsetWidth;
  const vw = innerWidth, vh = innerHeight;
  const s = clamp(Math.min(vw * 0.92 / b.width, vh * 0.6 / b.height), 1.25, 3.4);
  const tx = vw / 2 - (b.left + b.width / 2) * s, ty = vh * 0.44 - (b.top + b.height / 2) * s;
  sc.style.transition = instant || R.ctx.reduced ? 'none' : '';
  sc.style.transform = `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px) scale(${s.toFixed(3)})`;
  R.root.classList.add('room-zoomed');
}
function zoomOut(instant) {
  R.scene.style.transition = instant || R.ctx.reduced ? 'none' : '';
  R.scene.style.transform = '';
  R.root.classList.remove('room-zoomed');
}

function closeView(quick) {
  const v = R.view; if (!v) return;
  R.view = null; R.name = null; R.root.dataset.view = '';
  v.destroy?.(); v.life.clear();
  const done = () => v.el.remove();
  if (quick || R.ctx.reduced) done();
  else { v.el.classList.remove('room-in'); v.el.classList.add('room-out'); setTimeout(done, 260); }
}

function show(name, instant) {
  const want = VIEWS[name] ? name : null;
  if (R.name === want) return;
  const seq = ++R.seq;
  const from = R.name;
  closeView(!!want);
  if (!want) {
    zoomOut(instant);
    if (from) R.root.querySelector(`[data-obj="${from}"]`)?.focus({ preventScroll: true });
    return;
  }
  const obj = R.root.querySelector(`[data-obj="${want}"]`);
  zoomTo(obj, instant);
  const vl = life();
  const view = VIEWS[want]({ ctx: R.ctx, sound: R.sound, life: vl, root: R.root, refreshCalendar });
  view.life = vl;
  R.view = view; R.name = want; R.root.dataset.view = want;
  R.host.append(view.el);
  const reveal = () => {
    if (seq !== R?.seq) return;
    view.el.classList.add('room-in');
    view.el.querySelector('h2')?.focus({ preventScroll: true });
    view.shown?.();
  };
  if (instant || R.ctx.reduced) reveal(); else vl.later(reveal, 380);
}
