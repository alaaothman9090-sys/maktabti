// Drawn pieces of the post office: stamp motifs, the stamp, the postmark, the wax seal, the envelope.
// Every function returns markup built only from our own constants; letter text always goes through esc().
import { esc, ar } from '../../core/util.js';
import { COLOUR_VARS, VALUE_TEXT, MOTIF_NAMES, dateText, sentAt, arrivesAt } from './letter.js';

// Motifs on a 60×60 grid. post-k: ink fill, post-l: paper fill, post-s: ink line, post-sl: paper line,
// post-ls: paper fill with an ink line. The ink is the stamp's frame colour (currentColor).
export const MOTIF_SVG = {
  palm: `<circle class="post-l" cx="45" cy="15" r="8"/>
    <path class="post-k" d="M29.5 57C30.5 46 30 35 32.2 24.5l2.4.3C33.4 35 34 46 34.5 57z"/>
    <path class="post-sl" d="M31 50h3M30.8 44h3M31 38h3M31.6 32h2.4"/>
    <path class="post-k" d="M33.5 24C27 16 17 15 8 21c9-2.5 17-1 24.5 5zM33.5 24C40 16 50 15 58 21c-9-2.5-17-1-23.5 5zM33.5 24C29 16 23 9 14 8c8 4 13 10 18 17.5zM33.5 24C37 16 43 9 51 7c-7 5-12 11-16 18.5zM33.5 24C26 25 20 31 18 39c5-7 10-11 15-13zM33.5 24C41 25 47 31 49 39c-5-7-10-11-15-13z"/>
    <circle class="post-k" cx="31.2" cy="27.6" r="1.6"/><circle class="post-k" cx="35.6" cy="27.6" r="1.6"/>
    <path class="post-k" d="M0 57Q30 51 60 57v3H0z"/>`,
  felucca: `<path class="post-s" d="M34 44V14"/>
    <path class="post-ls" d="M13 38L52 6l-15 36z"/>
    <path class="post-s" d="M10 40.5L55 4"/>
    <path class="post-k" d="M5 44h50l-7 7H12z"/>
    <path class="post-s" d="M40 22q2-2 4 0q2-2 4 0M8 16q2-2 4 0q2-2 4 0"/>
    <path class="post-s" d="M2 56q4-2.5 8 0t8 0t8 0t8 0t8 0t8 0t8 0"/>`,
  pigeon: `<path class="post-k" d="M10 36c2-9 10-14 19-13 2-6 7-9 12-7 3 1 5 4 5 7l6 2-6 2c0 8-5 15-14 17l-2 2c-6 1-14-1-20-10z"/>
    <path class="post-k" d="M11 36l-8-3 1 6 7 0z"/>
    <path class="post-l" d="M15 34c6-6 15-7 23-3-7 3-15 5-23 3z"/>
    <path class="post-s" d="M18 38c6 0 12-1 17-4"/>
    <circle class="post-l" cx="41" cy="20" r="1.6"/>
    <path class="post-s" d="M27 45l-1 7M32 44l1 8"/>
    <path class="post-k" d="M2 52h56v3H2z"/>`,
  minaret: `<path class="post-k" d="M25 58V37h10v21zM22.5 37h15l-1.5-2.5h-12zM26.5 34.5V23h7v11.5zM24.5 23h11l-1.5-2.5h-8zM27.5 20.5V15h5v5.5z"/>
    <path class="post-k" d="M30 6c3.5 3 4 7 2.6 9h-5.2C26 13 26.5 9 30 6z"/>
    <path class="post-s" d="M30 6V2"/>
    <rect class="post-l" x="29" y="42" width="2" height="6" rx="1"/><rect class="post-l" x="29.2" y="27" width="1.6" height="4" rx=".8"/>
    <path class="post-k" d="M2 58v-9c0-6 12-6 12 0v9zM40 58V46h18v12z"/>
    <rect class="post-l" x="44" y="50" width="3" height="4"/><rect class="post-l" x="51" y="50" width="3" height="4"/>`,
  cat: `<path class="post-k" d="M49 6a8 8 0 1 0 6 13 6.5 6.5 0 1 1-6-13z"/>
    <path class="post-k" d="M12 11l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z"/>
    <path class="post-k" d="M21 54c-4-9-2-17 4-21l-2-11 5.5 5c2-.7 4-.7 6 0l5.5-5-2 11c6 4 8 12 4 21z"/>
    <path class="post-k" d="M41 53c9 0 13-6 11-12-.7-2-3-1.5-2.4.5 1 3.5-1.6 8-8.6 8.5z"/>
    <circle class="post-l" cx="28" cy="31.5" r="1.3"/><circle class="post-l" cx="35" cy="31.5" r="1.3"/>
    <rect class="post-k" x="2" y="54" width="56" height="6"/>
    <path class="post-sl" d="M8 57h6M20 57h6M32 57h6M44 57h6"/>`,
  lantern: `<circle class="post-s" cx="30" cy="5" r="2.6"/>
    <path class="post-k" d="M21 15l9-7.5 9 7.5z"/><rect class="post-k" x="20" y="15" width="20" height="3" rx="1"/>
    <path class="post-k" d="M20.5 18h19L36 40H24z"/>
    <path class="post-l" d="M23.5 20.5h13l-2.3 17h-8.4z"/>
    <path class="post-k" d="M30 24c2.5 4 3 7 0 10.5-3-3.5-2.5-6.5 0-10.5z"/>
    <path class="post-k" d="M23 40h14l-3.5 6h-7zM28 46h4l-2 5z"/>
    <path class="post-s" d="M12 26H6M54 26h-6M14 14l-4-4M46 14l4-4M14 38l-4 4M46 38l4 4"/>`,
  tea: `<path class="post-s" d="M24 17c-3-4 3-6 0-10M31 17c-3-4 3-6 0-10"/>
    <path class="post-ls" d="M19 20h22l-3.5 30h-15z"/>
    <path class="post-k" d="M20.1 29h19.8l-2.4 21h-15z"/>
    <path class="post-sl" d="M24 33l1.4 13"/>
    <path class="post-k" d="M37 14l8 31-1.7.5-7.9-30.9z"/>
    <ellipse class="post-k" cx="30" cy="53" rx="17" ry="3.6"/>`,
  sun: `<path class="post-s" d="M30 13V6M17 18l-4-4M43 18l4-4M11 31H5M49 31h6"/>
    <path class="post-k" d="M15 33a15 15 0 0 1 30 0z"/>
    <rect class="post-k" x="0" y="33" width="60" height="1.6"/>
    <rect class="post-k" x="21" y="38" width="18" height="2.2" rx="1.1"/><rect class="post-k" x="24" y="43" width="12" height="2.2" rx="1.1"/><rect class="post-k" x="27" y="48" width="6" height="2.2" rx="1.1"/>
    <path class="post-s" d="M3 40q3-2 6 0M51 40q3-2 6 0M6 47q3-2 6 0M48 47q3-2 6 0M12 54q3-2 6 0M42 54q3-2 6 0"/>
    <path class="post-s" d="M7 33v-7m0 0l-4 2m4-2l4 2m-4-2l-3-3m3 3l3-3M53 33v-6m0 0l-3.5 2m3.5-2l3.5 2m-3.5-2l-2.5-3m2.5 3l2.5-3"/>`,
};

