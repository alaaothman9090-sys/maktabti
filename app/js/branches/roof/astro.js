// السطوح: the sky, computed on the phone. Standard low-precision formulas from Jean Meeus, «Astronomical
// Algorithms» (2nd ed.): ch. 12 sidereal time, 13 horizontal coordinates, 16 refraction, 22 short nutation,
// 25 the sun, 47 the moon (main periodic terms), 48 illuminated fraction and the bright limb; Venus from the
// JPL «approximate positions of the major planets» Keplerian elements. Good to a few arcminutes for the sun
// and the moon, which is far finer than a fist held up at arm's length. Pure math: no DOM, no network
// (the tests import this file in Node too). Angles are in degrees, azimuth from north towards the east.

const RAD = Math.PI / 180, DEG = 180 / Math.PI;
const sin = x => Math.sin(x * RAD), cos = x => Math.cos(x * RAD), tan = x => Math.tan(x * RAD);
const asin = x => Math.asin(Math.max(-1, Math.min(1, x))) * DEG, atan2 = (y, x) => Math.atan2(y, x) * DEG;
export const norm = a => ((a % 360) + 360) % 360;
/** Signed difference b - a in (-180, 180]. */
export const angDiff = (a, b) => { const d = norm(b - a); return d > 180 ? d - 360 : d; };

export const CAIRO = { lat: 30.04, lon: 31.24 };
const AU = 149597870.7, EARTH_R = 6378.14, SYNODIC = 29.530589;

export const julian = date => date.getTime() / 86400000 + 2440587.5;
const centuries = jd => (jd - 2451545) / 36525;

// ---------- frame ----------
function nutation(T) {
  const om = 125.04452 - 1934.136261 * T, L = 280.4665 + 36000.7698 * T, Lm = 218.3165 + 481267.8813 * T;
  return {
    dpsi: (-17.2 * sin(om) - 1.32 * sin(2 * L) - 0.23 * sin(2 * Lm) + 0.21 * sin(2 * om)) / 3600,
    deps: (9.2 * cos(om) + 0.57 * cos(2 * L) + 0.1 * cos(2 * Lm) - 0.09 * cos(2 * om)) / 3600,
  };
}
const meanObliquity = T => 23.439291111 - 0.013004167 * T - 1.639e-7 * T * T + 5.036e-7 * T * T * T;

function toEquatorial(lon, lat, eps) {
  return {
    ra: norm(atan2(sin(lon) * cos(eps) - tan(lat) * sin(eps), cos(lon))),
    dec: asin(sin(lat) * cos(eps) + cos(lat) * sin(eps) * sin(lon)),
  };
}
/** Apparent sidereal time at Greenwich, degrees. */
function sidereal(jd, T, nut, eps) {
  return norm(280.46061837 + 360.98564736629 * (jd - 2451545) + 0.000387933 * T * T - (T * T * T) / 38710000 + nut.dpsi * cos(eps));
}
/** Altitude, azimuth (from north, eastward) and the parallactic angle. */
function horizontal(ra, dec, lst, lat) {
  const H = lst - ra;
  return {
    alt: asin(sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(H)),
    az: norm(atan2(sin(H), cos(H) * sin(lat) - tan(dec) * cos(lat)) + 180),
    q: atan2(sin(H), tan(lat) * cos(dec) - sin(dec) * cos(H)),
  };
}
/** Atmospheric refraction for a true altitude (Saemundsson), degrees. */
export function refraction(h) {
  if (h < -1.5) return 0;
  return 1.02 / tan(h + 10.3 / (h + 5.11)) / 60;
}

// ---------- the sun (Meeus 25, low precision) ----------
function sunEcliptic(T) {
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  const e = 0.016708634 - 0.000042037 * T - 0.0000001267 * T * T;
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * sin(M) + (0.019993 - 0.000101 * T) * sin(2 * M) + 0.000289 * sin(3 * M);
  const nu = M + C;
  const R = (1.000001018 * (1 - e * e)) / (1 + e * cos(nu));
  const om = 125.04 - 1934.136 * T;
  return { lon: norm(L0 + C - 0.00569 - 0.00478 * sin(om)), R };
}

