// «القهوة»: the café of the alley. Games for sitting with real people, phones face-down.
// Routes: #/cafe (the table), #/cafe/tea[/<code>], #/cafe/puzzle[/<code>[/<seat>]].
// Each view returns { destroy() } and cleans up its own timers, listeners, sensors and wake lock.
import { tableView } from './table.js';
import { teaSetup, teaSession } from './tea.js';
import { puzzleIntro, puzzleSeats, puzzleSeat } from './puzzle.js';
import { makeClock } from './session.js';
import { isFake } from './bits.js';

let env = null, root = null, view = null;

function render(params = []) {
  try { view?.destroy(); } catch (e) { console.error(e); }
  view = null;
  root.replaceChildren();
  const [sec, a, b] = params;
  const env2 = env;
  root.dataset.view = sec === 'tea' || sec === 'puzzle' ? sec : 'table';
  if (sec === 'tea') view = a ? teaSession(root, env2, a) : teaSetup(root, env2);
  else if (sec === 'puzzle') view = a ? (b ? puzzleSeat(root, env2, a, b) : puzzleSeats(root, env2, a)) : puzzleIntro(root, env2);
  else view = tableView(root, env2);
  root.scrollTop = 0;
  root.classList.remove('cafe-in'); void root.offsetWidth; root.classList.add('cafe-in');
}

export default {
  async mount(el, ctx, params) {
    await ctx.ui.css('css/cafe.css');
    env = { ctx, clock: makeClock(), fake: isFake() };
    root = ctx.util.h('<div class="cafe" data-cafe-root></div>');
    el.append(root);
    render(params);
  },
  route(params) { if (root) render(params); },
  unmount() {
    try { view?.destroy(); } finally { view = null; root = null; env = null; }
  },
};
