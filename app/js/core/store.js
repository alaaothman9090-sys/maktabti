// Everything personal stays in this browser (localStorage, prefix "zm:"). Nothing is sent anywhere.
const P = 'zm:';
/** IndexedDB databases the app creates (all named zm-*): wiped with everything else. */
export const DBS = ['zm-family'];
function get(k, d = null) { try { const v = localStorage.getItem(P + k); return v == null ? d : JSON.parse(v); } catch { return d; } }
function set(k, v) { try { localStorage.setItem(P + k, JSON.stringify(v)); return true; } catch { return false; } }
function del(k) { try { localStorage.removeItem(P + k); } catch {} }
function update(k, fn, d = null) { const v = fn(get(k, d)); set(k, v); return v; }

export const store = {
  get, set, del, update,
  /** A store limited to one place: store.ns('room').get('x') reads "zm:room:x". */
  ns(name) {
    const k = x => `${name}:${x}`;
    return { get: (x, d) => get(k(x), d), set: (x, v) => set(k(x), v), del: x => del(k(x)), update: (x, fn, d) => update(k(x), fn, d) };
  },
  /** Every key this app wrote, for the «امسح كل حاجة» button, and the IndexedDB databases places keep (voice tapes). */
  wipe() {
    try { Object.keys(localStorage).filter(x => x.startsWith(P)).forEach(x => localStorage.removeItem(x)); } catch {}
    for (const db of DBS) { try { indexedDB.deleteDatabase(db); } catch {} }
  },
};
