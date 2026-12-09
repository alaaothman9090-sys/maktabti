// Soft workshop sounds made with WebAudio (no files): the wheel's low hum, the wet «shhh» of hands on slow
// clay, a thud when it collapses, the kiln's roar and a small bloop for the glaze. Nothing plays before a touch.
// The on/off switch is the room's (localStorage 'zm:room:sound', JSON true/false); missing means on.
import { store } from '../../core/store.js';

export function makeSound(bus) {
  let ac = null, master, hum, wet, roar, on = store.get('room:sound', true) !== false;
  const offBus = bus?.on?.('sound', v => { on = v !== false; master?.gain.setTargetAtTime(on ? 0.9 : 0, ac.currentTime, 0.1); });

  function noise(seconds = 2) {
    const b = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    const s = ac.createBufferSource(); s.buffer = b; s.loop = true; return s;
  }
  function chain(src, type, freq, q = 0.7) {
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ac.createGain(); g.gain.value = 0;
    src.connect(f).connect(g).connect(master); src.start();
    return { f, g };
  }
  function init() {
    if (ac || !on) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ac = new AC(); } catch { ac = null; return; }
    master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
    hum = chain(noise(), 'lowpass', 160, 0.9);
    wet = chain(noise(), 'bandpass', 900, 0.6);
    roar = chain(noise(), 'lowpass', 420, 0.5);
  }
  const set = (node, v, tc = 0.15) => node && ac && node.g.gain.setTargetAtTime(on ? v : 0, ac.currentTime, tc);
  function tone(f0, f1, dur, vol, type = 'sine') {
    if (!ac || !on) return;
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
  }

  return {
    unlock() { init(); if (ac?.state === 'suspended') ac.resume().catch(() => {}); },
    /** spin 0..1 (wheel turning), touch 0..1 (calm hands on clay), speed 0..1 (how fast the hands move). */
    wheel(spin, touch, speed) {
      if (!ac) return;
      set(hum, spin * 0.05, 0.4);
      set(wet, touch * (0.05 + speed * 0.05), 0.08);
      if (wet) wet.f.frequency.setTargetAtTime(700 + speed * 900, ac.currentTime, 0.1);
    },
    kiln(level) { set(roar, level * 0.12, 0.5); },
    thud() { tone(140, 48, 0.5, 0.35); tone(90, 40, 0.7, 0.2, 'triangle'); },
    bloop() { tone(380, 170, 0.28, 0.16); setTimeout(() => tone(300, 150, 0.22, 0.08), 160); },
    chime() { tone(523, 520, 1.2, 0.07); setTimeout(() => tone(784, 780, 1.4, 0.05), 180); },
    plop() { tone(220, 90, 0.22, 0.18); },
    close() { offBus?.(); try { ac?.close(); } catch {} ac = null; },
  };
}