// ---------- the moon (Meeus 47, the main periodic terms) ----------
// [D, M, M', F, Σl (1e-6 deg), Σr (1e-3 km)]
const LR = [
  [0, 0, 1, 0, 6288774, -20905355], [2, 0, -1, 0, 1274027, -3699111], [2, 0, 0, 0, 658314, -2955968],
  [0, 0, 2, 0, 213618, -569925], [0, 1, 0, 0, -185116, 48888], [0, 0, 0, 2, -114332, -3149],
  [2, 0, -2, 0, 58793, 246158], [2, -1, -1, 0, 57066, -152138], [2, 0, 1, 0, 53322, -170733],
  [2, -1, 0, 0, 45758, -204586], [0, 1, -1, 0, -40923, -129620], [1, 0, 0, 0, -34720, 108743],
  [0, 1, 1, 0, -30383, 104755], [2, 0, 0, -2, 15327, 10321], [0, 0, 1, 2, -12528, 0],
  [0, 0, 1, -2, 10980, 79661], [4, 0, -1, 0, 10675, -34782], [0, 0, 3, 0, 10034, -23210],
  [4, 0, -2, 0, 8548, -21636], [2, 1, -1, 0, -7888, 24208], [2, 1, 0, 0, -6766, 30824],
  [1, 0, -1, 0, -5163, -8379], [1, 1, 0, 0, 4987, -16675], [2, -1, 1, 0, 4036, -12831],
  [2, 0, 2, 0, 3994, -10445], [4, 0, 0, 0, 3861, -11650], [2, 0, -3, 0, 3665, 14403],
  [0, 1, -2, 0, -2689, -7003], [2, 0, -1, 2, -2602, 0], [2, -1, -2, 0, 2390, 10056],
  [1, 0, 1, 0, -2348, 6322], [2, -2, 0, 0, 2236, -9884], [0, 1, 2, 0, -2120, 5751],
  [0, 2, 0, 0, -2069, 0], [2, -2, -1, 0, 2048, -4950], [2, 0, 1, -2, -1773, 4130],
  [2, 0, 0, 2, -1595, 0], [4, -1, -1, 0, 1215, -3958], [0, 0, 2, 2, -1110, 0],
  [3, 0, -1, 0, -892, 3258], [2, 1, 1, 0, -810, 2616], [4, -1, -2, 0, 759, -1897],
  [0, 2, -1, 0, -713, -2117], [2, 2, -1, 0, -700, 2354], [2, 1, -2, 0, 691, 0],
  [2, -1, 0, -2, 596, 0], [4, 0, 1, 0, 549, -1423], [0, 0, 4, 0, 537, -1117],
  [4, -1, 0, 0, 520, -1571], [1, 0, -2, 0, -487, -1739], [2, 1, 0, -2, -399, 0],
  [0, 0, 2, -2, -381, -4421], [1, 1, 1, 0, 351, 0], [3, 0, -2, 0, -340, 0],
];
// [D, M, M', F, Σb (1e-6 deg)]
const B = [
  [0, 0, 0, 1, 5128122], [0, 0, 1, 1, 280602], [0, 0, 1, -1, 277693], [2, 0, 0, -1, 173237],
  [2, 0, -1, 1, 55413], [2, 0, -1, -1, 46271], [2, 0, 0, 1, 32573], [0, 0, 2, 1, 17198],
  [2, 0, 1, -1, 9266], [0, 0, 2, -1, 8822], [2, -1, 0, -1, 8216], [2, 0, -2, -1, 4324],
  [2, 0, 1, 1, 4200], [2, 1, 0, -1, -3359], [2, -1, -1, 1, 2463], [2, -1, 0, 1, 2211],
  [2, -1, -1, -1, 2065], [0, 1, -1, -1, -1870], [4, 0, -1, -1, 1828], [0, 1, 0, 1, -1794],
  [0, 0, 0, 3, -1749], [0, 1, -1, 1, -1565], [1, 0, 0, 1, -1491], [0, 1, 1, 1, -1475],
  [0, 1, 1, -1, -1410], [0, 1, 0, -1, -1344], [1, 0, 0, -1, -1335], [0, 0, 3, 1, 1107],
  [4, 0, 0, -1, 1021], [4, 0, -1, 1, 833],
];

