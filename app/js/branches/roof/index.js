// السطوح: the roof of the house, where Cairo used to look at the sky. Pigeons circle a wooden coop, laundry
// sways, a minaret stands on the skyline, and the real moon hangs where it really is tonight.
// «اطلع بص» tells you where the moon is (or when it rises) and then turns the screen dark so you go and look;
// the dark minutes come back to you («وقت رجعلك»). «الطيارة الورق» is a short paper-kite toy: steady pulls
// lift it, jerky ones make it dip, and after a couple of minutes the wind drops.
// Routes: #/roof, #/roof/look, #/roof/kite. Everything is computed on the phone (astro.js); a chosen location
// is rounded and kept in this browser only. Test hooks: ?date=YYYY-MM-DDTHH:MM, ?fast=1, ?time=, ?debug.
import * as A from './astro.js';
import { makeKite } from './kite.js';
import { moonSVG, restingLimb } from './moonart.js';
import { store as rootStore } from '../../core/store.js';

const DIRS = ['بحري', 'بحري شرقي', 'الشرق', 'قبلي شرقي', 'قبلي', 'قبلي غربي', 'الغرب', 'بحري غربي'];
const TITLES = { roof: 'السطوح', look: 'اطلع بص', kite: 'الطيارة الورق' };
const LOOK_MAX = 10;   // minutes counted for one look at the sky

let R = null;

export default {
  async mount(el, ctx, params = []) {
    await ctx.ui.css('css/roof.css');
    R = await roof(el, ctx, params);
  },
  route(params = []) { R?.route(params); },
  unmount() { R?.destroy(); R = null; },
};

/** ?date=YYYY-MM-DDTHH:MM (local time), honoured only when it is in the address. */
function dateParam(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(s || '');
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  return Number.isNaN(+d) ? null : +d;
}

