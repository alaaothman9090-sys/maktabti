// «بيت جدّو»: «شريط العيلة», the elders' stories recorded in their own voice and kept on this phone only
// (IndexedDB 'zm-family', no upload, no transcription). Routes: #/family (the living room), #/family/rec,
// #/family/tapes, #/family/tape/<id>.
import { roomView } from './room.js';
import { recView } from './rec.js';
import { shelfView, tapeView } from './shelf.js';

let env = null, root = null, view = null;

function render(params = []) {
  try { view?.destroy(); } catch {}
  view = null;
  root.replaceChildren();
  const [sec, a] = params;
  const name = sec === 'rec' ? 'rec' : sec === 'tapes' ? 'tapes' : sec === 'tape' && a ? 'tape' : 'room';
  root.dataset.view = name;
  view = name === 'rec' ? recView(root, env) : name === 'tapes' ? shelfView(root, env) : name === 'tape' ? tapeView(root, env, a) : roomView(root, env);
  root.scrollTop = 0;
}

export default {
  async mount(el, ctx, params) {
    await ctx.ui.css('css/family.css');
    env = { ctx };
    root = ctx.util.h(`<div class="family${ctx.reduced ? ' family-calm' : ''}" data-family-root></div>`);
    el.append(root);
    render(params);
  },
  route(params) { if (root) render(params); },
  unmount() {
    try { view?.destroy(); } catch {} finally { view = null; root = null; env = null; }
  },
};
