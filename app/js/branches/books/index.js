// سور الأزبكية: old books with old covers, a reader on yellowed paper, and صندوق الدنيا.
// Routes: #/books (the wall) · #/books/read/<bookId>[/<chapterIndex>] · #/books/box[/<storyId>]
// Everything is CSS and inline SVG (no WebGL), so it is the same with ?q=flat.
import { h, sleep } from '../../core/util.js';
import { scope } from './bits.js';
import { loadShelf } from './data.js';
import * as wall from './wall.js';
import * as reader from './reader.js';
import * as box from './box.js';

let st = null;

const FONTS = ['40px Rakkas', '700 40px Ruqaa', '40px Ruqaa', '600 20px Messiri', '700 20px Messiri', '20px Amiri'];

export default {
  async mount(el, ctx, params) {
    const s = { el, ctx, root: null, shelf: null, sc: null, view: null, token: 0, sheet: null, wallTop: 0 };
    st = s;
    await ctx.ui.css('css/books.css');
    // covers measure their titles with the real fonts, so wait for them (briefly)
    await Promise.race([Promise.all(FONTS.map(f => document.fonts?.load(f, 'سور').catch(() => {}))), sleep(1500)]);
    if (st !== s) return;
    s.root = h('<div class="books" data-books-root></div>');
    if (ctx.quality === 'flat') s.root.classList.add('books-flat');
    el.append(s.root);
    s.shelf = await loadShelf(ctx);
    if (st !== s) return;
    await show(s, params);
  },
  route(params) { if (st?.shelf) show(st, params); },
  unmount() {
    const s = st;
    st = null;
    if (!s) return;
    closeSheet(s);
    try { s.view?.leave?.(); } catch { /* nothing to save */ }
    s.sc?.dispose();
  },
};

function closeSheet(s) { const sh = s.sheet; s.sheet = null; sh?.close(); }

async function show(s, params = []) {
  const token = ++s.token;
  closeSheet(s);
  try { s.view?.leave?.(); } catch { /* nothing to save */ }
  s.sc?.dispose();
  s.view = null;
  const sc = scope();
  s.sc = sc;
  const live = () => st === s && s.token === token && !sc.dead;
  const api = {
    ctx: s.ctx, shelf: s.shelf, root: s.root, sc, live,
    get wallTop() { return s.wallTop; }, set wallTop(v) { s.wallTop = v; },
    openSheet(node, label, onClose) {
      closeSheet(s);
      const sh = s.ctx.ui.sheet(node, { label, onClose: () => { if (s.sheet === sh) s.sheet = null; onClose?.(); } });
      s.sheet = sh;
      return sh;
    },
  };
  const [mode, a, b] = params;
  try {
    const view = mode === 'read' && a ? await reader.render(api, a, b) : mode === 'box' ? await box.render(api, a) : wall.render(api);
    if (!live()) return;
    s.view = view;
    view?.el?.focus?.({ preventScroll: true });
  } catch (e) {
    if (!live()) return;
    s.root.innerHTML = '<div class="books-oops paper"><span class="stamp">عطل</span><p class="hand">الرف ده وقع مننا. ارجع للسور وجرّب تاني.</p><a class="btn primary" href="#/books">ارجع للسور</a></div>';
    if (location.hostname === '127.0.0.1' || location.hostname === 'localhost') console.warn(e);
  }
}
