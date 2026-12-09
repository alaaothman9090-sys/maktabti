// ألبوم الصور: an old album with black pages and paper photo corners. Every memory the places keep
// (ctx.memories.album()) becomes a small sepia print with a white-ink caption and its date.
import { h, esc, ar, calendarDates, clamp } from '../../core/util.js';
import { photoScene, deckle } from './art.js';

const PER = 2;
const when = at => { const d = calendarDates(new Date(at)); return `${d.weekday} ${d.day} ${d.month} ${d.year}`; };

function photo(m, n) {
  const tilt = [-2.2, 1.8, -1.2, 2.4][n % 4];
  return `<figure class="room-photo" style="--tilt:${tilt}deg">
    <div class="room-print">
      <svg class="room-print-edge" viewBox="-3 -3 206 156" preserveAspectRatio="none" aria-hidden="true"><path d="${deckle(200, 150)}" style="fill:var(--rm-photo)"/></svg>
      <div class="room-print-img">${photoScene(m.scene || m.place, n)}</div>
      <i class="room-corner"></i><i class="room-corner"></i><i class="room-corner"></i><i class="room-corner"></i>
    </div>
    <figcaption><b>${esc(m.title || 'يوم حلو')}</b>${m.text ? `<span>${esc(m.text)}</span>` : ''}<time>${esc(when(m.at || Date.now()))}</time></figcaption>
  </figure>`;
}

export function albumView({ ctx, sound, life: L }) {
  const items = ctx.memories.album();
  const week = ctx.memories.week();
  const pages = [null];
  for (let i = 0; i < items.length; i += PER) pages.push(items.slice(i, i + PER));
  let at = 0, busy = false;

  const el = h(`<section class="room-view room-alb" aria-labelledby="room-alb-h">
    <header class="room-vhead"><h2 id="room-alb-h" tabindex="-1">ألبوم الصور</h2><a class="btn dark back" href="#/room">ارجع للأوضة ←</a></header>
    <div class="room-vbody">
      <div class="room-alb-book"><i class="room-alb-spine" aria-hidden="true"></i></div>
      <nav class="room-alb-nav" aria-label="صفحات الألبوم">
        <button class="btn dark" type="button" data-room-pprev>→ اللي قبلها</button>
        <span class="room-alb-n" aria-live="polite"></span>
        <button class="btn primary" type="button" data-room-pnext>اللي بعدها ←</button>
      </nav>
    </div>
  </section>`);
  const book = el.querySelector('.room-alb-book');
  const bPrev = el.querySelector('[data-room-pprev]'), bNext = el.querySelector('[data-room-pnext]'), num = el.querySelector('.room-alb-n');

  function pageHTML(i) {
    if (i === 0) {
      const first = items.length
        ? `<p class="room-alb-intro">فيه هنا ${items.length === 1 ? 'صورة واحدة' : items.length === 2 ? 'صورتين' : `${ar(items.length)} ${items.length <= 10 ? 'صور' : 'صورة'}`} من أيامك.</p>`
        : `<figure class="room-photo room-blank" style="--tilt:-1.5deg"><div class="room-print"><svg class="room-print-edge" viewBox="-3 -3 206 156" preserveAspectRatio="none" aria-hidden="true"><path d="${deckle(200, 150)}" style="fill:var(--rm-photo)"/></svg><div class="room-print-img"></div><i class="room-corner"></i><i class="room-corner"></i><i class="room-corner"></i><i class="room-corner"></i></div>
           <figcaption><span>الصور بتتجمع هنا لوحدها من أيامك في الحارة</span></figcaption></figure>`;
      const oldest = items[items.length - 1];
      return `<div class="room-alb-page room-alb-title" data-page="0"><div class="room-alb-frame">
        <p class="room-alb-name">ألبوم أيامي</p>
        <i class="room-alb-orn" aria-hidden="true"></i>
        ${first}
        ${oldest ? `<p class="room-alb-since">أول صورة اتلزقت هنا: ${esc(when(oldest.at || Date.now()))}</p>` : ''}
        ${week > 0 ? `<p class="room-alb-week">رجعلك الأسبوع ده <b>${ar(week)}</b> دقيقة من عمرك</p>` : ''}
        <p class="room-alb-hint">قلّب الصفحة زي الكتاب العربي: من الشمال لليمين</p>
      </div></div>`;
    }
    return `<div class="room-alb-page" data-page="${i}">${pages[i].map((m, k) => photo(m, (i - 1) * PER + k)).join('')}</div>`;
  }

  function nav() {
    num.textContent = `صفحة ${ar(at + 1)} من ${ar(pages.length)}`;
    bPrev.disabled = at === 0; bNext.disabled = at >= pages.length - 1;
  }
  function render() { book.querySelector('.room-alb-page')?.remove(); book.insertAdjacentHTML('beforeend', pageHTML(at)); nav(); }

  async function turn(d) {
    const to = clamp(at + d, 0, pages.length - 1);
    if (to === at || busy) return;
    sound.unlock(); sound.page();
    if (ctx.reduced) { at = to; render(); return; }
    busy = true;
    const cur = book.querySelector('.room-alb-page');
    book.insertAdjacentHTML(d > 0 ? 'afterbegin' : 'beforeend', pageHTML(to));
    const nu = book.querySelector(`.room-alb-page[data-page="${to}"]`);
    const anim = d > 0
      ? cur.animate([{ transform: 'rotateY(0)', filter: 'brightness(1)' }, { transform: 'rotateY(178deg)', filter: 'brightness(.5)' }], { duration: 750, easing: 'cubic-bezier(.45,.05,.35,1)' })
      : nu.animate([{ transform: 'rotateY(178deg)', filter: 'brightness(.5)' }, { transform: 'rotateY(0)', filter: 'brightness(1)' }], { duration: 750, easing: 'cubic-bezier(.45,.05,.35,1)' });
    L.add(() => anim.cancel());
    await anim.finished.catch(() => {});
    if (!el.isConnected) return;
    cur.remove(); at = to; nav(); busy = false;
  }

  // swipe: like an Arabic book, pull the free (left) edge to the right for the next page
  let sx = null;
  L.on(book, 'pointerdown', e => { sx = e.clientX; });
  L.on(book, 'pointerup', e => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 50) turn(dx > 0 ? 1 : -1); });
  L.on(book, 'pointercancel', () => (sx = null));
  L.on(bNext, 'click', () => turn(1));
  L.on(bPrev, 'click', () => turn(-1));
  L.on(el, 'keydown', e => { if (e.key === 'ArrowLeft') turn(1); else if (e.key === 'ArrowRight') turn(-1); });

  render();
  return { el };
}
