// السور: an old street book stall against the stone wall of the Azbakeya garden at maghrib. Iron railing and
// trees against the sky, a hurricane lamp, wooden shelves of spines and face-out covers, lying stacks, a cat,
// a cardboard price sign, and a crate of bundles «عند الجيران». Tap a book: it slides out and its sheet opens.
import { h, esc, ar, seeded, dayKey } from '../../core/util.js';
import { coverSVG, spineHTML, spec, splitTitle } from './covers.js';
import { chapterName, chapters, count, whereAt } from './bits.js';

const SHELVES = [
  { key: 'novels', tag: 'روايات', hint: 'حواديت طويلة، تتقري على مهلك' },
  // «مكتبة زمان»: one shelf per kind of retold classic
  { key: 'k:مغامرات', tag: 'مغامرات', hint: 'بحر وجزر وكنوز، ومشاوير ملهاش آخر' },
  { key: 'k:روايات عالمية', tag: 'روايات عالمية', hint: 'حكايات الدنيا الكبيرة، محكية بلسانّا' },
  { key: 'k:من تراثنا', tag: 'من تراثنا', hint: 'من ألف ليلة وليلة وكليلة ودمنة وحكايات جدودنا' },
  { key: 'k:حواديت', tag: 'حواديت', hint: 'للصغيرين، واللي لسه قلبهم صغير' },
  { key: 'k:خيال علمي', tag: 'خيال علمي', hint: 'لو الزمن اتلخبط، يحصل إيه؟' },
  { key: 'k:ألغاز', tag: 'ألغاز', hint: 'سر وجريمة، وحد شاطر بيلاحظ' },
  { key: 'bios', tag: 'ناس عاشوا بجد', hint: 'سِيَر قصيرة، كل واحدة في قعدة' },
  { key: 'engine', tag: 'من ورا البحر', hint: 'تحويل آلي: اتحوّلت للعامية بالكمبيوتر، وممكن يكون فيها غلطات', auto: true },
];
/** The books on one shelf: the project's own novels, a kind of retold classic, bios or engine books. */
const onShelf = (shelf, key) => key === 'novels' ? (shelf.novels || []).filter(b => !b.shelf)
  : key.startsWith('k:') ? (shelf.novels || []).filter(b => b.shelf === key.slice(2)) : shelf[key] || [];
const LYING = ['brick', 'teal-d', 'olive', 'dusk', 'mustard-d', 'night-2', 'brick-d', 'teal'];

