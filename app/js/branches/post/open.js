// The receiving side: the envelope slides in. Slow mail waits with a countdown; otherwise break the seal,
// the flap opens, the letter slides out and unfolds. A broken link gets a torn envelope, never an error.
import { esc, ar, h, buzz } from '../../core/util.js';
import { decode, now, arrivesAt, letterId } from './letter.js';
import { envelope, sealHalves, letterArticle, run, arrivalText, EASE_PAPER, TORN } from './art.js';
import { head, keep, loadBox } from './bits.js';

const UNITS = ['يوم', 'ساعة', 'دقيقة', 'ثانية'];

export function openView(root, env, payload) {
  const { ctx } = env;
  const reduced = ctx.reduced, T = ms => (ctx.quality === 'flat' ? ms * .6 : ms);
  let alive = true, timer = 0, opening = false, L = null, state = 'loading';
  root.append(h(`<div class="post-page">
    ${head('جواب ليك', 'بوستة زمان', { href: '#/post', text: 'البوستة' })}
    <div class="post-body post-open"><p class="post-send-say hand">الجواب جاي في السكة…</p></div>
  </div>`));
  const body = root.querySelector('.post-open');
  const q = s => body.querySelector(s);

  decode(payload).then(x => { if (!alive) return; L = x; L ? arrive() : torn(); }, () => alive && torn());

  function torn() {
    state = 'torn';
    body.replaceChildren(h(`<div class="post-torn paper" data-post-torn role="alert">
      ${TORN}
      <h2>الجواب اتبهدل في السكة ومش مقروء</h2>
      <p>يمكن اللينك اتقص وهو بيتنسخ، أو حرف فيه اتغيّر. اطلب من اللي بعته يبعتهولك تاني.</p>
      <a class="btn primary" href="#/post">روح للبوستة</a>
    </div>`));
    if (!reduced) run(body.firstElementChild, [{ opacity: 0, transform: 'rotate(-4deg) translateY(16px)' }, { opacity: 1, transform: 'rotate(-1deg)' }], 500, EASE_PAPER);
  }

  function arrive() {
    body.replaceChildren(h(`<div class="post-arrive">
      <div class="post-stage">${envelope(L)}</div>
      <div class="post-info"></div>
      <div class="post-letter-slot"></div>
    </div>`));
    const envEl = q('.post-env');
    run(envEl, reduced ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'translateX(-115%) rotate(-12deg)', opacity: .3 }, { transform: 'translateX(0) rotate(-2deg)', opacity: 1 }], reduced ? 300 : T(850), reduced ? 'linear' : EASE_PAPER);
    arrivesAt(L) > now() ? wait() : ready(false);
  }

  function wait() {
    state = 'wait';
    const envEl = q('.post-env');
    envEl.classList.add('is-waiting');
    q('.post-info').replaceChildren(h(`<div class="post-wait paper" data-post-wait role="status">
      <h2>الجواب لسه في السكة</h2>
      <p>البوستة بتاعتنا على مهلها. الجواب هيوصل <b>${esc(arrivalText(L))}</b>.</p>
      <div class="post-tick" aria-hidden="true">${UNITS.map(u => `<span class="post-tick-c"><b>${ar(0)}</b><small>${u}</small></span>`).join('')}</div>
      <p class="post-small">سيب اللينك معاك وارجعله وقتها. الجواب مش هيطير.</p>
    </div>`));
    const cells = [...body.querySelectorAll('.post-tick-c b')];
    const tick = () => {
      if (!alive) return;
      const ms = arrivesAt(L) - now();
      if (ms <= 0) { clearInterval(timer); timer = 0; envEl.classList.remove('is-waiting'); ready(true); return; }
      const s = Math.floor(ms / 1000), parts = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
      cells.forEach((c, i) => { const v = ar(i ? String(parts[i]).padStart(2, '0') : parts[i]); if (c.textContent !== v) c.textContent = v; });
    };
    tick();
    timer = setInterval(tick, 1000);
  }

  function ready(justNow) {
    state = 'ready';
    const envEl = q('.post-env');
    envEl.setAttribute('role', 'button'); envEl.tabIndex = 0; envEl.setAttribute('aria-label', 'افتح الجواب');
    q('.post-info').replaceChildren(h(`<div class="post-ready">
      <p class="post-hint hand">${justNow ? 'الجواب وصل دلوقتي حالًا!' : 'وصلك جواب!'} دوس عليه عشان تفض الختم.</p>
      <button class="btn primary post-wide" type="button" data-act="open">افتح الجواب</button>
    </div>`));
    if (justNow && !reduced) run(envEl, [{ transform: 'rotate(-2deg)' }, { transform: 'rotate(2deg) translateY(-6px)' }, { transform: 'rotate(-2deg)' }], 600);
  }

  async function openIt() {
    if (opening || state !== 'ready') return;
    opening = true; state = 'opening';
    const stage = q('.post-stage'), info = q('.post-info');
    info.hidden = true;
    if (!reduced) {
      const card = q('.post-env-card'), back = q('.post-env-back'), flap = q('.post-env-flap'), seal = q('.post-env-seal'), letter = q('.post-env-letter');
      const steps = [
        () => run(card, [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(180deg)' }], T(700), 'cubic-bezier(.45,0,.2,1)'),
        async () => {
          seal.insertAdjacentHTML('afterend', sealHalves());
          seal.hidden = true; buzz(15);
          const [a, b] = back.querySelectorAll('.post-seal-half');
          await Promise.all([
            run(a, [{ transform: 'none', opacity: 1 }, { transform: 'translate(-16px,34px) rotate(-38deg)', opacity: 0 }], T(560), 'ease-in'),
            run(b, [{ transform: 'none', opacity: 1 }, { transform: 'translate(14px,40px) rotate(30deg)', opacity: 0 }], T(560), 'ease-in'),
          ]);
        },
        async () => {
          await run(flap, [{ transform: 'perspective(800px) rotateX(0deg)' }, { transform: 'perspective(800px) rotateX(90deg)' }], T(260), 'ease-in');
          flap.classList.add('is-open');
          // the open half as scaleY(-1) rotateX(180-θ): the same picture, but never back-facing
          await run(flap, [{ transform: 'perspective(800px) scaleY(-1) rotateX(90deg)' }, { transform: 'perspective(800px) scaleY(-1) rotateX(0deg)' }], T(260), 'ease-out');
        },
        () => run(letter, [{ transform: 'translateY(0)' }, { transform: 'translateY(-88%)' }], T(650), 'cubic-bezier(.3,0,.2,1)'),
        () => run(stage, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(30px) scale(.94)' }], T(380), 'ease-in'),
      ];
      for (const step of steps) { if (!alive) return; await step(); }
    } else await run(stage, [{ opacity: 1 }, { opacity: 0 }], 250, 'linear');
    if (!alive) return;
    stage.hidden = true;
    showLetter();
  }

  function showLetter() {
    state = 'read';
    const saved = loadBox(ctx.store).some(x => x.id === letterId(L));
    q('.post-letter-slot').replaceChildren(h(`<div class="post-read">
      ${letterArticle(L)}
      <div class="post-acts">
        <button class="btn primary" type="button" data-act="keep"${saved ? ' disabled' : ''}>${saved ? 'محفوظ في الدرج' : 'احتفظ بيه'}</button>
        <a class="btn" href="#/post/write${L.f ? `/to/${esc(encodeURIComponent(L.f))}` : ''}">اكتب رد</a>
        <a class="btn ghost" href="#/post">روح للبوستة</a>
      </div>
      <p class="post-small post-center">لو احتفظت بيه، هيتحفظ على الموبايل ده بس.</p>
    </div>`));
    root.scrollTop = 0;
    const art = q('.post-letter');
    if (reduced) run(art, [{ opacity: 0 }, { opacity: 1 }], 300, 'linear');
    else run(art, [{ opacity: 0, transform: 'perspective(900px) rotateX(-70deg) scaleY(.4)' }, { opacity: 1, transform: 'none' }], T(700), EASE_PAPER);
  }

  const onClick = e => {
    if (e.target.closest('[data-act="open"]')) return openIt();
    const keepBtn = e.target.closest('[data-act="keep"]');
    if (keepBtn && L) {
      if (keep(ctx.store, L)) ctx.ui.toast('اتحفظ في درج الجوابات');
      keepBtn.disabled = true; keepBtn.textContent = 'محفوظ في الدرج';
      return;
    }
    const envEl = e.target.closest('.post-env');
    if (!envEl) return;
    if (state === 'ready') openIt();
    else if (state === 'wait') {
      ctx.ui.toast('لسه موصلش، استنى عليه شوية');
      if (!reduced) run(envEl, [{ transform: 'rotate(-2deg)' }, { transform: 'rotate(-4deg)' }, { transform: 'rotate(0deg)' }, { transform: 'rotate(-2deg)' }], 420);
    }
  };
  const onKey = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('post-env') && state === 'ready') { e.preventDefault(); openIt(); } };
  body.addEventListener('click', onClick);
  body.addEventListener('keydown', onKey);
  return {
    destroy() {
      alive = false; clearInterval(timer);
      body.removeEventListener('click', onClick); body.removeEventListener('keydown', onKey);
    },
  };
}
