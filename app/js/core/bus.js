// A tiny event bus so places can react to each other without importing each other.
const subs = new Map();
export const bus = {
  on(ev, fn) { if (!subs.has(ev)) subs.set(ev, new Set()); subs.get(ev).add(fn); return () => subs.get(ev)?.delete(fn); },
  emit(ev, data) { subs.get(ev)?.forEach(fn => { try { fn(data); } catch (e) { console.error(ev, e); } }); },
};
