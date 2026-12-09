// Small sounds for the room, made with WebAudio (no files). The context is only created inside a user
// gesture, and nothing plays when the owner turned sound off in the drawer (ctx.store 'sound').
export function makeSound(store) {
  let ac = null;
  const enabled = () => store.get('sound', true) !== false;

  /** Call from a click/pointer handler: creates or resumes the audio context. */
  function unlock() {
    if (!enabled()) return null;
    // a touch pointerdown is not a user activation: wait for the click instead of making Chrome complain
    const active = !navigator.userActivation || navigator.userActivation.isActive;
    try {
      if (!ac) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC || !active) return null; ac = new AC(); }
      if (ac.state === 'suspended' && active) ac.resume().catch(() => {});
    } catch { ac = null; }
    return ac;
  }
  const ready = () => (enabled() && ac && ac.state !== 'closed' ? ac : null);

  function noiseBuffer(sec) {
    const n = Math.max(1, Math.floor(ac.sampleRate * sec)), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }
  function noise(sec, { type = 'bandpass', freq = 1800, q = 0.8, gain = 0.12, attack = 0.005, curve } = {}) {
    const a = ready(); if (!a) return;
    const src = a.createBufferSource(); src.buffer = noiseBuffer(sec);
    const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = a.createGain(), t = a.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    if (curve) curve(g.gain, t, sec);
    g.gain.exponentialRampToValueAtTime(0.0001, t + sec);
    src.connect(f).connect(g).connect(a.destination);
    src.start(t); src.stop(t + sec + 0.02);
  }
  function sine(freq, sec, gain = 0.06, type = 'sine') {
    const a = ready(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.03);
    g.gain.setValueAtTime(gain, t + Math.max(0.04, sec - 0.08));
    g.gain.exponentialRampToValueAtTime(0.0001, t + sec);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + sec + 0.02);
  }

  return {
    unlock,
    /** paper ripping along the perforation */
    tear() { noise(0.42, { freq: 2600, q: 0.6, gain: 0.22, attack: 0.01, curve: (g, t) => { for (let i = 1; i < 9; i++) g.setValueAtTime(0.05 + Math.random() * 0.2, t + i * 0.035); } }); },
    /** a bakelite knob click */
    click() { noise(0.05, { type: 'highpass', freq: 2500, q: 0.5, gain: 0.16, attack: 0.002 }); },
    /** soft static (between programmes, the radio warming) */
    hiss(sec = 0.35, gain = 0.05) { noise(sec, { type: 'bandpass', freq: 3200, q: 0.4, gain, attack: 0.03 }); },
    /** the 1 kHz tone of the end-of-broadcast test pattern */
    tone(sec = 2.4) { sine(1000, sec, 0.05); },
    /** the low hum of a valve set warming up */
    hum(sec = 1.2) { sine(100, sec, 0.025, 'triangle'); },
    page() { noise(0.22, { type: 'lowpass', freq: 1400, q: 0.3, gain: 0.08, attack: 0.04 }); },
    close() { try { ac?.close(); } catch {} ac = null; },
  };
}
