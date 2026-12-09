// Shared bits of the post office: the header sign, the writing prompts, the drawer of received letters.
import { esc } from '../../core/util.js';
import { clean, letterId, now } from './letter.js';

/** The enamel sign at the top of every view. */
export const head = (title, sub, back = { href: '#/', text: 'ارجع للحارة' }) =>
  `<header class="post-head"><div class="post-sign"><h1>${esc(title)}</h1><span>${esc(sub)}</span></div><a class="btn dark back post-back" href="${esc(back.href)}">${esc(back.text)} ←</a></header>`;

/** For when you do not know what to write. */
export const PROMPTS = [
  'احكيله عن ريحة شمّيتها النهارده ورجّعتك لزمان.',
  'قوله على حاجة عملها زمان، ولسه فاكرها لحد النهارده.',
  'اكتبله عن أكلة نفسك تاكلوها سوا تاني.',
  'احكيله عن مكان كنتوا بتروحوه، وإيه اللي اتغيّر فيه.',
  'قوله على جملة كان بيقولها ولسه بترن في ودنك.',
  'احكيله يومك النهارده، بالتفصيل الممل.',
  'احكيله عن حاجة صغيرة فرّحتك الأسبوع ده.',
  'اسأله سؤال عمرك ما سألتهوله.',
  'اوصفله المنظر اللي قدامك دلوقتي من الشباك.',
  'قوله على حاجة اتعلمتها منه من غير ما يقصد.',
  'احكيله عن أغنية سمعتها في الشارع وافتكرته.',
  'اكتبله الكلمة اللي كان نفسك تقولها ومقلتهاش.',
];

const CAP = 100;
/** Received letters, newest first, re-checked like any payload. */
export function loadBox(store) {
  const raw = store.get('box', []);
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, CAP).map(x => {
    const L = x && typeof x === 'object' ? clean({ ...x, v: 1 }) : null;
    return L && Number.isFinite(x.r) ? { ...L, id: letterId(L), r: x.r } : null;
  }).filter(Boolean);
}
/** Keep a letter: only what was in it, plus when it was received. */
export function keep(store, L) {
  const id = letterId(L), box = loadBox(store);
  if (box.some(x => x.id === id)) return false;
  box.unshift({ ...L, id, r: now() });
  return store.set('box', box.slice(0, CAP));
}
export function drop(store, id) {
  store.set('box', loadBox(store).filter(x => x.id !== id));
}
