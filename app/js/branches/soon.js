// «المحل مقفول»: shown for places that are planned but not built yet.
import { h, esc } from '../core/util.js';

export default {
  mount(el, ctx) {
    const p = ctx.entry;
    el.append(h(`<section class="soon" style="background:${p.tint}" data-soon="${esc(p.id)}">
      <div class="paper edge">
        <span class="stamp">قريّب</span>
        <h1>${esc(p.name)}</h1>
        <p class="hand" style="font-size:22px">المحل مقفول دلوقتي، صاحبه بيجهّزه.</p>
        <p class="muted">${esc(p.blurb)}</p>
        <a class="btn primary" href="#/">ارجع للحارة</a>
      </div></section>`));
  },
  unmount() {},
};
