// صندوق الدنيا: the old street peep-show box. A painted wooden box with a round brass window and a crank.
// Turning the crank (a circular drag, or the button) closes the little curtain and shows the next painted
// plate: one short piece of the story over a sky that moves from morning to night. The last plate is the moral.
// Three stories a day, the same for everyone; tomorrow brings others.
import { esc, ar, clamp, seeded, shuffle, buzz } from '../../core/util.js';
import { motif, MOTIFS } from './covers.js';
import { todaysStories } from './data.js';

const SKIES = [
  { sky1: 'sky', sky2: 'paper', sun: 'mustard', far: 'teal', near: 'teal-d', lt: 'paper', water: 'teal', acc: 'brick' },
  { sky1: 'sky', sky2: 'paper-2', sun: 'lamp', far: 'olive', near: 'ink-2', lt: 'paper', water: 'teal', acc: 'brick' },
  { sky1: 'mustard', sky2: 'paper-2', sun: 'lamp', far: 'brick', near: 'brick-d', lt: 'paper', water: 'teal-d', acc: 'lamp' },
  { sky1: 'dusk', sky2: 'rose', sun: 'lamp', far: 'dusk', near: 'night', lt: 'paper', water: 'night-2', acc: 'lamp' },
  { sky1: 'night', sky2: 'dusk', sun: 'paper', far: 'night-2', near: 'ink', lt: 'paper', water: 'night-2', acc: 'lamp' },
];
const TURN = Math.PI * 1.6; // how far the crank turns for one plate

