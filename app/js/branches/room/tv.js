// التليفزيون: a black-and-white set in a wooden cabinet. Turn the knob, the tube warms up, and tonight's
// short broadcast plays: nine programmes picked for today (puzzles, anecdotes, proverbs...). After the ninth
// comes the test pattern with its tone, «انتهى الإرسال», and the tube switches off. One broadcast a day.
import { h, esc, ar, dayKey, seeded, shuffle } from '../../core/util.js';
import { testPattern, ident } from './art.js';

export const N = 9;
const PROG = {
  'ألغاز بوليسية': 'لغز الليلة', 'فراسة وذكاء': 'عين الفراسة', 'نوادر وطرائف': 'ضحكة زمان', 'أمثال وأصولها': 'مثل وحكاية',
  'بلاغة وأدب': 'كلام موزون', 'أدب وشعر': 'ديوان المسا', 'من تاريخنا': 'صفحة من تاريخنا', 'تجارة ومال': 'القرش الأبيض',
};
// the evening's running order: three puzzles, two or three anecdotes, a proverb and a few others
const SLOTS = [
  ['ألغاز بوليسية'], ['نوادر وطرائف'], ['أمثال وأصولها'], ['فراسة وذكاء'], ['بلاغة وأدب', 'أدب وشعر'],
  ['نوادر وطرائف'], ['من تاريخنا', 'تجارة ومال'], ['ألغاز بوليسية', 'فراسة وذكاء'], ['تجارة ومال', 'من تاريخنا', 'أدب وشعر', 'نوادر وطرائف'],
];
const PUZZLES = ['ألغاز بوليسية', 'فراسة وذكاء'];
const size = x => (x.b || []).reduce((s, b) => s + String(b?.[1] ?? '').length, 0);

/** Today's nine programmes, the same on every phone for the same day. */
export function lineup(items, key) {
  const rnd = seeded(`tv:${key}`), used = new Set(), out = [];
  const fits = x => size(x) <= 820, ok = x => size(x) <= 1250;
  for (const cats of SLOTS) {
    let pool = shuffle(items.filter(x => cats.includes(x.cat) && !used.has(x.id)), rnd);
    // a puzzle slot prefers stories that really have a solution to reveal
    if (cats.some(c => PUZZLES.includes(c))) pool = [...pool.filter(x => split(x).a), ...pool.filter(x => !split(x).a)];
    const x = pool.find(fits) || pool.find(ok) || shuffle(items.filter(i => !used.has(i.id) && ok(i)), rnd)[0];
    if (x) { used.add(x.id); out.push(x); }
  }
  return out.slice(0, N);
}

