// «فزورة اللمّة». Everyone opens the same code and sits on a different chair; each chair sees one shadow of
// today's shape. Together they talk and pick the shape from four drawings (same drawings, same order on every
// phone). Unlimited tries, no penalty. One puzzle per day per code.
import { esc, ar, dayKey } from '../../core/util.js';
import { digits } from './session.js';
import { makePuzzle, drawShape, drawShadow, shadowKey, cellsKey, ISO } from './shape.js';
import { chair } from './art.js';
import { head } from './bits.js';

const SEATS = { 1: 'top', 2: 'front', 3: 'side' };
const VIEW_NAME = { top: 'من فوق', front: 'من قدّام', side: 'من الجنب' };
const VIEW_HINT = {
  top: 'إنت بتبص على الشكل من فوق (الوش الأصفر). ناحية القدّام هي اللي تحت في الورقة.',
  front: 'إنت قاعد قدّام الشكل بالظبط (الوش الأحمر)، والأرض تحت.',
  side: 'إنت قاعد على شمال الشكل (الوش الغامق)، والأرض تحت. القدّام على يمينك.',
};
const LETTERS = ['أ', 'ب', 'ج', 'د'];
const cache = new Map();
function puzzleFor(util, code) {
  const k = `${dayKey()}:${code}`;
  if (!cache.has(k)) { cache.clear(); cache.set(k, makePuzzle(util.seeded(`cafe-fazzoura:${k}`))); }
  return cache.get(k);
}
const solvedToday = (ctx, code) => { const r = ctx.store.get('pz', {}); return r.day === dayKey() && (r.codes || []).includes(code); };
function markSolved(ctx, code) {
  const r = ctx.store.get('pz', {}), day = dayKey();
  const codes = r.day === day ? (r.codes || []) : [];
  if (!codes.includes(code)) codes.push(code);
  ctx.store.set('pz', { day, codes });
}
const goodCode = c => /^\d{4}$/.test(c);

/** A small cube with one face lit: which side this chair looks from. */
function viewIcon(view) {
  return `<span class="cafe-vicon" data-view="${view}">${drawShape([[1, 1, 1]], { floor: false })}</span>`;
}

// ---------- #/cafe/puzzle ----------
export function puzzleIntro(host, { ctx }) {
  host.innerHTML = `${head()}
    <section class="cafe-panel paper edge">
      <h2 class="cafe-title">فزورة اللمّة</h2>
      <div class="cafe-pz-hero">${drawShape([[0, 0, 0], [1, 0, 0], [1, 1, 0], [1, 0, 1], [2, 0, 1]])}</div>
      <ol class="cafe-steps">
        <li><b>١</b><span>واحد يفتح فزورة ويقول الكود. كل واحد يقعد على كرسي.</span></li>
        <li><b>٢</b><span>كل كرسي شايف ضِل الشكل من ناحية بس: من فوق، أو من قدّام، أو من الجنب.</span></li>
        <li><b>٣</b><span>اتكلموا، واختاروا الشكل الصح من الأربعة. محدش هيعرفه لوحده.</span></li>
      </ol>
      <button type="button" class="btn primary cafe-big" data-act="new">افتح فزورة</button>
    </section>
    <form class="cafe-join paper">
      <label class="cafe-label" for="cafe-pz-code">معاك كود فزورة؟</label>
      <div class="cafe-join-row">
        <input id="cafe-pz-code" class="cafe-codein" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="مثلاً ٤٨٢٧" aria-label="كود الفزورة (٤ أرقام)">
        <button class="btn dark" type="submit">ادخل</button>
      </div>
    </form>`;
  host.querySelector('[data-act="new"]').addEventListener('click', () => ctx.go(`cafe/puzzle/${1000 + Math.floor(Math.random() * 9000)}`));
  const input = host.querySelector('.cafe-codein');
  input.addEventListener('input', () => { input.value = ar(digits(input.value).slice(0, 4)); });
  host.querySelector('form').addEventListener('submit', e => {
    e.preventDefault();
    const c = digits(input.value);
    if (!goodCode(c)) { ctx.ui.toast('الكود أربع أرقام'); input.focus(); return; }
    ctx.go(`cafe/puzzle/${c}`);
  });
  return { destroy() {} };
}

// ---------- #/cafe/puzzle/<code> ----------
export function puzzleSeats(host, { ctx }, code) {
  code = digits(code);
  if (!goodCode(code)) { ctx.go('cafe/puzzle'); return { destroy() {} }; }
  host.innerHTML = `${head({ back: '#/cafe/puzzle', backText: 'ارجع' })}
    <section class="cafe-codecard paper edge">
      <span class="cafe-small">كود الفزورة</span><b class="cafe-code">${ar(code)}</b>
      <span class="cafe-small">كل واحد يفتح نفس الكود، ويقعد على كرسي غير التاني.</span>
    </section>
    <h2 class="cafe-say">اختار كرسيك</h2>
    <div class="cafe-seats">${[1, 2, 3].map(n => `<a class="cafe-seat" href="#/cafe/puzzle/${code}/${n}" data-seat="${n}">
        ${chair(n)}<b>كرسي ${ar(n)}</b><small>${esc(VIEW_NAME[SEATS[n]])}</small></a>`).join('')}</div>
    <p class="cafe-mode hand">لو إنتوا اتنين بس، حد فيكم يبص من كرسيين.</p>`;
  return { destroy() {} };
}