export function render(api) {
  const { ctx, shelf, root, sc } = api;
  const store = ctx.store;
  const status = id => (store.get(`done:${id}`) ? 'done' : store.get(`pos:${id}`) ? 'reading' : '');
  const r = seeded(`wall:${dayKey()}`);
  // decor (a lying stack, the cat, a brick) only where the shelf has room left on this screen
  const budget = Math.min(560, root.clientWidth || 390) - 36;
  const decor = ['cat', 'brick', ''];

  const lying = (list, face) => {
    const free = budget - (face ? 126 : 0) - list.filter(b => b !== face).reduce((n, b) => n + spec(b).sw + 2, 0);
    const st = stack(r, decor[0]);
    return free >= st.w + 18 ? (decor.shift(), st.html) : '';
  };
  const shelves = SHELVES.map(S => {
    const list = onShelf(shelf, S.key);
    if (!list.length) return '';
    // one book stands face-out on each shelf (the bookseller changes it every day)
    const face = S.key === 'bios' ? null : list[Math.floor(r() * list.length)];
    const books = list.filter(b => b !== face).map(b => spineHTML(b, { h: 178, done: status(b.id) === 'done', reading: status(b.id) === 'reading' })).join('');
    const faceHTML = face ? `<button class="books-face${status(face.id) === 'reading' ? ' is-reading' : ''}" type="button" data-book="${esc(face.id)}" aria-label="${esc(face.t)}"><span class="books-cv">${coverSVG(face, { w: 112 })}</span></button>` : '';
    return `<section class="books-shelf" data-shelf="${S.key}" aria-label="${esc(S.tag)}">
      <div class="books-shelf-head"><b class="books-tag">${esc(S.tag)}</b><small class="hand">${esc(S.hint)}</small>${list.length > 3 ? `<span class="books-n hand">${ar(list.length)} ${list.length <= 10 ? 'كتب' : 'كتاب'}</span>` : ''}</div>
      <div class="books-row">${faceHTML}${books}${lying(list, face)}</div>
      <div class="books-plank" aria-hidden="true"></div>
    </section>`;
  }).join('');

  const last = lastRead(ctx, shelf);
  const cont = last ? `<a class="books-cont" href="#/books/read/${esc(last.book.id)}/${last.ch}" data-books-continue>
      <span class="books-cont-cv" aria-hidden="true"><span class="books-cv">${coverSVG(last.book, { w: 44 })}</span></span>
      <span class="books-cont-t"><b>كمّل من مكانك</b><span class="hand">${esc(splitTitle(last.book.t)[0])}</span><small>${esc(whereAt(last.book, last.pos))}</small></span></a>` : '';
  const engineMissing = !shelf.engine.length;

  root.innerHTML = `<div class="books-wall" data-books-view="wall" tabindex="-1">
    <div class="books-dusk" aria-hidden="true">${dusk(seeded('dusk'))}</div>
    <header class="books-head">
      <a class="btn dark back books-back" href="#/">ارجع للحارة ←</a>
      <div class="books-sign"><h1>سور الأزبكية</h1><p class="hand">قلّب براحتك، الكتب مش هتجري</p></div>
    </header>
    <div class="books-stone">
      ${stones()}
      <div class="books-lamp" aria-hidden="true"><i class="books-glow"></i>${lantern()}</div>
      <div class="books-notes${cont ? ' has-cont' : ''}">
        <a class="books-poster" href="#/books/box" data-books-boxlink>${boxIcon()}<span><b>صندوق الدنيا</b><span class="hand">اتفرّج يا سلام! ٣ حكايات النهارده</span></span></a>
        ${cont}
      </div>
      ${shelf.all.length ? shelves : '<p class="books-quiet hand">الكتب لسه ما وصلتش السور. لو النت فاصل، جرّب تاني لما يرجع.</p>'}
      ${engineMissing && shelf.all.length ? '<p class="books-quiet hand">رف «من ورا البحر» فاضي دلوقتي. لما النت يرجع، الكتب المترجمة بترجع.</p>' : ''}
      <div class="books-ground">
        <div class="books-price"><span class="hand">أي كتاب بـ <s>١٠</s> ٥ قروش</span><small class="hand">والقراية هنا ببلاش</small></div>
        <button class="books-crate" type="button" data-books-neighbors aria-label="عند الجيران: كتب ببلاش على مواقع تانية">
          <span class="books-bundles" aria-hidden="true">${bundles(seeded('bundles'))}</span>
          <span class="books-crate-front"><b class="hand">عند الجيران</b><small>كتب ببلاش على مواقع تانية</small></span>
        </button>
        ${tea()}
      </div>
      <p class="books-foot hand">السور بيقفل لما إنت تقفل. خد وقتك.</p>
    </div>
  </div>`;

  const wall = root.firstElementChild;
  if (api.wallTop) wall.scrollTop = api.wallTop;
  sc.on(wall, 'scroll', () => { api.wallTop = wall.scrollTop; }, { passive: true });
  sc.on(wall, 'click', e => {
    const b = e.target.closest('[data-book]');
    if (b) { const book = shelf.find(b.dataset.book); if (book) openBook(api, book, b); return; }
    if (e.target.closest('[data-books-neighbors]')) openNeighbors(api);
  });
  return { el: wall };
}

function lastRead(ctx, shelf) {
  const id = ctx.store.get('last');
  const book = id && shelf.find(id);
  if (!book || ctx.store.get(`done:${id}`)) return null;
  const pos = ctx.store.get(`pos:${id}`);
  return pos ? { book, pos, ch: Math.max(0, pos.ch | 0) } : null;
}

