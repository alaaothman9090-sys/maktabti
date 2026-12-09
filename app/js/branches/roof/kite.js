// الطيارة الورق: a paper kite on a string, as a tiny model shared by the 3D and the 2D roof.
// Steady pulls feed it and it climbs; jerky pulls (like flicking a feed) shake it, it spins and dips.
// The wind holds it for a while (about two minutes of flying), then it drops and the kite comes down.
// Speeds are in screen heights per second, altitudes go from 0 (just over the roofs) to 1 (high up).

export const SLOW = 0.05, JERK = 1.6;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function makeKite({ duration = 120, calm = 9 } = {}) {
  const k = { state: 'ready', alt: 0.08, peak: 0.08, x: 0, vx: 0, roll: 0, wobble: 0, energy: 0, t: 0, flown: 0, wind: 1, jerked: false, dove: false };
  let events = [];
  const emit = e => events.push(e);
  return {
    k,
    /** One piece of a drag: dist (screen heights) at speed (screen heights per second). */
    pull(dist, speed) {
      if (k.state !== 'ready' && k.state !== 'flying') return;
      if (speed > JERK) {
        k.wobble = Math.min(1.25, k.wobble + dist * 1.3);
        if (!k.jerked) { k.jerked = true; emit('jerk'); }
        return;
      }
      if (speed < SLOW) return;
      if (k.state === 'ready') { k.state = 'flying'; emit('launch'); }
      k.energy = Math.min(1, k.energy + dist * 2.2);
    },
    /** The finger left the screen. */
    release() { k.jerked = false; },
    /** Already flown today: the kite rests and the wind is still. */
    rest() { k.state = 'rest'; k.alt = -0.4; k.wind = 0; },
    step(dt) {
      k.t += dt;
      if (k.state === 'flying') { k.flown += dt; if (k.flown >= duration) { k.state = 'landing'; emit('calm'); } }
      if (k.state === 'landing') k.wind = Math.max(0, k.wind - dt / calm);
      if (k.state === 'rest' || k.state === 'done') { k.roll = 0; return; }
      // the wind alone holds the kite low over the roofs; steady pulls lift it, a shaken kite dips
      const hold = k.state === 'ready' ? 0.08 : 0.28 * k.wind;
      let v = k.state === 'flying' ? k.energy * 0.16 * (1 - Math.min(1, k.wobble)) : 0;
      v += k.alt > hold ? -(0.022 + (k.alt - hold) * 0.04) : (hold - k.alt) * 0.5;
      v -= k.wobble * 0.26;
      if (k.state === 'landing') v = Math.min(v, -0.03 - (1 - k.wind) * 0.12);
      k.alt = clamp(k.alt + v * dt, k.state === 'landing' ? -0.4 : 0.02, 1);
      if (k.state === 'flying') k.peak = Math.max(k.peak, k.alt);
      k.energy *= Math.exp(-dt * 1.1);
      k.wobble = Math.max(0, k.wobble - dt * (k.jerked ? 0.08 : 0.2));
      if (k.wobble >= 1 && !k.dove) { k.dove = true; emit('dive'); }
      if (k.wobble < 0.25) k.dove = false;
      // sideways: the wind drifts it slowly; a shaken kite swings
      const tx = Math.sin(k.t * 0.21) * 0.32 + Math.sin(k.t * 0.67 + 1) * 0.1 + Math.sin(k.t * 3.1) * k.wobble * 0.4;
      k.vx += (tx - k.x) * dt * 1.6; k.vx *= Math.exp(-dt * 1.3); k.x = clamp(k.x + k.vx * dt, -0.9, 0.9);
      k.roll = Math.sin(k.t * 1.1) * 0.07 + k.vx * 0.5 + Math.sin(k.t * 6.3) * k.wobble * 0.75;
      if (k.state === 'landing' && k.alt <= -0.39) { k.state = 'done'; emit('done'); }
    },
    pose() { return { alt: k.alt, peak: k.peak, x: k.x, roll: k.roll, t: k.t, wobble: k.wobble, wind: k.wind, energy: k.energy, visible: k.state !== 'rest' && k.state !== 'done' }; },
    take() { const e = events; events = []; return e; },
  };
}