function moonEcliptic(T) {
  const T2 = T * T, T3 = T2 * T, T4 = T3 * T;
  const Lp = norm(218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841 - T4 / 65194000);
  const D = norm(297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868 - T4 / 113065000);
  const M = norm(357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000);
  const Mp = norm(134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699 - T4 / 14712000);
  const F = norm(93.272095 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000 + T4 / 863310000);
  const A1 = 119.75 + 131.849 * T, A2 = 53.09 + 479264.29 * T, A3 = 313.45 + 481266.484 * T;
  const E = 1 - 0.002516 * T - 0.0000074 * T2;
  let sl = 0, sr = 0, sb = 0;
  for (const [d, m, mp, f, l, r] of LR) {
    const a = d * D + m * M + mp * Mp + f * F, k = m === 0 ? 1 : Math.abs(m) === 1 ? E : E * E;
    sl += l * k * sin(a); sr += r * k * cos(a);
  }
  for (const [d, m, mp, f, b] of B) {
    const k = m === 0 ? 1 : Math.abs(m) === 1 ? E : E * E;
    sb += b * k * sin(d * D + m * M + mp * Mp + f * F);
  }
  sl += 3958 * sin(A1) + 1962 * sin(Lp - F) + 318 * sin(A2);
  sb += -2235 * sin(Lp) + 382 * sin(A3) + 175 * sin(A1 - F) + 175 * sin(A1 + F) + 127 * sin(Lp - Mp) - 115 * sin(Lp + Mp);
  return { lon: norm(Lp + sl / 1e6), lat: sb / 1e6, dist: 385000.56 + sr / 1000 };
}

/** Everything both bodies need at one instant. */
function frame(date) {
  const jd = julian(date), T = centuries(jd), nut = nutation(T), eps = meanObliquity(T) + nut.deps;
  return { jd, T, nut, eps, lst0: sidereal(jd, T, nut, eps) };
}

// ---------- public: positions ----------
/** The sun: altitude (true and with refraction), azimuth, right ascension, declination, distance (AU). */
export function sunPosition(date, lat = CAIRO.lat, lon = CAIRO.lon) {
  const f = frame(date), s = sunEcliptic(f.T);
  const eq = toEquatorial(s.lon, 0, f.eps);
  const hz = horizontal(eq.ra, eq.dec, f.lst0 + lon, lat);
  return { alt: hz.alt + refraction(hz.alt), altTrue: hz.alt, az: hz.az, ra: eq.ra, dec: eq.dec, lon: s.lon, dist: s.R };
}

/**
 * The moon. alt is what you see from the roof: topocentric (parallax, up to ~1°) and refracted.
 * altGeo is geocentric (+ refraction), the convention many libraries use. q is the parallactic angle.
 */
export function moonPosition(date, lat = CAIRO.lat, lon = CAIRO.lon) {
  const f = frame(date), m = moonEcliptic(f.T);
  const eq = toEquatorial(m.lon + f.nut.dpsi, m.lat, f.eps);
  const hz = horizontal(eq.ra, eq.dec, f.lst0 + lon, lat);
  const par = asin(EARTH_R / m.dist);
  const topo = hz.alt - par * cos(hz.alt);
  return {
    alt: topo + refraction(topo), altTrue: topo, altGeo: hz.alt + refraction(hz.alt), altGeoTrue: hz.alt, az: hz.az, q: hz.q,
    ra: eq.ra, dec: eq.dec, dist: m.dist, parallax: par, semi: asin(1737.4 / m.dist),
  };
}