/** Puzzles show the question first; the solution («اعرف الحل») is the rest. */
export function split(item) {
  const b = (item.b || []).filter(Array.isArray);
  if (b.some(x => x[0] === 's')) return { q: b.filter(x => x[0] !== 's'), a: b.filter(x => x[0] === 's') };
  if (item.cat === 'فراسة وذكاء' && b.length && b.every(x => x[0] === 'p')) {
    const text = b.map(x => x[1]).join(' ').replace(/\s+/g, ' ').trim();
    const parts = text.match(/[^.؟!?؛]+[.؟!?؛]+[»"]?\s*|[^.؟!?؛]+$/g) || [text];
    let acc = 0;
    for (let i = 0; i < parts.length - 1; i++) {
      acc += parts[i].length;
      if (acc >= text.length * 0.5) {
        const q = parts.slice(0, i + 1).join('').trim(), a = parts.slice(i + 1).join('').trim();
        if (a.length >= 40 && q.length >= 60) return { q: [['p', q]], a: [['p', a]] };
        break;
      }
    }
  }
  return { q: b, a: null };
}

function blocks(list) {
  let html = '', ul = [];
  const flush = () => { if (ul.length) { html += `<ul>${ul.join('')}</ul>`; ul = []; } };
  for (const [t, v] of list) {
    if (t === 'li') { ul.push(`<li>${esc(v)}</li>`); continue; }
    flush();
    if (t === 'h') html += `<h4>${esc(v)}</h4>`;
    else if (t === 'v') html += `<p class="room-verse">${String(v).replace(/^«|»$/g, '').split(/\s*\.\.\.\s*/).map(x => `<span>${esc(x)}</span>`).join('')}</p>`;
    else if (t === 'd') html += `<p class="room-dlg">${esc(v)}</p>`;
    else html += `<p>${esc(v)}</p>`;
  }
  flush();
  return html;
}

export function tvView({ ctx, sound, life: L }) {
  const today = dayKey();
  let st = ctx.store.get('tv', null);
  if (!st || st.day !== today) st = { day: today, i: 0, done: false };
  const save = () => ctx.store.set('tv', st);
  let list = null, state = 'off', step = null;
  const soundOn = () => ctx.store.get('sound', true) !== false;

  const el = h(`<section class="room-view room-tvv" aria-labelledby="room-tv-h">
    <header class="room-vhead"><h2 id="room-tv-h" tabindex="-1">التليفزيون</h2><a class="btn dark back" href="#/room">ارجع للأوضة ←</a></header>
    <div class="room-vbody">
      <div class="room-tv">
        <div class="room-tv-cab">
          <div class="room-tv-bezel">
            <div class="room-tube" data-state="off">
              <div class="room-tube-in"></div>
              <i class="room-tube-snow" aria-hidden="true"></i><i class="room-tube-fx" aria-hidden="true"></i>
              <i class="room-tube-dot" aria-hidden="true"></i><i class="room-tube-glass" aria-hidden="true"></i>
            </div>
          </div>
          <div class="room-tv-panel">
            <button class="room-knob" type="button" data-room-power aria-pressed="false"><span class="room-knob-cap" aria-hidden="true"></span><small>تشغيل</small></button>
            <div class="room-tv-grille" aria-hidden="true"><span class="room-tv-brand">زمان</span></div>
            <button class="room-knob room-knob-vol" type="button" data-room-vol aria-pressed="${soundOn()}" aria-label="الصوت"><span class="room-knob-cap" aria-hidden="true"></span><small>الصوت</small></button>
          </div>
        </div>
        <div class="room-tv-legs" aria-hidden="true"><i></i><i></i></div>
      </div>
      <nav class="room-tv-ctl" aria-label="البرامج">
        <button class="btn dark" type="button" data-room-prev>→ اللي فات</button>
        <span class="room-tv-n" aria-live="polite"></span>
        <button class="btn primary" type="button" data-room-next>اللي بعده ←</button>
      </nav>
      <p class="room-tv-note hand" aria-live="polite"></p>
    </div>
  </section>`);

  const $ = s => el.querySelector(s);
  const tube = $('.room-tube'), scr = $('.room-tube-in');
  const power = $('[data-room-power]'), vol = $('[data-room-vol]'), next = $('[data-room-next]'), prev = $('[data-room-prev]');
  const count = $('.room-tv-n'), note = $('.room-tv-note');

  const after = (ms, fn) => { step?.(); step = L.later(fn, ms); };
  const replay = (node, cls) => { node.classList.remove('room-warmup', 'room-collapse', 'room-roll'); void node.offsetWidth; if (cls) node.classList.add(cls); };
  const snow = ms => { tube.classList.add('room-snowing'); L.later(() => tube.classList.remove('room-snowing'), ms); };

  function set(s) {
    state = s; tube.dataset.state = s;
    const live = !['off', 'offing', 'still'].includes(s), inShow = live && s !== 'pattern' && s !== 'end';
    next.disabled = !live;
    prev.disabled = !inShow || st.i === 0;
    power.setAttribute('aria-pressed', String(live));
    power.setAttribute('aria-label', st.done ? 'التليفزيون: الإرسال خلص النهارده' : live ? 'اقفل التليفزيون' : 'شغّل التليفزيون');
    count.textContent = inShow ? `البرنامج ${ar(st.i + 1)} من ${ar(N)}` : '';
    note.textContent = st.done ? 'الإرسال خلص النهارده، نتقابل بكرة'
      : live ? `النهارده ${ar(N)} برامج بس، وبعدين الإرسال بيخلص` : st.i > 0 ? 'لفّ الزرار وكمّل من مكان ما وقفت' : 'لفّ زرار التشغيل عشان التليفزيون يسخن';
    el.dataset.state = s;
  }

  const listP = ctx.packs.load('stories').then(p => { list = lineup(p?.items || [], today); return list; }).catch(() => { list = []; return list; });

  function turnOn() {
    if (st.done) { still(); ctx.ui.toast('الإرسال خلص النهارده، نتقابل بكرة'); return; }
    sound.unlock(); sound.click(); sound.hum(1.4);
    set('warm');
    scr.innerHTML = `<div class="room-card room-ident">${ident()}<b>تليفزيون الحارة</b><small>الإرسال المسائي</small></div>`;
    replay(scr, 'room-warmup'); snow(ctx.reduced ? 0 : 700);
    after(ctx.reduced ? 900 : 2600, () => show());
  }

  async function show() {
    await listP;
    if (!el.isConnected || !['warm', 'prog'].includes(state)) return;
    step?.();
    if (!list.length) { set('prog'); scr.innerHTML = '<div class="room-card"><b>الإرسال مقطوع</b><small>جرّب تاني بعد شوية</small></div>'; return; }
    st.i = Math.min(st.i, list.length - 1); save();
    const item = list[st.i], { q, a } = split(item), prog = PROG[item.cat] || 'من الأرشيف';
    set('prog');
    scr.innerHTML = `<article class="room-prog" data-room-prog data-i="${st.i}">
      <header class="room-prog-h"><b>${esc(prog)}</b><span>${ar(st.i + 1)} من ${ar(N)}</span></header>
      <div class="room-prog-body" tabindex="0">
        <h3>${esc(item.t)}</h3>
        ${blocks(q)}
        ${a ? `<button class="btn room-reveal" type="button" data-room-reveal>اعرف الحل</button>
          <div class="room-sol" hidden><h4>الحل</h4>${blocks(a)}${item.take ? `<p class="room-take">${esc(item.take)}</p>` : ''}</div>`
        : item.take ? `<p class="room-take">${esc(item.take)}</p>` : ''}
        ${item.src ? `<p class="room-src">${esc(item.src)}</p>` : ''}
      </div>
      <div class="room-tc" aria-hidden="true"><div class="room-tc-frame"><small>تليفزيون الحارة يقدّم</small><b>${esc(prog)}</b><span class="hand">${esc(item.t)}</span><i>${ar(st.i + 1)} من ${ar(N)}</i></div></div>
    </article>`;
    const r = scr.querySelector('[data-room-reveal]');
    if (r) r.onclick = () => { const s = scr.querySelector('.room-sol'); s.hidden = false; r.remove(); s.scrollIntoView({ block: 'nearest', behavior: ctx.reduced ? 'auto' : 'smooth' }); };
    const tc = scr.querySelector('.room-tc');
    scr.querySelector('.room-prog').addEventListener('pointerdown', () => tc.classList.add('room-tc-gone'), { once: true });
  }

  function go(d) {
    if (state === 'warm') { show(); return; }
    if (state === 'pattern') { endCard(); return; }
    if (state === 'end') { collapse(true); return; }
    if (state !== 'prog' || !list) return;
    const i = st.i + d;
    if (i < 0) return;
    if (i >= list.length) { pattern(); return; }
    st.i = i; save();
    sound.unlock(); sound.hiss(0.3, 0.04);
    if (!ctx.reduced) { replay(scr, 'room-roll'); snow(260); }
    show();
  }

  function pattern() {
    set('pattern');
    scr.innerHTML = `<div class="room-card room-tpcard">${testPattern()}</div>`;
    if (!ctx.reduced) snow(200);
    sound.unlock(); sound.tone(2.4);
    after(2700, endCard);
  }
  function endCard() {
    if (!st.done) {
      st.done = true; save();
      ctx.memories.remember({ place: 'room', scene: 'tv', title: 'سهرة التليفزيون', text: 'اتفرجت على إرسال النهارده لحد «انتهى الإرسال»، وقفلت التليفزيون.' });
    }
    set('end');
    scr.innerHTML = '<div class="room-card room-endcard"><b>انتهى الإرسال</b><small>نتقابل بكرة</small></div>';
    after(2800, () => collapse(true));
  }
  function collapse(done) {
    step?.();
    sound.click();
    set('offing');
    if (ctx.reduced) { scr.innerHTML = ''; done ? still() : set('off'); return; }
    replay(scr, 'room-collapse');
    tube.classList.add('room-afterglow');
    after(1000, () => { scr.innerHTML = ''; replay(scr, null); done ? still() : set('off'); });
    L.later(() => tube.classList.remove('room-afterglow'), 2600);
  }
  function still() { set('still'); scr.innerHTML = ''; }

  L.on(power, 'click', () => {
    if (state === 'off') turnOn();
    else if (state === 'still') { power.classList.remove('room-nope'); void power.offsetWidth; power.classList.add('room-nope'); ctx.ui.toast('الإرسال خلص النهارده، نتقابل بكرة'); }
    else if (state !== 'offing') collapse(state === 'end');
  });
  L.on(vol, 'click', () => {
    const on = !soundOn();
    ctx.store.set('sound', on); ctx.bus.emit('sound', on);
    vol.setAttribute('aria-pressed', String(on));
    if (on) { sound.unlock(); sound.click(); }
    ctx.ui.toast(on ? 'الصوت رجع' : 'الصوت اتقفل');
  });
  L.on(next, 'click', () => go(1));
  L.on(prev, 'click', () => go(-1));

  if (st.done) still(); else set('off');
  return { el, destroy() { step?.(); } };
}
