// Content packs: static JSON files in app/packs, built by tools/build_packs.py. Cached in memory and by the SW.
const cache = new Map();
const base = new URL('../../packs/', import.meta.url);
export function load(name) {
  if (!cache.has(name)) {
    cache.set(name, fetch(new URL(`${name}.json`, base)).then(r => { if (!r.ok) throw new Error(`pack ${name}: ${r.status}`); return r.json(); })
      .catch(e => { cache.delete(name); throw e; }));
  }
  return cache.get(name);
}
/** Engine books live outside the app, in /books. Pieces are gzip files served as plain bytes by Pages. */
export const booksBase = new URL('../../../books/', import.meta.url);
export async function gzJson(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const stream = r.body.pipeThrough(new DecompressionStream('gzip'));
  return JSON.parse(await new Response(stream).text());
}
