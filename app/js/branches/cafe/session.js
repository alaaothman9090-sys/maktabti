// The tea session code. Phones never talk to each other: they agree through the clock and a 4-digit code.
// The code holds the start minute (epoch minutes mod 240, so a code means one session in a 4-hour window)
// and the duration, scrambled so codes made one after the other do not look alike, plus a check digit that
// catches a mistyped digit. Every phone decodes it against its own clock and starts at the same minute.
export const DURATIONS = [15, 30, 45, 60];
const WINDOW = 240;                // minutes: the start minute is kept modulo this
const BEHIND = 70;                 // a code still decodes up to 70 minutes after its start (60 + a bit)
const MUL = 337, INV = 273, ADD = 101; // 337 × 273 ≡ 1 (mod 1000): a bijection on 000–999

const check = d => (3 * d[0] + 7 * d[1] + 9 * d[2] + 1) % 10;
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩', FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
/** Accept Arabic-Indic, Persian and Western digits; keep only digits. */
export const digits = s => String(s ?? '').replace(/[٠-٩]/g, c => AR_DIGITS.indexOf(c)).replace(/[۰-۹]/g, c => FA_DIGITS.indexOf(c)).replace(/\D/g, '');

/** The first whole minute at least 60 s from now: the others get one to two minutes to join. */
export const nextStart = now => Math.ceil((now + 60_000) / 60_000) * 60_000;

/** Make the code for a session that starts at startMs (a whole minute) and lasts dur minutes. */
export function encode(startMs, dur) {
  const di = DURATIONS.indexOf(dur);
  if (di < 0) throw new Error('duration');
  const m = Math.round(startMs / 60_000) % WINDOW;
  const v = m * DURATIONS.length + di;                 // 0 … 959
  const s = String((v * MUL + ADD) % 1000).padStart(3, '0');
  return s + check([...s].map(Number));
}

/** Read a code against this phone's clock. Returns {code, start, end, dur} or null if it is not a valid code. */
export function decode(code, now) {
  const c = digits(code);
  if (c.length !== 4) return null;
  const d = [...c].map(Number);
  if (check(d) !== d[3]) return null;
  const s = d[0] * 100 + d[1] * 10 + d[2];
  const v = (((s - ADD) * INV) % 1000 + 1000) % 1000;
  if (v >= WINDOW * DURATIONS.length) return null;
  const m = Math.floor(v / DURATIONS.length), dur = DURATIONS[v % DURATIONS.length];
  const nowMin = Math.floor(now / 60_000), lo = nowMin - BEHIND;
  const startMin = lo + ((((m - lo) % WINDOW) + WINDOW) % WINDOW);
  const start = startMin * 60_000;
  return { code: c, start, end: start + dur * 60_000, dur };
}

/** Time source. With ?fake the tests can move it forward. */
export function makeClock() {
  let skew = 0;
  return { now: () => Date.now() + skew, skip: ms => { skew += ms; } };
}
