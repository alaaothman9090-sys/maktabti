// «اللي يرفع موبايله يدفع الشاي». One phone opens a session; its code carries the start minute and the
// length, so every phone starts at the same minute by its own clock, with no server. After the start a phone
// that stays face-up for more than 3 s loses: it buzzes and shows the stamp. At the end, everyone flips their
// phone and shows the screen. Only real face-down minutes go to ctx.memories.
import { esc, ar, calendarDates } from '../../core/util.js';
import { encode, decode, nextStart, DURATIONS, digits } from './session.js';
import { faceDown, keepAwake } from './sensors.js';
import { alarmClock, setClock, bigGlass } from './art.js';
import { head, mins, durName, clockTime, mmss } from './bits.js';
import { qrMatrix, qrSvg } from '../../lib/qr.js';

const LIFT_MS = 3000;   // face-up longer than this after the start = lifted
const GRACE_MS = 10000; // the first seconds after the start (or after joining late) are free: time to flip it
const BUZZ = { start: 60, warn: [70], lose: [400, 120, 400], end: [160, 90, 160, 90, 520] };

// ---------- #/cafe/tea: open a session or join one ----------
export function teaSetup(host, { ctx, clock }) {
  let dur = ctx.store.get('teaDur', 30);
  if (!DURATIONS.includes(dur)) dur = 30;
  host.innerHTML = `${head()}
    <section class="cafe-panel paper edge">
      <h2 class="cafe-title">اللي يرفع موبايله<br>يدفع الشاي</h2>
      <ol class="cafe-steps">
        <li><b>١</b><span>واحد يفتح القعدة ويقول الكود للباقيين.</span></li>
        <li><b>٢</b><span>كلّه يقلب موبايله على وشّه في نفس الدقيقة.</span></li>
        <li><b>٣</b><span>اللي يرفع موبايله الأول… يدفع الشاي.</span></li>
      </ol>
      <div class="cafe-durs" role="radiogroup" aria-label="القعدة قد إيه">
        <p class="cafe-label">القعدة قد إيه؟</p>
        <div class="cafe-durs-row">${DURATIONS.map(d => `<button type="button" class="cafe-dur" role="radio" data-dur="${d}" aria-checked="${d === dur}"><b>${ar(d)}</b><small>دقيقة</small></button>`).join('')}</div>
      </div>
      <button type="button" class="btn primary cafe-big" data-act="host">افتح القعدة</button>
    </section>
    <form class="cafe-join paper" data-act="join-form">
      <label class="cafe-label" for="cafe-tea-code">معاك كود من صاحبك؟</label>
      <div class="cafe-join-row">
        <input id="cafe-tea-code" class="cafe-codein" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="مثلاً ٤٨٢٧" aria-label="كود القعدة (٤ أرقام)">
        <button class="btn dark" type="submit" data-act="join">ادخل</button>
      </div>
    </form>`;
  const pick = d => { dur = d; ctx.store.set('teaDur', d); host.querySelectorAll('.cafe-dur').forEach(b => b.setAttribute('aria-checked', String(+b.dataset.dur === d))); };
  host.querySelector('.cafe-durs-row').addEventListener('click', e => { const b = e.target.closest('[data-dur]'); if (b) pick(+b.dataset.dur); });
  host.querySelector('[data-act="host"]').addEventListener('click', () => {
    const start = nextStart(clock.now()), code = encode(start, dur);
    ctx.store.set('teaHost', { code, start }); // this phone opened it: its waiting screen shows the QR ticket
    ctx.go(`cafe/tea/${code}`);
  });
  const input = host.querySelector('.cafe-codein');
  input.addEventListener('input', () => { input.value = ar(digits(input.value).slice(0, 4)); });
  host.querySelector('form').addEventListener('submit', e => {
    e.preventDefault();
    const c = digits(input.value);
    if (!decode(c, clock.now())) { ctx.ui.toast('الكود ده مش مظبوط، بُص عليه تاني'); input.focus(); return; }
    ctx.go(`cafe/tea/${c}`);
  });
  return { destroy() {} };
}

