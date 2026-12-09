// «البوستة»: «جوابات زمان», slow letters with a stamp you design. The letter travels inside the link's hash
// (never sent to any server); received letters stay in ctx.store on this phone only.
// Routes: #/post (the counter), #/post/write[/p/<i> | /to/<name>], #/post/open/<payload>, #/post/box[/<id>].
import { counterView, boxView, savedView } from './counter.js';
import { writeView } from './write.js';
import { openView } from './open.js';

let env = null, root = null, view = null;

function render(params = []) {
  try { view?.destroy(); } catch {}
  view = null;
  root.replaceChildren();
  const [sec, a, b] = params;
  const name = ['write', 'open', 'box'].includes(sec) ? sec : 'counter';
  root.dataset.view = name;
  view = name === 'write' ? writeView(root, env, a, b)
    : name === 'open' ? openView(root, env, a)
    : name === 'box' ? (a ? savedView(root, env, a) : boxView(root, env))
    : counterView(root, env);
  root.scrollTop = 0;
}

export default {
  async mount(el, ctx, params) {
    await ctx.ui.css('css/post.css');
    env = { ctx, render: p => root && render(p) };
    root = ctx.util.h('<div class="post" data-post-root></div>');
    el.append(root);
    render(params);
  },
  route(params) { if (root) render(params); },
  unmount() {
    try { view?.destroy(); } catch {} finally { view = null; root = null; env = null; }
  },
};
