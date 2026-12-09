// The cassette recorder: bakelite body with brass trim, a VU meter fed by a real AnalyserNode, a cassette whose
// reels turn, a progress line and piano keys. makeDeck() only draws; rec.js and shelf.js drive it.
import { h, clamp } from '../../core/util.js';
import { cassette, packR, vuMeter, ICON } from './art.js';
import { durText } from './bits.js';

const NAMES = { rec: 'سجّل', play: 'اسمع', pause: 'استنّى', stop: 'وقّف' };

export function makeDeck({ keys = ['rec', 'play', 'pause', 'stop'], tape = {}, total = 0 } = {}) {
  const el = h(`<div class="family-deck" data-family-deck data-state="idle">
    <div class="family-deck-top">
      <div class="family-vu">${vuMeter()}</div>
      <div class="family-deck-plate"><b>صوت البيت</b><span class="family-deck-model">مسجّل كاسيت · موديل ${'٧٤'}</span>
        <span class="family-deck-count"><i class="family-deck-lamp" aria-hidden="true"></i><bdi data-family-count>${durText(0)}</bdi></span></div>
    </div>
    <div class="family-deck-mid">
      <div class="family-deck-grille" aria-hidden="true"></div>
      <div class="family-deck-door">${cassette({ ...tape, big: true })}</div>
    </div>
    <div class="family-deck-prog" aria-hidden="true"><bdi data-family-at>${durText(0)}</bdi><span class="family-deck-bar"><span data-family-bar></span></span><bdi data-family-total>${durText(total)}</bdi></div>
    <div class="family-keys" role="group" aria-label="أزرار المسجّل">${keys.map(k => `<button class="family-key" type="button" data-key="${k}" aria-pressed="false"><span class="family-key-cap">${ICON[k]}</span><span class="family-key-name">${NAMES[k]}</span></button>`).join('')}</div>
  </div>`);
  const $ = s => el.querySelector(s);
  const needle = $('.family-vu-needle'), packA = $('[data-pack="a"]'), packB = $('[data-pack="b"]'), bar = $('[data-family-bar]');
  const count = $('[data-family-count]'), at = $('[data-family-at]'), tot = $('[data-family-total]');
  let an = null, buf = null, raf = 0, level = 0, dead = false;

  function loop() {
    raf = 0;
    if (dead) return;
    let v = 0;
    if (an) {
      an.getByteTimeDomainData(buf);
      let s = 0;
      for (let i = 0; i < buf.length; i++) { const x = (buf[i] - 128) / 128; s += x * x; }
      const db = 20 * Math.log10(Math.sqrt(s / buf.length) + 1e-6);
      v = clamp((db + 52) / 46, 0, 1);
    }
    // a real VU needle: quick to rise, slow to fall
    level = v > level ? level + (v - level) * 0.5 : level + (v - level) * 0.12;
    needle.style.transform = `rotate(${(-46 + level * 90).toFixed(1)}deg)`;
    if (an || level > 0.004) raf = requestAnimationFrame(loop);
  }

  return {
    el,
    /** idle | asking | rec | recpause | saving | play | pause */
    state(s) {
      el.dataset.state = s;
      for (const b of el.querySelectorAll('[data-key]')) {
        const k = b.dataset.key;
        b.setAttribute('aria-pressed', String(k === 'rec' ? s === 'rec' || s === 'recpause' : k === 'play' ? s === 'play' : k === 'pause' ? s === 'pause' || s === 'recpause' : false));
      }
    },
    enable(map) { for (const [k, on] of Object.entries(map)) { const b = el.querySelector(`[data-key="${k}"]`); if (b) b.disabled = !on; } },
    label(who, date) { const w = el.querySelector('[data-family-who]'), d = el.querySelector('[data-family-date]'); if (w) w.textContent = who; if (d && date != null) d.textContent = date; },
    total(ms) { tot.textContent = durText(ms); },
    progress(ms, of) {
      const p = of > 0 ? clamp(ms / of, 0, 1) : 0;
      packA.setAttribute('r', packR(1 - p)); packB.setAttribute('r', packR(p));
      bar.style.transform = `scaleX(${p.toFixed(4)})`;
      count.textContent = at.textContent = durText(ms);
    },
    /** Feed the needle from an AnalyserNode (null lets it fall back to rest). */
    meter(node) {
      an = node || null; buf = an ? new Uint8Array(an.fftSize) : null;
      if (!raf && !dead) raf = requestAnimationFrame(loop);
    },
    destroy() { dead = true; an = null; cancelAnimationFrame(raf); raf = 0; },
  };
}

const AC = () => window.AudioContext || window.webkitAudioContext;

/** Play one tape in the deck. The audio plays from an object URL that is revoked in destroy(). */
export function makePlayer(deck, tape, { onState = () => {}, onError = () => {} } = {}) {
  const url = URL.createObjectURL(tape.blob);
  const audio = new Audio();
  audio.preload = 'auto';
  audio.src = url;
  let ac = null, raf = 0, dead = false;
  const total = () => (Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration * 1000 : tape.dur) || 1;
  const draw = () => deck.progress(audio.currentTime * 1000, total());
  const loop = () => { draw(); raf = requestAnimationFrame(loop); };
  const halt = () => { cancelAnimationFrame(raf); raf = 0; };
  const set = s => { if (!dead) onState(s); };
  const onEnded = () => { halt(); deck.progress(total(), total()); deck.meter(null); set('idle'); };
  const onErr = () => { if (dead) return; halt(); deck.meter(null); set('idle'); onError(); };
  audio.addEventListener('ended', onEnded);
  audio.addEventListener('error', onErr);

  function wire() {
    const C = AC();
    if (!C) return;
    try {
      ac = new C();
      const an = ac.createAnalyser(); an.fftSize = 1024;
      ac.createMediaElementSource(audio).connect(an); an.connect(ac.destination);
      deck.meter(an);
    } catch { try { ac?.close(); } catch {} ac = null; }
  }
  async function play() {
    if (dead) return;
    if (!ac) wire();
    try { ac?.resume().catch(() => {}); } catch {} // not awaited: play() must start inside the tap (iOS)
    if (audio.ended) audio.currentTime = 0;
    try { await audio.play(); } catch (e) { if (!dead && e?.name !== 'AbortError') onErr(); return; }
    if (dead) { audio.pause(); return; }
    set('play');
    if (!raf) loop();
  }
  function pause() { audio.pause(); halt(); draw(); set('pause'); }
  function stop() { audio.pause(); try { audio.currentTime = 0; } catch {} halt(); deck.progress(0, total()); set('idle'); }
  function destroy() {
    dead = true; halt();
    audio.removeEventListener('ended', onEnded); audio.removeEventListener('error', onErr);
    try { audio.pause(); audio.removeAttribute('src'); audio.load(); } catch {}
    URL.revokeObjectURL(url);
    try { ac?.close().catch(() => {}); } catch {}
    ac = null; deck.meter(null);
  }
  return { play, pause, stop, destroy };
}

/** Save a tape to the phone: an object URL and <a download>. Nothing is uploaded. Returns a cleanup. */
export function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener'; a.style.display = 'none';
  document.body.append(a); a.click(); a.remove();
  let done = false;
  const free = () => { if (!done) { done = true; clearTimeout(t); URL.revokeObjectURL(url); } };
  const t = setTimeout(free, 8000);
  return free;
}