// ---------- the book sheet ----------
async function openBook(api, book, btn) {
  const { ctx, sc } = api;
  if (btn.classList.contains('is-out')) return;
  btn.classList.add('is-out');
  ctx.util.buzz?.(8);
  if (!ctx.reduced) await sc.wait(300);
  if (sc.dead) return;
  const pos = ctx.store.get(`pos:${book.id}`), done = ctx.store.get(`done:${book.id}`);
  const [main, sub] = splitTitle(book.t);
  const total = book.src === 'engine' && book.total > book.chapters ? ` (جاهز ${ar(book.chapters)} من ${ar(book.total)})` : '';
  const node = h(`<div class="books-sheet" data-books-sheet="${esc(book.id)}">
    <div class="books-bigcover"><span class="books-cv">${coverSVG(book, { w: 190 })}</span>${pencil(book)}</div>
    <h2>${esc(main)}</h2>
    ${sub ? `<p class="books-sheet-sub">${esc(sub)}</p>` : ''}
    <p class="books-sheet-kind">${esc(book.author ? `${book.author} · ` : '')}${esc(book.kind)} · ${esc(chapters(book.chapters))}${esc(total)}</p>
    ${book.shelf && book.orig ? `<p class="books-retold"><span class="stamp">ملكية عامة</span><span>حكاية بالعامية عن <bdi>${esc(book.orig)}</bdi>${book.year ? ` (${ar(book.year)})` : ''}، محكية من جديد بقلم «زمان».</span></p>` : ''}
    ${book.src === 'engine' ? `<p class="books-auto"><span class="stamp">تحويل آلي</span><span>الكتاب ده اتحوّل للعامية بالكمبيوتر، فممكن تلاقي فيه جمل مكسورة أو غلطات.${book.orig ? ` الأصل: <bdi>${esc(book.orig)}</bdi>` : ''}</span></p>` : ''}
    <p class="books-blurb">${esc(book.blurb)}</p>
    ${done ? '<p class="books-sheet-done"><span class="stamp">خلّصته</span></p>' : pos ? `<p class="books-sheet-pos hand">${esc(book.chapters > 1 ? `وقفت عند ${chapterName(pos.ch | 0)}` : whereAt(book, pos))}</p>` : ''}
    <div class="books-sheet-act">
      <a class="btn primary" href="#/books/read/${esc(book.id)}" data-books-read>${pos && !done ? 'كمّل القراية' : 'اقرا'}</a>
      ${pos ? `<a class="btn ghost" href="#/books/read/${esc(book.id)}/0">من الأول</a>` : ''}
    </div>
  </div>`);
  api.openSheet(node, `«${book.t}»`, () => btn.classList.remove('is-out'));
}

const pencil = book => { const n = 2 + Math.floor(seeded(`pencil:${book.id}`)() * 4); return `<span class="books-pencil hand" aria-hidden="true">${n === 2 ? 'بقرشين' : `بـ ${ar(n)} قروش`}</span>`; };

