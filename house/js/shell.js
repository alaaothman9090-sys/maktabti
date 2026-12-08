// Minimal starter shell (the shell owner replaces this with the full experience).
import { route, WINGS, $, esc } from './core.js';
$('#wings').innerHTML = `<a href="#/">الصالة</a>` + WINGS.map(w => `<a href="#/${w.route}" style="--c:${w.color}">${esc(w.short)}</a>`).join('');
addEventListener('hashchange', route);
route();