export const motif = (m, cls = 'post-art') => `<svg class="${cls}" viewBox="0 0 60 60" aria-hidden="true">${MOTIF_SVG[m] || ''}</svg>`;

/** The stamp: perforated paper, engraved frame in the chosen colour, the motif and its value. */
export function stamp({ m, c, p }, { label = true } = {}) {
  const name = `طابع ${MOTIF_NAMES[m] || ''} ${VALUE_TEXT[p] || ''}`;
  return `<span class="post-stamp" style="--sc:${COLOUR_VARS[c] || 'var(--brick)'}" data-m="${esc(m)}" ${label ? `role="img" aria-label="${esc(name)}"` : 'aria-hidden="true"'}>
    <span class="post-stamp-in"><span class="post-stamp-top">بوستة زمان</span>${motif(m)}<span class="post-stamp-val">${esc(VALUE_TEXT[p] || '')}</span></span>
  </span>`;
}

let uid = 0;
/** Round date cancel «بوستة زمان» with wavy lines, for a letter sent at ms. */
export function postmark(ms) {
  const id = `post-arc-${++uid}`, y = new Date(ms).getFullYear();
  const wave = y0 => `M0 ${y0}q9-6 18 0t18 0t18 0t18 0t14 0`;
  return `<svg class="post-mark" viewBox="0 0 170 90" aria-hidden="true">
    <path class="post-mark-wave" d="${[24, 36, 48, 60].map(wave).join('')}"/>
    <circle class="post-mark-ring" cx="125" cy="45" r="38"/><circle class="post-mark-ring" cx="125" cy="45" r="25"/>
    <path id="${id}" d="M95 45a30 30 0 0 1 60 0" fill="none"/>
    <text class="post-mark-t"><textPath href="#${id}" startOffset="50%" text-anchor="middle">بوستة زمان</textPath></text>
    <text class="post-mark-d" x="125" y="45" text-anchor="middle">${esc(dateText(ms, { day: 'numeric', month: 'long' }))}</text>
    <text class="post-mark-y" x="125" y="59" text-anchor="middle">${esc(ar(y))}</text>
  </svg>`;
}

