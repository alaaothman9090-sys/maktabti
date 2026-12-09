// The café table: the home of the place. An illustrated marble table under a warm lamp, with the menu board
// on the wall and the two games as order tickets.
import { esc } from '../../core/util.js';
import { cafeScene, teaGlass } from './art.js';
import { drawShape } from './shape.js';
import { head, mins } from './bits.js';

const MENU = [['شاي', 'قرشين'], ['قهوة مظبوط', '٣ قروش'], ['ينسون', 'قرشين'], ['سحلب', '٥ قروش'], ['كركديه', '٣ قروش']];

export function tableView(host, { ctx }) {
  const today = ctx.memories.minutesOn();
  const glass = teaGlass(30, 62, { id: 'ico', h: 34, top: 11, bottom: 8.5, fill: .8, steam: true });
  host.innerHTML = `${head({ back: '#/', backText: 'ارجع للحارة' })}
    <div class="cafe-scene">
      ${cafeScene({ day: new Date().getDate() })}
      <div class="cafe-menu" role="img" aria-label="لوحة المشاريب">
        <h2>المشاريب</h2>
        <ul>${MENU.map(([a, b]) => `<li><span>${esc(a)}</span><i></i><b>${esc(b)}</b></li>`).join('')}</ul>
        <p>والموبايل على وشّه</p>
      </div>
    </div>
    <nav class="cafe-games" aria-label="ألعاب القهوة">
      <a class="cafe-game" href="#/cafe/tea" data-game="tea">
        <span class="cafe-game-ico"><svg viewBox="0 0 60 70" aria-hidden="true"><defs>${glass.defs}</defs>${glass.body}</svg></span>
        <span class="cafe-game-txt"><b>اللي يرفع موبايله يدفع الشاي</b>
        <small>كلّه يقلب موبايله على وشّه في نفس الدقيقة، واللي يرفعه الأول يعزم القعدة.</small></span>
        <span class="cafe-game-go" aria-hidden="true">←</span></a>
      <a class="cafe-game cafe-game-2" href="#/cafe/puzzle" data-game="puzzle">
        <span class="cafe-game-ico">${drawShape([[0, 0, 0], [1, 0, 0], [1, 1, 0], [1, 0, 1]], { floor: false, size: 2.2 })}</span>
        <span class="cafe-game-txt"><b>فزورة اللمّة</b>
        <small>شكل واحد، وكل موبايل شايف ضِلّه من ناحية. مش هتتحل غير لما تتكلموا مع بعض.</small></span>
        <span class="cafe-game-go" aria-hidden="true">←</span></a>
    </nav>
    <p class="cafe-today hand">${today > 0 ? `النهارده رجعلك <b>${esc(mins(today))}</b> من عمرك` : 'لسه ما قلبتش الموبايل النهارده. اطلب شاي وابدأ قعدة.'}</p>`;
  return { destroy() {} };
}