// ---------- عند الجيران ----------
async function openNeighbors(api) {
  const { ctx, sc } = api;
  let lib;
  try { lib = await ctx.packs.load('library'); } catch { ctx.ui.toast('الصندوق ده مش راضي يتفتح دلوقتي. جرّب لما النت يرجع.'); return; }
  if (sc.dead) return;
  const safe = u => /^https:\/\/[^\s"'<>]+$/.test(String(u || ''));
  const cats = (lib.cats || []).map((c, i) => {
    const books = (c.books || []).filter(b => safe(b.page));
    if (!books.length) return '';
    const items = books.map(b => { const s = spec({ id: `nb:${b.page}`, t: b.t, src: 'novel' }); return `<li><a href="${esc(b.page)}" target="_blank" rel="noopener"><i class="books-mini" style="--g:var(--${s.p.g});--acc:var(--${s.p.acc})" aria-hidden="true"></i><span><b>${esc(b.t)}</b>${b.a ? `<small>${esc(b.a)}</small>` : ''}</span></a></li>`; }).join('');
    return `<details class="books-nb-cat"${i === 0 ? ' open' : ''}><summary><b>${esc(c.cat)}</b><small>${esc(count(books.length, ['كتاب واحد', 'كتابين', 'كتب', 'كتاب']))}</small></summary>${c.note ? `<p class="books-nb-note">${esc(c.note)}</p>` : ''}<ul>${items}</ul></details>`;
  }).join('');
  const node = h(`<div class="books-nb" data-books-nb>
    <h2>عند الجيران</h2>
    <p class="hand books-nb-lead">كتب ببلاش وبالقانون على مواقع تانية زي هنداوي. الروابط بتفتح برّه «زمان».</p>
    ${cats}
  </div>`);
  api.openSheet(node, 'عند الجيران');
}

// ---------- drawn pieces of the stall ----------
function stack(r, extraKind) {
  const n = 3 + Math.floor(r() * 3);
  let o = '', mw = 0;
  for (let i = 0; i < n; i++) {
    const c = LYING[Math.floor(r() * LYING.length)], w = 62 + Math.floor(r() * 22), t = 11 + Math.floor(r() * 9);
    mw = Math.max(mw, w);
    o += `<i class="${r() < 0.55 ? 'pg' : 'sp'}" style="--c:var(--${c});--w:${w}px;--t:${t}px;--x:${Math.round((r() - 0.5) * 10)}px;--r:${((r() - 0.5) * 3).toFixed(1)}deg"></i>`;
  }
  const extra = extraKind === 'cat' ? cat() : extraKind === 'brick' ? '<b class="books-brick"></b>' : '';
  return { w: Math.max(mw + 6, extraKind === 'cat' ? 76 : 0), html: `<span class="books-stack" aria-hidden="true">${o}${extra}</span>` };
}
function bundles(r) {
  let o = '';
  for (let i = 0; i < 4; i++) {
    let b = '';
    const n = 3 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++) b += `<i style="--c:var(--${LYING[Math.floor(r() * LYING.length)]});--w:${50 + Math.floor(r() * 16)}px;--t:${8 + Math.floor(r() * 6)}px"></i>`;
    o += `<span class="books-bundle" style="--r:${((r() - 0.5) * 8).toFixed(1)}deg">${b}</span>`;
  }
  return o;
}
const cat = () => `<svg class="books-cat" viewBox="0 0 80 40" width="66" height="33" aria-hidden="true" focusable="false"><path d="M8 36C6 24 16 15 32 14C44 13 56 16 62 24C66 29 66 34 64 37Z" style="fill:var(--ink)"/><path d="M60 22C66 14 74 16 75 23C76 29 70 33 64 33Z" style="fill:var(--ink)"/><path d="M64 17L66 9L70 16Z M71 16L75 10L75 19Z" style="fill:var(--ink)"/><path d="M8 36C2 34 2 28 8 28C12 28 12 32 16 33" style="fill:none;stroke:var(--ink);stroke-width:4;stroke-linecap:round"/><path d="M66 24q2 1.5 4 0M71 24.5q1.5 1 3 0" style="fill:none;stroke:var(--paper-3);stroke-width:1"/></svg>`;
const boxIcon = () => `<svg class="books-poster-ic" viewBox="0 0 64 64" width="56" height="56" aria-hidden="true" focusable="false"><rect x="10" y="16" width="44" height="34" rx="3" style="fill:var(--brick)"/><rect x="10" y="10" width="44" height="9" rx="3" style="fill:var(--teal-d)"/><circle cx="32" cy="33" r="11" style="fill:var(--night)"/><circle cx="32" cy="33" r="11" style="fill:none;stroke:var(--mustard);stroke-width:3"/><path d="M27 36l4-6 3 4 2-2 3 4z" style="fill:var(--lamp)"/><path d="M54 30h5v9" style="fill:none;stroke:var(--ink);stroke-width:2.5;stroke-linecap:round"/><circle cx="59" cy="40" r="2.6" style="fill:var(--ink)"/><path d="M15 50l-3 10M49 50l3 10" style="stroke:var(--ink-2);stroke-width:3"/></svg>`;
const tea = () => `<svg class="books-tea" viewBox="0 0 70 90" width="58" height="75" aria-hidden="true" focusable="false"><path d="M30 8q-4 6 0 12t0 12M40 4q-4 6 0 12t0 12" style="fill:none;stroke:var(--paper);stroke-width:1.5;opacity:.45"/><path d="M27 36h16l-2 18h-12z" style="fill:var(--paper);opacity:.55"/><path d="M28.4 43h13.2l-1.3 10.5h-10.6z" style="fill:var(--brick)"/><ellipse cx="35" cy="56" rx="11" ry="2.5" style="fill:var(--paper-3)"/><rect x="10" y="58" width="50" height="6" rx="2" style="fill:var(--ink-2)"/><path d="M15 64l-4 24M55 64l4 24M22 64l-1 24M48 64l1 24" style="stroke:var(--ink);stroke-width:3"/></svg>`;

