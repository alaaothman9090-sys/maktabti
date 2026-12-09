// The alley's sound, made with WebAudio (no files): a soft wind bed, pigeons cooing by day, swifts at maghrib,
// crickets at night. Off until the user turns it on, and silent whenever sound is off in the room's drawer
// (localStorage "zm:room:sound"). The audio context is only created from a click (a real user activation).

const LOOK = 1.2;   // seconds of events scheduled ahead

export function makeAmbience({ allowed }) {
  let ac = null, out = null, bed = null, timer = 0, time = 'day', next = {};

  function start() {
    if (!allowed()) return false;
    try {
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ac = new AC();
        out = ac.createGain(); out.gain.value = 0.0001; out.connect(ac.destination);
        bed = windBed();
      }
      if (ac.state === 'suspended') ac.resume().catch(() => {});
    } catch { ac = null; return false; }
    const t = ac.currentTime;
    out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(Math.max(out.gain.value, 0.0001), t);
    out.gain.exponentialRampToValueAtTime(0.9, t + 2.5);
    next = { coo: t + 1.5, swift: t + 3, cricket: t + 0.5 };
    clearInterval(timer); timer = setInterval(tick, 400);
    setTime(time);
    return true;
  }

  function pause() {
    clearInterval(timer); timer = 0;
    if (!ac) return;
    const t = ac.currentTime;
    out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(Math.max(out.gain.value, 0.0001), t);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
  }

  function stop() {
    pause();
    const a = ac; ac = null; out = null; bed = null;
    if (a) setTimeout(() => { try { a.close(); } catch {} }, 700);
  }

  // brown noise through a low-pass whose cutoff drifts: distant wind and the hum of the city
  function windBed() {
    const n = ac.sampleRate * 4, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2; }
    // smooth the loop seam
    for (let i = 0; i < 2000; i++) { const k = i / 2000; d[n - 2000 + i] = d[n - 2000 + i] * (1 - k) + d[i] * k; }
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; f.Q.value = 0.4;
    const lfo = ac.createOscillator(), depth = ac.createGain();
    lfo.frequency.value = 0.07; depth.gain.value = 180; lfo.connect(depth).connect(f.frequency);
    const g = ac.createGain(); g.gain.value = 0.16;
    src.connect(f).connect(g).connect(out); src.start(); lfo.start();
    return g;
  }

  function setTime(name) {
    time = name;
    if (!ac || !bed) return;
    bed.gain.setTargetAtTime(name === 'night' ? 0.09 : 0.16, ac.currentTime, 1.5);
  }

  function tick() {
    if (!ac || !allowed()) { if (ac && !allowed()) pause(); return; }
    const t = ac.currentTime, until = t + LOOK;
    if (time !== 'night') while (next.coo < until) { coo(Math.max(next.coo, t + 0.05)); next.coo += 7 + Math.random() * 9; }
    else next.coo = t + 2;
    if (time === 'maghrib') while (next.swift < until) { swifts(Math.max(next.swift, t + 0.05)); next.swift += 6 + Math.random() * 10; }
    else next.swift = t + 2;
    if (time === 'night') while (next.cricket < until) { const at = Math.max(next.cricket, t + 0.05); cricket(at, 4480, 0.011); cricket(at + 0.43, 5120, 0.007); next.cricket += 0.86 + Math.random() * 0.12; }
    else next.cricket = t + 1;
  }

  // a pigeon: «كو-كووو-كو», a low sine with a throaty flutter, behind a low-pass so it sounds a roof away
  function coo(at) {
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
    const pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
    if (pan) { pan.pan.value = Math.random() * 1.4 - 0.7; f.connect(pan).connect(out); } else f.connect(out);
    const base = 300 + Math.random() * 40;
    [[0, 0.22, 1], [0.3, 0.62, 1.12], [1.0, 0.26, 0.95]].forEach(([dt, len, k]) => {
      const t = at + dt, o = ac.createOscillator(), g = ac.createGain(), v = ac.createOscillator(), vd = ac.createGain();
      o.frequency.setValueAtTime(base * k, t); o.frequency.exponentialRampToValueAtTime(base * k * 0.86, t + len);
      v.frequency.value = 22; vd.gain.value = 9; v.connect(vd).connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(f); o.start(t); v.start(t); o.stop(t + len + 0.02); v.stop(t + len + 0.02);
    });
  }

  // swifts screaming past high up at sunset: quick rising chirps
  function swifts(at) {
    const n = 3 + (Math.random() * 4 | 0);
    for (let i = 0; i < n; i++) {
      const t = at + i * (0.07 + Math.random() * 0.05), o = ac.createOscillator(), g = ac.createGain();
      o.frequency.setValueAtTime(5200 + Math.random() * 600, t); o.frequency.exponentialRampToValueAtTime(6900, t + 0.06);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.012, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      o.connect(g).connect(out); o.start(t); o.stop(t + 0.08);
    }
  }

  // one cricket chirp: three fast pulses of a pure high tone
  function cricket(at, hz, vol) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = hz; g.gain.value = 0.0001;
    for (let i = 0; i < 3; i++) { const t = at + i * 0.045; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03); }
    o.connect(g).connect(out); o.start(at); o.stop(at + 0.2);
  }

  return { start, pause, stop, setTime, get on() { return !!timer; }, get ready() { return !!ac; } };
}
