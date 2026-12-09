// الجنينة: habits without guilt. Up to three small real-life habits, each a terracotta pot with a plant. Do the habit
// in real life, come and water its pot (drag down to tilt the can), and the plant grows through 6 stages. One
// watering per pot per day; the count is a total, never a streak. A plant that waits a few days only rests.
// Routes: #/garden, #/garden/new[/<i>] (choose a habit), #/garden/pot/<0|1|2>.
import * as D from './data.js';

let G = null;
export default {
  async mount(el, ctx, params = []) {
    await ctx.ui.css('css/garden.css');
    G = await garden(el, ctx, params);
  },
  route(params = []) { G?.route(params); },
  unmount() { G?.destroy(); G = null; },
};

const WARM = ['تسلم إيدك، الزرعة شربت وانبسطت', 'شربت، وورقها لمع. يومك حلو', 'عملتها النهارده، والزرعة شاهدة', 'شوية مية وشوية صبر، وهي بتكبر'];

async function garden(el, ctx, params) {
  const { store, util, ui } = ctx;
  const { esc, ar, h } = util;
  const offs = [], timers = new Set();
  const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); offs.push(() => t.removeEventListener(ev, fn, o)); };
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
  let dead = false;
  const tod = D.timeOf(util);

  // ---------- data ----------
  let pots = D.normalize(store.get('pots', null));
  const save = () => store.set('pots', pots.map(p => p && { habit: p.habit, kind: p.kind, waterings: p.waterings, last: p.last }));
  const today = () => D.today(util);
  const info = i => {
    const p = pots[i];
    if (!p) return { empty: true, kind: D.KINDS[i], stage: 0, resting: false, wet: false, today: false };
    const t = today(), stage = D.stageOf(p.waterings);
    return { empty: false, kind: p.kind, stage, today: p.last === t, wet: p.last === t, resting: p.waterings > 0 && !!p.last && D.daysBetween(p.last, t, util) >= 2 };
  };

  // ---------- overlay ----------
  const root = h(`<div class="garden-ui" data-garden-root data-route="garden" data-tod="${esc(tod)}">
    <header class="garden-top">
      <div class="garden-title"><h1>الجنينة</h1><p class="garden-sub hand">عادات صغيرة في أصص فخار</p></div>
      <a class="btn dark back garden-home" href="#/">ارجع للحارة ←</a>
    </header>
    <svg class="garden-strings" aria-hidden="true"><path/><path/><path/></svg>
    ${[0, 1, 2].map(i => `<p class="garden-zzz hand" data-pot="${i}" aria-hidden="true" hidden>ز ز ز</p>`).join('')}
    <p class="garden-hint hand" aria-live="polite"></p>
    <nav class="garden-tags" aria-label="الأصص">${[0, 1, 2].map(i => `<button type="button" class="garden-tag paper" data-pot="${i}"></button>`).join('')}</nav>
    <section class="garden-card paper edge" aria-live="polite" hidden>
      <div class="garden-card-head"><span class="stamp garden-card-kind"></span><p class="garden-card-stage hand"></p></div>
      <h2 class="garden-card-habit hand"></h2>
      <p class="garden-card-n"></p>
      <p class="garden-card-hint hand"></p>
      <div class="garden-card-acts">
        <button type="button" class="btn primary garden-water">اسقيها</button>
        <button type="button" class="btn garden-tilt" hidden>ميّل الموبايل</button>
        <a class="btn garden-plant" hidden>ازرع عادة</a>
        <a class="btn garden-back" href="#/garden">الجنينة كلها</a>
      </div>
      <button type="button" class="btn ghost garden-empty">فضّي الأصيص</button>
      <div class="garden-confirm" hidden>
        <p class="hand">هتشيل العادة دي والزرعة اللي في الأصيص، والعدد هيبدأ من الأول. متأكد؟</p>
        <div class="garden-card-acts"><button type="button" class="btn garden-yes">أيوه، فضّيه</button><button type="button" class="btn primary garden-no">لأ، خليها</button></div>
      </div>
    </section>
  </div>`);
  el.classList.add('garden');
  el.append(root);
  const $ = s => root.querySelector(s);
  const tags = [...root.querySelectorAll('.garden-tag')], zzz = [...root.querySelectorAll('.garden-zzz')], strings = [...root.querySelectorAll('.garden-strings path')];
  const card = { el: $('.garden-card'), kind: $('.garden-card-kind'), stage: $('.garden-card-stage'), habit: $('.garden-card-habit'), n: $('.garden-card-n'), hint: $('.garden-card-hint'), water: $('.garden-water'), tilt: $('.garden-tilt'), plant: $('.garden-plant'), empty: $('.garden-empty'), confirm: $('.garden-confirm') };

  // ---------- the view: 3D, or the painted 2D garden ----------
  let view = null;
  if (ctx.quality !== 'flat') {
    try { const { build3D } = await import('./scene.js'); view = build3D(ctx, { tod }); el.style.pointerEvents = 'none'; }
    catch { view = null; ctx.kit.release?.(); el.style.pointerEvents = ''; }
  }
  if (!view) {
    const { buildFlat } = await import('./flat.js');
    el.classList.add('garden-is-flat');
    view = buildFlat(ctx, el, { tod });
    el.prepend(el.lastChild);
  }
  if (dead) { view.dispose(); return { route() {}, destroy() {} }; }
  pots.forEach((p, i) => view.setPot(i, info(i)));

  // ---------- painting ----------
  let route = 'garden', focus = -1, picker = null;
  function paint() {
    if (dead) return;
    root.dataset.route = route; root.dataset.focus = String(focus);
    tags.forEach((t, i) => {
      const p = pots[i], f = info(i);
      Object.assign(t.dataset, { kind: f.kind, stage: String(f.stage), waterings: String(p ? p.waterings : 0), resting: f.resting ? '1' : '0', empty: p ? '0' : '1', today: f.today ? '1' : '0' });
      t.setAttribute('aria-label', p ? `${D.KIND_NAME[f.kind]}: ${p.habit}، ${D.timesText(p.waterings, ar)}` : `أصيص ${D.KIND_NAME[f.kind]} فاضي: ازرع عادة`);
      t.innerHTML = p
        ? `<span class="garden-tag-kind">${esc(D.KIND_NAME[f.kind])}</span><b class="garden-tag-habit hand">${esc(p.habit)}</b><span class="garden-tag-n">${esc(D.timesText(p.waterings, ar))}</span>${f.today ? '<i class="garden-tag-done">اتسقت النهارده</i>' : f.resting ? '<i class="garden-tag-rest">مرتاحة شوية</i>' : ''}`
        : `<span class="garden-tag-kind">أصيص ${esc(D.KIND_NAME[f.kind])}</span><b class="garden-tag-habit hand">ازرع عادة</b><span class="garden-tag-n">فاضي</span>`;
    });
    const any = pots.some(Boolean);
    $('.garden-hint').textContent = route !== 'garden' ? '' : any ? 'دوس على الأصيص لما تعمل عادته، واسقيه' : 'دوس على أصيص فاضي وازرع فيه عادة صغيرة';
    card.el.hidden = route !== 'pot';
    if (route === 'pot') paintCard();
  }
  function paintCard() {
    const i = focus, p = pots[i], f = info(i);
    card.kind.textContent = D.KIND_NAME[f.kind];
    card.confirm.hidden = true;
    card.el.dataset.pot = String(i);
    if (!p) {
      card.stage.textContent = 'الأصيص ده فاضي';
      card.habit.textContent = 'ازرع فيه عادة صغيرة';
      card.n.textContent = ''; card.hint.textContent = 'حاجة بتعملها في الحقيقة، وكل ما تعملها تيجي تسقيها.';
      card.water.hidden = true; card.empty.hidden = true; card.tilt.hidden = true;
      card.plant.hidden = false; card.plant.href = `#/garden/new/${i}`;
      return;
    }
    card.plant.hidden = true; card.water.hidden = false; card.empty.hidden = false;
    card.stage.textContent = D.STAGE_TEXT[f.kind]?.[f.stage] || '';
    card.habit.textContent = p.habit;
    card.n.textContent = D.timesText(p.waterings, ar);
    card.water.dataset.done = f.today ? '1' : '0';
    card.water.textContent = f.today ? 'اتسقت النهارده' : 'اسقيها';
    card.tilt.hidden = f.today || !tiltable;
    card.hint.textContent = f.today ? 'سقيتها النهارده. تعالى بكرة لما تعملها تاني.' : f.resting ? 'مرتاحة شوية، ولا يهمك. لما تعملها تاني، اسحب صباعك لتحت عشان تميّل الرشاشة.' : 'عملتها النهارده؟ اسحب صباعك لتحت عشان تميّل الرشاشة.';
  }

  // tags, strings and «ز ز ز» follow the pots on screen
  let lastLayout = '';
  function layout() {
    const rects = tags.map(t => t.getBoundingClientRect());
    const pts = [0, 1, 2].map(i => view.anchor(i));
    const key = pts.map(p => `${p.x | 0},${p.y | 0},${p.ty | 0}`).join('|') + rects.map(r => `${r.x | 0},${r.y | 0}`).join('|') + route;
    if (key === lastLayout) return;
    lastLayout = key;
    pts.forEach((p, i) => {
      const r = rects[i], tx = r.left + r.width / 2, ty = r.top + 6;
      strings[i].setAttribute('d', route === 'garden' && r.width ? `M${tx.toFixed(1)} ${ty.toFixed(1)}Q${((tx + p.x) / 2).toFixed(1)} ${((ty + p.y) / 2 + 14).toFixed(1)} ${p.x.toFixed(1)} ${p.y.toFixed(1)}` : '');
      zzz[i].style.transform = `translate(${p.tx.toFixed(1)}px, ${(p.ty - 30).toFixed(1)}px) translate(-50%, -100%)`;
      zzz[i].hidden = !info(i).resting || (route === 'pot' && focus !== i) || route === 'new';
    });
  }

  // ---------- routes ----------
  function parse(ps) {
    const [a, b] = ps;
    if (a === 'pot' && /^[0-2]$/.test(b || '')) return { r: 'pot', i: +b };
    if (a === 'new') return { r: 'new', i: /^[0-2]$/.test(b || '') ? +b : pots.findIndex(p => !p) };
    return { r: 'garden', i: -1 };
  }
  function apply(ps, instant = false) {
    const { r, i } = parse(ps);
    closePicker();
    if (r === 'new' && (i < 0 || pots[i])) {
      ui.toast(i < 0 ? 'التلات أصص مزروعين. فضّي واحد الأول' : 'الأصيص ده مزروع خلاص');
      ctx.go(i < 0 ? 'garden' : `garden/pot/${i}`);
      return;
    }
    route = r; focus = i;
    stopPour();
    view.focus(r === 'pot' ? i : -1, instant);
    paint();
    if (r === 'new') openPicker(i);
    if (r === 'pot' && !instant) later(() => { if (route === 'pot') (pots[focus] ? card.water : card.plant).focus({ preventScroll: true }); }, 50);
  }

  // ---------- choosing a habit ----------
  function openPicker(i) {
    const used = new Set(pots.filter(Boolean).map(p => p.habit));
    let chosen = false;
    const s = ui.sheet(`<div class="garden-pick" data-garden-pick data-pot="${i}">
      <span class="stamp">أصيص ${esc(D.KIND_NAME[D.KINDS[i]])}</span>
      <h2>هتزرع إيه هنا؟</h2>
      <p class="hand garden-pick-lead">اختار حاجة صغيرة بتعملها في الحقيقة. كل ما تعملها، تعالى اسقي الزرعة. ولو نسيت يوم أو اتنين، الزرعة بترتاح بس، عمرها ما تزعل.</p>
      <div class="garden-suggest">${D.SUGGEST.map(x => `<button type="button" class="btn garden-sug" data-habit="${esc(x)}"${used.has(x) ? ' disabled' : ''}>${esc(x)}</button>`).join('')}</div>
      <form class="garden-own" novalidate>
        <label for="garden-own-in" class="hand">اكتب عادة من عندك</label>
        <div class="garden-own-row"><input id="garden-own-in" name="habit" maxlength="${D.MAX_HABIT}" autocomplete="off" enterkeyhint="done" placeholder="مثلاً: أسقي زرع البلكونة"><button class="btn primary" type="submit">ازرعها</button></div>
        <p class="garden-own-n"><span>${ar(0)}</span> من ${ar(D.MAX_HABIT)} حرف</p>
      </form>
    </div>`, { label: 'اختار عادة', onClose: () => { if (picker?.s === s) picker = null; if (!chosen && !s.silent && !dead && route === 'new') ctx.go('garden'); } });
    picker = { s };
    const choose = text => {
      const habit = D.clip(text);
      if (!habit) { ui.toast('اكتب العادة الأول'); return; }
      pots[i] = { habit, kind: D.KINDS[i], waterings: 0, last: null }; save();
      view.setPot(i, info(i));
      chosen = true; s.close();
      ui.toast(`زرعنا «${habit}» في أصيص ال${D.KIND_NAME[D.KINDS[i]].replace(/^شجرة /, '')}`);
      ctx.go(`garden/pot/${i}`);
    };
    s.el.querySelector('.garden-suggest').addEventListener('click', e => { const b = e.target.closest('[data-habit]'); if (b && !b.disabled) choose(b.dataset.habit); });
    const input = s.el.querySelector('input'), count = s.el.querySelector('.garden-own-n span');
    input.addEventListener('input', () => { count.textContent = ar(Array.from(input.value).length); });
    s.el.querySelector('form').addEventListener('submit', e => { e.preventDefault(); choose(input.value); });
  }
  function closePicker() { if (!picker) return; const { s } = picker; picker = null; s.silent = true; s.close(); }

  // ---------- watering ----------
  const tiltable = 'DeviceOrientationEvent' in window && matchMedia('(pointer: coarse)').matches;
  let tiltOn = false, tiltBase = null, tiltDev = 0, tiltSeen = false;
  const pour = { tilt: 0, amount: 0, auto: 0, hold: 0, warned: false };
  let drag = null;
  function canWater(i) { return i >= 0 && pots[i] && pots[i].last !== today(); }
  function refuse() { ui.toast('سقيتها النهارده، تعالى بكرة'); }
  function stopPour() { pour.amount = 0; pour.auto = 0; drag = null; }
  function water(i) {
    const p = pots[i];
    if (!p || p.last === today()) { refuse(); return; }
    const from = D.stageOf(p.waterings);
    p.waterings += 1; p.last = today(); save();
    const f = info(i);
    view.setPot(i, f, { from });
    view.wet(i, 1); view.celebrate(i);
    pour.amount = 0; pour.auto = 0; pour.hold = 1.4; if (drag) drag.done = true;
    util.buzz(15);
    const grew = f.stage > from;
    let line = grew ? (f.kind === 'jasmine' && f.stage === 4 ? 'طلع أول فل! تسلم إيدك' : f.kind === 'mango' && f.stage === 6 ? 'طلع فيها مانجا! شوف الشجرة' : 'الزرعة كبرت حتة. تسلم إيدك') : WARM[p.waterings % WARM.length];
    if (p.waterings % 5 === 0) {
      ctx.memories.remember({ place: 'garden', title: 'الزرعة كبرت', text: p.habit });
      line = `${line}. واتحطت ذكرى في الألبوم`;
    }
    ui.toast(line);
    paint();
  }
  on(card.water, 'click', () => {
    if (route !== 'pot') return;
    if (!canWater(focus)) { refuse(); return; }
    pour.auto = 4; // pours until the plant has had its water (water() stops it)
  });
  on(card.empty, 'click', () => { card.confirm.hidden = false; card.empty.hidden = true; card.confirm.querySelector('.garden-no').focus({ preventScroll: true }); });
  on(card.confirm, 'click', e => {
    if (e.target.closest('.garden-no')) { card.confirm.hidden = true; card.empty.hidden = false; return; }
    if (!e.target.closest('.garden-yes') || focus < 0) return;
    pots[focus] = null; save(); view.setPot(focus, info(focus));
    ui.toast('الأصيص فاضي ومستني عادة جديدة');
    paint();
  });
  on(card.tilt, 'click', async () => {
    try {
      if (typeof DeviceOrientationEvent.requestPermission === 'function' && (await DeviceOrientationEvent.requestPermission()) !== 'granted') { ui.toast('من غير إذن الحركة، اسحب صباعك لتحت وخلاص'); return; }
      if (!tiltOn) on(window, 'deviceorientation', e => { if (e.gamma == null) return; tiltSeen = true; if (tiltBase == null) tiltBase = e.gamma; tiltDev = Math.min(1, Math.max(0, (Math.abs(e.gamma - tiltBase) - 10) / 30)); });
      tiltOn = true; tiltBase = null;
      ui.toast('ميّل الموبايل ناحية الأصيص، زي ما بتسقي بجد');
      later(() => { if (!tiltSeen) ui.toast('الموبايل ده مش بيحس بالميل، اسحب صباعك لتحت'); }, 1800);
    } catch { ui.toast('اسحب صباعك لتحت عشان تسقي'); }
  });

  // pointer: tap a pot to open it; in a pot, drag down to tilt the can
  on(view.input, 'pointerdown', e => {
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), k: 0, moved: false, done: false };
    try { view.input.setPointerCapture(e.pointerId); } catch {}
  });
  on(view.input, 'pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 10) drag.moved = true;
    if (route !== 'pot' || drag.done) return;
    if (dy > 24 && pots[focus] && !canWater(focus) && !pour.warned) { pour.warned = true; refuse(); }
    drag.k = Math.min(1, Math.max(0, (dy - 8) / Math.max(90, innerHeight * 0.16)));
  });
  const lift = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null; pour.warned = false;
    if (d.moved || performance.now() - d.t > 600) return;
    const i = view.pick(e.clientX, e.clientY);
    if (i < 0) return;
    if (route === 'pot' && i === focus) return;
    ctx.go(pots[i] ? `garden/pot/${i}` : `garden/new/${i}`);
  };
  on(view.input, 'pointerup', lift); on(view.input, 'pointercancel', e => { if (drag && e.pointerId === drag.id) drag = null; });
  tags.forEach((t, i) => on(t, 'click', () => ctx.go(pots[i] ? `garden/pot/${i}` : `garden/new/${i}`)));
  on(document, 'keydown', e => { if (e.key === 'Escape' && route === 'pot' && !document.querySelector('.sheet-wrap')) ctx.go('garden'); });

  // ---------- frame ----------
  let lastT = performance.now(), lastLay = 0;
  view.onFrame(() => {
    if (dead) return;
    const now = performance.now(), dt = Math.min(0.25, (now - lastT) / 1000); lastT = now;
    const ok = route === 'pot' && canWater(focus);
    let target = 0;
    if (ok && drag && !drag.done) target = drag.k;
    else if (ok && pour.auto > 0) { pour.auto -= dt; target = 1; }
    else if (ok && tiltOn) target = tiltDev;
    pour.tilt += (target - pour.tilt) * Math.min(1, dt * 9);
    if (pour.hold > 0) pour.hold -= dt;
    const show = route === 'pot' && pots[focus] && (ok || pour.hold > 0);
    const flowing = ok && pour.tilt > 0.45;
    view.pour(show ? focus : -1, pour.tilt, flowing);
    if (flowing) {
      pour.amount += dt * (pour.tilt - 0.3) * 1.05;
      view.wet(focus, Math.min(0.9, pour.amount));
      if (pour.amount >= 1) water(focus);
    }
    if (now - lastLay > 60) { lastLay = now; layout(); }
  });
  on(window, 'resize', () => { lastLayout = ''; });

  // ---------- start ----------
  apply(params, true);
  if (/[?&]debug\b/.test(location.search)) globalThis.__garden = { pots: () => pots.map(p => p && { ...p }), info, plants: () => view.debug(), anchor: i => view.anchor(i), get route() { return route; }, get focus() { return focus; }, kind: view.kind };

  return {
    route(ps) { apply(ps); },
    destroy() {
      dead = true;
      closePicker();
      offs.forEach(f => f()); timers.forEach(clearTimeout); timers.clear();
      view.dispose();
      if (globalThis.__garden) delete globalThis.__garden;
    },
  };
}
