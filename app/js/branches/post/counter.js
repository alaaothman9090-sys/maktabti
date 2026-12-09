// The counter (three windows behind a brass grille), the drawer of received letters, and one saved letter.
import { esc, ar, h } from '../../core/util.js';
import { dateText } from './letter.js';
import { ICONS, envFront, letterArticle, run, EASE_PAPER } from './art.js';
import { head, PROMPTS, loadBox, drop } from './bits.js';

function clock() {
  const d = new Date(), m = d.getMinutes(), hr = d.getHours() % 12 + m / 60;
  const hand = (deg, len, w) => `<line x1="30" y1="30" x2="${(30 + Math.sin(deg * Math.PI / 180) * len).toFixed(1)}" y2="${(30 - Math.cos(deg * Math.PI / 180) * len).toFixed(1)}" stroke-width="${w}"/>`;
  const ticks = Array.from({ length: 12 }, (_, i) => { const a = i * 30 * Math.PI / 180; return `<circle cx="${(30 + Math.sin(a) * 23).toFixed(1)}" cy="${(30 - Math.cos(a) * 23).toFixed(1)}" r="${i % 3 ? .9 : 1.8}"/>`; }).join('');
  return `<svg class="post-clock" viewBox="0 0 60 60" aria-hidden="true"><circle class="post-clock-rim" cx="30" cy="30" r="28"/><circle class="post-clock-face" cx="30" cy="30" r="25"/><g class="post-clock-ticks">${ticks}</g><g class="post-clock-hands">${hand(hr * 30, 13, 2.6)}${hand(m * 6, 19, 1.6)}</g><circle cx="30" cy="30" r="2"/></svg>`;
}

export function counterView(root, env) {
  const { ctx } = env;
  const n = loadBox(ctx.store).length;
  let sh = null, idea = Math.floor(Math.random() * PROMPTS.length);
  root.append(h(`<div class="post-page">
    ${head('البوستة', 'بوستة زمان · جوابات على مهلها')}
    <section class="post-hall">
      <div class="post-wall">
        ${clock()}
        <p class="post-motto">«الجواب الحلو يستاهل يستنى»</p>
      </div>
      <nav class="post-wins" aria-label="شبابيك البوستة">
        <a class="post-win" href="#/post/write" data-win="write">
          <span class="post-win-plate">شباك ${ar(1)}</span>
          <span class="post-win-arch"><span class="post-win-glass">${ICONS.write}</span></span>
          <span class="post-win-label">اكتب جواب</span>
        </a>
        <a class="post-win" href="#/post/box" data-win="box">
          <span class="post-win-plate">شباك ${ar(2)}</span>
          <span class="post-win-arch"><span class="post-win-glass">${ICONS.box}</span>${n ? `<span class="post-win-count" aria-hidden="true">${ar(n)}</span>` : ''}</span>
          <span class="post-win-label">الجوابات اللي وصلتلك${n ? ` <span class="post-vh">(${ar(n)})</span>` : ''}</span>
        </a>
        <button class="post-win" type="button" data-win="idea">
          <span class="post-win-plate">شباك ${ar(3)}</span>
          <span class="post-win-arch"><span class="post-win-glass">${ICONS.idea}</span></span>
          <span class="post-win-label">مش عارف تكتب إيه؟</span>
        </button>
      </nav>
      <div class="post-bench" aria-hidden="true"><span class="post-bench-plaque">بوستة زمان</span></div>
    </section>
    <div class="post-body">
      <section class="post-notice paper edge">
        <span class="stamp post-notice-stamp">إعلان</span>
        <h2>إزاي الجواب بيوصل؟</h2>
        <ol>
          <li>بتكتب جوابك وتصمّم الطابع بتاعه بإيدك.</li>
          <li>بتختار يوصل إمتى: دلوقتي، بكرة الصبح، ولا بعد أسبوع.</li>
          <li>بيطلعلك لينك، تبعته لحد بتحبه بأي طريقة.</li>
        </ol>
        <p class="post-small">الجواب كله جوه اللينك نفسه. مفيش سيرفر ولا حساب، والجوابات اللي بتوصلك بتتحفظ على الموبايل ده بس.</p>
      </section>
    </div>
  </div>`));

  function openIdeas() {
    const node = h(`<div class="post-idea-sheet">
      <span class="stamp">فكرة للجواب</span>
      <p class="post-idea-slip" aria-live="polite"></p>
      <div class="post-row"><button class="btn" type="button" data-act="next">فكرة تانية</button><button class="btn primary" type="button" data-act="use">اكتب على كده</button></div>
    </div>`);
    const slip = node.querySelector('.post-idea-slip');
    const show = () => { slip.textContent = PROMPTS[idea]; slip.dataset.i = idea; if (!ctx.reduced) run(slip, [{ opacity: 0, transform: 'rotate(-3deg) translateY(6px)' }, { opacity: 1, transform: 'rotate(-1deg)' }], 320, EASE_PAPER); };
    node.addEventListener('click', e => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'next') { idea = (idea + 1) % PROMPTS.length; show(); }
      if (act === 'use') { const i = idea; sh?.close(); ctx.go(`post/write/p/${i}`); }
    });
    sh = ctx.ui.sheet(node, { label: 'أفكار للجواب', onClose: () => { sh = null; } });
    show(); // after the sheet is in the document, so the animation runs on the page's timeline
  }
  const onClick = e => { if (e.target.closest('[data-win="idea"]')) openIdeas(); };
  root.addEventListener('click', onClick);
  return { destroy() { root.removeEventListener('click', onClick); sh?.close(); } };
}

