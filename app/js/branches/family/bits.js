// Shared bits of grandpa's house: the header sign, the interview questions, labels and formats.
import { esc, ar, hash, dayKey } from '../../core/util.js';

export const WHO_MAX = 30;
/** One tape holds 10 minutes. ?fast=1 (tests only) makes it 3 seconds. */
export const CAP_MS = new URLSearchParams(location.search).get('fast') === '1' ? 3000 : 10 * 60 * 1000;
export const MIC_NOTE = 'الصوت بيتسجّل ويتحفظ على الموبايل ده بس. محدش غيرك بيسمعه.';

/** The brass name plate at the top of every view. */
export const head = (title, sub, back = { href: '#/', text: 'ارجع للحارة' }) =>
  `<header class="family-head"><div class="family-sign"><h1 data-family-title>${esc(title)}</h1><span>${esc(sub)}</span></div><a class="btn dark back family-back" href="${esc(back.href)}">${esc(back.text)} ←</a></header>`;

export const WHO_CHIPS = ['جدّو', 'تيتة', 'ماما', 'بابا', 'خالتي', 'عمّي'];

/** Interview questions, one card at a time. */
export const QUESTIONS = [
  'احكيلي عن أول بيت سكنت فيه. كان شكله إيه؟',
  'كنتوا بتلعبوا إيه وانتوا صغيرين؟',
  'إيه الأكلة اللي بتفكرك بأمك؟',
  'فاكر أول يوم ليك في المدرسة؟ مين اللي وصّلك؟',
  'الشارع اللي اتربيت فيه كان عامل إزاي؟ ومين كانوا الجيران؟',
  'إزاي اتعرفت على شريك عمرك أول مرة؟',
  'احكيلي عن يوم فرحك. إيه اللي لسه فاكره منه؟',
  'كنتوا بتقضّوا العيد إزاي زمان؟',
  'إيه أول شغلانة اشتغلتها؟ وأول قبض صرفته في إيه؟',
  'احكيلي عن موقف ضحكت فيه من قلبك ولسه فاكره.',
  'إيه الأغنية اللي لما تسمعها ترجعك لأيام زمان؟ وليه هي بالذات؟',
  'أول مرة شفت فيها تليفزيون كانت إمتى؟ وكنتوا بتسمعوا إيه في الراديو؟',
  'إيه أصعب حاجة عدّت عليك؟ وعدّيتها إزاي؟',
  'لو تقدر ترجع يوم واحد من عمرك، تختار أنهي يوم؟',
  'إيه النصيحة اللي نفسك كل اللي في العيلة يفتكروها؟',
  'احكيلي عن جدّك وجدّتك انت. كانوا عاملين إزاي؟',
  'رمضان زمان في البيت كان شكله إيه؟',
  'كنت بتحلم تطلع إيه لما تكبر؟',
  'إيه أكتر حاجة اتغيّرت في الدنيا من وانت صغير؟',
  'مين كان صاحبك الأنتيم أيام المدرسة؟ لسه بتشوفوا بعض؟',
  'إيه الحاجة اللي كنت بتعرف تعملها بإيدك وبتحبها؟',
  'احكيلي عن أول مرة سافرت فيها. رحت فين ومع مين؟',
  'إيه الحكاية اللي فضلت تتحكي في العيلة لحد ما بقت زي الحدوتة؟',
  'تعرف حكاية اسمي؟ مين اللي اختاره؟',
];

/** The 'who' label is user text: one line, no control characters, at most 30 characters. */
export const cleanWho = s => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, WHO_MAX);

export function dateText(ms, o = { day: 'numeric', month: 'long', year: 'numeric' }) {
  try { return new Intl.DateTimeFormat('ar-EG-u-nu-arab', o).format(new Date(ms)); }
  catch { const d = new Date(ms); return ar(`${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`); }
}
export function durText(ms) { const s = Math.max(0, Math.floor((Number(ms) || 0) / 1000)); return ar(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); }

export function tapesCount(n) {
  if (n === 1) return 'شريط واحد';
  if (n === 2) return 'شريطين';
  return n >= 3 && n <= 10 ? `${ar(n)} شرايط` : `${ar(n)} شريط`;
}

const TINTS = ['var(--brick)', 'var(--teal-d)', 'var(--mustard-d)', 'var(--dusk)', 'var(--olive)', 'var(--rose)'];
export const tint = key => TINTS[hash(key) % TINTS.length];
/** A small hand-placed tilt, the same for the same tape on every visit. */
export const tilt = key => `${((hash(`t${key}`) % 7) - 3) * 0.8}deg`;

export const newId = () => `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
export const okId = id => typeof id === 'string' && /^[a-z0-9]{4,40}$/i.test(id);

export function extFor(mime = '') {
  const m = String(mime).toLowerCase();
  return m.includes('mp4') || m.includes('aac') ? 'm4a' : m.includes('ogg') ? 'ogg' : m.includes('wav') ? 'wav' : 'webm';
}
// Download names stay ASCII (some browsers drop non-Latin names and save a bare "download"), so the label is
// written the way Egyptians type Arabic in Latin letters ("Franco"): جدّو → gdo.
const FRANCO = { 'ا': 'a', 'أ': 'a', 'إ': 'e', 'آ': 'a', 'ء': '2', 'ؤ': '2', 'ئ': '2', 'ب': 'b', 'ت': 't', 'ث': 's', 'ج': 'g', 'ح': '7', 'خ': '5', 'د': 'd', 'ذ': 'z', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': '3', 'غ': 'gh', 'ف': 'f', 'ق': '2', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'ة': 'a', 'و': 'o', 'ي': 'y', 'ى': 'a', ' ': '-' };
const franco = s => [...String(s).toLowerCase()].map(c => FRANCO[c] ?? c).join('').replace(/[^a-z0-9-]+/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 24);
export function fileName(t) {
  return `shreet-${franco(cleanWho(t.who)) || 'el3eila'}-${dayKey(new Date(t.at || Date.now()))}.${extFor(t.mime)}`;
}
