// النتيجة: the classic Egyptian tear-off wall calendar. One sheet a day: drag it down (or press the button)
// and it rips along the perforation, flips and flutters down, showing today's saying on its back.
// Counting the days is gentle: how many sheets you ever tore, never a streak.
import { h, esc, ar, dayKey, calendarDates, seeded, buzz } from '../../core/util.js';
import { feluccaPrint } from './art.js';
import { sheetDates } from './scene.js';

const FALLBACK = { text: 'كل عقدة وليها حلّال', meaning: 'مفيش مشكلة ملهاش حل.', kind: 'folk' };

/** «يوم واحد / يومين / ٣ أيام / ١١ يوم» */
export function daysAr(n) { return n === 1 ? 'يوم واحد' : n === 2 ? 'يومين' : n <= 10 ? `${ar(n)} أيام` : `${ar(n)} يوم`; }

/** The ripped top edge of a sheet. The polygon reaches past the other three sides so the shadow survives. */
function ripEdge() {
  const pts = [];
  for (let i = 0; i <= 26; i++) pts.push(`${(i / 26 * 100).toFixed(2)}% ${i % 2 ? 8 : 3 + (i % 3)}px`);
  return `polygon(${pts.join(',')},calc(100% + 20px) 4px,calc(100% + 20px) calc(100% + 24px),-20px calc(100% + 24px),-20px 4px)`;
}
/** The little torn strip left under the binding. */
function stubEdge() {
  const pts = [];
  for (let i = 26; i >= 0; i--) pts.push(`${(i / 26 * 100).toFixed(2)}% ${i % 2 ? 'calc(100% - 5px)' : '100%'}`);
  return `polygon(0 0,100% 0,${pts.join(',')})`;
}

