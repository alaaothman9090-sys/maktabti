// A tiny IndexedDB helper for the tapes: database 'zm-family' (store.wipe() deletes it), object store 'tapes'.
// Every call opens, runs one transaction and closes, so a wipe is never blocked by an open connection.
import { cleanWho, okId } from './bits.js';

const NAME = 'zm-family', STORE = 'tapes';

export function hasDB() { try { return typeof indexedDB !== 'undefined' && !!indexedDB; } catch { return false; } }

function open() {
  return new Promise((res, rej) => {
    if (!hasDB()) return rej(new Error('no-idb'));
    let r;
    try { r = indexedDB.open(NAME, 1); } catch (e) { return rej(e); }
    r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' }); };
    r.onsuccess = () => { const db = r.result; db.onversionchange = () => db.close(); res(db); };
    r.onerror = e => { e.preventDefault?.(); rej(r.error || new Error('idb-open')); };
    r.onblocked = () => rej(new Error('idb-blocked'));
  });
}

async function run(mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    let out, t;
    const fail = e => { try { db.close(); } catch {} rej(e || new Error('idb-tx')); };
    try {
      t = db.transaction(STORE, mode);
      const r = fn(t.objectStore(STORE));
      if (r) r.onsuccess = () => { out = r.result; };
    } catch (e) { try { t?.abort(); } catch {} return fail(e); }
    t.oncomplete = () => { db.close(); res(out); };
    t.onerror = e => { e.preventDefault?.(); };
    t.onabort = () => fail(t.error);
  });
}

/** Records come back from disk: check every field before anything draws them. */
function clean(x) {
  if (!x || typeof x !== 'object' || !okId(x.id)) return null;
  const blob = x.blob instanceof Blob ? x.blob : x.buf instanceof ArrayBuffer ? new Blob([x.buf], { type: String(x.mime || '') }) : null;
  if (!blob) return null;
  return {
    id: x.id, who: cleanWho(x.who) || 'حد من العيلة', q: String(x.q ?? '').slice(0, 240),
    at: Number.isFinite(x.at) ? x.at : 0, dur: Number.isFinite(x.dur) ? Math.max(0, x.dur) : 0,
    mime: String(x.mime || blob.type || '').slice(0, 80), blob,
  };
}

export async function putTape(tape) {
  try { await run('readwrite', s => s.put(tape)); }
  catch {
    // some older WebKit builds refuse Blobs in IndexedDB: keep the bytes instead
    const buf = await tape.blob.arrayBuffer();
    await run('readwrite', s => s.put({ ...tape, blob: null, buf }));
  }
}
export async function allTapes() {
  const a = await run('readonly', s => s.getAll());
  return (Array.isArray(a) ? a : []).map(clean).filter(Boolean).sort((x, y) => y.at - x.at);
}
export async function getTape(id) { return okId(id) ? clean(await run('readonly', s => s.get(id))) : null; }
export const deleteTape = id => run('readwrite', s => s.delete(id));
