// كشك الجرايد: «جورنال الحارة», a daily old-style newspaper printed on the phone. Its news is yours (from
// memories), its story and proverb come from the packs, and the classified ads point to the alley's places.
// One issue a day, deterministic by date. Nothing leaves the phone unless the user shares the story's title.
const ADS = [
  { to: 'cafe', t: 'مطلوب فورًا', b: 'صاحب جدع يقعد على القهوة ويقلب موبايله على وشّه. المرتب: كوباية شاي وضحكة.' },
  { to: 'workshop', t: 'للبيع', b: 'قُلّة فخار معمولة بإيد هادية. التمن: كُتلة طين وشوية صبر. تتطلب من الورشة.' },
  { to: 'books', t: 'وصل حديثًا', b: 'روايات بأغلفة زمان على سور الأزبكية. القراية ببلاش، والكتاب بيستناك.' },
  { to: 'room', t: 'تنبيه', b: 'ورقة النتيجة بتاعة النهارده لسه متعلّقة. قطعها قبل ما اليوم يخلص، وشوف مكتوب وراها إيه.' },
  { to: 'garden', t: 'مطلوب', b: 'حد يسقي تلات أصص زرع في الجنينة. الزرع صبور، ومبيزعلش لو اتأخرت.' },
  { to: 'roof', t: 'قريبًا', b: 'السطوح هيفتح. الحمام بيلف، والسما مستنياك تبص لها.' },
  { to: 'post', t: 'قريبًا', b: 'البوستة هتفتح. اكتب جواب بخط إيدك لحد وحشك.' },
  { to: 'family', t: 'قريبًا', b: 'بيت جدّو فاتح بابه قريب. هات العيلة واقعدوا.' },
];
const HEADLINES = [
  'الحارة صاحية النهارده والشاي على النار',
  'نور المحلات ولّع، والدنيا لسه بخير',
  'القهوة مستنية أصحابها، والطاولة متفرّشة',
  'سور الأزبكية فيه كتب جديدة بأغلفة قديمة',
  'الحمام بيلف فوق السطوح من الصبح',
  'الزينة لسه متعلّقة من آخر فرح في الحارة',
  'البوستة رجعت تشتغل، والجوابات بتوصل على مهلها',
  'تلات أصص في الجنينة مستنيين حد يسقيهم',
  'في بيت جدّو شرايط فاضية مستنية حكايات',
  'الطيارة الورق طالعة فوق السطوح والهوا بحري',
];
const WEATHER = { day: 'شمس حلوة وهوا خفيف', maghrib: 'مغربية دافية والسما بمبي', night: 'ليل هادي والفوانيس منورة' };

let off = [];

