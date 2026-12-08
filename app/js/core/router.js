// Hash router: #/ is the alley, #/<place>/<params...> opens a place. It unmounts the old place, frees the 3D
// stage, imports the new module and mounts it, behind an old-cinema iris transition.
import { places, byId } from '../branches/registry.js';
import * as kit from './three-kit.js';
import * as util from './util.js';
import * as memories from './memories.js';
import * as packs from './packs.js';
import * as ui from './ui.js';
import { store } from './store.js';
import { bus } from './bus.js';

const view = () => document.getElementById('view');
let current = null, busy = Promise.resolve();

export const go = path => { location.hash = '#/' + String(path).replace(/^#?\/?/, ''); };
export const back = () => (history.length > 1 ? history.back() : go(''));

function parse() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(s => { try { return decodeURIComponent(s); } catch { return s; } });
  return { id: parts[0] || 'alley', params: parts.slice(1) };
}

function ctxFor(entry) {
  return { id: entry.id, entry, places, store: store.ns(entry.id), bus, memories, packs, ui, kit, util, go, back, quality: kit.getQuality(), reduced: util.reduced() };
}

async function iris(shut) {
  const c = document.querySelector('.curtain');
  if (!c || util.reduced()) { c?.classList.toggle('shut', shut); return; }
  if (c.classList.contains('shut') === shut) return;
  c.classList.toggle('shut', shut);
  await new Promise(r => { const t = setTimeout(r, 520); c.addEventListener('transitionend', () => { clearTimeout(t); r(); }, { once: true }); });
}

async function show() {
  const { id, params } = parse();
  const entry = byId(id) || byId('alley');
  if (current?.id === entry.id && current.mod.route) { current.mod.route(params); return; }
  await iris(true);
  try { await current?.mod.unmount?.(); } catch (e) { console.error(e); }
  kit.release();
  const el = view();
  el.replaceChildren(); el.className = ''; el.removeAttribute('style');
  el.dataset.place = entry.id;
  let mod;
  try {
    mod = (await import(entry.status === 'live' ? `../branches/${entry.module.slice(2)}` : '../branches/soon.js')).default;
    current = { id: entry.id, mod };
    await mod.mount(el, ctxFor(entry), params);
  } catch (e) {
    console.error(e);
    current = { id: entry.id, mod: { unmount() {} } };
    el.replaceChildren(util.h(`<section class="soon" style="background:var(--night)"><div class="paper edge"><span class="stamp">عطل</span><h1>النور قاطع</h1><p class="hand" style="font-size:20px">المكان ده ما فتحش دلوقتي. لو النت فاصل، جرّب تاني لما يرجع.</p><a class="btn primary" href="#/">ارجع للحارة</a></div></section>`));
  }
  document.title = entry.hub ? 'زمان' : `${entry.name} · زمان`;
  el.dataset.ready = '1';
  await iris(false);
  if (!entry.hub) el.focus({ preventScroll: true });
}

export function start() {
  const run = () => { busy = busy.then(show, show); };
  addEventListener('hashchange', run);
  run();
}
