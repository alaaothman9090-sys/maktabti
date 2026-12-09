// الدُّرج: the commode's top drawer is where the settings live, on an index card among old odds and ends:
// picture quality, sound, «امسح كل حاجة», and a short note about privacy.
import { h, esc } from '../../core/util.js';
import { store } from '../../core/store.js';
import { F, S } from './art.js';

const Q = [['high', 'عالي', 'الحارة بالـ3D كاملة'], ['low', 'عادي', 'أخف على الموبايل'], ['flat', 'من غير 3D', 'رسومات بس، أخف حاجة']];

const decor = `<svg class="room-drw-decor" viewBox="0 0 360 120" aria-hidden="true">
  <g transform="rotate(-18 60 40)"><circle cx="40" cy="40" r="14" ${S('mustard-d', 5)}/><path d="M54 40 h52 M92 40 v10 M100 40 v8 M84 40 v6" ${S('mustard-d', 5)}/></g>
  <g transform="rotate(8 250 30)"><rect x="200" y="20" width="96" height="40" rx="3" ${F('rose')}/><path d="M212 20 v40" ${S('paper', 1.2)} stroke-dasharray="3 3"/>
    <text x="256" y="45" text-anchor="middle" font-size="13" style="font-family:var(--f-poster);fill:var(--paper)">سينما الحارة</text></g>
  ${[[150, 88, 'mustard'], [172, 96, 'paper-3'], [314, 92, 'mustard-d']].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="11" ${F(c)}/><circle cx="${x}" cy="${y}" r="8" ${S('rm-wood-dk', 0.8, 0.5)}/>`).join('')}
  <g transform="rotate(-4 120 108)"><rect x="20" y="102" width="190" height="9" rx="2" ${F('mustard')}/><path d="M210 102 l16 4.5 l-16 4.5z" ${F('paper-3')}/><rect x="14" y="102" width="8" height="9" ${F('rose')}/></g>
</svg>`;

export function drawerView({ ctx, sound, life: L }) {
  const cur = ctx.quality;
  const soundOn = () => ctx.store.get('sound', true) !== false;
  let sheet = null;

  const el = h(`<section class="room-view room-drw" aria-labelledby="room-drw-h">
    <header class="room-vhead"><h2 id="room-drw-h" tabindex="-1">الدُّرج</h2><a class="btn dark back" href="#/room">ارجع للأوضة ←</a></header>
    <div class="room-vbody">
      <div class="room-drw-box">
        ${decor}
        <section class="room-set paper" aria-labelledby="room-set-h">
          <h3 id="room-set-h" class="hand">ورقة الإعدادات</h3>
          <fieldset class="room-q">
            <legend>الصورة</legend>
            <div class="room-q-opts">${Q.map(([v, name, sub]) => `<label class="room-q-opt"><input type="radio" name="room-q" value="${v}" ${v === cur ? 'checked' : ''}><span><b>${esc(name)}</b><small>${esc(sub)}</small></span></label>`).join('')}</div>
          </fieldset>
          <div class="room-snd">
            <span id="room-snd-l">الصوت</span>
            <button class="room-switch" type="button" role="switch" aria-labelledby="room-snd-l" aria-checked="${soundOn()}" data-room-sound><i aria-hidden="true"></i><b class="room-on">شغّال</b><b class="room-off">مقفول</b></button>
          </div>
        </section>
        <section class="room-about paper" aria-labelledby="room-about-h">
          <h3 id="room-about-h" class="hand">عن زمان</h3>
          <p>كل حاجة بتعملها هنا بتفضل على موبايلك إنت وبس. مفيش حسابات، ولا سيرفر، ولا حد بيتفرّج على اللي بتعمله.</p>
          <p>ومفيش نقط ولا عدّاد أيام بيتكسر: لو غبت يوم، الحارة بتستناك زي ما هي.</p>
        </section>
        <button class="btn room-wipe" type="button" data-room-wipe>امسح كل حاجة</button>
      </div>
    </div>
  </section>`);

  L.on(el.querySelector('.room-q'), 'change', e => {
    const v = e.target?.value;
    if (!Q.some(q => q[0] === v) || v === cur) return;
    ctx.kit.setQuality(v);
    ctx.ui.toast('ثانية واحدة، بنغيّر الصورة…');
    L.later(() => {
      const u = new URL(location.href);
      if (u.searchParams.has('q')) { u.searchParams.delete('q'); location.replace(u.href); } else location.reload();
    }, 350);
  });

  const sw = el.querySelector('[data-room-sound]');
  L.on(sw, 'click', () => {
    const on = !soundOn();
    ctx.store.set('sound', on);
    ctx.bus.emit('sound', on);
    sw.setAttribute('aria-checked', String(on));
    if (on) { sound.unlock(); sound.click(); }
  });

  L.on(el.querySelector('[data-room-wipe]'), 'click', () => {
    sheet = ctx.ui.sheet(`<div class="room-wipe-sheet">
      <span class="stamp">خلّي بالك</span>
      <h2>تمسح كل حاجة؟</h2>
      <p class="hand">الألبوم، وورق النتيجة، وكل اللي في الأماكن… كله هيتمسح من الموبايل ده، ومفيش رجوع.</p>
      <div class="room-wipe-btns"><button class="btn room-wipe-yes" type="button" data-room-wipe-yes>أيوه، امسح</button><button class="btn" type="button" data-room-wipe-no>لأ، سيبها</button></div>
    </div>`, { label: 'امسح كل حاجة', onClose: () => (sheet = null) });
    sheet.el.querySelector('[data-room-wipe-no]').onclick = () => sheet?.close();
    sheet.el.querySelector('[data-room-wipe-yes]').onclick = () => {
      store.wipe();
      history.replaceState(null, '', location.pathname + location.search + '#/');
      location.reload();
    };
  });

  return { el, destroy() { sheet?.close(); } };
}
