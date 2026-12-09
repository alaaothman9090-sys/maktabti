// The moon as an old print: a cream disc lit by the real phase, the bright limb turned the way it really is
// in the sky (limbUp: counter-clockwise from "up"), faint maria turned with the moon's north, and a little
// earthshine on the dark part. Shared by the 3D sky (canvas texture), the 2D roof and the card icon (SVG).

/**
 * SVG path of the lit part for an illuminated fraction k, bright limb at the top, centred on 0,0.
 * The outer edge is a half circle; the terminator is half an ellipse with semi-axis |2k-1|·r.
 */
export function phasePath(k, r) {
  const ry = Math.max(0.001, Math.abs(2 * k - 1) * r);
  return `M${-r} 0A${r} ${r} 0 0 1 ${r} 0A${r} ${ry.toFixed(3)} 0 0 ${k > 0.5 ? 1 : 0} ${-r} 0Z`;
}

// the darker seas as seen with the naked eye, lunar north up: x, y (y down), rx, ry, in units of r
const MARIA = [
  [-0.48, 0.02, 0.3, 0.5], [-0.2, -0.38, 0.28, 0.22], [-0.04, -0.12, 0.15, 0.11], [0.14, -0.33, 0.18, 0.15],
  [0.28, -0.05, 0.21, 0.16], [0.47, 0.2, 0.12, 0.18], [0.63, -0.25, 0.1, 0.08], [-0.14, 0.4, 0.2, 0.13],
];

/** Typical orientation when the moon is not in the sky: waxing lit on the right, waning on the left. */
export const restingLimb = waxing => (waxing ? 270 : 90);

/** An inline SVG of the moon. */
export function moonSVG({ fraction, limbUp = 270, north = 0 }, size = 64, id = 'roof-m') {
  const r = size / 2 - 3, h = size / 2;
  const maria = MARIA.map(([x, y, rx, ry]) => `<ellipse cx="${(x * r).toFixed(1)}" cy="${(y * r).toFixed(1)}" rx="${(rx * r).toFixed(1)}" ry="${(ry * r).toFixed(1)}"/>`).join('');
  return `<svg class="roof-moon-svg" viewBox="${-h} ${-h} ${size} ${size}" width="${size}" height="${size}" aria-hidden="true" focusable="false">
    <defs><clipPath id="${id}"><path d="${phasePath(fraction, r)}" transform="rotate(${(-limbUp).toFixed(1)})"/></clipPath>
    <filter id="${id}-b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${(size / 70).toFixed(2)}"/></filter>
    <radialGradient id="${id}-l"><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#6b5a3a" stop-opacity=".28"/></radialGradient></defs>
    <circle r="${r}" fill="#575173" opacity=".5"/>
    <g clip-path="url(#${id})"><circle r="${r}" fill="#f4ead2"/><g fill="#d9cba6" opacity=".85" filter="url(#${id}-b)" transform="rotate(${(-north).toFixed(1)})">${maria}</g><circle r="${r}" fill="url(#${id}-l)"/></g>
    <circle r="${r}" fill="none" stroke="#f4ead2" stroke-opacity=".22" stroke-width="1"/></svg>`;
}

/** Draw the moon on a 2D canvas context of size×size (for the 3D sky sprite). */
export function drawMoon(g, size, { fraction, limbUp = 270, north = 0, earthshine = 0.5 }) {
  const c = size / 2, r = size * 0.46, RAD = Math.PI / 180;
  g.clearRect(0, 0, size, size);
  g.save(); g.translate(c, c);
  if (earthshine > 0) { g.globalAlpha = earthshine; g.fillStyle = '#4a4568'; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
  g.save();
  g.rotate(-limbUp * RAD);
  g.clip(new Path2D(phasePath(fraction, r)));
  g.rotate(limbUp * RAD);
  g.fillStyle = '#f6ecd4'; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
  g.save(); g.rotate(-north * RAD); g.fillStyle = '#d9caa4'; g.globalAlpha = 0.85; g.filter = `blur(${(size / 90).toFixed(1)}px)`;
  for (const [x, y, rx, ry] of MARIA) { g.beginPath(); g.ellipse(x * r, y * r, rx * r, ry * r, 0, 0, Math.PI * 2); g.fill(); }
  g.filter = 'none'; g.globalAlpha = 1;
  g.restore();
  const lg = g.createRadialGradient(0, 0, r * 0.65, 0, 0, r);
  lg.addColorStop(0, 'rgba(90,70,40,0)'); lg.addColorStop(1, 'rgba(90,70,40,.3)');
  g.fillStyle = lg; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
  g.restore();
  g.restore();
}