async function roof(el, ctx, params) {
  const { store, util } = ctx;
  const { esc, ar, h, dayKey } = util;
  const qs = new URLSearchParams(location.search);
  const FAST = qs.has('fast');
  const fixed = dateParam(qs.get('date'));
  const t0 = performance.now();
  const now = () => (fixed != null ? new Date(fixed + (performance.now() - t0)) : new Date());
  const offs = [], timers = new Set();
  let dead = false;
  const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); offs.push(() => t.removeEventListener(ev, fn, o)); };
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (!dead) fn(); }, ms); timers.add(t); return t; };

  // ---------- where and when ----------
  const savedLoc = () => { const l = store.get('loc', null); return l && Number.isFinite(l.lat) && Number.isFinite(l.lon) ? l : null; };
  let loc = savedLoc();
  const where = () => loc || A.CAIRO;
  const alleyTime = rootStore.get('alley:time');
  const forced = qs.get('time');
  // the alley's chosen time of day wins for today (and ?time= for checking); otherwise the clock
  const tod = ['day', 'maghrib', 'night'].includes(forced) ? forced
    : fixed == null && alleyTime && alleyTime.d === dayKey() && ['day', 'maghrib', 'night'].includes(alleyTime.n) ? alleyTime.n
      : util.timeOfDay(now());

  let S = null;
  function compute() {
    const d = now(), { lat, lon } = where();
    const sk = A.sky(d, lat, lon), up = sk.moon.alt > 0;
    return {
      ...sk, date: d, lat, lon, up,
      sunToday: A.riseSet(d, lat, lon, 'sun'),
      nextRise: up ? null : A.next('rise', d, lat, lon, 'moon', 40),
      nextSet: up ? A.next('set', d, lat, lon, 'moon', 30) : null,
      venus: A.venusPosition(d, lat, lon),
    };
  }
  S = compute();

  // ---------- words ----------
  const dirName = az => DIRS[Math.round(A.norm(az) / 45) % 8];
  const pct = f => `${ar(Math.round(f * 100))}٪`;
  const fists = alt => { const n = Math.max(1, Math.round(alt / 10)); return n === 1 ? 'قبضة واحدة' : n === 2 ? 'قبضتين' : `${ar(n)} قبضات`; };
  const spans = d => { const n = Math.max(1, Math.round(Math.abs(d) / 20)); return n === 1 ? 'شبر' : n === 2 ? 'شبرين' : `${ar(n)} أشبار`; };
  const minutes = n => (n === 1 ? 'دقيقة' : n === 2 ? 'دقيقتين' : n <= 10 ? `${ar(n)} دقايق` : `${ar(n)} دقيقة`);
  function clock(d) {
    const hh = d.getHours(), mm = d.getMinutes();
    const part = hh < 4 ? 'بعد نُص الليل' : hh < 12 ? 'الصبح' : hh < 15 ? 'الضهر' : hh < 17 ? 'العصر' : hh < 19 ? 'المغرب' : 'بالليل';
    return `${ar(hh % 12 || 12)}:${ar(String(mm).padStart(2, '0'))} ${part}`;
  }
  function when(d) {
    const base = S.date, k = dayKey(d);
    const tmr = new Date(base.getFullYear(), base.getMonth(), base.getDate() + 1, 12);
    return `${k === dayKey(base) ? '' : k === dayKey(tmr) ? 'بكرة ' : ''}الساعة ${clock(d)}`;
  }
  /** A direction in words, from where the sun rises or sets (no compass needed). */
  function guide(az) {
    if (Math.abs(A.angDiff(180, az)) <= 25) return 'ناحية قبلي: نفس الناحية اللي بتبقى فيها الشمس وقت الضهر.';
    if (Math.abs(A.angDiff(0, az)) <= 25) return 'ناحية بحري: عكس الناحية اللي بتبقى فيها الشمس وقت الضهر.';
    const set = S.sunToday.setAz ?? 270, rise = S.sunToday.riseAz ?? 90;
    const dS = A.angDiff(set, az), dR = A.angDiff(rise, az), useSet = Math.abs(dS) <= Math.abs(dR), d = useSet ? dS : dR;
    const ref = useSet ? 'ناحية المغرب، المكان اللي الشمس بتغرب فيه' : 'ناحية الشروق، المكان اللي الشمس بتطلع منه';
    if (Math.abs(d) < 10) return `هتلاقيه ${ref} بالظبط تقريبًا.`;
    return `اقف ووشّك ${ref}، وهتلاقيه على إيدك ${d > 0 ? 'اليمين' : 'الشمال'} قد ${spans(d)}.`;
  }
  /** What is worth seeing now, apart from the moon. */
  function worth() {
    const sun = S.sun, v = S.venus, out = [];
    if (sun.alt > 4) return 'الشمس لسه فوق: بص على السحاب والحمام اللي بيلف حوالين الغيّة، ومتبصّش في عين الشمس.';
    if (sun.alt > -9) out.push(A.angDiff(180, sun.az) > 0 ? 'لسه فيه حُمرة المغربية ناحية الغرب، بص عليها قبل ما تروح.' : 'نور الفجر بيطلع ناحية الشرق، والسما بتفتّح شوية بشوية.');
    if (v.alt > 3 && sun.alt < -3) out.push(`و${v.elong > 0 ? 'نجمة المسا' : 'نجمة الصبح'} (الزهرة) باينة ناحية ${dirName(v.az)}: أنور نقطة في السما، عالية قد ${fists(v.alt)}.`);
    if (!out.length) out.push('بص على النجوم. استنى شوية لحد ما عينك تتعوّد على الضلمة، وهتشوف نجوم أكتر.');
    return out.join(' ');
  }
  const target = () => (S.up ? { az: S.moon.az, alt: S.moon.alt } : S.nextRise ? { az: S.nextRise.az, alt: 0 } : { az: S.sun.az, alt: Math.max(0, S.sun.alt) });

  // ---------- overlay ----------
  const root = h(`<div class="roof-ui" data-roof-root data-mode="roof" data-tod="${esc(tod)}">
    <header class="roof-top">
      <div class="roof-title"><h1>السطوح</h1><p class="roof-when hand"></p></div>
      <a class="btn dark back roof-back" href="#/">ارجع للحارة ←</a>
    </header>
    <section class="roof-card paper edge" aria-label="القمر النهارده">
      <div class="roof-moon" aria-hidden="true"></div>
      <div class="roof-card-t">
        <p class="roof-kicker">القمر النهارده</p>
        <h2 class="roof-phase" data-roof-phase></h2>
        <p class="roof-where hand"></p>
      </div>
      <p class="roof-loc"><span class="roof-loc-t"></span> <button type="button" class="roof-geo"></button></p>
    </section>
    <nav class="roof-bar" aria-label="السطوح">
      <a class="btn primary roof-go-look" href="#/roof/look">اطلع بص</a>
      <a class="btn roof-go-kite" href="#/roof/kite">الطيارة الورق</a>
    </nav>
    <section class="roof-look paper edge" aria-live="polite" hidden></section>
    <section class="roof-kite" hidden>
      <p class="roof-wind hand" aria-live="polite"></p>
      <p class="roof-hint hand" aria-live="polite"></p>
      <div class="roof-note paper edge" hidden></div>
    </section>
  </div>`);
  el.classList.add('roof');
  el.append(root);
  const $ = s => root.querySelector(s);
  const ui = {
    h1: $('h1'), when: $('.roof-when'), back: $('.roof-back'), card: $('.roof-card'), moon: $('.roof-moon'), phase: $('.roof-phase'), where: $('.roof-where'),
    locT: $('.roof-loc-t'), geo: $('.roof-geo'), bar: $('.roof-bar'), look: $('.roof-look'), kite: $('.roof-kite'),
    wind: $('.roof-wind'), hint: $('.roof-hint'), note: $('.roof-note'),
  };

  // ---------- the view: 3D, or the 2D roof ----------
  let view = null;
  if (ctx.quality !== 'flat') {
    try { const { build3D } = await import('./scene.js'); view = build3D(ctx, { tod }); el.style.pointerEvents = 'none'; }
    catch (e) { view = null; ctx.kit.release?.(); }
  }
  if (!view) {
    const { buildFlat } = await import('./flat.js');
    el.classList.add('roof-is-flat');
    view = buildFlat(ctx, el, { tod });
  }
  if (dead) { view.dispose(); return { route() {}, destroy() {} }; }
  view.setSky(S);
  const startAz = S.up ? S.moon.az : S.sun.alt > -8 ? S.sun.az : 172;
  view.intro(startAz);

  // ---------- paint ----------
  function paintCard() {
    const d = util.calendarDates(S.date);
    ui.when.textContent = `${d.weekday} ${d.day} ${d.month} · ${clock(S.date)}`;
    const limb = S.up ? S.limbUp : restingLimb(S.phase.waxing);
    ui.moon.innerHTML = moonSVG({ fraction: S.phase.fraction, limbUp: limb, north: S.up ? -S.moon.q : 0 }, 64, 'roof-mc');
    ui.phase.textContent = S.phase.name;
    ui.phase.dataset.key = S.phase.key;
    ui.where.textContent = S.up
      ? `منوّر ${pct(S.phase.fraction)}، وطالع دلوقتي ناحية ${dirName(S.moon.az)}، عالي قد ${fists(S.moon.alt)}.`
      : S.nextRise ? `نايم دلوقتي، وهيطلع ${when(S.nextRise.time)} ناحية ${dirName(S.nextRise.az)}.` : 'نايم دلوقتي.';
    ui.locT.textContent = loc ? `محسوب على مكانك (${ar(String(loc.lat).replace('.', '٫'))}، ${ar(String(loc.lon).replace('.', '٫'))})` : 'محسوب على سما القاهرة';
    ui.geo.textContent = loc ? 'ارجع للقاهرة' : 'استخدم مكاني';
    ui.geo.hidden = !loc && !('geolocation' in navigator);
  }

  // ---------- «اطلع بص» ----------
  let lookStep = 'guide', given = 0, over = false;
  function paintLook() {
    if (lookStep === 'back') {
      ui.look.innerHTML = `<span class="stamp">رجعت</span><h2>أهلاً بيك تاني</h2>
        <p class="hand roof-look-main">${given > 0 ? (over ? 'فضلت تبص للسما أكتر من عشر دقايق، واتحسبولك عشرة.' : `فضلت تبص للسما ${esc(minutes(given))}، والدقايق دي رجعتلك.`) : 'لحقت تبص؟ ولا يهمك، السما مش هتطير.'}</p>
        <div class="roof-acts"><a class="btn primary" href="#/roof">ارجع للسطوح</a><button type="button" class="btn" data-act="again">بص تاني</button></div>`;
      return;
    }
    const tg = target();
    const lines = S.up
      ? [`القمر ${S.phase.name} ومنوّر ${pct(S.phase.fraction)}، وطالع دلوقتي ناحية ${dirName(S.moon.az)}.`, guide(S.moon.az),
        S.sun.alt > 0 ? 'والدنيا نهار، فهتلاقيه باهت شوية بس باين.' : S.nextSet ? `وهينزل ${when(S.nextSet.time)}.` : '']
      : [`القمر ${S.phase.name} ومنوّر ${pct(S.phase.fraction)}، بس نايم دلوقتي تحت الأفق.`,
        S.nextRise ? `هيطلع ${when(S.nextRise.time)} ناحية ${dirName(S.nextRise.az)}. ${guide(S.nextRise.az)}` : '', worth()];
    if (S.up && S.venus.alt > 3 && S.sun.alt < -3) lines.push(worth());
    const altDeg = Math.max(0, Math.min(90, tg.alt));
    const a = altDeg * Math.PI / 180, gx = 8 + Math.cos(a) * 44, gy = 52 - Math.sin(a) * 44;
    ui.look.innerHTML = `<span class="stamp">${esc(S.phase.name)}</span><h2>اطلع بص</h2>
      <p class="roof-look-main">${esc(lines[0])}</p>
      ${lines.slice(1).filter(Boolean).map(l => `<p class="hand">${esc(l)}</p>`).join('')}
      <div class="roof-gauges">
        <div class="roof-compass" hidden aria-label="البوصلة"><div class="roof-dial"><b>ش</b><i class="roof-tick"></i></div><div class="roof-needle"><span></span></div><em class="roof-pin"></em></div>
        ${S.up ? `<figure class="roof-alt"><svg viewBox="0 0 60 60" width="60" height="60" aria-hidden="true"><path d="M8 52 H54 M8 52 V8" class="roof-alt-ax"/><path d="M52 52 A44 44 0 0 0 8 8" class="roof-alt-arc"/><path d="M8 52 L${gx.toFixed(1)} ${gy.toFixed(1)}" class="roof-alt-ray"/><circle cx="${gx.toFixed(1)}" cy="${gy.toFixed(1)}" r="4.5" class="roof-alt-moon"/></svg>
          <figcaption><b>ارفع راسك قد كده</b><span>${esc(fists(S.moon.alt))} فوق الأفق، والقبضة إيدك مقفولة ودراعك مفرود.</span></figcaption></figure>` : ''}
      </div>
      <p class="roof-compass-t hand" hidden></p>
      <div class="roof-acts">
        <button type="button" class="btn primary" data-act="dark">يلا، بص فوق</button>
        <button type="button" class="btn" data-act="compass" hidden>شغّل البوصلة</button>
        <a class="btn ghost" href="#/roof">ارجع</a>
      </div>
      <p class="roof-look-note muted">هتطفي الشاشة. لما ترجع، دوس في أي حتة.</p>
      <details class="roof-more"><summary>عن ${esc(S.phase.name)}</summary><p>${esc(S.phase.line)}</p></details>`;
    ui.compass = ui.look.querySelector('.roof-compass');
    ui.compassT = ui.look.querySelector('.roof-compass-t');
    ui.compassBtn = ui.look.querySelector('[data-act="compass"]');
    paintCompass();
  }
  on(ui.look, 'click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'dark') goDark();
    else if (b.dataset.act === 'compass') startCompass(true);
    else if (b.dataset.act === 'again') { lookStep = 'guide'; paintLook(); }
  });

  // the compass: Android gives an absolute heading on its own, iPhone asks once
  const comp = { on: false, sm: null, offs: [] };
  const coarse = matchMedia('(pointer: coarse)').matches;   // a phone in the hand, not a desk
  function onOrient(e) {
    let hd = null;
    if (typeof e.webkitCompassHeading === 'number' && !Number.isNaN(e.webkitCompassHeading)) hd = e.webkitCompassHeading;
    else if ((e.absolute || e.type === 'deviceorientationabsolute') && e.alpha != null) hd = 360 - e.alpha;
    if (hd == null) return;
    hd = A.norm(hd + (screen.orientation?.angle || 0));
    comp.sm = comp.sm == null ? hd : A.norm(comp.sm + A.angDiff(comp.sm, hd) * 0.2);
    paintCompass();
  }
  function startCompass(gesture = false) {
    const DOE = window.DeviceOrientationEvent;
    if (comp.on || !DOE) return;
    const attach = ev => {
      comp.on = true;
      window.addEventListener(ev, onOrient); comp.offs.push(() => window.removeEventListener(ev, onOrient));
    };
    // Android: an absolute heading with no question asked. iPhone: ask once, on a tap.
    if (!gesture && 'ondeviceorientationabsolute' in window) attach('deviceorientationabsolute');
    else if (typeof DOE.requestPermission === 'function') {
      if (!gesture) { if (ui.compassBtn) ui.compassBtn.hidden = !coarse; return; }
      DOE.requestPermission().then(r => (r === 'granted' ? attach('deviceorientation') : ctx.ui.toast('من غير البوصلة، امشي على الكلام اللي فوق'))).catch(() => {});
    } else attach('deviceorientation');
  }
  function stopCompass() { comp.offs.forEach(f => f()); comp.offs = []; comp.on = false; comp.sm = null; }
  function paintCompass() {
    if (!ui.compass || !ui.compass.isConnected) return;
    const live = comp.sm != null;
    ui.compass.hidden = !live; ui.compassT.hidden = !live;
    if (ui.compassBtn) ui.compassBtn.hidden = live || comp.on || !coarse || !(window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function');
    if (!live) return;
    const tg = target(), d = A.angDiff(comp.sm, tg.az);
    ui.compass.style.setProperty('--dial', `${(-comp.sm).toFixed(1)}deg`);
    ui.compass.style.setProperty('--needle', `${d.toFixed(1)}deg`);
    const t = Math.abs(d) < 12 ? (S.up ? 'هو ده! القمر قدّامك. ارفع راسك.' : 'من هنا هيطلع.') : `لفّ ${d > 0 ? 'يمين' : 'شمال'} لحد ما الإبرة تشاور لقدّام.`;
    if (ui.compassT.textContent !== t) ui.compassT.textContent = t;
  }

  // the dark: the screen goes black with a tiny ember, and stays so until you tap
  let dark = null;
  function goDark() {
    if (dark) return;
    const layer = h(`<div class="roof-dark" data-roof-dark role="button" tabindex="0" aria-label="الشاشة مطفية. دوس لما ترجع"><i class="roof-ember" aria-hidden="true"></i><p class="roof-dark-t">دوس في أي حتة لما ترجع</p></div>`);
    document.body.append(layer);
    dark = { t: Date.now(), layer, ready: false };
    requestAnimationFrame(() => layer.classList.add('on'));
    later(() => { if (dark) { dark.ready = true; view.sleep(true); } }, ctx.reduced ? 200 : 900);
    later(() => dark?.layer.classList.add('quiet'), 5000);
    const back = e => { e.preventDefault(); if (dark?.ready) comeBack(); };
    layer.addEventListener('click', back);
    layer.addEventListener('keydown', e => { if (['Enter', ' ', 'Escape'].includes(e.key)) back(e); });
    layer.focus({ preventScroll: true });
  }
  function comeBack(quiet = false) {
    if (!dark) return;
    const ms = Date.now() - dark.t, raw = FAST ? ms / 1000 : ms / 60000;
    dark.layer.remove(); dark = null;
    view.sleep(false);
    over = raw > LOOK_MAX;
    const min = Math.min(LOOK_MAX, raw);
    given = min >= 0.5 ? Math.round(min) : 0;
    if (given > 0) {
      ctx.memories.addMinutes(min, 'outside');
      if (store.get('lookDay') !== dayKey()) {
        store.set('lookDay', dayKey());
        ctx.memories.remember({ place: 'roof', title: 'بصّيت للسما', text: S.phase.name });
      }
    }
    if (quiet) return;
    lookStep = 'back';
    paintLook();
    ui.look.querySelector('.btn')?.focus({ preventScroll: true });
  }

  // ---------- the kite ----------
  const kite = makeKite({ duration: FAST ? 8 : 120, calm: FAST ? 2 : 9 });
  if (store.get('kiteDay') === dayKey()) kite.rest();
  let hintUntil = 0;
  function kiteHint(text, ms = 0) { ui.hint.textContent = text; ui.hint.classList.toggle('gone', !text); hintUntil = ms ? performance.now() + ms : 0; }
  function kiteNote() {
    ui.note.innerHTML = `<span class="stamp">بكرة</span><h2>الهوا هدي</h2><p class="hand">الهوا هدي، تعالى بكرة تطيّرها تاني.</p>
      <div class="roof-acts"><a class="btn primary" href="#/roof">ارجع للسطوح</a></div>`;
    ui.note.hidden = false;
    kiteHint('');
    ui.note.querySelector('.btn')?.focus({ preventScroll: true });
  }
  function paintKite() {
    const st = kite.k.state;
    ui.wind.textContent = st === 'flying' || st === 'ready' ? 'الهوا بحري، والطيارة رايحة ناحية قبلي' : st === 'landing' ? 'الهوا بيهدى…' : 'الهوا ساكت';
    if (st === 'rest' || st === 'done') { if (ui.note.hidden) kiteNote(); return; }
    ui.note.hidden = true;
    if (st === 'ready' && !hintUntil) kiteHint('اسحب صباعك لتحت براحة، كأنك بتشد الخيط');
  }
  function kiteEvents() {
    for (const e of kite.take()) {
      if (e === 'launch') kiteHint('كده تمام، كمّل شدّ براحة', 2600);
      else if (e === 'jerk') kiteHint('براحة… الطيارة بتحب الشدّ الهادي', 2600);
      else if (e === 'dive') { kiteHint('الطيارة بتحب الهدوء. سيبها تتعدل، وشدّ براحة', 3200); util.buzz(20); }
      else if (e === 'calm') { kiteHint('الهوا بيهدى، والطيارة نازلة', 4000); paintKite(); }
      else if (e === 'done') { store.set('kiteDay', dayKey()); paintKite(); }
    }
    if (hintUntil && performance.now() > hintUntil) { hintUntil = 0; kiteHint(''); }
  }

  // ---------- routes ----------
  let mode = null;
  function applyRoute(m, instant = false) {
    if (m === mode) return;
    if (mode === 'look') { stopCompass(); if (dark) comeBack(true); }
    mode = m;
    root.dataset.mode = m;
    ui.h1.textContent = TITLES[m];
    ui.back.textContent = m === 'roof' ? 'ارجع للحارة ←' : 'ارجع للسطوح ←';
    ui.back.setAttribute('href', m === 'roof' ? '#/' : '#/roof');
    ui.card.hidden = ui.bar.hidden = m !== 'roof';
    ui.look.hidden = m !== 'look';
    ui.kite.hidden = m !== 'kite';
    const tg = target();
    view.mode(m, { az: m === 'look' ? tg.az : undefined, alt: tg.alt, instant });
    if (m === 'look') { lookStep = 'guide'; paintLook(); startCompass(false); }
    if (m === 'kite') { hintUntil = 0; paintKite(); }
  }

  // ---------- input: drag to turn round the roof, or to pull the kite string ----------
  const input = view.input;
  let drag = null;
  on(input, 'pointerdown', e => {
    if (drag) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp || performance.now(), t0: performance.now(), v: 0, moved: 0 };
    try { input.setPointerCapture(e.pointerId); } catch {}
  });
  on(input, 'pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const t = e.timeStamp || performance.now(), dtm = Math.min(50, Math.max(8, t - drag.t));
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    if (mode === 'kite') {
      const d = Math.hypot(dx * 0.5, dy) / Math.max(320, innerHeight);
      drag.v = drag.v * 0.5 + (d / (dtm / 1000)) * 0.5;
      kite.pull(d, drag.v);
    } else if (mode === 'roof') view.drag(dx, dy);
    drag.x = e.clientX; drag.y = e.clientY; drag.t = t;
  });
  const lift = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const tap = drag.moved < 10 && performance.now() - drag.t0 < 450;
    drag = null; kite.release();
    if (tap && mode === 'roof') view.tap(e.clientX, e.clientY);
  };
  on(input, 'pointerup', lift); on(input, 'pointercancel', lift);
  on(document, 'keydown', e => {
    if (dark || e.target.closest?.('input, textarea')) return;
    if (e.key === 'Escape' && mode !== 'roof') { ctx.go('roof'); return; }
    if (mode === 'kite' && (e.key === 'ArrowDown' || e.key === ' ') && !e.target.closest?.('a, button')) { e.preventDefault(); kite.pull(0.06, 0.6); later(() => kite.release(), 120); }
    if (mode === 'roof' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.target.closest?.('a, button')) view.drag(e.key === 'ArrowLeft' ? 40 : -40, 0);
  });

  // ---------- the place on the map, only on the phone ----------
  on(ui.geo, 'click', () => {
    if (loc) { loc = null; store.del('loc'); refresh(); ctx.ui.toast('رجعنا لسما القاهرة'); return; }
    if (!navigator.geolocation) return;
    ui.geo.disabled = true;
    navigator.geolocation.getCurrentPosition(p => {
      if (dead) return;
      ui.geo.disabled = false;
      loc = { lat: Math.round(p.coords.latitude * 100) / 100, lon: Math.round(p.coords.longitude * 100) / 100 };
      store.set('loc', loc); refresh();
      ctx.ui.toast('تمام، السما محسوبة على مكانك، ومكانك مش بيطلع من موبايلك');
    }, () => { if (dead) return; ui.geo.disabled = false; ctx.ui.toast('معرفناش مكانك، هنفضل على سما القاهرة'); }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 3600000 });
  });

  function refresh() {
    S = compute();
    view.setSky(S);
    paintCard();
    if (mode === 'look' && lookStep === 'guide' && !dark) { paintLook(); view.mode('look', { az: target().az, alt: target().alt }); }
  }
  // the sky moves: a fresh look every minute
  let tick = 0;
  view.onFrame(dt => {
    if (dead) return;
    if (mode === 'kite') { kite.step(dt); view.kite(kite.pose()); kiteEvents(); }
    tick += dt;
    if (tick > 60 && !dark) { tick = 0; refresh(); }
  });
  on(document, 'visibilitychange', () => { if (!document.hidden && !dark) refresh(); });

  // ---------- start ----------
  paintCard();
  const first = ['look', 'kite'].includes(params[0]) ? params[0] : 'roof';
  applyRoute(first, true);

  if (/[?&]debug\b/.test(location.search)) {
    globalThis.__roof = {
      get mode() { return mode; }, get tod() { return tod; }, get dark() { return !!dark; },
      sky: () => ({ phase: S.phase.name, fraction: S.phase.fraction, limbUp: S.limbUp, moon: { alt: S.moon.alt, az: S.moon.az }, sun: { alt: S.sun.alt, az: S.sun.az }, date: S.date.toISOString() }),
      kite: () => ({ ...kite.pose(), state: kite.k.state }),
      stats: () => view.stats(),
    };
  }

  return {
    route(p = []) { applyRoute(['look', 'kite'].includes(p[0]) ? p[0] : 'roof'); },
    destroy() {
      if (dark) comeBack(true);
      dead = true;
      stopCompass();
      offs.forEach(f => f()); timers.forEach(clearTimeout); timers.clear();
      view.dispose();
      if (globalThis.__roof) delete globalThis.__roof;
    },
  };
}