export function calendarView({ ctx, sound, life: L, refreshCalendar }) {
  const d = calendarDates();
  const nx = sheetDates();
  const friday = /الجمعة/.test(d.weekday);
  let torn = ctx.memories.marked('calendar');
  let busy = false;

  const el = h(`<section class="room-view room-cal" aria-labelledby="room-cal-h">
    <header class="room-vhead"><h2 id="room-cal-h" tabindex="-1">النتيجة</h2><a class="btn dark back" href="#/room">ارجع للأوضة ←</a></header>
    <div class="room-vbody">
      <div class="room-cal-board">
        <i class="room-cal-nail" aria-hidden="true"></i>
        <div class="room-cal-print" aria-hidden="true">
          <div class="room-cal-pic">${feluccaPrint('v')}</div>
          <p class="room-cal-name">نتيجة سنة ${esc(d.year)}</p>
          <p class="room-cal-gift">مع تحيات بقالة الأمانة · أول الحارة</p>
        </div>
        <div class="room-cal-pad">
          <i class="room-cal-edges" aria-hidden="true"></i>
          <div class="room-cal-under" aria-hidden="true">
            <span class="room-cal-nday">${esc(nx.next)}</span>
            <span class="stamp room-cal-tomorrow">بكرة</span>
          </div>
          <div class="room-cal-sheet${friday ? ' room-fri' : ''}" role="button" tabindex="0" aria-label="ورقة النهارده، ${esc(d.weekday)} ${esc(d.day)} ${esc(d.month)}: اسحبها لتحت أو دوس عليها عشان تقطعها">
            <div class="room-face room-recto">
              <p class="room-f-month">${esc(d.month)} ${esc(d.year)}</p>
              <p class="room-f-day">${esc(d.day)}</p>
              <p class="room-f-week">${esc(d.weekday)}</p>
              <div class="room-f-foot"><span><small>هجري</small>${esc(d.hijri)}</span><span><small>قبطي</small>${esc(d.coptic)}</span></div>
            </div>
            <div class="room-face room-verso">
              <span class="room-b-ghost" aria-hidden="true">${esc(d.day)}</span>
              <small class="room-b-k">على ضهر الورقة</small>
              <p class="room-b-say"></p>
              <p class="room-b-from hand"></p>
            </div>
          </div>
          <i class="room-cal-stub" aria-hidden="true"></i>
          <i class="room-cal-bind" aria-hidden="true"></i>
        </div>
      </div>
      <div class="room-cal-land"><div class="room-cal-spot"></div></div>
      <footer class="room-cal-foot">
        <p class="room-cal-say hand"></p>
        <button class="btn primary room-cal-btn" type="button" data-room-tear>اقطع ورقة النهارده</button>
        <p class="room-cal-count"></p>
      </footer>
    </div>
  </section>`);

  const $ = s => el.querySelector(s);
  const sheet = $('.room-cal-sheet'), btn = $('[data-room-tear]');
  const say = $('.room-cal-say'), count = $('.room-cal-count');
  $('.room-cal-stub').style.clipPath = stubEdge();

  const sayingP = ctx.packs.load('sayings').then(p => {
    const items = (p?.items || []).filter(x => x?.text);
    const rnd = seeded(dayKey());
    return items.length ? items[Math.floor(rnd() * items.length)] : FALLBACK;
  }).catch(() => FALLBACK).then(s => {
    $('.room-b-say').textContent = s.text;
    $('.room-b-from').textContent = s.kind === 'folk' ? `مثل شعبي: ${s.meaning || ''}` : s.from ? `من حكاية «${s.from}»` : '';
    return s;
  });

  function foot() {
    const n = ctx.memories.markCount('calendar');
    count.textContent = n > 0 ? `قطعت ورق النتيجة ${daysAr(n)}` : '';
    say.textContent = torn ? 'بكرة فيه ورقة جديدة' : 'اسحب الورقة لتحت عشان تقطعها';
    btn.hidden = torn;
  }
  function settle() {
    // the torn sheet lies at the bottom, saying side up; a tap turns it over
    el.classList.add('room-torn');
    sheet.style.setProperty('--rip', ripEdge());
    sheet.classList.add('room-ripped', 'room-landed');
    sheet.setAttribute('aria-label', 'ورقة النهارده اللي اتقطعت: دوس عليها عشان تقلبها');
    $('.room-cal-spot')?.replaceWith(sheet);
    foot();
  }
  if (torn) settle(); else foot();

  async function tear() {
    if (torn || busy) return;
    busy = true;
    sound.unlock();
    const s = await sayingP;
    if (!el.isConnected) return;
    torn = true;
    if (ctx.memories.markDay('calendar')) ctx.memories.remember({ place: 'room', title: 'ورقة النتيجة', text: s.text });
    refreshCalendar?.();
    sound.tear(); buzz(20);
    sheet.style.setProperty('--rip', ripEdge());
    sheet.classList.add('room-ripped');
    el.classList.add('room-ripping');
    say.textContent = '';
    btn.hidden = true;
    if (!ctx.reduced) {
      sheet.style.transform = '';
      const a = sheet.getBoundingClientRect(), b = $('.room-cal-spot').getBoundingClientRect();
      const dx = b.left - a.left, dy = b.top - a.top;
      const anim = sheet.animate([
        { transform: 'translate3d(0,0,0) rotateX(-20deg) rotateY(0) rotateZ(0)' },
        { transform: `translate3d(${dx * 0.05 + 6}px,${dy * 0.07}px,60px) rotateX(-36deg) rotateY(14deg) rotateZ(5deg)`, offset: 0.12 },
        { transform: `translate3d(${dx * 0.2 - 46}px,${dy * 0.3}px,90px) rotateX(-12deg) rotateY(74deg) rotateZ(-11deg)`, offset: 0.36 },
        { transform: `translate3d(${dx * 0.5 + 40}px,${dy * 0.58}px,70px) rotateX(10deg) rotateY(132deg) rotateZ(9deg)`, offset: 0.6 },
        { transform: `translate3d(${dx * 0.82 - 16}px,${dy * 0.86}px,30px) rotateX(-5deg) rotateY(170deg) rotateZ(-7deg)`, offset: 0.83 },
        { transform: `translate3d(${dx}px,${dy}px,0) rotateX(0) rotateY(180deg) rotateZ(-3deg)` },
      ], { duration: 2100, easing: 'cubic-bezier(.33,.08,.36,1)', fill: 'forwards' });
      L.add(() => anim.cancel());
      await anim.finished.catch(() => {});
      if (!el.isConnected) return;
      settle();
      anim.cancel();
    } else settle();
    el.classList.remove('room-ripping');
    busy = false;
    sheet.focus({ preventScroll: true });
  }

  // drag down to tear: the sheet bends towards you, and past the threshold it rips
  let drag = null;
  L.on(sheet, 'pointerdown', e => {
    if (torn || busy) return;
    sound.unlock();
    drag = { y: e.clientY, dy: 0 };
    sheet.setPointerCapture?.(e.pointerId);
    sheet.classList.add('room-pulling');
  });
  L.on(sheet, 'pointermove', e => {
    if (!drag) return;
    drag.dy = Math.max(0, e.clientY - drag.y);
    const k = Math.min(drag.dy, 150);
    sheet.style.transform = `translateY(${(k * 0.16).toFixed(1)}px) rotateX(${(-k * 0.2).toFixed(1)}deg)`;
    if (drag.dy > 90) { drag = null; sheet.classList.remove('room-pulling'); tear(); }
  });
  const release = () => {
    if (!drag) return;
    const tap = drag.dy < 8;
    drag = null; sheet.classList.remove('room-pulling');
    sheet.style.transform = '';
    if (tap) { say.classList.remove('room-nudge'); void say.offsetWidth; say.classList.add('room-nudge'); }
  };
  L.on(sheet, 'pointerup', release); L.on(sheet, 'pointercancel', release);
  const flip = () => { sheet.classList.toggle('room-front-up'); sound.page(); };
  L.on(sheet, 'click', () => { if (torn && !busy) flip(); });
  L.on(sheet, 'keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (!torn) tear(); else if (!busy) flip();
  });
  L.on(btn, 'click', tear);

  return { el };
}