// ---------- #/cafe/puzzle/<code>/<seat> ----------
export function puzzleSeat(host, { ctx }, code, seat) {
  code = digits(code);
  if (!goodCode(code)) { ctx.go('cafe/puzzle'); return { destroy() {} }; }
  if (!SEATS[seat]) { ctx.go(`cafe/puzzle/${code}`); return { destroy() {} }; }
  const view = SEATS[seat], P = puzzleFor(ctx.util, code);
  let raf = 0, alive = true;
  host.innerHTML = `${head({ back: `#/cafe/puzzle/${code}`, backText: 'غيّر الكرسي' })}
    <div class="cafe-pz" data-seat="${seat}">
      <p class="cafe-pz-bar"><span>الكود <b>${ar(code)}</b></span><span>كرسي <b>${ar(seat)}</b></span></p>
      <section class="cafe-shadowcard paper" data-view="${view}" data-shadow="${shadowKey(P.cells, view)}">
        <div class="cafe-shadow-head">${viewIcon(view)}<h2>الضِل ${esc(VIEW_NAME[view])}</h2></div>
        <div class="cafe-shadow-grid">${drawShadow(P.shadows[view], view)}</div>
        <p class="cafe-shadow-hint">${esc(VIEW_HINT[view])}</p>
      </section>
      <p class="cafe-say cafe-say-sm">قول لصحابك إنت شايف إيه، من غير ما توريهم الشاشة.</p>
      <div class="cafe-legend" aria-hidden="true"><span data-view="top">فوق</span><span data-view="front">قدّام</span><span data-view="side">جنب</span></div>
      <div class="cafe-pick"></div>
    </div>`;
  const pick = host.querySelector('.cafe-pick');

  function options() {
    pick.innerHTML = `<div class="cafe-options" role="group" aria-label="اختاروا الشكل الصح">${P.options.map((o, i) => `
      <button type="button" class="cafe-opt paper" data-opt="${i}" data-cells="${cellsKey(o.cells)}" aria-label="الشكل ${LETTERS[i]}">
        <i class="cafe-opt-n">${LETTERS[i]}</i>${drawShape(o.cells)}</button>`).join('')}</div>`;
    pick.querySelector('.cafe-options').addEventListener('click', e => {
      const b = e.target.closest('[data-opt]'); if (!b) return;
      const o = P.options[+b.dataset.opt];
      if (o.ok) { solved(true); return; }
      b.classList.remove('is-wrong'); void b.offsetWidth; b.classList.add('is-wrong');
      if (!b.querySelector('.cafe-no')) b.insertAdjacentHTML('beforeend', '<span class="stamp cafe-no">لأ</span>');
      ctx.util.buzz(40);
      ctx.ui.toast('لأ، فكّروا تاني');
    });
  }
  function solved(now) {
    const first = !solvedToday(ctx, code);
    markSolved(ctx, code);
    if (first) ctx.memories.remember({ place: 'cafe', title: 'فزورة اللمّة', text: `حلّيناها سوا بالكود ${ar(code)}`, tint: 'var(--place-cafe)' });
    pick.innerHTML = `<section class="cafe-solved paper edge" role="status">
        <div class="cafe-reveal">${drawShape(P.cells, { label: 'الشكل الصح', frame: 'spin' })}</div>
        <span class="cafe-bigstamp is-win">صح! الشاي عليّا</span>
        <p class="hand cafe-p">${now ? 'حلّيتوها سوا.' : 'حلّيتوها النهارده.'} بكرة فزورة جديدة.</p>
        <a class="btn" href="#/cafe">ارجع للترابيزة</a>
      </section>`;
    if (now) { ctx.util.buzz([60, 60, 120]); spin(); }
  }
  // the reveal: the shape turns once around and settles in the isometric view
  function spin() {
    if (ctx.reduced) return;
    const box = pick.querySelector('.cafe-reveal'), t0 = performance.now(), D = 2600;
    const step = t => {
      if (!alive || !box.isConnected) return;
      const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3);
      box.innerHTML = drawShape(P.cells, { yaw: ISO.yaw - (1 - e) * Math.PI * 2, label: 'الشكل الصح', frame: 'spin' });
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  if (solvedToday(ctx, code)) solved(false); else options();
  return { destroy() { alive = false; cancelAnimationFrame(raf); } };
}