// A wax blob: 18 points around a circle, smoothed with quadratic curves.
const BLOB = (() => {
  const p = Array.from({ length: 18 }, (_, i) => {
    const a = i / 18 * Math.PI * 2, r = 26.5 + (i % 2 ? 2.2 : -.8) + (i % 5 === 0 ? -1.6 : 0);
    return [30 + Math.cos(a) * r, 30 + Math.sin(a) * r];
  });
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], f = n => n.toFixed(1);
  let d = `M${mid(p[17], p[0]).map(f).join(' ')}`;
  p.forEach((q, i) => { d += `Q${f(q[0])} ${f(q[1])} ${mid(q, p[(i + 1) % 18]).map(f).join(' ')}`; });
  return d + 'Z';
})();
export const seal = () => `<svg class="post-seal-svg" viewBox="0 0 60 60" aria-hidden="true">
  <path class="post-seal-b" d="${BLOB}"/><circle class="post-seal-r" cx="30" cy="30" r="17"/>
  <ellipse class="post-seal-hi" cx="22" cy="19" rx="8" ry="4" transform="rotate(-30 22 19)"/>
  <text class="post-seal-t" x="30" y="38" text-anchor="middle">ز</text></svg>`;

/** A note under slow mail, like the rubber stamps on old envelopes. */
function slowNote(L) {
  const d = L.a - L.s;
  return d > 2 * 1440 ? 'على مهله' : d > 0 ? 'يوصل الصبح' : '';
}

/** The envelope front: airmail stripes, stamp, postmark, address. */
export function envFront(L, { mark = true } = {}) {
  const note = slowNote(L);
  return `<div class="post-env-face post-env-front">
    <span class="post-env-stampwrap">${stamp(L)}</span>
    <span class="post-env-mark"${mark ? '' : ' hidden'}>${postmark(sentAt(L))}</span>
    ${note ? `<span class="stamp post-env-note">${esc(note)}</span>` : ''}
    <span class="post-env-to"><small>إلى</small> <b>${esc(L.t || 'حد غالي')}</b></span>
    <span class="post-env-from"><small>من</small> ${esc(L.f || 'حد فاكرك')}</span>
  </div>`;
}