function lantern() {
  return `<svg viewBox="0 0 96 170" width="96" height="170" focusable="false">
    <path d="M2 6H70" style="stroke:var(--ink);stroke-width:5;stroke-linecap:round"/><path d="M6 6L40 30" style="stroke:var(--ink);stroke-width:3"/><path d="M6 1v12" style="stroke:var(--ink);stroke-width:6"/>
    <g class="books-lantern">
      <path d="M66 6v26" style="stroke:var(--ink);stroke-width:1.6;stroke-dasharray:3 2"/>
      <path d="M58 40q8-12 16 0" style="fill:none;stroke:var(--ink);stroke-width:2.4"/>
      <path d="M53 46h26l-4-7h-18z" style="fill:var(--ink)"/>
      <ellipse cx="66" cy="72" rx="15" ry="22" style="fill:var(--lamp);opacity:.92"/>
      <ellipse cx="66" cy="72" rx="15" ry="22" style="fill:none;stroke:var(--ink);stroke-width:1.6"/>
      <path d="M66 62c-4 5-5 9-5 12a5 5 0 0 0 10 0c0-3-1-7-5-12z" style="fill:var(--mustard)"/>
      <path d="M60 56q-3 8 0 18" style="fill:none;stroke:var(--paper);stroke-width:2;opacity:.6"/>
      <path d="M51 96h30v6H51z M55 102h22l-3 8H58z" style="fill:var(--ink)"/>
      <path d="M52 50v42M80 50v42" style="stroke:var(--ink);stroke-width:2"/>
    </g></svg>`;
}