export default {
  async mount(el, ctx) {
    await ctx.ui.css('css/kiosk.css');
    const { util, memories, store } = ctx;
    const { esc, ar } = util;
    const today = util.dayKey();
    const rnd = util.seeded(`kiosk:${today}`);
    const first = store.get('first') || store.set('first', today) && today;
    const issue = Math.max(1, Math.round((util.fromKey(today) - util.fromKey(first)) / 864e5) + 1);
    const d = util.calendarDates();

    const [stories, sayings] = await Promise.all([ctx.packs.load('stories').catch(() => ({ items: [] })), ctx.packs.load('sayings').catch(() => ({ items: [] }))]);
    const story = util.pick(stories.items, rnd);
    const saying = util.pick(sayings.items, rnd);

    // your news, from memories (never a streak, just what happened)
    const news = [];
    const week = memories.week(), todayMin = memories.minutesOn();
    if (week) news.push(`الموبايل رجّع لصاحبه <b>${ar(week)}</b> دقيقة الأسبوع ده${todayMin ? `، منهم ${ar(todayMin)} النهارده` : ''}.`);
    const torn = memories.markCount('calendar');
    if (torn) news.push(`ورق النتيجة اتقطع <b>${ar(torn)}</b> مرة لحد دلوقتي${memories.marked('calendar') ? '، وورقة النهارده اتقطعت' : ''}.`);
    for (const m of memories.album().slice(0, 4)) {
      const ago = Math.round((util.fromKey(today) - util.fromKey(util.dayKey(new Date(m.at)))) / 864e5);
      news.push(`${esc(m.title)}${m.text ? `: ${esc(m.text)}` : ''} <i>· ${ago === 0 ? 'النهارده' : ago === 1 ? 'امبارح' : `من ${ar(ago)} أيام`}</i>`);
    }
    const headline = week >= 30 ? `${ar(week)} دقيقة رجعت لأصحابها الأسبوع ده في الحارة` : util.pick(HEADLINES, rnd);
    const ads = util.shuffle(ADS, rnd).slice(0, 4);
    const time = util.timeOfDay();
    const para = story ? (story.b.find(b => b[0] === 'p' || b[0] === 'd') || [, ''])[1] : '';

    el.append(util.h(`<section class="kiosk place" data-kiosk-root>
      <header class="place-head" style="background:var(--night)"><h1>كشك الجرايد</h1><a class="btn dark back" href="#/">ارجع للحارة ←</a></header>
      <div class="place-body">
        <article class="kiosk-paper paper" aria-label="جورنال الحارة">
          <div class="kiosk-top"><span>السنة الأولى · العدد ${ar(issue)}</span><span>التمن: ببلاش</span></div>
          <h2 class="kiosk-mast">جورنال الحارة</h2>
          <div class="kiosk-date"><span>${esc(d.weekday)} ${esc(d.day)} ${esc(d.month)} ${esc(d.year)}</span><span>${esc(d.hijri)}</span><span>${esc(d.coptic)}</span></div>
          <h3 class="kiosk-head">${esc(headline)}</h3>
          <figure class="kiosk-photo" aria-hidden="true">${halftone(rnd)}<figcaption>منظر من الحارة ساعة ${time === 'night' ? 'الليل' : time === 'maghrib' ? 'المغربية' : 'العصاري'}</figcaption></figure>
          <div class="kiosk-cols">
            <section class="kiosk-col">
              <h4>أخبار الحارة</h4>
              ${news.length ? `<ul>${news.map(n => `<li>${n}</li>`).join('')}</ul>` : '<p>لسه مفيش أخبار عنك. لف في الحارة، والجورنال هيكتب عنك بكرة.</p>'}
              <h4>الجو</h4><p>${esc(WEATHER[time])}.</p>
            </section>
            <section class="kiosk-col">
              ${story ? `<h4>حكاية العدد</h4><p class="kiosk-story-t">${esc(story.t)}</p><p class="kiosk-story">${esc(para).slice(0, 260)}${para.length > 260 ? '…' : ''}</p>
              <a class="btn ghost" href="#/books/box/${esc(story.id)}">كمّل الحكاية في صندوق الدنيا</a>` : ''}
              ${saying ? `<h4>${saying.kind === 'folk' ? 'مثل النهارده' : 'كلمة النهارده'}</h4><p class="kiosk-saying hand">«${esc(saying.text)}»</p>${saying.meaning ? `<p class="kiosk-saying-m">${esc(saying.meaning)}</p>` : ''}` : ''}
            </section>
          </div>
          <section class="kiosk-ads"><h4>إعلانات مبوّبة</h4>
            <div class="kiosk-ads-grid">${ads.map(a => `<a class="kiosk-ad" href="#/${a.to}"><b>${esc(a.t)}</b>${esc(a.b)}</a>`).join('')}</div>
          </section>
          <p class="kiosk-foot">اتطبع على موبايلك وبس. محدش غيرك شايف الأخبار دي.</p>
        </article>
        ${story && navigator.share ? '<button class="btn primary kiosk-share" type="button">ابعت حكاية العدد لحد</button>' : ''}
      </div>
    </section>`));
    const share = el.querySelector('.kiosk-share');
    if (share) {
      const onShare = () => navigator.share({ title: 'جورنال الحارة', text: `حكاية النهارده في «زمان»: ${story.t}`, url: new URL('./#/kiosk', location.href).href }).catch(() => {});
      share.addEventListener('click', onShare);
      off.push(() => share.removeEventListener('click', onShare));
    }
  },
  unmount() { off.forEach(f => f()); off = []; },
};

/** A small printed "photo" of the alley: an SVG silhouette with a halftone dot screen. */
function halftone(rnd) {
  const houses = Array.from({ length: 7 }, (_, i) => {
    const w = 40 + rnd() * 30, hgt = 70 + rnd() * 80, x = i * 52 - 10;
    return `<rect x="${x.toFixed(0)}" y="${(200 - hgt).toFixed(0)}" width="${w.toFixed(0)}" height="${hgt.toFixed(0)}"/>`;
  }).join('');
  return `<svg viewBox="0 0 340 200" role="img" aria-label="رسمة الحارة">
    <defs><pattern id="kd" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="1.6" fill="currentColor"/></pattern>
    <linearGradient id="ks" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-opacity=".15"/><stop offset="1" stop-opacity=".55"/></linearGradient>
    <mask id="km"><rect width="340" height="200" fill="url(#ks)" style="fill:#fff;opacity:.55"/></mask></defs>
    <rect width="340" height="200" fill="url(#kd)" opacity=".28"/>
    <circle cx="250" cy="70" r="26" fill="url(#kd)" opacity=".7"/>
    <g fill="currentColor" opacity=".85">${houses}<rect x="160" y="40" width="10" height="90"/><path d="M158 40 l7 -16 l7 16z"/></g>
    <path d="M0 120 Q85 140 170 118 T340 122" stroke="currentColor" stroke-width="1.2" fill="none" stroke-dasharray="2 5"/>
  </svg>`;
}
