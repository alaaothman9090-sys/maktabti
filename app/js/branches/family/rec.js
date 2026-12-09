// Record an interview: who you are talking to, one question card at a time, then the recorder. The microphone
// is asked for only after REC (with a short note the first time). Tapes go to IndexedDB on this phone only.
import { h, esc, ar } from '../../core/util.js';
import { head, QUESTIONS, WHO_CHIPS, WHO_MAX, CAP_MS, MIC_NOTE, cleanWho, dateText, durText, newId, fileName } from './bits.js';
import { wallpaper } from './art.js';
import { makeDeck, makePlayer, download } from './deck.js';
import { putTape, hasDB } from './db.js';

const CODECS = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'];
function pickMime() { try { return CODECS.find(t => MediaRecorder.isTypeSupported?.(t)) || ''; } catch { return ''; } }
function support() {
  if (!hasDB()) return 'nodb';
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder !== 'function') return 'nomedia';
  return '';
}
const stopTracks = s => { try { s?.getTracks().forEach(t => t.stop()); } catch {} };

export const NOPE = {
  nomedia: 'المتصفح ده ما بيعرفش يسجّل صوت. جرّب تفتح «زمان» من متصفح أحدث.',
  denied: 'الميكروفون مقفول على الصفحة دي. لو حابب تسجّل، اسمح بيه من إعدادات المتصفح وجرّب تاني.',
  nomic: 'مش لاقيين ميكروفون شغّال في الموبايل ده.',
  nodb: 'المتصفح ده مش بيسمح نحفظ شرايط عليه (ممكن يكون التصفح الخفي شغّال).',
  save: 'مقدرناش نحفظ الشريط على الموبايل. نزّله دلوقتي عشان ما يضيعش.',
};
const STATUS = {
  idle: 'اكتب اسمه، اختار سؤال، ودوس «سجّل».',
  done: 'الشريط اتحفظ على الرف. تسمعه، ولا تسجّل شريط جديد؟',
  asking: 'مستنيين إذن الميكروفون…',
  rec: 'بيسجّل… اسأل السؤال، وسيب الحكاية تاخد وقتها.',
  recpause: 'التسجيل واقف شوية. دوس «سجّل» عشان تكمّل.',
  saving: 'بنحفظ الشريط…',
  play: 'شغّال…',
  pause: 'واقف.',
};