// ---------- the phase ----------
// elongation ranges (moon longitude minus sun longitude), Egyptian Arabic names
export const PHASES = [
  { key: 'new', name: 'محاق', from: 352, to: 8, line: 'القمر مستخبي ورا نور الشمس، والليلة دي أحلى ليلة للنجوم.' },
  { key: 'waxing-crescent', name: 'هلال', from: 8, to: 80, line: 'هلال رفيع بيبان بعد المغرب ناحية الغرب، وبيكبر كل ليلة.' },
  { key: 'first-quarter', name: 'تربيع أول', from: 80, to: 100, line: 'نُص قمر، بيبان من العصر لحد نُص الليل.' },
  { key: 'waxing-gibbous', name: 'أحدب بيكبر', from: 100, to: 170, line: 'قرّب يكمل؛ بيطلع العصر وبيفضل لحد قبل الفجر.' },
  { key: 'full', name: 'بدر', from: 170, to: 190, line: 'القمر كامل: بيطلع مع المغرب وبينزل مع الفجر.' },
  { key: 'waning-gibbous', name: 'أحدب بيصغر', from: 190, to: 260, line: 'بيطلع بعد المغرب بشوية، وبيفضل لحد الصبح.' },
  { key: 'last-quarter', name: 'تربيع تاني', from: 260, to: 280, line: 'نُص قمر، بيطلع على نُص الليل وبيفضل لحد الضهر.' },
  { key: 'waning-crescent', name: 'هلال آخر الشهر', from: 280, to: 352, line: 'هلال رفيع قبل الفجر ناحية الشرق.' },
];
export function phaseOf(elong) {
  const e = norm(elong);
  return PHASES.find(p => (p.from > p.to ? e >= p.from || e < p.to : e >= p.from && e < p.to));
}

/**
 * Illuminated fraction, phase angle i (0 full .. 180 new), elongation (0 new, 90 first quarter, 180 full),
 * waxing, the position angle of the bright limb (from celestial north, eastward) and the phase name.
 */
export function moonPhase(date) {
  const f = frame(date), s = sunEcliptic(f.T), m = moonEcliptic(f.T);
  const psi = Math.acos(Math.max(-1, Math.min(1, cos(m.lat) * cos(m.lon - s.lon)))) * DEG;
  const R = s.R * AU;
  const i = atan2(R * sin(psi), m.dist - R * cos(psi));
  const elong = norm(m.lon - s.lon);
  const se = toEquatorial(s.lon, 0, f.eps), me = toEquatorial(m.lon, m.lat, f.eps);
  const limb = norm(atan2(cos(se.dec) * sin(se.ra - me.ra), sin(se.dec) * cos(me.dec) - cos(se.dec) * sin(me.dec) * cos(se.ra - me.ra)));
  const p = phaseOf(elong);
  return { fraction: (1 + cos(i)) / 2, angle: i, elong, waxing: elong < 180, limb, age: (elong / 360) * SYNODIC, key: p.key, name: p.name, line: p.line };
}

/** Everything the roof draws: moon and sun positions, the phase, and the bright limb measured from the zenith. */
export function sky(date, lat = CAIRO.lat, lon = CAIRO.lon) {
  const moon = moonPosition(date, lat, lon), sun = sunPosition(date, lat, lon), phase = moonPhase(date);
  // counter-clockwise from "up" as you look at the moon (east is to your left when you face the sky)
  return { moon, sun, phase, limbUp: norm(phase.limb - moon.q) };
}

// ---------- rising and setting ----------
const altFor = {
  // geocentric altitude minus the standard altitude of the event (upper limb on the refracted horizon)
  moon: (d, lat, lon) => { const p = moonPosition(d, lat, lon); return p.altGeoTrue - (0.7275 * p.parallax - 0.5667); },
  sun: (d, lat, lon) => sunPosition(d, lat, lon).altTrue + 0.8333,
};