// ---------- #/cafe/tea/<code>: the session ----------
export function teaSession(host, { ctx, clock, fake }, code) {
  const now = () => clock.now();
  const s = decode(code, now());
  if (!s) {
    host.innerHTML = `${head()}<section class="cafe-panel paper edge cafe-center"><span class="stamp">غلط</span>
      <h2 class="cafe-title">الكود ده مش مظبوط</h2><p class="hand cafe-p">اتأكد من الأربع أرقام مع صاحبك.</p>
      <a class="btn primary cafe-big" href="#/cafe/tea">ارجع</a></section>`;
    return { destroy() {} };
  }
  const T = { ...s, armed: false, arming: false, mode: null, armedAt: 0, down: false, since: 0, downMs: 0, upSince: null, lostAt: null, warned: false, done: false, phase: '', key: '', startBuzzed: false };
  const offs = [];
  let release = null, sensor = null, timer = 0;
  const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); offs.push(() => t.removeEventListener(ev, fn, o)); };
  const records = () => ctx.store.get('teaDone', {});
  const hosting = (h => !!h && h.code === T.code && h.start === T.start)(ctx.store.get('teaHost', null));
  let qr = null, printed = false;

  host.innerHTML = `${head()}<div class="cafe-tea" data-cafe-start="${T.start}" data-cafe-code="${esc(T.code)}" data-phase=""><div class="cafe-stage"></div>
    ${fake ? `<div class="cafe-fake" data-cafe-fake><b>تجربة</b>
      <button type="button" data-fake="down">اقلب</button><button type="button" data-fake="up">ارفع</button>
      <button type="button" data-fake="60">+دقيقة</button><button type="button" data-fake="start">للبداية</button><button type="button" data-fake="end">للآخر</button></div>` : ''}</div>`;
  const wrap = host.querySelector('.cafe-tea'), stage = wrap.querySelector('.cafe-stage');
  const $ = sel => stage.querySelector(sel);

  // ---- face-down time: credited only inside [start, end] and only after "ready" ----
  function credit(t) {
    if (T.armed && T.down) {
      const a = Math.max(T.since, T.start), b = Math.min(t, T.end);
      if (b > a) T.downMs += b - a;
    }
    T.since = t;
  }
  function setDown(v) {
    if (!T.armed || T.done) return;
    const t = now();
    credit(t);
    if (v === T.down) return;
    T.down = v; T.upSince = v ? null : t;
    if (v) T.warned = false;
    tick();
  }
  function lose(at) {
    if (T.lostAt || T.done) return;
    T.lostAt = at;
    ctx.util.buzz(BUZZ.lose);
    tick();
  }
  // Without sensors: touching the screen, a key or leaving the page counts as lifting it.
  function touched() {
    if (!T.armed || T.done || now() < T.start) return;
    if (T.mode === 'none') { setDown(false); lose(now()); }
  }
  function onHidden() {
    if (!document.hidden || !T.armed || T.done || now() < T.start) return;
    if (T.mode === 'none') touched();
    else if (T.mode === 'sensor' && !T.down) lose(T.upSince ?? now()); // face-up and switching apps: lifted
  }

  async function arm() {
    if (T.armed || T.arming) return;
    T.arming = true;
    const btn = $('[data-act="arm"]'); if (btn) { btn.disabled = true; btn.textContent = 'ثانية واحدة…'; }
    release = keepAwake();
    sensor = faceDown({ fake, onDown: v => setDown(v) });
    T.mode = await sensor.arm();
    if (T.done || !sensor) return;
    const t = now();
    T.armed = true; T.arming = false; T.armedAt = t; T.since = t; T.down = !!sensor.down; T.upSince = T.down ? null : t;
    on(document, 'visibilitychange', onHidden);
    on(window, 'pagehide', () => finish(true));
    if (T.mode === 'none') setTimeout(() => {
      if (!sensor) return;
      for (const ev of ['pointerdown', 'touchstart', 'keydown']) on(document, ev, touched, { passive: true, capture: true });
    }, 400);
    render(true);
  }

  // ---- end of the session for this phone ----
  function finish(early = false) {
    if (T.done) return;
    const t = Math.min(now(), T.end);
    if (!T.armed) { if (!early) { T.done = true; render(true); } return; }
    credit(t);
    T.done = true;
    const m = Math.round(T.downMs / 60_000);
    if (m > 0) ctx.memories.addMinutes(m, 'facedown');
    const rec = { m, dur: T.dur, code: T.code, start: T.start, lostAt: T.lostAt, early, at: t };
    const all = records(); all[T.start] = rec;
    const keys = Object.keys(all).sort(); while (keys.length > 20) delete all[keys.shift()];
    ctx.store.set('teaDone', all);
    if (!early) {
      ctx.memories.remember({ place: 'cafe', title: 'قعدة شاي', text: `${mins(m)} والموبايل مقلوب`, tint: 'var(--place-cafe)' });
      ctx.util.buzz(T.lostAt ? [200] : BUZZ.end);
    }
    stop();
    if (!early) render(true);
  }
  function stop() {
    clearInterval(timer); timer = 0;
    sensor?.stop(); sensor = null;
    release?.(); release = null;
    offs.splice(0).forEach(f => f());
  }

  // ---- the views of each phase ----
  function phaseOf(t) {
    if (T.done) return 'end';
    if (t >= T.end) return 'end';
    if (!T.armed) return 'wait';
    if (t < T.start) return 'wait';
    return T.lostAt ? 'lost' : 'run';
  }
  function render(force = false) {
    const t = now(), ph = phaseOf(t), k = ph === 'wait' && t >= T.start ? 'wait-late' : ph;
    if (k === T.key && !force) return;
    T.key = k; T.phase = ph; wrap.dataset.phase = ph;
    if (ph === 'wait') stage.innerHTML = waitView(t);
    else if (ph === 'run') stage.innerHTML = runView();
    else if (ph === 'lost') stage.innerHTML = lostView();
    else stage.innerHTML = endView();
    stage.querySelector('[data-act="arm"]')?.addEventListener('click', arm);
    stage.querySelector('[data-act="share"]')?.addEventListener('click', share);
    stage.querySelector('[data-act="back-down"]')?.addEventListener('click', () => { if (T.mode === 'none') setDown(true); });
    update(t);
  }
  const modeLine = () => ({
    sensor: 'تمام، الحساس شغّال. اقلبه على وشّه وسيبه.',
    none: 'مفيش حساس: سيب الصفحة مفتوحة وما تلمسش الشاشة.',
    fake: 'وضع التجربة: استعمل الزراير اللي تحت.',
  }[T.mode] || '');

  // The host's QR: the address of this session (#/cafe/tea/<code>), so a phone camera opens it directly.
  // Made once; px is a whole number of pixels per module (at least 200 px), quiet zone of 4 modules.
  function qrCode() {
    if (qr != null) return qr;
    qr = '';
    const url = new URL('#/cafe/tea/' + T.code, location.href.split('#')[0]).href;
    for (const ecc of ['M', 'L']) {
      try {
        const n = qrMatrix(url, { ecc }).size + 8;
        qr = qrSvg(url, { ecc, px: n * Math.max(4, Math.ceil(216 / n)), margin: 4 });
        break;
      } catch { /* a very long address: the digits under it still work */ }
    }
    return qr;
  }
  function ticketView() {
    const svg = qrCode(), anim = !printed && !ctx.reduced;
    printed = true;
    return `<section class="cafe-ticket${anim ? ' is-printing' : ''}" data-cafe-qr aria-label="تذكرة القعدة">
        <header class="cafe-ticket-head"><span>قهوة الحارة</span><b>تذكرة قعدة</b><span>${esc(durName(T.dur))}</span></header>
        ${svg ? `<figure class="cafe-qr"><div class="cafe-qr-code">${svg}</div>
          <figcaption class="hand">صحابك يصوّروه بكاميرا الموبايل</figcaption></figure>` : ''}
        <div class="cafe-ticket-stub">
          <b class="cafe-code" aria-label="الكود ${esc(T.code)}">${esc(ar(T.code))}</b>
          <span class="cafe-small">${svg ? 'أو يكتبوا الأربع أرقام دول' : 'قولّهم الأربع أرقام دول'} · تبدأ الساعة ${esc(clockTime(T.start))}</span>
          <button type="button" class="btn ghost cafe-share" data-act="share">ابعت اللينك لصحابك</button>
        </div>
      </section>`;
  }

  function waitView(t) {
    const late = t >= T.start;
    return `${hosting ? ticketView() : `<section class="cafe-codecard paper edge">
        <span class="cafe-small">كود القعدة</span>
        <b class="cafe-code" aria-label="الكود ${esc(T.code)}">${ar(T.code)}</b>
        <span class="cafe-small">${esc(durName(T.dur))} · تبدأ الساعة ${esc(clockTime(T.start))}</span>
        <button type="button" class="btn ghost cafe-share" data-act="share">ابعت اللينك لصحابك</button>
      </section>`}
      <div class="cafe-clockwrap">${alarmClock()}</div>
      <p class="cafe-count" data-count aria-hidden="true"></p>
      <p class="cafe-say">${late ? 'القعدة بدأت! اقلبه بسرعة' : 'حطّوا الموبايلات على وشّها'}</p>
      ${T.armed
        ? `<p class="cafe-status" role="status" data-status></p><p class="cafe-mode hand">${esc(modeLine())}</p>`
        : `<button type="button" class="btn primary cafe-big" data-act="arm">${late ? 'دخلت متأخر؟ دوس هنا واقلبه' : 'جاهز، هقلبه على وشّه'}</button>
           <p class="cafe-mode hand">دوس «جاهز» وبعدين حط الموبايل على الترابيزة والشاشة لتحت.</p>`}`;
  }
  function runView() {
    return `<div class="cafe-run">
        <div class="cafe-glasswrap" data-glass></div>
        <p class="cafe-left">فاضل <b data-left></b></p>
        <p class="cafe-status" role="status" data-status></p>
        <p class="cafe-mode hand">${esc(modeLine())}</p>
        <div class="cafe-warn" data-warn hidden><span>اقلبه بسرعة!</span><b data-warn-n></b></div>
      </div>`;
  }
  function lostView() {
    const after = Math.max(0, Math.round((T.lostAt - Math.max(T.start, T.armedAt)) / 60_000));
    return `<div class="cafe-lost">
        <section class="cafe-verdict paper edge" role="alert">
          <div class="cafe-card-glass cafe-cold">${bigGlass({ fill: .1 + .82 * Math.max(0, Math.min(1, (T.lostAt - T.start) / (T.end - T.start))), brew: .5, steam: false })}</div>
          <span class="cafe-bigstamp is-lose">إنت اللي هتدفع الشاي ☕</span>
          <p>رفعت الموبايل الساعة <b>${esc(clockTime(T.lostAt))}</b>، ${after ? `بعد ${esc(mins(after))} من البداية` : 'أول ما القعدة بدأت'}.</p>
        </section>
        <p class="cafe-left">القعدة لسه فاضل فيها <b data-left></b></p>
        <p class="cafe-say">اقلبه تاني لحد آخر القعدة، الدقايق بتتحسب برضه.</p>
        <p class="cafe-status" role="status" data-status></p>
        ${T.mode === 'none' ? '<button type="button" class="btn cafe-big" data-act="back-down">رجّعته مكانه</button>' : ''}
      </div>`;
  }
  function endView() {
    const rec = records()[T.start];
    if (!rec) {
      return `<section class="cafe-panel paper edge cafe-center"><span class="stamp">خلصت</span>
        <h2 class="cafe-title">القعدة دي خلصت</h2>
        <p class="hand cafe-p">الكود ${esc(ar(T.code))} كان لقعدة الساعة ${esc(clockTime(T.start))}.</p>
        <a class="btn primary cafe-big" href="#/cafe/tea">افتح قعدة جديدة</a></section>`;
    }
    return resultCard(rec);
  }
  function resultCard(rec) {
    const win = !rec.lostAt, d = calendarDates(new Date(rec.start));
    const after = rec.lostAt ? Math.max(0, Math.round((rec.lostAt - rec.start) / 60_000)) : 0;
    return `<article class="cafe-card paper edge" data-result="${win ? 'win' : 'lose'}">
        <header class="cafe-card-head"><span class="hand">قهوة الحارة</span><span>${esc(d.weekday)} ${esc(d.day)} ${esc(d.month)}</span></header>
        <div class="cafe-card-glass">${bigGlass({ fill: Math.max(.08, Math.min(1, rec.m / rec.dur)) * .92, brew: 1, steam: win })}</div>
        <span class="cafe-bigstamp ${win ? 'is-win' : 'is-lose'}">${win ? 'كسبت، الشاي على غيرك' : 'إنت اللي هتدفع الشاي ☕'}</span>
        <dl class="cafe-facts">
          <div><dt>القعدة</dt><dd>${esc(durName(rec.dur))} · الكود ${esc(ar(rec.code))}</dd></div>
          <div><dt>الموبايل فضل مقلوب</dt><dd data-minutes="${rec.m}">${esc(mins(rec.m))}</dd></div>
          ${rec.lostAt ? `<div><dt>اترفع</dt><dd>الساعة ${esc(clockTime(rec.lostAt))}${after ? `، بعد ${esc(mins(after))}` : ''}</dd></div>` : ''}
        </dl>
        <p class="cafe-card-foot hand">${rec.early ? 'قمت قبل ما القعدة تخلص.' : 'اقلبوا الموبايلات وورّوا الشاشات لبعض.'}</p>
      </article>
      <div class="cafe-actions"><a class="btn primary" href="#/cafe/tea">قعدة تانية</a><a class="btn" href="#/cafe">ارجع للترابيزة</a></div>`;
  }

  // ---- every quarter second: time, lifting, phase ----
  function update(t) {
    const c = stage.querySelector('[data-count]');
    if (c) c.textContent = t < T.start ? mmss(T.start - t) : `بدأت من ${mins((t - T.start) / 60_000)}`;
    setClock(stage.querySelector('.cafe-clock'), t, T.start);
    const left = stage.querySelector('[data-left]');
    if (left) left.textContent = mmss(T.end - t);
    const st = stage.querySelector('[data-status]');
    if (st && T.armed) {
      const txt = T.phase === 'wait' ? (T.down ? 'مقلوب ✓ مستنيين الباقيين' : 'لسه مش مقلوب') : T.down ? 'الموبايل مقلوب. سيبه.' : T.phase === 'lost' ? 'الموبايل مرفوع' : 'الموبايل مرفوع!';
      if (st.textContent !== txt) st.textContent = txt;
    }
    const g = stage.querySelector('[data-glass]');
    if (g) {
      const p = Math.max(0, Math.min(1, (t - T.start) / (T.end - T.start)));
      const key = Math.round(p * 60);
      if (g.dataset.k !== String(key)) { g.dataset.k = key; g.innerHTML = bigGlass({ fill: .1 + p * .82, brew: p, steam: !ctx.reduced }); }
    }
    const w = stage.querySelector('[data-warn]');
    if (w) {
      const show = T.phase === 'run' && !T.down && T.upSince != null;
      w.hidden = !show;
      if (show) {
        const limit = Math.max(T.upSince + LIFT_MS, Math.max(T.start, T.armedAt) + GRACE_MS);
        w.querySelector('[data-warn-n]').textContent = ar(Math.max(0, Math.ceil((limit - t) / 1000)));
      }
    }
  }
  function tick() {
    if (T.done) return;
    const t = now();
    if (t >= T.end) { if (T.armed) finish(); else { T.done = true; stop(); render(true); } return; }
    if (T.armed) {
      credit(t);
      if (t >= T.start) {
        if (!T.startBuzzed) { T.startBuzzed = true; if (T.down) ctx.util.buzz(BUZZ.start); }
        if (!T.down && !T.lostAt && T.mode !== 'none' && T.upSince != null) {
          const from = Math.max(T.upSince, T.start);
          const limit = Math.max(T.upSince + LIFT_MS, Math.max(T.start, T.armedAt) + GRACE_MS);
          if (!T.warned) { T.warned = true; ctx.util.buzz(BUZZ.warn); }
          if (t >= limit) lose(from);
        }
      }
    }
    render();
    update(t);
  }

  async function share() {
    const url = location.href, text = `تعالى نقلب الموبايلات. كود القعدة ${T.code}`;
    try {
      if (navigator.share) { await navigator.share({ title: 'قعدة شاي', text, url }); return; }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      ctx.ui.toast('اتنسخ اللينك، ابعته لصحابك');
    } catch { ctx.ui.toast(`قولّهم الكود: ${ar(T.code)}`); }
  }

  // ---- test hook (?fake): drive the state and the clock ----
  if (fake) {
    const api = {
      down: () => { sensor?.set(true); },
      up: () => { sensor?.set(false); },
      skip: sec => { clock.skip(sec * 1000); tick(); },
      toStart: () => { clock.skip(Math.max(0, T.start - now()) + 500); tick(); },
      toEnd: () => { clock.skip(Math.max(0, T.end - now()) + 500); tick(); },
      state: () => ({ ...T }),
    };
    globalThis.__cafeFake = api;
    wrap.querySelector('[data-cafe-fake]').addEventListener('click', e => {
      const b = e.target.closest('[data-fake]'); if (!b) return;
      const k = b.dataset.fake;
      if (k === 'down') api.down(); else if (k === 'up') api.up(); else if (k === 'start') api.toStart(); else if (k === 'end') api.toEnd(); else api.skip(+k);
    });
  }

  // a phone that already played this session shows its card again
  const old = records()[T.start];
  if (old && now() >= T.end) { T.done = true; T.phase = 'end'; wrap.dataset.phase = 'end'; stage.innerHTML = resultCard(old); }
  else { render(true); timer = setInterval(tick, 250); }

  return {
    destroy() {
      if (T.armed && !T.done && now() >= T.start) finish(true); // left in the middle: keep the real minutes
      T.done = true;
      stop();
      if (globalThis.__cafeFake) delete globalThis.__cafeFake;
    },
  };
}
