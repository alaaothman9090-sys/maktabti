// The living room at grandpa's: floral wallpaper, the wall clock, the old family photo, today's tear-off
// calendar, a shelf of tapes, the wooden cabinet with a lace doily and the recorder, a rug on the tiles.
import { h, esc } from '../../core/util.js';
import { head, dateText, tapesCount, MIC_NOTE } from './bits.js';
import { wallpaper, clock, clockHands, photo, calendar, smallRecorder, vase, caseLink } from './art.js';
import { allTapes } from './db.js';

export function roomView(root, env) {
  let dead = false;
  root.append(h(`<div class="family-page">${wallpaper()}
    ${head('بيت جدّو', 'شريط العيلة · حكايات بصوت أصحابها')}
    <section class="family-room" data-family-room aria-label="صالة بيت جدّو">
      <div class="family-wall-row">${calendar()}${photo()}${clock()}</div>
      <div class="family-shelves" data-family-shelves aria-label="رف الشرايط"><div class="family-shelf"></div></div>
      <div class="family-cab-zone">
        <div class="family-top">
          <a class="family-recorder" href="#/family/rec" data-family-recorder aria-label="المسجّل: سجّل حكاية">${smallRecorder()}<span class="family-tag">سجّل حكاية</span></a>
          ${vase()}
        </div>
        <div class="family-cab" aria-hidden="true">
          <div class="family-cab-board"></div><div class="family-doily"></div>
          <div class="family-cab-body">
            <span class="family-drawer"><i></i></span><span class="family-drawer"><i></i></span>
            <span class="family-door"><i></i></span><span class="family-door"><i></i></span>
          </div>
          <div class="family-cab-legs"></div>
        </div>
      </div>
      <div class="family-floor" aria-hidden="true"><div class="family-rug"></div></div>
    </section>
    <div class="family-body">
      <section class="family-intro paper edge">
        <span class="stamp family-intro-stamp">شريط العيلة</span>
        <h2>سجّل حكاياتهم بصوتهم</h2>
        <p>مسجّل جدّو القديم لسه شغّال. اقعد جنب حد كبير في العيلة، اختار سؤال، ودوس «سجّل»، وسيبه يحكي على راحته.</p>
        <p class="family-small">${esc(MIC_NOTE)}</p>
        <div class="family-row"><a class="btn primary" href="#/family/rec">سجّل حكاية</a><a class="btn" href="#/family/tapes" data-family-shelf-link>رف الشرايط</a></div>
      </section>
    </div>
  </div>`));
  const shelves = root.querySelector('[data-family-shelves]');
  const hands = root.querySelector('[data-family-hands]');
  const tick = setInterval(() => { hands.innerHTML = clockHands(); }, 30000);

  const load = () => allTapes().then(list => { if (!dead) fill(list); }, () => { if (!dead) fill(null); });
  const off = env.ctx.bus.on('family:tapes', load); // a tape saved after leaving the recorder lands here too
  load();
  function fill(list) {
    if (!list || !list.length) {
      shelves.replaceChildren(h(`<div class="family-shelf"><p class="family-slip">${list ? 'الرف لسه فاضي. أول شريط هيتحط هنا.' : 'الرف مش متاح على المتصفح ده.'}</p></div>`));
      return;
    }
    const more = list.length > 8, show = list.slice(0, more ? 7 : 8);
    const items = show.map(t => caseLink(t, dateText(t.at, { day: 'numeric', month: 'short' })));
    if (more) items.push(`<a class="family-case family-case-more" href="#/family/tapes" aria-label="كل الشرايط"><span class="family-case-card"><b>كمان</b><small>${tapesCount(list.length - 7)}</small></span></a>`);
    const html = [items.slice(0, 4), items.slice(4)].filter(r => r.length).map(r => `<div class="family-shelf">${r.join('')}</div>`).join('');
    shelves.replaceChildren(...h(`<div>${html}</div>`).children);
    const link = root.querySelector('[data-family-shelf-link]');
    if (link) link.textContent = `رف الشرايط (${tapesCount(list.length)})`;
  }
  return { destroy() { dead = true; clearInterval(tick); off(); } };
}