/** Envelope with both faces. side: 'front' (stamp) or 'back' (flap and seal). open: flap open, no seal. */
export function envelope(L, { side = 'front', open = false, mark = true } = {}) {
  return `<div class="post-env" data-side="${side}">
    <div class="post-env-card">
      ${envFront(L, { mark })}
      <div class="post-env-face post-env-back">
        <span class="post-env-inside"></span>
        <span class="post-env-letter"></span>
        <svg class="post-env-pocket" viewBox="0 0 330 210" preserveAspectRatio="none" aria-hidden="true">
          <path class="post-pk-side" d="M0 0L150 120L0 210zM330 0L180 120L330 210z"/><path class="post-pk-bot" d="M0 210L165 98L330 210z"/>
        </svg>
        <span class="post-env-flap${open ? ' is-open' : ''}"><svg viewBox="0 0 330 126" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H330L165 126z"/></svg></span>
        <span class="post-env-seal"${open ? ' hidden' : ''}>${seal()}</span>
      </div>
    </div>
  </div>`;
}

export const sealHalves = () => `<span class="post-env-seal post-seal-half" data-h="1">${seal()}</span><span class="post-env-seal post-seal-half" data-h="2">${seal()}</span>`;

/** Small icons drawn in paper colour inside the counter windows. */
export const ICONS = {
  write: `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 10h22v30H8z"/><path d="M12 17h14M12 22h14M12 27h10"/><path d="M40 8l4 4-16 18-6 2 2-6z"/></svg>`,
  box: `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 20h30v20H6zM6 20l15 11 15-11"/><path d="M12 12h30v20" opacity=".7"/></svg>`,
  idea: `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 8h28v32H10z"/><path d="M19 18c0-4 10-4 10 1 0 4-5 4-5 8M24 32v1"/></svg>`,
};

/** A torn, rained-on envelope for broken links. */
export const TORN = `<svg class="post-torn-art" viewBox="0 0 200 120" aria-hidden="true">
  <path class="post-torn-env" d="M20 22h160v82H20z"/>
  <path class="post-torn-flap" d="M20 22l80 46 80-46"/>
  <path class="post-torn-rip" d="M112 22l-8 14 10 8-12 12 9 10-7 14 6 12 -6 12h76V22z"/>
  <path class="post-torn-line" d="M112 22l-8 14 10 8-12 12 9 10-7 14 6 12-6 12"/>
  <path class="post-torn-drop" d="M42 74c-4 6-4 10 0 10s4-4 0-10zM60 88c-3 4-3 7 0 7s3-3 0-7z"/>
</svg>`;

/** Web Animations helper: runs, keeps the final frame as inline style, never rejects. */
export function run(node, frames, ms, easing = 'cubic-bezier(.2,.8,.2,1)') {
  if (!node || !node.animate) return Promise.resolve();
  const a = node.animate(frames, { duration: Math.max(0, ms), easing, fill: 'forwards' });
  return a.finished.then(() => { try { a.commitStyles(); } catch {} a.cancel(); }, () => {});
}
export const EASE_PAPER = 'cubic-bezier(.3,1.25,.5,1)';

/** The opened letter on lined paper, in handwriting. */
export function letterArticle(L) {
  return `<article class="post-letter" data-post-letter>
    <header class="post-letter-head">
      <span class="post-letter-date">${esc(dateText(sentAt(L), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</span>
      <span class="post-letter-stamp">${stamp(L)}</span>
    </header>
    ${L.t ? `<p class="post-letter-to">إلى ${esc(L.t)}،</p>` : ''}
    <div class="post-letter-body" data-post-body>${esc(L.b)}</div>
    ${L.f ? `<p class="post-letter-from"><small>من</small> <span data-post-from>${esc(L.f)}</span></p>` : ''}
  </article>`;
}

export const arrivalText = L => dateText(arrivesAt(L), { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
