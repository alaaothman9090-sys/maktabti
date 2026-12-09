// Is the phone face-down? deviceorientation (|beta| near 180) decides when it fires; otherwise devicemotion
// gravity (z near −9.8 face-down; the sign is calibrated from the first reading, because iOS and Android
// disagree on it). Without any sensor the game falls back to "do not touch the screen". With ?fake the
// tests drive the state. Also: the Screen Wake Lock, re-requested when the page comes back.

/** mode: 'sensor' | 'none' | 'fake'. onDown(bool) is called on every change. */
export function faceDown({ fake = false, onDown = () => {} } = {}) {
  let down = null, mode = null, sign = null, oriAt = 0, stopped = false;
  const offs = [];
  const set = v => { if (stopped || v === down) return; down = v; onDown(v); };
  const listen = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); offs.push(() => t.removeEventListener(ev, fn, o)); };

  const onOri = e => {
    if (e.beta == null) return;
    oriAt = performance.now();
    const b = Math.abs(e.beta), g = Math.abs(e.gamma || 0);
    if (b > 150 && g < 35) set(true); else if (b < 135 || g > 50) set(false);
  };
  const onMot = e => {
    const a = e.accelerationIncludingGravity;
    if (!a || a.z == null) return;
    if (performance.now() - oriAt < 1000) return; // orientation is speaking: trust it
    if (sign == null) {
      // the person is holding the phone and looking at it: this is "face up"
      if (Math.abs(a.z) > 3) sign = Math.sign(a.z);
      else return;
    }
    const z = a.z * sign;
    if (z < -7.5) set(true); else if (z > -5) set(false);
  };

  /** Call from a tap (iOS asks for permission only then). Resolves with the mode. */
  async function arm() {
    if (fake) { mode = 'fake'; set(false); return mode; }
    const asks = [];
    for (const E of [globalThis.DeviceMotionEvent, globalThis.DeviceOrientationEvent]) {
      if (typeof E?.requestPermission === 'function') asks.push(E.requestPermission().catch(() => 'denied'));
    }
    await Promise.all(asks);
    let got = false;
    const seen = () => { got = true; };
    listen(window, 'deviceorientation', e => { if (e.beta != null) seen(); onOri(e); });
    listen(window, 'devicemotion', e => { if (e.accelerationIncludingGravity?.z != null) seen(); onMot(e); });
    for (let i = 0; i < 15 && !got && !stopped; i++) await new Promise(r => setTimeout(r, 100));
    mode = got ? 'sensor' : 'none';
    if (mode === 'none') set(true); // nothing to read: an untouched screen counts as face-down
    return mode;
  }
  return {
    arm,
    get down() { return down; },
    get mode() { return mode; },
    /** fake and no-sensor modes: the caller sets the state */
    set: v => set(v),
    stop() { stopped = true; offs.splice(0).forEach(f => f()); },
  };
}

/** Keep the screen on while the game runs. Returns release(). Fails silently where it is not allowed. */
export function keepAwake() {
  let lock = null, dead = false;
  const req = async () => {
    if (dead || document.hidden || !navigator.wakeLock?.request) return;
    try {
      const l = await navigator.wakeLock.request('screen');
      if (dead) { l.release().catch(() => {}); return; }
      lock = l; l.addEventListener?.('release', () => { if (lock === l) lock = null; });
    } catch { /* not allowed here (battery saver, desktop, tests): the game still works */ }
  };
  const onVis = () => { if (!document.hidden && !lock) req(); };
  document.addEventListener('visibilitychange', onVis);
  req();
  return () => { dead = true; document.removeEventListener('visibilitychange', onVis); lock?.release?.().catch(() => {}); lock = null; };
}