export function recView(root, env) {
  const { ctx } = env;
  const S = ctx.store, N = QUESTIONS.length;
  let qi = S.get('qi', null);
  if (!Number.isInteger(qi) || qi < 0 || qi >= N) qi = Math.floor(Math.random() * N);
  let dead = false, state = 'idle', who = cleanWho(S.get('who', '')), q = '';
  let mic = null, ac = null, rec = null, chunks = [], mime = '', t0 = 0, acc = 0, dur = 0, timer = 0, finishT = 0, capped = false;
  let last = null, player = null, sh = null, freeDl = null;
  const why = support();

  root.append(h(`<div class="family-page">${wallpaper()}
    ${head('سجّل حكاية', 'شريط العيلة · بصوت أصحابها', { href: '#/family', text: 'الصالة' })}
    <div class="family-body family-rec">
      <div data-family-nope-slot></div>
      <section class="family-who paper">
        <label for="family-who" class="family-who-label">بتسجّل مع مين؟</label>
        <input id="family-who" class="family-who-input" type="text" maxlength="${WHO_MAX}" autocomplete="off" enterkeyhint="done" placeholder="جدّو، تيتة، خالتي…" value="${esc(who)}">
        <div class="family-chips" role="group" aria-label="اختيارات سريعة">${WHO_CHIPS.map(c => `<button type="button" class="family-chip" data-chip="${esc(c)}" aria-pressed="false">${esc(c)}</button>`).join('')}</div>
      </section>
      <section class="family-q" aria-label="سؤال للحكاية" data-family-qcard>
        <span class="stamp family-q-stamp">سؤال</span>
        <p class="family-q-text" data-family-q aria-live="polite"></p>
        <div class="family-q-foot"><small data-family-qn></small><button class="btn" type="button" data-act="next-q">سؤال تاني</button></div>
      </section>
      <div data-family-deck-slot></div>
      <p class="family-status" data-family-status role="status"></p>
      <div data-family-saved hidden></div>
      <p class="family-note" data-family-note>${esc(MIC_NOTE)}</p>
    </div>
  </div>`));
  const $ = s => root.querySelector(s);
  const input = $('#family-who'), qText = $('[data-family-q]'), qn = $('[data-family-qn]'), qCard = $('[data-family-qcard]');
  const status = $('[data-family-status]'), nopeSlot = $('[data-family-nope-slot]'), saved = $('[data-family-saved]');
  const deck = makeDeck({ keys: ['rec', 'play', 'pause', 'stop'], tape: { who, date: dateText(Date.now()), id: 'new' }, total: CAP_MS });
  $('[data-family-deck-slot]').replaceWith(deck.el);

  function showQ(anim) {
    qText.textContent = QUESTIONS[qi];
    qn.textContent = `سؤال ${ar(qi + 1)} من ${ar(N)}`;
    if (anim && qCard.animate) qCard.animate(ctx.reduced ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'perspective(600px) rotateX(70deg)' }, { opacity: 1, transform: 'rotate(-.8deg)' }], { duration: ctx.reduced ? 200 : 380, easing: 'cubic-bezier(.3,1.25,.5,1)' });
  }
  function chips() { for (const c of root.querySelectorAll('[data-chip]')) c.setAttribute('aria-pressed', String(c.dataset.chip === cleanWho(input.value))); }

  function setState(s) {
    state = s;
    deck.state(s);
    const busy = ['asking', 'rec', 'recpause', 'saving'].includes(s), live = ['rec', 'recpause', 'play', 'pause'].includes(s);
    deck.enable({ rec: !['nomedia', 'nodb'].includes(why) && ['idle', 'pause', 'recpause'].includes(s), play: !!last && ['idle', 'pause'].includes(s), pause: live, stop: live });
    input.disabled = busy;
    for (const b of root.querySelectorAll('[data-chip],[data-act="next-q"]')) b.disabled = busy;
    status.textContent = STATUS[s === 'idle' && last ? 'done' : s] || '';
  }

  function nope(reason) {
    const title = reason === 'save' ? 'الشريط ما اتحفظش' : 'الموبايل ده مش بيسمح بالتسجيل هنا';
    const acts = reason === 'save' ? '<button class="btn primary" type="button" data-act="dl-last">نزّله</button>'
      : reason === 'denied' || reason === 'nomic' ? '<button class="btn primary" type="button" data-act="retry">جرّب تاني</button>' : '';
    nopeSlot.replaceChildren(h(`<section class="family-nope paper edge" data-family-nope="${esc(reason)}" role="alert">
      <span class="stamp family-nope-stamp">معلش</span><h2>${esc(title)}</h2><p>${esc(NOPE[reason] || NOPE.nomedia)}</p>
      <div class="family-row">${acts}<a class="btn" href="#/family/tapes">رف الشرايط</a></div></section>`));
  }
  const clearNope = () => nopeSlot.replaceChildren();

  function askNote() {
    return new Promise(res => {
      let done = false;
      const end = v => { if (!done) { done = true; res(v); } };
      const node = h(`<div class="family-note-sheet"><span class="stamp">قبل ما نسجّل</span>
        <p class="family-note-big">${esc(MIC_NOTE)}</p>
        <p class="family-small">المتصفح هيسألك تسمح بالميكروفون. ولو حبيت تبعت شريط لحد، نزّله وابعته انت بإيدك.</p>
        <div class="family-row"><button class="btn primary" type="button" data-act="mic-ok">تمام، سجّل</button><button class="btn ghost" type="button" data-act="mic-no">مش دلوقتي</button></div></div>`);
      node.addEventListener('click', e => {
        const a = e.target.closest('[data-act]')?.dataset.act;
        if (a === 'mic-ok') { try { ac?.resume?.().catch(() => {}); } catch {} }
        if (a === 'mic-ok' || a === 'mic-no') { end(a === 'mic-ok'); sh?.close(); }
      });
      sh = ctx.ui.sheet(node, { label: 'قبل التسجيل', onClose: () => { sh = null; end(false); } });
    });
  }

  // the AudioContext is made inside the REC tap, so Safari lets it run
  function prepareAC() {
    if (ac) return;
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    try { ac = new C(); ac.resume?.().catch(() => {}); } catch { ac = null; }
  }
  function meterOn(stream) {
    prepareAC();
    if (!ac) return;
    try {
      const an = ac.createAnalyser(); an.fftSize = 1024;
      const mute = ac.createGain(); mute.gain.value = 0; // keeps the graph pulling in every browser, silently
      ac.createMediaStreamSource(stream).connect(an); an.connect(mute); mute.connect(ac.destination);
      ac.resume?.().catch(() => {});
      deck.meter(an);
    } catch { try { ac?.close(); } catch {} ac = null; }
  }
  function releaseMic() {
    stopTracks(mic); mic = null;
    try { ac?.close().catch(() => {}); } catch {}
    ac = null; deck.meter(null);
  }
  const elapsed = () => acc + (state === 'rec' ? performance.now() - t0 : 0);

  async function startRec() {
    if (!['idle', 'pause'].includes(state)) return;
    if (['nomedia', 'nodb'].includes(why)) return nope(why);
    who = cleanWho(input.value);
    if (!who) { ctx.ui.toast('اكتب الأول بتسجّل مع مين'); input.focus(); return; }
    prepareAC();
    if (!S.get('noted', false)) {
      if (!(await askNote()) || dead) { releaseMic(); return; }
      S.set('noted', true);
    }
    player?.destroy(); player = null; last = null; saved.hidden = true; saved.replaceChildren();
    deck.label(who, dateText(Date.now())); deck.total(CAP_MS); deck.progress(0, CAP_MS);
    setState('asking');
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) {
      if (dead) return;
      releaseMic(); setState('idle');
      const n = e?.name || '';
      return nope(n === 'NotFoundError' || n === 'OverconstrainedError' || n === 'NotReadableError' ? 'nomic' : n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError' ? 'denied' : 'nomedia');
    }
    if (dead) { stopTracks(stream); return; }
    mic = stream; mime = pickMime();
    try { rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined); }
    catch { try { rec = new MediaRecorder(stream); mime = ''; } catch { rec = null; releaseMic(); setState('idle'); return nope('nomedia'); } }
    chunks = []; capped = false; q = QUESTIONS[qi];
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = () => finish();
    rec.onerror = () => { try { if (rec && rec.state !== 'inactive') rec.stop(); else finish(); } catch { finish(); } };
    try { rec.start(1000); } catch { rec = null; releaseMic(); setState('idle'); return nope('nomedia'); }
    meterOn(stream);
    S.set('who', who);
    acc = 0; t0 = performance.now();
    clearInterval(timer); timer = setInterval(tick, 200);
    clearNope();
    setState('rec');
  }
  function tick() {
    const ms = elapsed();
    deck.progress(ms, CAP_MS);
    if (ms >= CAP_MS) { capped = true; stopRec(); }
  }
  function pauseRec() {
    if (state !== 'rec' || !rec) return;
    try { rec.pause(); } catch { ctx.ui.toast('المسجّل ده ما بيعرفش يقف في النص'); return; }
    acc += performance.now() - t0; setState('recpause');
  }
  function resumeRec() {
    if (state !== 'recpause' || !rec) return;
    try { rec.resume(); } catch { return; }
    t0 = performance.now(); setState('rec');
  }
  function stopRec() {
    if (!rec || !['rec', 'recpause'].includes(state)) return;
    dur = elapsed(); acc = dur;
    clearInterval(timer); timer = 0;
    setState('saving');
    try { if (rec.state !== 'inactive') rec.stop(); else finish(); } catch { finish(); }
    finishT = setTimeout(finish, 4000); // in case the recorder never says it stopped
  }

  async function finish() {
    if (!rec) return;
    const r = rec; rec = null;
    clearTimeout(finishT); clearInterval(timer); timer = 0;
    const type = r.mimeType || mime || 'audio/webm';
    const blob = new Blob(chunks, { type }); chunks = [];
    releaseMic();
    const tape = { id: newId(), who, q, at: Date.now(), dur: Math.round(dur), mime: type, blob };
    if (!blob.size || tape.dur < 500) { if (!dead) { setState('idle'); ctx.ui.toast('الشريط طلع فاضي، جرّب تاني'); } return; }
    const onError = () => ctx.ui.toast('الشريط ده مش راضي يشتغل هنا، بس تقدر تنزّله');
    try { await putTape(tape); }
    catch {
      if (dead) return;
      last = tape; player = makePlayer(deck, tape, { onState: setState, onError });
      setState('idle'); nope('save');
      return;
    }
    ctx.memories.remember({ place: 'family', title: `سجّلت مع ${who}`, text: q });
    ctx.bus.emit('family:tapes');
    S.set('qi', (qi + 1) % N);
    ctx.ui.toast(capped ? 'الشريط وصل لآخره واتحفظ على الرف. لو لسه في كلام، سجّل شريط تاني.' : 'الشريط اتحفظ على الرف');
    if (dead) return;
    last = tape;
    player = makePlayer(deck, tape, { onState: setState, onError });
    deck.total(tape.dur); deck.progress(0, tape.dur);
    saved.replaceChildren(h(`<section class="family-saved paper" data-family-saved-card>
      <span class="stamp family-saved-stamp">اتحفظ</span>
      <p class="family-saved-line">شريط <b class="hand">${esc(who)}</b> · <bdi>${durText(tape.dur)}</bdi></p>
      <p class="family-small">«${esc(q)}»</p>
      <div class="family-row"><button class="btn primary" type="button" data-act="play-last">اسمعه</button><button class="btn" type="button" data-act="fresh">شريط جديد</button><a class="btn ghost" href="#/family/tapes">روح للرف</a></div>
    </section>`));
    saved.hidden = false;
    setState('idle');
  }

  function fresh() {
    player?.destroy(); player = null; last = null;
    saved.hidden = true; saved.replaceChildren();
    qi = (qi + 1) % N; showQ(true);
    deck.label(cleanWho(input.value), dateText(Date.now())); deck.total(CAP_MS); deck.progress(0, CAP_MS);
    setState('idle');
  }

  function key(k) {
    if (k === 'rec') return state === 'recpause' ? resumeRec() : startRec();
    if (k === 'stop') return state === 'rec' || state === 'recpause' ? stopRec() : player?.stop();
    if (k === 'pause') return state === 'rec' ? pauseRec() : state === 'recpause' ? resumeRec() : state === 'play' ? player?.pause() : state === 'pause' ? player?.play() : null;
    if (k === 'play') return player?.play();
  }

  const onClick = e => {
    const k = e.target.closest('[data-key]');
    if (k && !k.disabled) return key(k.dataset.key);
    const c = e.target.closest('[data-chip]');
    if (c && !c.disabled) { input.value = c.dataset.chip; deck.label(cleanWho(input.value)); chips(); return; }
    const a = e.target.closest('[data-act]')?.dataset.act;
    if (a === 'next-q' && !['asking', 'rec', 'recpause', 'saving'].includes(state)) { qi = (qi + 1) % N; S.set('qi', qi); showQ(true); }
    if (a === 'retry') { clearNope(); startRec(); }
    if (a === 'play-last') player?.play();
    if (a === 'fresh') fresh();
    if (a === 'dl-last' && last) { freeDl?.(); freeDl = download(last.blob, fileName(last)); }
  };
  const onInput = () => { deck.label(cleanWho(input.value)); chips(); };
  const onHide = () => { if (rec && rec.state !== 'inactive') stopRec(); releaseMic(); };
  root.addEventListener('click', onClick);
  input.addEventListener('input', onInput);
  addEventListener('pagehide', onHide);

  showQ(false); chips();
  setState('idle');
  if (why) nope(why);

  return {
    destroy() {
      dead = true;
      root.removeEventListener('click', onClick);
      input.removeEventListener('input', onInput);
      removeEventListener('pagehide', onHide);
      clearInterval(timer); timer = 0;
      sh?.close();
      // leaving mid-story still keeps what was recorded: the recorder flushes and finish() saves it quietly
      if (rec && rec.state !== 'inactive') { dur = elapsed(); try { rec.stop(); } catch { finish(); } }
      releaseMic();
      player?.destroy(); player = null;
      freeDl?.();
      deck.destroy();
    },
  };
}