export function boxView(root, env) {
  const { ctx } = env;
  const box = loadBox(ctx.store);
  root.append(h(`<div class="post-page">
    ${head('درج الجوابات', 'اللي وصلك محفوظ هنا', { href: '#/post', text: 'الشباك' })}
    <div class="post-body">
      ${box.length ? `<ul class="post-box" data-post-box>${box.map(L => `<li><a class="post-mini" href="#/post/box/${esc(L.id)}" data-id="${esc(L.id)}">
          <span class="post-env post-env-mini"><span class="post-env-card">${envFront(L)}</span></span>
          <span class="post-mini-cap"><b>من ${esc(L.f || 'حد فاكرك')}</b><small>وصل ${esc(dateText(L.r, { day: 'numeric', month: 'long' }))}</small></span>
        </a></li>`).join('')}</ul>
        <p class="post-small post-center">الجوابات دي على الموبايل ده بس، والدرج بيشيل لحد ${ar(100)} جواب.</p>`
      : `<div class="post-empty paper edge" data-post-empty>
          <h2>الدرج لسه فاضي</h2>
          <p>لما حد يبعتلك لينك جواب وتفتحه، دوس «احتفظ بيه» وهتلاقيه هنا.</p>
          <a class="btn primary" href="#/post/write">اكتب انت الأول</a>
        </div>`}
    </div>
  </div>`));
  return { destroy() {} };
}

export function savedView(root, env, id) {
  const { ctx } = env;
  const L = loadBox(ctx.store).find(x => x.id === id);
  let armed = 0;
  root.append(h(`<div class="post-page">
    ${head('جواب محفوظ', 'من درج الجوابات', { href: '#/post/box', text: 'الدرج' })}
    <div class="post-body">
      ${L ? `<div class="post-read">${letterArticle(L)}
        <p class="post-small post-center">وصلك ${esc(dateText(L.r, { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
        <div class="post-acts">
          <a class="btn primary" href="#/post/write${L.f ? `/to/${esc(encodeURIComponent(L.f))}` : ''}">اكتب رد</a>
          <button class="btn ghost" type="button" data-act="drop">شيله من الدرج</button>
        </div></div>`
      : `<div class="post-empty paper edge"><h2>الجواب ده مش في الدرج</h2><a class="btn primary" href="#/post/box">ارجع للدرج</a></div>`}
    </div>
  </div>`));
  const onClick = e => {
    const b = e.target.closest('[data-act="drop"]');
    if (!b || !L) return;
    if (!armed) { b.textContent = 'متأكد؟ دوس تاني'; armed = setTimeout(() => { armed = 0; b.textContent = 'شيله من الدرج'; }, 3000); return; }
    clearTimeout(armed); armed = 0;
    drop(ctx.store, L.id);
    ctx.ui.toast('الجواب اتشال من الدرج');
    ctx.go('post/box');
  };
  root.addEventListener('click', onClick);
  if (L && !ctx.reduced) run(root.querySelector('.post-letter'), [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], 420);
  return { destroy() { root.removeEventListener('click', onClick); clearTimeout(armed); } };
}
