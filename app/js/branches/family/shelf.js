// The shelf of tapes (#/family/tapes) and one tape in the recorder (#/family/tape/<id>): play, pause, a progress
// line, «نزّله» saves the audio file to the phone, «امسحه» with a two-tap confirm.
import { h, esc } from '../../core/util.js';
import { head, dateText, durText, tapesCount, fileName, tilt, okId } from './bits.js';
import { wallpaper, cassette } from './art.js';
import { makeDeck, makePlayer, download } from './deck.js';
import { allTapes, getTape, deleteTape } from './db.js';

const rows = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));

export function shelfView(root, env) {
  const { ctx } = env;
  let dead = false;
  root.append(h(`<div class="family-page">${wallpaper()}
    ${head('رف الشرايط', 'حكايات العيلة بصوتها', { href: '#/family', text: 'الصالة' })}
    <div class="family-body" data-family-slot><p class="family-small family-center">بندوّر على الرف…</p></div></div>`));
  const slot = root.querySelector('[data-family-slot]');
  const load = () => allTapes().then(list => { if (!dead) draw(list); }, () => { if (!dead) draw(null); });
  const off = ctx.bus.on('family:tapes', load);
  load();

  function draw(list) {
    if (!list) {
      slot.replaceChildren(h(`<section class="family-empty paper edge" data-family-nope="nodb"><span class="stamp">معلش</span><h2>الرف مش متاح هنا</h2>
        <p>المتصفح ده مش بيسمح نحفظ شرايط عليه (ممكن يكون التصفح الخفي شغّال).</p><a class="btn" href="#/family">ارجع للصالة</a></section>`));
      return;
    }
    if (!list.length) {
      slot.replaceChildren(h(`<section class="family-empty paper edge" data-family-empty><span class="stamp">فاضي</span><h2>الرف لسه فاضي</h2>
        <p>أول حكاية تسجّلها هتتحط هنا، بورقة مكتوب عليها اسم صاحبها.</p><a class="btn primary" href="#/family/rec">سجّل أول شريط</a></section>`));
      return;
    }
    slot.replaceChildren(h(`<div class="family-shelf-page">
      <div class="family-shelf-bar"><span class="family-count">على الرف ${esc(tapesCount(list.length))}</span><a class="btn primary" href="#/family/rec">سجّل شريط جديد</a></div>
      <div class="family-rack" data-family-rack>${rows(list, 2).map(r => `<div class="family-rack-row">${r.map(t => `
        <a class="family-rack-item" href="#/family/tape/${esc(t.id)}" data-id="${esc(t.id)}" style="--tilt:${tilt(t.id)}" aria-label="${esc(`شريط ${t.who}، ${dateText(t.at)}، طوله ${durText(t.dur)}`)}">
          ${cassette({ who: t.who, id: t.id })}
          <span class="family-rack-tag">${esc(dateText(t.at, { day: 'numeric', month: 'short', year: 'numeric' }))} · <bdi>${durText(t.dur)}</bdi></span>
        </a>`).join('')}</div>`).join('')}</div>
      <p class="family-note">الشرايط دي على الموبايل ده بس. «امسح كل حاجة» في الأوضة بيمسحها هي كمان.</p>
    </div>`));
  }
  return { destroy() { dead = true; off(); } };
}

export function tapeView(root, env, id) {
  const { ctx } = env;
  let dead = false, deck = null, player = null, armed = 0, freeDl = null, tape = null;
  root.append(h(`<div class="family-page">${wallpaper()}
    ${head('شريط من الرف', 'شريط العيلة', { href: '#/family/tapes', text: 'الرف' })}
    <div class="family-body" data-family-slot><p class="family-small family-center">بنجيب الشريط…</p></div></div>`));
  const slot = root.querySelector('[data-family-slot]');
  (okId(id) ? getTape(id) : Promise.resolve(null)).catch(() => null).then(t => { if (!dead) show(t); });

  function setState(s) {
    deck.state(s);
    deck.enable({ play: s !== 'play', pause: s === 'play' || s === 'pause', stop: s === 'play' || s === 'pause' });
  }
  function show(t) {
    if (!t) {
      slot.replaceChildren(h(`<section class="family-empty paper edge" data-family-missing><span class="stamp">مش لاقيينه</span><h2>الشريط ده مش على الرف</h2>
        <p>يمكن اتمسح، أو اتسجّل على موبايل تاني.</p><a class="btn primary" href="#/family/tapes">ارجع للرف</a></section>`));
      return;
    }
    tape = t;
    root.querySelector('[data-family-title]').textContent = `شريط ${t.who}`;
    deck = makeDeck({ keys: ['play', 'pause', 'stop'], tape: { who: t.who, id: t.id, date: dateText(t.at) }, total: t.dur });
    player = makePlayer(deck, t, { onState: setState, onError: () => ctx.ui.toast('الشريط ده مش راضي يشتغل هنا، بس تقدر تنزّله') });
    slot.replaceChildren(deck.el, h(`<div class="family-tape-info">
      <section class="family-card paper" data-family-card>
        <span class="family-card-k">السؤال</span>
        <p class="family-card-q">${esc(t.q || 'حكاية من غير سؤال')}</p>
        <p class="family-small">اتسجّل ${esc(dateText(t.at, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))} · طوله <bdi>${durText(t.dur)}</bdi></p>
      </section>
      <div class="family-acts">
        <button class="btn primary" type="button" data-act="dl">نزّله</button>
        <button class="btn ghost family-del" type="button" data-act="del">امسحه</button>
      </div>
      <p class="family-note">الشريط ده على الموبايل ده بس. لو عايز تشاركه مع العيلة، نزّله وابعته انت بإيدك.</p>
    </div>`));
    setState('idle');
  }

  const onClick = async e => {
    const k = e.target.closest('[data-key]');
    if (k && !k.disabled && player) {
      const s = deck.el.dataset.state;
      if (k.dataset.key === 'play') player.play();
      if (k.dataset.key === 'pause') s === 'play' ? player.pause() : player.play();
      if (k.dataset.key === 'stop') player.stop();
      return;
    }
    const b = e.target.closest('[data-act]');
    if (!b || !tape) return;
    if (b.dataset.act === 'dl') { freeDl?.(); freeDl = download(tape.blob, fileName(tape)); ctx.ui.toast('الشريط نازل على الموبايل'); }
    if (b.dataset.act === 'del') {
      if (!armed) {
        b.textContent = 'متأكد؟ دوس تاني'; b.dataset.armed = '1';
        armed = setTimeout(() => { armed = 0; b.textContent = 'امسحه'; delete b.dataset.armed; }, 3500);
        return;
      }
      clearTimeout(armed); armed = 0;
      player?.stop();
      try { await deleteTape(tape.id); } catch { ctx.ui.toast('مقدرناش نمسحه، جرّب تاني'); return; }
      ctx.ui.toast('الشريط اتمسح من الرف');
      if (!dead) ctx.go('family/tapes');
    }
  };
  root.addEventListener('click', onClick);
  return {
    destroy() {
      dead = true;
      root.removeEventListener('click', onClick);
      clearTimeout(armed);
      player?.destroy(); deck?.destroy(); freeDl?.();
    },
  };
}
