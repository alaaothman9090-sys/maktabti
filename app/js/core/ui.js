// Shared UI: toast, bottom sheet, stylesheet loader. All markup uses the components in css/base.css.
import { h, esc } from './util.js';

let toastEl, toastTimer;
export function toast(text, ms = 2600) {
  toastEl?.remove(); clearTimeout(toastTimer);
  toastEl = h(`<div class="toast paper" role="status">${esc(text)}</div>`);
  document.body.append(toastEl);
  // fade out this toast only: a newer one shown during the fade must not be removed with it
  const mine = toastEl;
  toastTimer = setTimeout(() => { mine.classList.add('out'); setTimeout(() => { mine.remove(); if (toastEl === mine) toastEl = null; }, 400); }, ms);
}

/** Open a bottom sheet. content: HTML string (already escaped) or a Node. Returns { el, close }. */
export function sheet(content, { label = '', onClose } = {}) {
  const wrap = h(`<div class="sheet-wrap"><div class="sheet paper" role="dialog" aria-modal="true" aria-label="${esc(label)}"><button class="sheet-x" aria-label="اقفل">×</button><div class="sheet-body"></div></div></div>`);
  const body = wrap.querySelector('.sheet-body');
  typeof content === 'string' ? (body.innerHTML = content) : body.append(content);
  const prev = document.activeElement;
  const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey); onClose?.(); prev?.focus?.(); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  wrap.addEventListener('click', e => { if (e.target === wrap) close(); });
  wrap.querySelector('.sheet-x').onclick = close;
  document.addEventListener('keydown', onKey);
  document.body.append(wrap);
  wrap.querySelector('.sheet-x').focus();
  return { el: wrap.querySelector('.sheet'), close };
}

const loaded = new Map();
/** Load a stylesheet once (path relative to app/). Resolves when it applies. */
export function css(path) {
  if (!loaded.has(path)) loaded.set(path, new Promise(res => {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL(`../../${path}`, import.meta.url).href;
    l.onload = l.onerror = res; document.head.append(l);
  }));
  return loaded.get(path);
}

/** Standard place header with the back ticket. Returns the header element. */
export function placeHead(title, { tint = 'var(--night)', back = 'ارجع للحارة' } = {}) {
  return h(`<header class="place-head" style="background:${tint}"><h1>${esc(title)}</h1><a class="btn dark back" href="#/">${esc(back)} ←</a></header>`);
}
