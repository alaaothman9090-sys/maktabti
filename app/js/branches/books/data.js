// What sits on the wall: the novels and short biographies from the packs, and the engine's machine-converted
// books from /books (only chapters whose pieces are all ready). Engine books are optional: offline, they hide.
import { splitTitle } from './covers.js';

async function fetchJson(url, ms = 8000) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { signal: ac.signal });
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return await r.json();
  } finally { clearTimeout(t); }
}
const settled = (p, d) => p.then(v => v, () => d);

export async function loadShelf(ctx) {
  const [nov, bio, eng] = await Promise.all([
    settled(ctx.packs.load('novels'), { items: [] }),
    settled(ctx.packs.load('bios'), { items: [] }),
    settled(fetchJson(new URL('index.json', ctx.packs.booksBase)), { books: [] }),
  ]);
  const novels = (nov.items || []).map(n => ({
    id: String(n.id), src: 'novel', t: n.t, kind: n.kind || 'رواية', blurb: n.blurb || '', chapters: n.chapters || 1,
    // «مكتبة زمان»: classics retold in Egyptian Arabic, shelved by kind, with their author and original title
    shelf: n.shelf || '', author: n.by || '', orig: n.orig || '', year: n.year || null,
  }));
  const bios = (bio.items || []).map(b => ({ id: String(b.id), src: 'bio', t: b.t, sub: b.sub || '', kind: 'سيرة قصيرة', blurb: b.sub || '', note: b.src || '', chapters: 1, body: b.b || [] }));
  const engine = (eng.books || []).filter(b => b.id && b.chapters_done > 0).map(b => ({
    id: String(b.id), src: 'engine', t: b.title || b.title_orig, author: b.author || b.author_orig || '', kind: 'تحويل آلي',
    orig: [b.title_orig, b.author_orig].filter(Boolean).join(' · '), blurb: b.blurb || '', chapters: b.chapters_done, total: b.chapters_total || b.chapters_done,
  }));
  const all = [...novels, ...bios, ...engine];
  return { novels, bios, engine, all, find: id => all.find(b => b.id === id) };
}

// ---------- engine books ----------
const metas = new Map();
const cleanTitle = t => String(t || '').replace(/^[\s\d٠-٩IVXLC]+[.\-–—)]\s+/, '').trim();
function readyChapters(meta) {
  const ok = (meta.chapters || []).filter(c => c.count > 0 && Array.isArray(c.ready)
    && Array.from({ length: c.count }, (_, k) => c.first + k).every(i => c.ready.includes(i)));
  // the first piece is usually the title page and contents: skip an untitled opening chapter
  return ok.filter(c => !(c.n === 1 && !cleanTitle(c.title) && ok.length > 1)).map(c => ({ t: cleanTitle(c.title), first: c.first, count: c.count }));
}
function engineMeta(ctx, book) {
  if (!metas.has(book.id)) {
    metas.set(book.id, fetchJson(new URL(`${encodeURIComponent(book.id)}/meta.json`, ctx.packs.booksBase)).then(readyChapters)
      .catch(e => { metas.delete(book.id); throw e; }));
  }
  return metas.get(book.id);
}

/** The table of contents: [{ t }] (t may be '' for an untitled chapter). */
export async function contents(ctx, book) {
  if (book.src === 'bio') return [{ t: splitTitle(book.t)[0] }];
  if (book.src === 'novel') return (await ctx.packs.load(`novel-${book.id}`)).chapters.map(c => ({ t: c.t || '' }));
  return (await engineMeta(ctx, book)).map(c => ({ t: c.t }));
}

/** One chapter: { t, b: [[type, text], ...], note? }. */
export async function chapter(ctx, book, i) {
  if (book.src === 'bio') return { t: splitTitle(book.t)[0], sub: splitTitle(book.t)[1] || book.sub, b: book.body, note: book.note };
  if (book.src === 'novel') { const c = (await ctx.packs.load(`novel-${book.id}`)).chapters[i]; return c ? { t: c.t || '', b: c.b || [] } : null; }
  const c = (await engineMeta(ctx, book))[i];
  if (!c) return null;
  const pieces = await Promise.all(Array.from({ length: c.count }, (_, k) =>
    ctx.packs.gzJson(new URL(`${encodeURIComponent(book.id)}/p${String(c.first + k).padStart(4, '0')}.json.gz`, ctx.packs.booksBase))));
  return { t: c.t, b: pieces.flatMap(p => (p.paragraphs || []).map(x => ['p', String(x)])) };
}

// ---------- صندوق الدنيا ----------
const storyLength = s => (s.b || []).reduce((n, [, t]) => n + String(t || '').length, 0);
/** Three short stories a day, the same for everyone on the same day. */
export async function todaysStories(ctx) {
  const { items = [] } = await ctx.packs.load('stories');
  const day = ctx.util.dayKey();
  const pool = items.filter(s => { const n = storyLength(s); return n >= 120 && n <= 1000 && s.take; });
  const list = ctx.util.shuffle(pool.length >= 3 ? pool : items, ctx.util.seeded(`box:${day}`)).slice(0, 3);
  return { day, list, find: id => items.find(s => s.id === id) };
}
