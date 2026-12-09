// الورشة: the potter's wheel. For the moment you want to scroll and you are alone: your hands get busy.
// Slow, steady drags shape the clay; fast flicks (like scrolling) make it wobble and collapse. A finished pot
// is fired in the kiln, dipped in a glaze and kept on your shelf. Three lumps of clay a day.
// Routes: #/workshop (the wheel), #/workshop/shelf (your shelf).
import * as C from './clay.js';
import { makeSound } from './sound.js';

let W = null;

export default {
  async mount(el, ctx, params = []) {
    await ctx.ui.css('css/workshop.css');
    W = await workshop(el, ctx, params);
  },
  route(params = []) { W?.route(params); },
  unmount() { W?.destroy(); W = null; },
};

async function workshop(el, ctx, params) {
  const { store, util } = ctx;
  const { esc, ar, dayKey, h } = util;
  const offs = [], timers = new Set();
  const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); offs.push(() => t.removeEventListener(ev, fn, o)); };
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
  let dead = false;
  const sound = makeSound(ctx.bus);

  // ---------- data ----------
  const lumpsLeft = () => { const l = store.get('lumps', null); return l && l.day === dayKey() ? Math.max(0, C.PER_DAY - (l.used | 0)) : C.PER_DAY; };
  const pots = () => { const p = store.get('pots', []); return Array.isArray(p) ? p : []; };
  let m = null;
  function takeLump() {
    if (!m || m.counted) return;
    store.update('lumps', l => (l && l.day === dayKey() ? { day: l.day, used: (l.used | 0) + 1 } : { day: dayKey(), used: 1 }), null);
    m.counted = true;
    save(); paint();
  }
  function save() { if (m && m.counted && state === 'shaping') store.set('cur', C.pack(m)); }

  // ---------- state ----------
  let state = 'shaping', route = 'wheel', busy = false, pendingRoute = null;
  let activeSec = 0, opening = false, openDone = null, collapseT0 = 0, glazePick = null, sel = -1, tempHint = '', tempUntil = 0;
  const saved = C.unpack(store.get('cur', null));
  if (saved) { m = saved; m.counted = true; }
  else if (lumpsLeft() > 0) { m = C.newLump(); m.counted = false; }
  else state = 'empty';

  // ---------- overlay ----------
  const root = h(`<div class="workshop-ui" data-workshop-root data-state="shaping" data-route="wheel">
    <header class="workshop-top">
      <div class="workshop-title">
        <h1>الورشة</h1>
        <p class="workshop-lumps hand" data-lumps="3"><span class="workshop-balls" aria-hidden="true"><i></i><i></i><i></i></span><span class="workshop-lumps-t"></span></p>
      </div>
      <a class="btn dark back workshop-back" href="#/">ارجع للحارة ←</a>
    </header>
    <p class="workshop-hint hand" aria-live="polite"></p>
    <div class="workshop-note paper edge" role="dialog" aria-live="polite" hidden></div>
    <p class="workshop-busy hand" aria-live="polite" hidden></p>
    <section class="workshop-glaze paper" aria-label="اختار الطلا" hidden>
      <h2>اختار لون الطلا</h2>
      <div class="workshop-swatches">${C.GLAZES.map(g => `<button type="button" class="workshop-swatch" data-glaze="${g.id}" style="--c:${g.css}"><i aria-hidden="true"></i><span>${esc(g.name)}</span></button>`).join('')}</div>
    </section>
    <nav class="workshop-bar" aria-label="العجلة">
      <a class="btn workshop-to-shelf" href="#/workshop/shelf">رفّك <b class="workshop-count">٠</b></a>
      <button type="button" class="btn workshop-open">افتح الطينة</button>
      <button type="button" class="btn primary workshop-done">خلاص كده</button>
    </nav>
    <section class="workshop-shelfbar paper edge" aria-label="رفّك" hidden>
      <div class="workshop-pot"><h2 class="workshop-pot-name"></h2><p class="workshop-pot-date hand"></p></div>
      <div class="workshop-shelf-nav">
        <button type="button" class="btn workshop-prev" aria-label="اللي قبلها">→</button>
        <span class="workshop-shelf-n"></span>
        <button type="button" class="btn workshop-next" aria-label="اللي بعدها">←</button>
      </div>
      <a class="btn primary workshop-to-wheel" href="#/workshop">ارجع للعجلة</a>
    </section>
  </div>`);
  el.classList.add('workshop');
  el.append(root);
  const $ = s => root.querySelector(s);
  const ui = { h1: $('h1'), lumps: $('.workshop-lumps'), lumpsT: $('.workshop-lumps-t'), balls: [...root.querySelectorAll('.workshop-balls i')], hint: $('.workshop-hint'), note: $('.workshop-note'), busy: $('.workshop-busy'), glaze: $('.workshop-glaze'), count: $('.workshop-count'), open: $('.workshop-open'), done: $('.workshop-done'), shelf: $('.workshop-shelfbar'), potName: $('.workshop-pot-name'), potDate: $('.workshop-pot-date'), shelfN: $('.workshop-shelf-n'), prev: $('.workshop-prev'), next: $('.workshop-next') };

  // ---------- the view: 3D, or the 2D fallback ----------
  let view = null;
  if (ctx.quality !== 'flat') {
    try { const { build3D, SLOTS } = await import('./scene.js'); view = build3D(ctx); view.slots = SLOTS; el.style.pointerEvents = 'none'; }
    catch { view = null; ctx.kit.release?.(); }
  }
  if (!view) {
    const { buildFlat } = await import('./flat.js');
    el.classList.add('workshop-is-flat');
    view = buildFlat(ctx, el);
    el.prepend(el.lastChild);
  }
  if (dead) return { route() {}, destroy() {} };
  const input = view.input;
  const PAGE = view.slots;

  // ---------- text ----------
  function lumpsText(n) {
    if (n === 0) return m && m.counted && state === 'shaping' ? 'دي آخر كُتلة طين النهارده' : 'خلص طين النهارده';
    return n === 1 ? 'فاضل معاك كُتلة طين واحدة النهارده' : n === 2 ? 'فاضل معاك كُتلتين طين النهارده' : `فاضل معاك ${ar(n)} كُتل طين النهارده`;
  }
  function hintText() {
    if (performance.now() < tempUntil) return tempHint;
    if (route !== 'wheel' || state !== 'shaping' || !m) return '';
    if (!m.counted) return 'حط صباعك على الطينة واسحب براحة، لجوّه أو لبرّه';
    if (m.open < 1 && activeSec > 6) return 'لما شكلها يعجبك، دوس مطوّل على «افتح الطينة»';
    if (m.open < 1) return 'فوق وتحت بتختار المكان، ولجوّه ولبرّه بتشكّل';
    return 'ظبّط الحيطة براحة، ولما تعجبك دوس «خلاص كده»';
  }
  function hint(text, ms = 2400) { tempHint = text; tempUntil = performance.now() + ms; paint(); later(paint, ms + 50); }
  const potTitle = p => `${p.k || 'قُلّة'} ${C.glazeById(p.g).id === 'bisque' ? 'من غير طلا' : C.glazeById(p.g).name}`;
  function potDate(p) { try { const d = util.calendarDates(util.fromKey(p.d)); return `اتعملت يوم ${d.weekday} ${d.day} ${d.month}`; } catch { return ''; } }

  function paint() {
    if (dead) return;
    const n = lumpsLeft();
    root.dataset.state = state; root.dataset.route = route;
    ui.lumps.dataset.lumps = String(n);
    ui.lumpsT.textContent = lumpsText(n);
    ui.balls.forEach((b, i) => b.classList.toggle('used', i >= n));
    ui.h1.textContent = route === 'shelf' ? 'رفّك' : 'الورشة';
    ui.count.textContent = pots().length ? ar(pots().length) : '';
    ui.hint.textContent = hintText();
    ui.hint.classList.toggle('gone', !ui.hint.textContent);
    ui.open.hidden = !(m && m.open < 1);
    ui.open.disabled = busy || state !== 'shaping';
    ui.done.disabled = busy || state !== 'shaping' || !m || (!m.counted && activeSec < 0.5);
    ui.glaze.hidden = state !== 'glaze';
    ui.busy.hidden = !['firing', 'dipping', 'placing'].includes(state);
    ui.busy.textContent = state === 'firing' ? 'الفرن والع… استنى شوية' : state === 'dipping' ? 'بتتغطّس في الطلا…' : 'على الرف…';
    ui.shelf.hidden = route !== 'shelf' || busy;
    if (route === 'shelf') paintShelf();
  }

  function showNote(kind) {
    const n = lumpsLeft();
    const more = n > 0 ? `<button type="button" class="btn primary" data-act="new">كتلة جديدة</button>` : '';
    ui.note.innerHTML = kind === 'collapsed'
      ? `<span class="stamp">وقعت</span><h2>الطين بيحب الهدوء</h2><p class="hand">اتهزّت من السحب السريع ووقعت. ولا يهمك، الطين بيرجع طين.</p>
         <p class="workshop-note-n">${esc(lumpsText(n))}</p><div class="workshop-note-acts">${more}<a class="btn" href="#/workshop/shelf">شوف رفّك</a></div>`
      : `<span class="stamp">بكرة</span><h2>خلص طين النهارده</h2><p class="hand">التلات كُتل خلصوا. الطين بيرتاح لبكرة الصبح، وإنت كمان.</p>
         <div class="workshop-note-acts"><a class="btn primary" href="#/workshop/shelf">شوف رفّك</a><a class="btn" href="#/">ارجع للحارة</a></div>`;
    ui.note.hidden = false;
    ui.note.querySelector('[data-act="new"]')?.addEventListener('click', newLump);
    ui.note.querySelector('.btn')?.focus({ preventScroll: true });
  }
  const hideNote = () => { ui.note.hidden = true; ui.note.innerHTML = ''; };

  // ---------- lumps ----------
  function newLump() {
    hideNote();
    if (lumpsLeft() <= 0) { m = null; view.setModel(null); state = 'empty'; showNote('empty'); paint(); return; }
    m = C.newLump(); m.counted = false; state = 'shaping'; activeSec = 0;
    view.resetSurface(); view.setModel(m); view.spin(true);
    view.plop(); sound.plop();
    paint();
  }
  function collapse() {
    if (state !== 'shaping') return;
    state = 'collapsed'; drag = null; opening = false; view.contact(null);
    collapseT0 = performance.now();
    store.del('cur');
    sound.thud(); util.buzz([30, 40, 30]);
    later(() => { view.spin(false); showNote('collapsed'); }, 1100);
    paint();
  }
  function flick() {
    if (!m || state !== 'shaping') return;
    m.wobble += 0.3; m.center = Math.max(0, m.center - 0.15); m.dirty = true;
    util.buzz(12);
    if (m.wobble < 1) hint('براحة… الطين بيتهز');
  }

  // ---------- finishing: kiln, glaze, shelf ----------
  async function finish() {
    if (busy || state !== 'shaping' || !m) return;
    busy = true; takeLump(); drag = null; view.contact(null);
    paint();
    if (m.open < 1) { await new Promise(r => { openDone = r; opening = 'auto'; }); if (dead) return; }
    m.wobble = 0; m.center = 1; m.dirty = true;
    state = 'firing'; paint();
    const pot = { id: Date.now().toString(36), ...C.pack(m), o: 1, g: 'bisque', d: dayKey(), at: Date.now(), k: C.kindOf(m) };
    store.del('cur');
    store.set('pots', [...pots(), pot].slice(-240));
    // No «وقت رجعلك» minutes here: shaping clay on the screen is still screen time (ADR 0005).
    await view.fire(sound);
    if (dead) return;
    await view.toGlaze();
    if (dead) return;
    state = 'glaze'; paint();
    ui.glaze.querySelector('.workshop-swatch')?.focus({ preventScroll: true });
    const glaze = await new Promise(r => (glazePick = r));
    if (dead) return;
    state = 'dipping'; paint();
    await view.dip(glaze, sound);
    if (dead) return;
    const list = pots(), i = list.findIndex(p => p.id === pot.id);
    if (i >= 0) { list[i].g = glaze.id; store.set('pots', list); }
    ctx.memories.remember({ place: 'workshop', title: 'عملت قُلّة', text: glaze.name });
    state = 'placing'; paint();
    const idx = i >= 0 ? i : list.length - 1;
    const page = Math.floor(idx / PAGE);
    view.setShelf(pageItems(page).filter(x => x.index !== idx));
    await view.place(idx % PAGE);
    if (dead) return;
    sound.chime();
    m = null; view.setModel(null);
    state = lumpsLeft() > 0 ? 'fresh' : 'empty';
    busy = false; sel = idx;
    pendingRoute = null;
    if (route === 'shelf') applyRoute('shelf', true); else ctx.go('workshop/shelf');
  }

  // ---------- shelf ----------
  function pageItems(page) { return pots().map((pot, index) => ({ pot, index, slot: index % PAGE })).filter(x => Math.floor(x.index / PAGE) === page); }
  let shownPage = -1;
  function refreshShelf(force = false) {
    const list = pots(), page = sel >= 0 ? Math.floor(sel / PAGE) : Math.max(0, Math.floor((list.length - 1) / PAGE));
    if (force || page !== shownPage) { view.setShelf(pageItems(page)); shownPage = page; }
    if (sel >= 0 && list[sel]) view.focus(sel % PAGE); else view.unfocus();
  }
  function paintShelf() {
    const list = pots();
    ui.prev.disabled = ui.next.disabled = list.length === 0;
    if (!list.length) { ui.potName.textContent = 'الرف لسه فاضي'; ui.potDate.textContent = 'أول قُلّة تعملها على العجلة هتستناك هنا.'; ui.shelfN.textContent = ''; return; }
    const p = list[sel];
    ui.potName.textContent = p ? potTitle(p) : `عندك ${ar(list.length)} ${list.length > 10 || list.length < 3 ? 'قُلّة' : 'قُلَل'} على الرف`;
    ui.potDate.textContent = p ? potDate(p) : 'دوس على أي قُلّة عشان تقرّبها';
    ui.shelfN.textContent = p ? `${ar(sel + 1)} من ${ar(list.length)}` : '';
  }
  function select(i) {
    const n = pots().length; if (!n) return;
    sel = i < 0 ? -1 : Math.min(n - 1, Math.max(0, i));
    refreshShelf(); paint();
  }
  on(ui.prev, 'click', () => select(sel < 0 ? pots().length - 1 : (sel - 1 + pots().length) % pots().length));
  on(ui.next, 'click', () => select(sel < 0 ? 0 : (sel + 1) % pots().length));

  // ---------- routes ----------
  function applyRoute(r, instant = false) {
    route = r;
    if (r === 'shelf') { refreshShelf(true); view.go('shelf', instant); hideNoteIfShaping(); }
    else {
      sel = -1; view.unfocus(); view.go('wheel', instant);
      if (state === 'fresh') newLump();
      else if (state === 'empty') showNote('empty');
      else if (state === 'collapsed' && ui.note.hidden) showNote('collapsed');
    }
    paint();
  }
  function hideNoteIfShaping() { if (state === 'shaping') hideNote(); else ui.note.hidden = true; }

  // ---------- input: one finger shapes the clay ----------
  let drag = null, down = null;
  on(input, 'pointerdown', e => {
    sound.unlock();
    if (route === 'shelf') { down = { x: e.clientX, y: e.clientY, t: performance.now() }; return; }
    if (busy || state !== 'shaping' || !m || drag) return;
    try { input.setPointerCapture(e.pointerId); } catch {}
    const pr = view.probe(e.clientX, e.clientY);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp || performance.now(), v: 0, side: pr.dx >= 0 ? 1 : -1, flicked: false };
    view.contact({ s: pr.s, side: drag.side });
    takeLump();
  });
  on(input, 'pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    // moves are delivered once per frame; a long gap means a slow frame, so count it as one frame (~50ms)
    const t = e.timeStamp || performance.now(), dtm = Math.min(50, Math.max(8, t - drag.t));
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    const v = Math.hypot(dx, dy) / Math.min(innerWidth, innerHeight) / (dtm / 1000);
    drag.v = drag.v * 0.5 + v * 0.5;
    drag.x = e.clientX; drag.y = e.clientY; drag.t = t;
    if (state !== 'shaping' || !m) return;
    if (drag.v > C.FLICK) { m.wobble += 0.4 * dtm / 1000; if (!drag.flicked) { drag.flicked = true; flick(); } }
    const pr = view.probe(e.clientX, e.clientY);
    if (Math.abs(pr.dx) > 14) drag.side = Math.sign(pr.dx);
    const k = 1 - C.smooth(C.SLOW, C.FLICK, drag.v);
    if (k > 0.01 && dx) {
      C.shape(m, pr.s, (dx * drag.side) / pr.ppu * 0.7 * k);
      C.relax(m, 0.05 * k, pr.s);
    }
    view.contact({ s: pr.s, side: drag.side });
  });
  const lift = e => {
    if (route === 'shelf' && down) {
      const tap = Math.hypot(e.clientX - down.x, e.clientY - down.y) < 12 && performance.now() - down.t < 600;
      down = null;
      if (tap) { const slot = view.pick(e.clientX, e.clientY); if (slot >= 0) { const idx = Math.floor(Math.max(0, sel >= 0 ? sel : pots().length - 1) / PAGE) * PAGE + slot; select(idx === sel ? -1 : idx); } else if (sel >= 0) select(-1); }
      return;
    }
    if (!drag || e.pointerId !== drag.id) return;
    drag = null; view.contact(null); save();
  };
  on(input, 'pointerup', lift); on(input, 'pointercancel', lift);

  // «افتح الطينة»: press and hold
  const openStart = e => { e.preventDefault?.(); if (state === 'shaping' && !busy && m && m.open < 1) { sound.unlock(); takeLump(); opening = true; } };
  const openStop = () => { if (opening === true) { opening = false; save(); } };
  on(ui.open, 'pointerdown', openStart); on(ui.open, 'pointerup', openStop); on(ui.open, 'pointerleave', openStop); on(ui.open, 'pointercancel', openStop);
  on(ui.open, 'keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); openStart(e); } });
  on(ui.open, 'keyup', e => { if (e.key === 'Enter' || e.key === ' ') openStop(); });
  on(ui.open, 'contextmenu', e => e.preventDefault());
  on(ui.done, 'click', finish);
  on(ui.glaze, 'click', e => { const b = e.target.closest('[data-glaze]'); if (b && glazePick) { const g = C.GLAZES.find(x => x.id === b.dataset.glaze); const f = glazePick; glazePick = null; f(g); } });

  // keyboard shaping: ↑↓ choose the height, ←→ narrow or widen
  let kbS = 0.5;
  on(document, 'keydown', e => {
    if (route !== 'wheel' || state !== 'shaping' || busy || !m || e.target.closest?.('button, a, input')) return;
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { kbS = Math.min(1, Math.max(0, kbS + (e.key === 'ArrowUp' ? 0.08 : -0.08))); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { takeLump(); C.shape(m, kbS, e.key === 'ArrowLeft' ? -0.008 : 0.008); activeSec += 0.25; save(); }
    else return;
    e.preventDefault();
    view.contact({ s: kbS, side: 1 }); clearTimeout(kbT); kbT = later(() => !drag && view.contact(null), 700);
  });
  let kbT = 0;
  on(document, 'visibilitychange', () => document.hidden && save());

  // ---------- frame tick ----------
  let lastPaint = 0;
  view.onFrame((dt) => {
    if (dead) return;
    if (drag) drag.v *= Math.exp(-dt * 5);
    if (m && (state === 'shaping' || opening === 'auto')) {
      if (opening) {
        C.openMore(m, dt * (opening === 'auto' ? 1.4 : 0.6));
        m.center = Math.min(1, m.center + dt * 0.5);
        if (m.open >= 1) { const auto = opening === 'auto'; opening = false; save(); if (!auto) util.buzz(10); openDone?.(); openDone = null; paint(); }
      }
      C.settle(m, dt);
      const calm = drag && drag.v < C.SLOW;
      if (calm) { activeSec += dt; if (m.center < 1) { m.center = Math.min(1, m.center + dt * 0.22); m.dirty = true; } }
      if (m.wobble > 0) { m.wobble = Math.max(0, m.wobble - dt * (calm ? 0.16 : 0.06)); m.dirty = true; }
      if (m.wobble >= 1 && state === 'shaping') collapse();
    }
    if (m && state === 'collapsed' && m.slump < 1) {
      const k = Math.min(1, (performance.now() - collapseT0) / 1400);
      m.slump = 1 - Math.pow(1 - k, 3) + Math.sin(k * Math.PI) * 0.06; m.wobble *= 0.96; m.dirty = true;
    }
    view.render(m);
    sound.wheel(view.spinning, drag && state === 'shaping' ? 1 : 0, drag ? Math.min(1, drag.v / C.FLICK) : 0);
    const now = performance.now();
    if (now - lastPaint > 500) { lastPaint = now; if (state === 'shaping') paint(); }
  });

  // ---------- start ----------
  view.setModel(m);
  if (state === 'empty') view.spin(true);
  const first = params[0] === 'shelf' ? 'shelf' : 'wheel';
  if (first === 'wheel') { route = 'wheel'; paint(); if (state === 'empty') showNote('empty'); view.intro(); }
  else applyRoute('shelf', true);

  if (/[?&]debug\b/.test(location.search)) {
    globalThis.__workshop = {
      get state() { return state; }, get route() { return route; }, get busy() { return busy; },
      model: () => m && { ...C.pack(m), wobble: m.wobble, slump: m.slump, counted: m.counted },
      lumps: lumpsLeft, pots,
      anchor: () => view.anchor?.(),
    };
  }

  return {
    route(params) {
      const r = params[0] === 'shelf' ? 'shelf' : 'wheel';
      if (busy) { pendingRoute = r; return; }
      if (r !== route) applyRoute(r);
    },
    destroy() {
      save();
      dead = true;
      glazePick = null; openDone = null;
      offs.forEach(f => f()); timers.forEach(clearTimeout); timers.clear();
      sound.close();
      view.dispose();
      if (globalThis.__workshop) delete globalThis.__workshop;
    },
  };
}
