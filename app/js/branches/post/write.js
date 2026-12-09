// Writing a letter: the lined paper, the stamp designer, when it arrives, then fold, seal, stamp and the link.
import { esc, ar, h, sleep, buzz } from '../../core/util.js';
import { LIM, MOTIFS, MOTIF_NAMES, COLOURS, COLOUR_VARS, COLOUR_NAMES, VALUES, VALUE_TEXT, WHEN, make, encode, cleanName } from './letter.js';
import { motif, stamp, envelope, run, arrivalText } from './art.js';
import { head, PROMPTS } from './bits.js';

const WHEN_TEXT = { now: ['يوصل دلوقتي', 'أول ما يفتح اللينك'], morning: ['بكرة الصبح', 'الساعة ٨ الصبح'], week: ['بعد أسبوع', 'البوستة على مهلها'] };
const PRIVACY = 'اللي هيتبعت هو الجواب ده بس، ومفيش أي حاجة تانية عنك';

const radios = (key, ids, cur, label, inner, extra = () => '') => `<div class="post-radios post-${key}s" role="radiogroup" aria-label="${label}">${ids.map(id =>
  `<button type="button" role="radio" class="post-opt" data-k="${key}" data-v="${id}" aria-checked="${id === cur}" ${extra(id)}>${inner(id)}</button>`).join('')}</div>`;

