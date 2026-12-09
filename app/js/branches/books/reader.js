// القارئ: a yellowed page in Amiri, the chapter title in Rakkas, a slim progress ribbon, font size and a lamp
// (warm night mode) kept in the store, the last position per book, and «الفصل اللي بعده» at the end.
// Finishing the last chapter keeps one memory in the album.
import { h, esc, ar, clamp } from '../../core/util.js';
import { contents, chapter } from './data.js';
import { splitTitle } from './covers.js';
import { chapterName, ornament, lampIcon } from './bits.js';

const SIZES = [17, 19, 21, 23, 26, 29];
const DEFAULT_SIZE = 2;

function block([type, text]) {
  const t = esc(text);
  switch (type) {
    case 'h': return `<h3>${t}</h3>`;
    case 'd': return `<p class="books-d">${t}</p>`;
    case 'v': return `<p class="books-v">${t}</p>`;
    case 'li': return `<p class="books-li">${t}</p>`;
    case 's': return `<p class="books-s">${t}</p>`;
    default: return `<p>${t}</p>`;
  }
}

export async function render(api, id, chArg) {
  const { ctx, shelf, root, sc } = api;
  const store = ctx.store;
  const book = shelf.find(id);
  const lamp = !!store.get('lamp', false);
  const size = clamp(store.get('fs', DEFAULT_SIZE) | 0, 0, SIZES.length - 1);
  root.innerHTML = `<div class="books-reader${lamp ? ' is-lamp' : ''}" data-books-view="reader" style="--books-fs:${SIZES[size]}px">
    <header class="books-rbar">
      <a class="btn dark back" href="#/books">رجّع الكتاب ←</a>
      <div class="books-tools" role="group" aria-label="القراية">
        <button class="books-tool" type="button" data-fs="-1" aria-label="صغّر الخط"><span style="font-size:15px">أ</span><small>−</small></button>
        <button class="books-tool" type="button" data-fs="1" aria-label="كبّر الخط"><span style="font-size:22px">أ</span><small>+</small></button>
        <button class="books-tool" type="button" data-lamp aria-pressed="${lamp}" aria-label="اللمبة: قراية بالليل">${lampIcon}</button>
      </div>
      <div class="books-ribbon" aria-hidden="true"><i></i></div>
    </header>
    <div class="books-rscroll" tabindex="-1"><article class="books-page"><p class="books-wait hand">بنقلّب الصفحات…</p></article></div>
  </div>`;
  const reader = root.firstElementChild;
  const scroller = reader.querySelector('.books-rscroll');
  const page = reader.querySelector('.books-page');
  const ribbon = reader.querySelector('.books-ribbon i');

  const fail = msg => { page.innerHTML = `<div class="books-oops"><span class="stamp">عطل</span><p class="hand">${esc(msg)}</p><a class="btn primary" href="#/books">ارجع للسور</a></div>`; };
  if (!book) { fail('الكتاب ده مش على السور.'); return { el: reader }; }

  let list, ch, data;
  try {
    list = await contents(ctx, book);
    if (sc.dead) return null;
    if (!list.length) throw new Error('empty');
    const pos = store.get(`pos:${id}`);
    ch = chArg != null && chArg !== '' ? clamp(parseInt(chArg, 10) || 0, 0, list.length - 1) : clamp(pos?.ch | 0, 0, list.length - 1);
    data = await chapter(ctx, book, ch);
    if (sc.dead) return null;
    if (!data) throw new Error('missing');
  } catch {
    if (!sc.dead) fail('الصفحات دي مش راضية تتفتح دلوقتي. لو النت فاصل، جرّب تاني لما يرجع.');
    return { el: reader };
  }

  const last = ch === list.length - 1;
  const nextT = !last ? (list[ch + 1].t || chapterName(ch + 1)) : '';
  const [bookMain] = splitTitle(book.t);
  const title = data.t || chapterName(ch);
  const many = list.length > 1;
  page.innerHTML = `
    <header class="books-chead">
      <p class="books-rbook">${esc(bookMain)}</p>
      ${many ? `<p class="books-rnum hand">${esc(chapterName(ch))}<small> · من ${ar(list.length)}</small></p>` : ''}
      <h2>${esc(title)}</h2>
      ${data.sub ? `<p class="books-rsub">${esc(data.sub)}</p>` : ''}
      ${ornament(130)}
      ${book.src === 'engine' ? '<p class="books-autonote"><span class="stamp">تحويل آلي</span><span>اتحوّل للعامية بالكمبيوتر، فممكن تلاقي جملة مكسورة أو كلمة غلط. سامحنا.</span></p>' : ''}
    </header>
    <div class="books-text">${(data.b || []).map(block).join('')}</div>
    ${data.note ? `<p class="books-srcnote">المصادر: ${esc(data.note)}</p>` : ''}
    <footer class="books-rend" data-books-end>
      ${ornament(90)}
      ${last
        ? `<p class="books-fin"><span class="stamp">خلّصت الكتاب</span></p><a class="btn primary" href="#/books">رجّع الكتاب للسور</a>`
        : `<a class="btn primary books-next" href="#/books/read/${esc(id)}/${ch + 1}" data-books-next>الفصل اللي بعده ←</a><p class="books-nextt hand">${esc(nextT)}</p>`}
      ${many ? '<button class="btn ghost" type="button" data-books-toc>الفهرس</button>' : ''}
    </footer>`;

  // ---- position: restore, save, progress ribbon ----
  const pos = store.get(`pos:${id}`);
  const startF = pos && (pos.ch | 0) === ch && pos.f < 0.985 ? pos.f : 0;
  const frac = () => { const max = scroller.scrollHeight - scroller.clientHeight; return max > 0 ? clamp(scroller.scrollTop / max, 0, 1) : 1; };
  const save = () => { store.set(`pos:${id}`, { ch, f: Math.round(frac() * 1000) / 1000, at: Date.now() }); store.set('last', id); };
  let scrolled = false, saveT = 0;
  const paint = () => { ribbon.style.transform = `scaleX(${frac().toFixed(4)})`; };
  sc.frame(() => sc.frame(() => { if (startF) scroller.scrollTop = startF * (scroller.scrollHeight - scroller.clientHeight); paint(); save(); }));
  sc.on(scroller, 'scroll', () => {
    scrolled = true; paint();
    if (frac() >= 0.985) markRead();
    if (!saveT) saveT = sc.later(() => { saveT = 0; save(); }, 450);
  }, { passive: true });

  // ---- reading through a chapter, and finishing the book ----
  let marked = false;
  function markRead() {
    if (marked) return;
    marked = true;
    store.update(`read:${id}`, a => (a.includes(ch) ? a : [...a, ch].sort((x, y) => x - y)), []);
    if (last && !store.get(`done:${id}`)) {
      store.set(`done:${id}`, true);
      ctx.memories.remember({ place: 'books', title: 'خلّصت كتاب', text: book.t });
      ctx.ui.toast(`خلّصت «${bookMain}»! اتحطّت صورة في ألبومك`);
    }
  }
  if ('IntersectionObserver' in window) {
    const end = page.querySelector('[data-books-end]');
    const io = new IntersectionObserver(es => {
      if (es.some(e => e.isIntersecting) && (scrolled || scroller.scrollHeight <= scroller.clientHeight + 40)) { markRead(); io.disconnect(); }
    }, { root: scroller, threshold: 0.5 });
    io.observe(end);
    sc.add(() => io.disconnect());
  }

  // ---- tools ----
  sc.on(reader, 'click', e => {
    const fs = e.target.closest('[data-fs]');
    if (fs) {
      const f = frac(), next = clamp((store.get('fs', DEFAULT_SIZE) | 0) + Number(fs.dataset.fs), 0, SIZES.length - 1);
      store.set('fs', next); reader.style.setProperty('--books-fs', `${SIZES[next]}px`);
      scroller.scrollTop = f * (scroller.scrollHeight - scroller.clientHeight); paint();
      return;
    }
    const lb = e.target.closest('[data-lamp]');
    if (lb) { const on = !reader.classList.contains('is-lamp'); reader.classList.toggle('is-lamp', on); lb.setAttribute('aria-pressed', String(on)); store.set('lamp', on); return; }
    if (e.target.closest('[data-books-toc]')) toc(api, book, list, ch);
  });

  return { el: reader, leave: () => { if (!sc.dead) save(); } };
}

function toc(api, book, list, ch) {
  const read = api.ctx.store.get(`read:${book.id}`, []);
  const node = h(`<div class="books-toc"><h2>الفهرس</h2><p class="hand books-toc-b">${esc(splitTitle(book.t)[0])}</p><ol>${list.map((c, i) => `<li><a href="#/books/read/${esc(book.id)}/${i}"${i === ch ? ' aria-current="true"' : ''}><span class="books-toc-n">${ar(i + 1)}</span><span>${esc(c.t || chapterName(i))}</span>${read.includes(i) ? '<small>اتقرا</small>' : ''}</a></li>`).join('')}</ol></div>`);
  api.openSheet(node, 'الفهرس');
}