/** Split text into plates of at most ~max characters, preferring sentence ends. */
function chunk(text, max = 150) {
  const words = String(text).split(/\s+/).filter(Boolean), out = [];
  let cur = [];
  const len = () => cur.join(' ').length;
  for (const w of words) {
    if (cur.length && len() + 1 + w.length > max) { out.push(cur.join(' ')); cur = []; }
    cur.push(w);
    if (len() > max * 0.55 && /[.!؟?؛:»"]$/.test(w)) { out.push(cur.join(' ')); cur = []; }
  }
  if (cur.length) {
    const t = cur.join(' ');
    if (out.length && t.length < 45 && out[out.length - 1].length + t.length < max * 1.25) out[out.length - 1] += ` ${t}`;
    else out.push(t);
  }
  return out;
}

/** The plates of one story: a title plate, the story, the solution if it is a riddle, and the moral. */
function plates(story) {
  const out = [{ kind: 'title' }];
  const blocks = [];
  for (const [type, raw] of story.b || []) {
    const text = String(raw || '').trim();
    if (!text) continue;
    const prev = blocks[blocks.length - 1];
    if (type === 'p' && prev?.type === 'p' && !/[.!؟?؛:»"]$/.test(prev.text)) prev.text += ` ${text}`;
    else if (type === 'v' && prev?.type === 'v' && prev.lines.length < 2) prev.lines.push(text);
    else blocks.push(type === 'v' ? { type, lines: [text] } : { type, text });
  }
  for (const b of blocks) {
    if (b.type === 'v') out.push({ kind: 'verse', lines: b.lines });
    else if (b.type === 's') { out.push({ kind: 'think' }); chunk(b.text, 140).forEach(t => out.push({ kind: 'solution', text: t })); }
    else chunk(b.text, 130).forEach(t => out.push({ kind: b.type === 'li' ? 'item' : 'text', text: t }));
  }
  out.push({ kind: 'take' });
  return out;
}

export async function render(api, storyId) {
  const { ctx, root, sc } = api;
  let today;
  try { today = await todaysStories(ctx); } catch {
    if (!sc.dead) root.innerHTML = `<div class="books-boxview" data-books-view="box"><div class="books-oops paper"><span class="stamp">عطل</span><p class="hand">صاحب الصندوق مش هنا دلوقتي. جرّب تاني لما النت يرجع.</p><a class="btn primary" href="#/books">ارجع للسور</a></div></div>`;
    return null;
  }
  if (sc.dead) return null;
  const { day, list } = today;
  const story = storyId ? today.find(storyId) : null;
  const watchedKey = `box:${day}`;
  const watched = () => ctx.store.get(watchedKey, []);
  const reels = () => list.map((s, i) => `<a class="books-reel${story?.id === s.id ? ' is-on' : ''}" href="#/books/box/${esc(s.id)}" data-story="${esc(s.id)}">
      <span class="books-reel-n">${ar(i + 1)}</span><span class="books-reel-t"><small>${esc(s.cat || 'حكاية')}</small><b>${esc(s.t)}</b></span>
      ${watched().includes(s.id) ? '<i class="stamp">اتفرّجت</i>' : ''}</a>`).join('');

  root.innerHTML = `<div class="books-boxview" data-books-view="box" tabindex="-1">
    <header class="books-bhead"><h1>صندوق الدنيا</h1><a class="btn dark back" href="#/books">ارجع للسور ←</a></header>
    <div class="books-box">
      <div class="books-crown"><span>اتفرّج يا سلام!</span></div>
      <div class="books-front">
        <div class="books-win${story ? '' : ' shut'}" data-scene="0"${story ? ` data-story="${esc(story.id)}"` : ''}>
          <div class="books-hole">
            <div class="books-scene" aria-live="polite"></div>
            <div class="books-curtain" aria-hidden="true"><i></i><i></i></div>
            <div class="books-glass" aria-hidden="true"></div>
          </div>
          ${ring()}
        </div>
        <div class="books-ctrl">
          <div class="books-ctrl-l">
            <button class="btn primary" type="button" data-books-turn>${story ? 'لفّ الذراع' : 'ابدأ الفرجة'}</button>
            <p class="books-count hand" aria-live="polite"></p>
          </div>
          <div class="books-crank" data-books-crank role="button" tabindex="0" aria-label="الذراع: لفّه زي عقارب الساعة عشان المشهد اللي بعده">${crank()}</div>
        </div>
      </div>
      <div class="books-legs" aria-hidden="true"><i></i><i></i></div>
    </div>
    <section class="books-reels" aria-label="حكايات النهارده">
      <h2 class="hand">حكايات النهارده</h2>
      <div class="books-reel-list">${reels()}</div>
      <p class="books-tomorrow hand">بكرة فيه حكايات تانية.</p>
    </section>
  </div>`;

  const view = root.firstElementChild;
  const win = view.querySelector('.books-win'), scene = view.querySelector('.books-scene');
  const countEl = view.querySelector('.books-count'), turnBtn = view.querySelector('[data-books-turn]');
  const crankEl = view.querySelector('[data-books-crank]'), arm = crankEl.querySelector('.books-arm');
  const reduced = ctx.reduced;

  // ---- no story chosen: the curtain is down, a sign invites you ----
  const nextStory = () => list.find(s => !watched().includes(s.id) && s.id !== story?.id);
  if (!story) {
    const all = list.every(s => watched().includes(s.id));
    scene.innerHTML = `<div class="books-card books-card-title"><small>${all ? 'خلصت حكايات النهارده' : 'الصندوق جاهز'}</small><b>${all ? 'بكرة فيه حكايات تانية' : 'اختار حكاية من تحت'}</b><span class="hand">${all ? 'تعالى بكرة، الحكايات بتتغيّر كل يوم.' : 'أو لفّ الذراع، ونبدأ بأول واحدة.'}</span></div>`;
    win.classList.add('is-idle');
    const start = () => { const s = nextStory() || list[0]; if (s) ctx.go(`books/box/${s.id}`); };
    sc.on(turnBtn, 'click', start);
    hookCrank(sc, crankEl, arm, reduced, { next: start, prev() {} });
    return { el: view };
  }

  // ---- the show ----
  const ps = plates(story);
  const motifs = shuffle(MOTIFS, seeded(`box-m:${story.id}`));
  let idx = 0, busy = false, uid = 0;
  const draw = () => {
    const p = ps[idx];
    const n = ps.length;
    const sky = SKIES[Math.round((idx / Math.max(1, n - 1)) * (SKIES.length - 1))];
    const m = motifs[idx % motifs.length];
    const art = `<svg viewBox="0 0 300 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${motif(m, 300, 300, sky, seeded(`box:${story.id}:${idx}`), `bx${++uid}`)}</svg>`;
    let card = '';
    if (p.kind === 'title') card = `<div class="books-card books-card-title"><small>${esc(story.cat || 'حكاية')}</small><b>${esc(story.t)}</b><span class="hand">لفّ الذراع، والحكاية تبدأ</span></div>`;
    else if (p.kind === 'take') card = `<div class="books-card books-card-take"><small>الحكمة</small><p>${esc(story.take || '')}</p></div>`;
    else if (p.kind === 'think') card = `<div class="books-card books-card-title"><small>فزورة</small><b>فكّر الأول…</b><span class="hand">عرفت الحل؟ لفّ الذراع وشوف</span></div>`;
    else if (p.kind === 'verse') card = `<div class="books-card books-card-verse">${p.lines.map(l => `<p>${esc(l)}</p>`).join('')}</div>`;
    else card = `<div class="books-card${p.text.length > 105 ? ' is-long' : ''}">${p.kind === 'solution' ? '<small>الحل</small>' : ''}<p${p.kind === 'item' ? ' class="books-card-li"' : ''}>${esc(p.text)}</p></div>`;
    scene.innerHTML = art + card;
    win.dataset.scene = String(idx);
    countEl.textContent = idx === n - 1 ? (story.src ? `المصدر: ${story.src}` : '') : `المشهد ${ar(idx + 1)} من ${ar(n)}`;
    turnBtn.textContent = idx === n - 1 ? (nextStory() ? 'الحكاية اللي بعدها' : 'خلصت حكايات النهارده') : 'لفّ الذراع';
    if (idx === n - 1 && !watched().includes(story.id)) {
      ctx.store.set(watchedKey, [...watched(), story.id]);
      view.querySelector('.books-reel-list').innerHTML = reels();
    }
  };
  const goTo = async i => {
    i = clamp(i, 0, ps.length - 1);
    if (busy || i === idx) return;
    busy = true;
    buzz(10);
    if (!reduced) { win.classList.add('shut'); await sc.wait(340); if (sc.dead) return; }
    idx = i; draw();
    if (!reduced) { await sc.wait(80); if (sc.dead) return; win.classList.remove('shut'); await sc.wait(340); if (sc.dead) return; }
    busy = false;
  };
  const forward = () => {
    if (idx < ps.length - 1) { goTo(idx + 1); return; }
    const s = nextStory();
    ctx.go(s ? `books/box/${s.id}` : 'books/box');
  };
  draw();
  sc.on(turnBtn, 'click', () => { spin(sc, arm, reduced); forward(); });
  hookCrank(sc, crankEl, arm, reduced, { next: forward, prev: () => goTo(idx - 1) });
  return { el: view };
}

// ---- the crank: drag around the axle; a full-ish turn is one plate. Keyboard and tap also work. ----
let armAngle = 0;
const setArm = (arm, a) => { armAngle = a; arm.setAttribute('transform', `rotate(${((a * 180) / Math.PI).toFixed(1)} 60 60)`); };
function spin(sc, arm, reduced) {
  if (reduced) return;
  const from = armAngle, to = from + Math.PI * 2, t0 = performance.now();
  const step = now => { const k = Math.min(1, (now - t0) / 520), e = 1 - (1 - k) ** 3; setArm(arm, from + (to - from) * e); if (k < 1) sc.frame(step); };
  sc.frame(step);
}
function hookCrank(sc, el, arm, reduced, { next, prev }) {
  setArm(arm, armAngle);
  let drag = null;
  const angle = e => { const r = el.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)); };
  sc.on(el, 'pointerdown', e => {
    drag = { last: angle(e), acc: 0, moved: 0, t: performance.now(), id: e.pointerId };
    try { el.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
    el.classList.add('is-grab');
    e.preventDefault();
  });
  sc.on(el, 'pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const a = angle(e);
    let d = a - drag.last;
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    drag.last = a; drag.acc += d; drag.moved += Math.abs(d);
    setArm(arm, armAngle + d);
    if (drag.acc >= TURN) { drag.acc -= TURN; next(); }
    else if (drag.acc <= -TURN) { drag.acc += TURN; prev(); }
  });
  const end = e => {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    const tap = drag.moved < 0.35 && performance.now() - drag.t < 450;
    drag = null; el.classList.remove('is-grab');
    if (tap && e?.type === 'pointerup') { spin(sc, arm, reduced); next(); }
  };
  sc.on(el, 'pointerup', end);
  sc.on(el, 'pointercancel', end);
  sc.on(el, 'keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); spin(sc, arm, reduced); next(); } });
}

const ring = () => `<svg class="books-ring" viewBox="0 0 300 300" aria-hidden="true" focusable="false">
  <defs><linearGradient id="books-brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--lamp)"/><stop offset=".35" style="stop-color:var(--mustard)"/><stop offset=".7" style="stop-color:var(--mustard-d)"/><stop offset="1" style="stop-color:var(--lamp)"/></linearGradient></defs>
  <circle cx="150" cy="150" r="140" style="fill:none;stroke:url(#books-brass);stroke-width:18"/>
  <circle cx="150" cy="150" r="131" style="fill:none;stroke:var(--ink);stroke-width:2;opacity:.55"/>
  <circle cx="150" cy="150" r="149" style="fill:none;stroke:var(--ink);stroke-width:1.5;opacity:.45"/>
  ${Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return `<circle cx="${(150 + Math.cos(a) * 140).toFixed(1)}" cy="${(150 + Math.sin(a) * 140).toFixed(1)}" r="2.6" style="fill:var(--ink);opacity:.5"/><circle cx="${(149.4 + Math.cos(a) * 140).toFixed(1)}" cy="${(149.4 + Math.sin(a) * 140).toFixed(1)}" r="1.2" style="fill:var(--paper);opacity:.7"/>`; }).join('')}
</svg>`;

const crank = () => `<svg viewBox="0 0 120 120" width="112" height="112" aria-hidden="true" focusable="false">
  <circle cx="60" cy="60" r="54" style="fill:var(--ink);opacity:.18"/>
  <circle cx="60" cy="60" r="50" style="fill:none;stroke:var(--paper);stroke-width:1.5;stroke-dasharray:3 7;opacity:.45"/>
  <path d="M60 16a44 44 0 0 1 40 26" style="fill:none;stroke:var(--lamp);stroke-width:2.4;stroke-linecap:round;opacity:.8"/><path d="M100 42l-1-9-7 5z" style="fill:var(--lamp);opacity:.8"/>
  <circle cx="60" cy="60" r="20" style="fill:var(--mustard-d)"/><circle cx="60" cy="60" r="20" style="fill:none;stroke:var(--lamp);stroke-width:2"/>
  <g class="books-arm">
    <rect x="54" y="20" width="12" height="44" rx="6" style="fill:var(--ink-2)"/><rect x="56" y="22" width="3" height="38" rx="1.5" style="fill:var(--paper);opacity:.25"/>
    <circle cx="60" cy="24" r="12" style="fill:var(--brick-d)"/><circle cx="56.5" cy="20.5" r="4" style="fill:var(--paper);opacity:.3"/>
  </g>
  <circle cx="60" cy="60" r="7" style="fill:var(--lamp)"/><circle cx="60" cy="60" r="7" style="fill:none;stroke:var(--ink);stroke-width:1.5"/>
</svg>`;