export function writeView(root, env, a, b) {
  const { ctx } = env;
  const light = ctx.quality === 'flat';
  const T = ms => (light ? ms * .6 : ms);
  let alive = true, saveT = 0, sending = false;
  const d = ctx.store.get('draft', {}) || {};
  const st = {
    m: MOTIFS.includes(d.m) ? d.m : 'palm', c: COLOURS.includes(d.c) ? d.c : 'brick',
    p: VALUES.includes(d.p) ? d.p : 'm', when: WHEN.includes(d.when) ? d.when : 'now',
  };
  let idea = -1;
  if (a === 'p') { const i = Number(b); if (Number.isInteger(i) && i >= 0 && i < PROMPTS.length) idea = i; }

  root.append(h(`<div class="post-page">
    ${head('اكتب جواب', 'بوستة زمان', { href: '#/post', text: 'الشباك' })}
    <div class="post-body">
      <form class="post-form" novalidate>
        <article class="post-paper">
          <label class="post-field"><span>إلى</span><input id="post-to" name="to" maxlength="${LIM.name}" autocomplete="off" placeholder="اسمه (لو حابب)"></label>
          ${idea >= 0 ? `<p class="post-idea"><span class="stamp">فكرة</span> ${esc(PROMPTS[idea])}</p>` : ''}
          <textarea id="post-body" name="body" maxlength="${LIM.body}" rows="9" aria-label="الجواب" placeholder="اكتب اللي في قلبك، على مهلك…"></textarea>
          <div class="post-count" aria-live="off"><span data-post-count>${ar(0)}</span> / ${ar(LIM.body)}</div>
          <label class="post-field"><span>من</span><input id="post-from" name="from" maxlength="${LIM.name}" autocomplete="off" placeholder="اسمك (لو حابب)"></label>
        </article>

        <section class="post-card paper">
          <h2>صمّم الطابع</h2>
          <div class="post-design">
            <div class="post-preview" data-post-preview>${stamp(st)}</div>
            <p class="post-small">الطابع ده هيتلزق على الظرف، واللي هيستلم الجواب هيشوفه ومعاه ختم البوستة.</p>
          </div>
          <h3>الرسمة</h3>
          ${radios('m', MOTIFS, st.m, 'رسمة الطابع', id => motif(id, 'post-opt-art'), id => `aria-label="${MOTIF_NAMES[id]}"`)}
          <h3>اللون</h3>
          ${radios('c', COLOURS, st.c, 'لون الطابع', () => '<span class="post-swatch"></span>', id => `aria-label="${COLOUR_NAMES[id]}" style="--sc:${COLOUR_VARS[id]}"`)}
          <h3>الفئة</h3>
          ${radios('p', VALUES, st.p, 'فئة الطابع', id => esc(VALUE_TEXT[id]))}
        </section>

        <section class="post-card paper">
          <h2>يوصل إمتى؟</h2>
          ${radios('when', WHEN, st.when, 'يوصل إمتى', id => `<b>${WHEN_TEXT[id][0]}</b><small>${WHEN_TEXT[id][1]}</small>`)}
        </section>

        <p class="post-privacy">${PRIVACY}</p>
        <button class="btn primary post-wide post-send-btn" type="submit" data-act="send">ابعت</button>
      </form>
    </div>
  </div>`));

  const form = root.querySelector('.post-form');
  const toEl = form.querySelector('#post-to'), bodyEl = form.querySelector('#post-body'), fromEl = form.querySelector('#post-from');
  const countEl = form.querySelector('[data-post-count]'), preview = form.querySelector('[data-post-preview]');
  toEl.value = cleanName(a === 'to' ? b : d.t) || cleanName(d.t);
  bodyEl.value = typeof d.b === 'string' ? d.b.slice(0, LIM.body) : '';
  fromEl.value = cleanName(d.f);

  const count = () => { const n = bodyEl.value.length; countEl.textContent = ar(n); countEl.parentNode.classList.toggle('is-near', n > LIM.body - 50); };
  const saveDraft = () => { clearTimeout(saveT); saveT = setTimeout(() => ctx.store.set('draft', { t: toEl.value, b: bodyEl.value, f: fromEl.value, ...st }), 400); };
  count();

  const onInput = () => { count(); saveDraft(); };
  const onClick = e => {
    const opt = e.target.closest('.post-opt');
    if (!opt || sending) return;
    const { k, v } = opt.dataset;
    st[k] = v;
    opt.parentNode.querySelectorAll('.post-opt').forEach(o => o.setAttribute('aria-checked', String(o === opt)));
    if (k !== 'when') {
      preview.innerHTML = stamp(st);
      if (!ctx.reduced) run(preview.firstElementChild, [{ transform: 'scale(.9) rotate(-4deg)' }, { transform: 'none' }], 260, 'cubic-bezier(.3,1.25,.5,1)');
    }
    saveDraft();
  };
  // arrow keys move inside a radio group
  const onKey = e => {
    const opt = e.target.closest?.('.post-opt');
    if (!opt || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    const all = [...opt.parentNode.children], i = all.indexOf(opt);
    const step = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? 1 : -1; // RTL: left is next
    const next = all[(i + step + all.length) % all.length];
    e.preventDefault(); next.focus(); next.click();
  };
  const onSubmit = async e => {
    e.preventDefault();
    if (sending) return;
    const L = make({ t: toEl.value, b: bodyEl.value, f: fromEl.value, ...st });
    if (!L) { ctx.ui.toast('اكتب الجواب الأول، ولو سطر واحد'); bodyEl.focus(); return; }
    sending = true;
    let payload;
    try { payload = await encode(L); } catch { sending = false; ctx.ui.toast('حصلت لخبطة صغيرة، جرّب تاني'); return; }
    if (!alive) return;
    clearTimeout(saveT);
    ctx.store.del('draft');
    await sendStage(L, `${location.origin}${location.pathname}#/post/open/${payload}`);
  };
  form.addEventListener('input', onInput);
  form.addEventListener('click', onClick);
  form.addEventListener('keydown', onKey);
  form.addEventListener('submit', onSubmit);

  async function sendStage(L, link) {
    const body = root.querySelector('.post-body');
    const reduced = ctx.reduced;
    const text = `${L.t ? `<p>إلى ${esc(L.t)}،</p>` : ''}<p class="post-fold-body">${esc(L.b)}</p>`;
    const fold = `<div class="post-fold" aria-hidden="true">${[0, 1, 2].map(i =>
      `<div class="post-fold-p" data-i="${i}"><div class="post-fold-front"><div class="post-fold-text" style="top:${-100 * i}%">${text}</div></div><div class="post-fold-back"></div></div>`).join('')}</div>`;
    body.replaceChildren(h(`<div class="post-send" data-post-send>
      <p class="post-send-say hand" role="status">${reduced ? 'الجواب اتقفل واتختم' : 'بنطبّق الجواب…'}</p>
      ${reduced ? '' : fold}
      <div class="post-stage">${envelope(L, { side: reduced ? 'front' : 'back', open: !reduced, mark: reduced })}</div>
      <div class="post-share-slot"></div>
    </div>`));
    root.scrollTop = 0;
    const q = s => body.querySelector(s);
    const envEl = q('.post-env');
    if (reduced) await run(envEl, [{ opacity: 0 }, { opacity: 1 }], 300, 'linear');
    else {
      await seal(q, T);
      if (!alive) return;
      // the folded paper is gone: let the envelope rise into its place (FLIP)
      const stage = q('.post-stage'), y0 = stage.getBoundingClientRect().top;
      q('.post-fold')?.remove();
      run(stage, [{ transform: `translateY(${(y0 - stage.getBoundingClientRect().top).toFixed(1)}px)` }, { transform: 'none' }], T(450));
    }
    if (alive) showShare(L, link, q('.post-share-slot'));
  }

  async function seal(q, T) {
    const foldEl = q('.post-fold'), folds = foldEl.querySelectorAll('.post-fold-p');
    const card = q('.post-env-card'), flap = q('.post-env-flap'), sealEl = q('.post-env-seal'), letter = q('.post-env-letter'), mark = q('.post-env-mark'), say = q('.post-send-say');
    const steps = [
      () => sleep(T(300)),
      () => run(folds[2], [{ transform: 'translateZ(1px) rotateX(0deg)' }, { transform: 'translateZ(1px) rotateX(180deg)' }], T(620), 'cubic-bezier(.5,0,.3,1)'),
      () => run(folds[0], [{ transform: 'translateZ(2px) rotateX(0deg)' }, { transform: 'translateZ(2px) rotateX(-180deg)' }], T(620), 'cubic-bezier(.5,0,.3,1)'),
      () => {
        say.textContent = 'بنحطه في الظرف…';
        const fr = folds[1].getBoundingClientRect(), lr = letter.getBoundingClientRect();
        const s = lr.width / Math.max(1, fr.width), dx = lr.left + lr.width / 2 - (fr.left + fr.width / 2), dy = lr.top - fr.top;
        return run(foldEl, [{ transform: 'none' }, { transform: `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) scale(${s.toFixed(3)})` }], T(700), 'cubic-bezier(.4,0,.2,1)');
      },
      async () => { letter.style.opacity = 1; await run(foldEl, [{ opacity: 1 }, { opacity: 0 }], T(140), 'linear'); foldEl.style.visibility = 'hidden'; },
      () => run(letter, [{ transform: 'translateY(-12%)' }, { transform: 'translateY(0)' }], T(360), 'ease-in'),
      async () => {
        say.textContent = 'بنقفل الظرف…';
        await run(flap, [{ transform: 'perspective(800px) scaleY(-1) rotateX(0deg)' }, { transform: 'perspective(800px) scaleY(-1) rotateX(90deg)' }], T(260), 'ease-in');
        flap.classList.remove('is-open');
        await run(flap, [{ transform: 'perspective(800px) rotateX(90deg)' }, { transform: 'perspective(800px) rotateX(0deg)' }], T(260), 'ease-out');
      },
      async () => {
        sealEl.hidden = false;
        await run(sealEl, [{ opacity: 0, transform: 'scale(1.9) rotate(-25deg)' }, { opacity: 1, transform: 'scale(1) rotate(0deg)' }], T(360), 'cubic-bezier(.55,0,.8,.2)');
        buzz(18);
        await run(sealEl, [{ transform: 'scale(1)' }, { transform: 'scale(1.07)' }, { transform: 'scale(1)' }], T(180));
      },
      () => sleep(T(250)),
      () => { say.textContent = 'الطابع اتلزق…'; return run(card, [{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(360deg)' }], T(800), 'cubic-bezier(.45,0,.2,1)'); },
      async () => {
        mark.hidden = false;
        await run(mark, [{ opacity: 0, transform: 'scale(1.5) rotate(-26deg)' }, { opacity: 1, transform: 'scale(1) rotate(-12deg)' }], T(280), 'cubic-bezier(.55,0,.8,.2)');
        buzz(12);
        say.textContent = 'والبوستة ختمت عليه. الجواب جاهز!';
      },
    ];
    letter.style.opacity = 0;
    sealEl.hidden = true;
    for (const step of steps) { if (!alive) return; await step(); }
  }

  function showShare(L, link, slot) {
    const whenLine = L.a > L.s ? `هيتفتح ${arrivalText(L)}، ولحد ساعتها هيفضل مقفول في السكة.` : 'هيتفتح أول ما اللي بتحبه يدوس على اللينك.';
    const panel = h(`<section class="post-share paper edge" data-post-link="${esc(link)}">
      <h2>الجواب جاهز يتبعت</h2>
      <p class="post-privacy" data-post-privacy>${PRIVACY}</p>
      <p class="post-share-when">${esc(whenLine)}</p>
      <button class="btn primary post-wide" type="button" data-act="share">${navigator.share ? 'ابعت اللينك' : 'انسخ اللينك'}</button>
      <label class="post-linkbox" hidden><span>اللينك أهو، علّمه وانسخه:</span><textarea readonly rows="4" dir="ltr" spellcheck="false">${esc(link)}</textarea></label>
      <div class="post-row"><button class="btn" type="button" data-act="again">اكتب جواب تاني</button><a class="btn ghost" href="#/post">ارجع للشباك</a></div>
    </section>`);
    slot.replaceChildren(panel);
    const box = panel.querySelector('.post-linkbox'), field = box.querySelector('textarea');
    const showField = () => { box.hidden = false; field.focus(); field.select(); };
    panel.addEventListener('click', async e => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'again') { location.hash === '#/post/write' ? env.render(['write']) : ctx.go('post/write'); return; }
      if (act !== 'share') return;
      if (navigator.share) {
        try { await navigator.share({ title: 'جواب من بوستة زمان', text: 'وصلك جواب، افتحه على مهلك:', url: link }); return; }
        catch (err) { if (err?.name === 'AbortError') return; }
      }
      try {
        await Promise.race([navigator.clipboard.writeText(link), sleep(1500).then(() => { throw new Error('slow'); })]);
        ctx.ui.toast('اللينك اتنسخ، ابعته لحد بتحبه');
      } catch { showField(); }
    });
    if (!ctx.reduced) run(panel, [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], T(420));
  }

  return {
    destroy() {
      alive = false;
      if (saveT && !sending) { clearTimeout(saveT); ctx.store.set('draft', { t: toEl.value, b: bodyEl.value, f: fromEl.value, ...st }); }
      form.removeEventListener('input', onInput); form.removeEventListener('click', onClick);
      form.removeEventListener('keydown', onKey); form.removeEventListener('submit', onSubmit);
    },
  };
}