/** The sky at maghrib with the garden trees and the iron railing (السور) on the coping of the stone wall. */
function dusk(r) {
  let stars = '', trees = '', bars = '';
  for (let i = 0; i < 54; i++) stars += `<circle cx="${(r() * 1200).toFixed(1)}" cy="${(r() * 70).toFixed(1)}" r="${(0.5 + r()).toFixed(1)}" style="fill:var(--paper);opacity:${(0.35 + r() * 0.5).toFixed(2)}"/>`;
  const tree = (x, y, s, col) => `<g style="fill:var(--${col})"><rect x="${(x - 2 * s).toFixed(1)}" y="${(y - 30 * s).toFixed(1)}" width="${(4 * s).toFixed(1)}" height="${(32 * s).toFixed(1)}"/><circle cx="${x.toFixed(1)}" cy="${(y - 46 * s).toFixed(1)}" r="${(22 * s).toFixed(1)}"/><circle cx="${(x - 17 * s).toFixed(1)}" cy="${(y - 34 * s).toFixed(1)}" r="${(16 * s).toFixed(1)}"/><circle cx="${(x + 18 * s).toFixed(1)}" cy="${(y - 36 * s).toFixed(1)}" r="${(17 * s).toFixed(1)}"/><circle cx="${(x + 6 * s).toFixed(1)}" cy="${(y - 62 * s).toFixed(1)}" r="${(15 * s).toFixed(1)}"/></g>`;
  for (let i = 0; i < 23; i++) trees += tree(i * 54 + r() * 30 - 10, 176, 1 + r() * 0.5, 'night-2');
  const palm = (x, hh, lean) => {
    let o = `<path d="M${x - 2} 178Q${x + lean * 0.3} ${178 - hh / 2} ${x + lean} ${178 - hh}L${x + lean + 3} ${178 - hh}Q${x + lean * 0.3 + 4} ${178 - hh / 2} ${x + 3} 178Z"/>`;
    for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.5, tx = x + lean + 1.5, ty = 178 - hh, ex = tx + Math.cos(a) * 30, ey = ty + Math.sin(a) * 20 + 14; o += `<path d="M${tx} ${ty}Q${(tx + Math.cos(a) * 16).toFixed(1)} ${(ty + Math.sin(a) * 16 - 6).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}Q${(tx + Math.cos(a) * 15).toFixed(1)} ${(ty + Math.sin(a) * 15).toFixed(1)} ${tx} ${ty + 3}Z"/>`; }
    return `<g style="fill:var(--night)">${o}</g>`;
  };
  trees += palm(120, 110, -6) + palm(470, 120, 8) + palm(718, 104, -10) + palm(1050, 116, 6);
  for (let i = 0; i < 25; i++) trees += tree(i * 50 + r() * 26 - 6, 186, 0.75 + r() * 0.35, 'night');
  for (let x = 4; x < 1204; x += 12) bars += `<path d="M${x} 214V160"/><path d="M${x - 3} 161L${x} 150L${x + 3} 161Z" style="stroke:none;fill:var(--ink)"/>`;
  let rings = '';
  for (let x = 10; x < 1204; x += 24) rings += `<circle cx="${x}" cy="186" r="5.5"/>`;
  return `<svg viewBox="0 0 1200 236" preserveAspectRatio="xMidYMax slice" width="100%" height="100%" focusable="false">
    <defs><linearGradient id="books-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--night)"/><stop offset=".38" style="stop-color:var(--dusk)"/><stop offset=".66" style="stop-color:var(--rose)"/><stop offset=".82" style="stop-color:var(--mustard)"/></linearGradient></defs>
    <rect width="1200" height="236" fill="url(#books-sky)"/>${stars}${trees}
    <g style="fill:none;stroke:var(--ink);stroke-width:2.2">${bars}<path d="M0 168H1200M0 204H1200" style="stroke-width:3.4"/>${rings}</g>
    <rect y="212" width="1200" height="16" style="fill:var(--paper-edge)"/><rect y="212" width="1200" height="3" style="fill:var(--paper);opacity:.45"/><rect y="226" width="1200" height="10" style="fill:var(--ink);opacity:.45"/>
  </svg>`;
}

/** Ashlar blocks of the wall, a pattern drawn once with the palette tokens. */
function stones() {
  const blocks = [[0, 0, 66], [68, 0, 70], [-37, 32, 68], [33, 32, 68], [103, 32, 70]];
  const tints = ['paper', 'ink', 'paper-edge', 'ink-2', 'paper-edge'];
  const b = blocks.map(([x, y, w], i) => `<rect x="${x + 1}" y="${y + 1}" width="${w - 2}" height="29" rx="3" style="fill:var(--paper-3)"/><rect x="${x + 1}" y="${y + 1}" width="${w - 2}" height="29" rx="3" style="fill:var(--${tints[i]});opacity:${[0.18, 0.06, 0.3, 0.08, 0.3][i]}"/><path d="M${x + 3} ${y + 28}H${x + w - 3}" style="stroke:var(--ink);stroke-width:2;opacity:.12"/><path d="M${x + 3} ${y + 3}H${x + w - 5}" style="stroke:var(--paper);stroke-width:1.5;opacity:.35"/>`).join('');
  return `<svg class="books-stones" aria-hidden="true" focusable="false"><defs><pattern id="books-stone" width="140" height="64" patternUnits="userSpaceOnUse"><rect width="140" height="64" style="fill:var(--ink-3)"/>${b}<circle cx="20" cy="12" r="1.2" style="fill:var(--ink);opacity:.2"/><circle cx="96" cy="50" r="1.4" style="fill:var(--ink);opacity:.18"/><circle cx="58" cy="44" r="1" style="fill:var(--ink);opacity:.2"/></pattern></defs><rect width="100%" height="100%" fill="url(#books-stone)"/></svg>`;
}