function crossings(body, t0, t1, lat, lon, stepMin = 20) {
  const f = altFor[body], out = [];
  let ta = t0, fa = f(new Date(ta), lat, lon);
  for (let tb = t0 + stepMin * 60000; ta < t1; tb += stepMin * 60000) {
    const fb = f(new Date(tb), lat, lon);
    if ((fa < 0) !== (fb < 0)) {
      let lo = ta, hi = tb, flo = fa;
      for (let k = 0; k < 20; k++) { const mid = (lo + hi) / 2, fm = f(new Date(mid), lat, lon); if ((fm < 0) === (flo < 0)) { lo = mid; flo = fm; } else hi = mid; }
      const t = new Date((lo + hi) / 2);
      const pos = body === 'moon' ? moonPosition(t, lat, lon) : sunPosition(t, lat, lon);
      out.push({ type: fa < 0 ? 'rise' : 'set', time: t, az: pos.az });
    }
    ta = tb; fa = fb;
  }
  return out;
}

/** Rise and set during the local calendar day of `date` (this phone's time zone). Either can be null. */
export function riseSet(date, lat = CAIRO.lat, lon = CAIRO.lon, body = 'moon') {
  const d0 = new Date(date); d0.setHours(0, 0, 0, 0);
  const d1 = new Date(d0); d1.setDate(d1.getDate() + 1);
  const list = crossings(body, +d0, +d1, lat, lon);
  const rise = list.find(e => e.type === 'rise') || null, set = list.find(e => e.type === 'set') || null;
  const up = altFor[body](d0, lat, lon) > 0;
  return { rise: rise?.time || null, riseAz: rise?.az ?? null, set: set?.time || null, setAz: set?.az ?? null, alwaysUp: !list.length && up, alwaysDown: !list.length && !up };
}

/** The next rise (or set) after `date`, within `hours`. */
export function next(type, date, lat = CAIRO.lat, lon = CAIRO.lon, body = 'moon', hours = 40) {
  return crossings(body, +date, +date + hours * 3600000, lat, lon).find(e => e.type === type) || null;
}

// ---------- Venus, the evening (or morning) star ----------
// JPL approximate Keplerian elements, J2000 ecliptic, valid 1800–2050: a, e, I, L, long. perihelion, node
const VENUS = [[0.72333566, 0.0000039], [0.00677672, -0.00004107], [3.39467605, -0.0007889], [181.9790995, 58517.81538729], [131.60246718, 0.00268329], [76.67984255, -0.27769418]];
const EARTH = [[1.00000261, 0.00000562], [0.01671123, -0.00004392], [-0.00001531, -0.01294668], [100.46457166, 35999.37244981], [102.93768193, 0.32327364], [0, 0]];
function helio(el, T) {
  const [a, e, I, L, w, O] = el.map(([v, dv]) => v + dv * T);
  const om = w - O, M = norm(L - w) * RAD;
  let E = M + e * Math.sin(M);
  for (let k = 0; k < 6; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const co = cos(om), so = sin(om), cO = cos(O), sO = sin(O), cI = cos(I), sI = sin(I);
  return [
    (co * cO - so * sO * cI) * xp + (-so * cO - co * sO * cI) * yp,
    (co * sO + so * cO * cI) * xp + (-so * sO + co * cO * cI) * yp,
    so * sI * xp + co * sI * yp,
  ];
}
/** Venus: altitude, azimuth and elongation from the sun (positive: east of the sun, an evening star). */
export function venusPosition(date, lat = CAIRO.lat, lon = CAIRO.lon) {
  const f = frame(date), v = helio(VENUS, f.T), e = helio(EARTH, f.T);
  const x = v[0] - e[0], y = v[1] - e[1], z = v[2] - e[2];
  const vlon = norm(atan2(y, x) + 1.3969713 * f.T + f.nut.dpsi), vlat = atan2(z, Math.hypot(x, y));
  const eq = toEquatorial(vlon, vlat, f.eps);
  const hz = horizontal(eq.ra, eq.dec, f.lst0 + lon, lat);
  const s = sunEcliptic(f.T);
  return { alt: hz.alt + refraction(hz.alt), az: hz.az, elong: angDiff(s.lon, vlon), dist: Math.hypot(x, y, z) };
}
