// «البوستة»: a letter goes out as a link and arrives with the same words; the payload is untrusted input;
// slow mail waits; flat mode works; the drawer keeps letters; nothing leaves 127.0.0.1.
import { test, expect } from '@playwright/test';

function watch(page) {
  const errors = [], outside = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('dialog', d => { errors.push(`dialog: ${d.message()}`); d.dismiss().catch(() => {}); });
  page.on('request', r => { const u = new URL(r.url()); if (/^(https?|wss?):$/.test(u.protocol) && u.hostname !== '127.0.0.1') outside.push(r.url()); });
  return { errors, outside };
}
const clean = w => { expect(w.errors, w.errors.join('\n')).toEqual([]); expect(w.outside, w.outside.join('\n')).toEqual([]); };
const ready = page => expect(page.locator('#view[data-place="post"][data-ready="1"] [data-post-root]')).toBeVisible({ timeout: 20_000 });
const ar = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const min = ms => Math.floor(ms / 60000);
const plain = o => Buffer.from(JSON.stringify(o)).toString('base64url'); // the no-CompressionStream fallback format
const letter = (o = {}) => ({ v: 1, t: 'ماما', b: 'إزيك يا ماما؟', f: 'سارة', m: 'cat', c: 'teal', p: 'm', s: min(Date.now()), a: min(Date.now()), ...o });
const withQ = (link, q = 'q=low') => link.replace('/app/#', `/app/?${q}#`);
const TORN = 'الجواب اتبهدل في السكة ومش مقروء';

async function phone(browser, opts = {}) {
  const context = await browser.newContext(opts);
  const page = await context.newPage();
  return { context, page, w: watch(page) };
}
async function send(page, { to = '', body, from = '', when = 'now', m = 'palm', c = 'brick', q = 'q=low' }) {
  await page.goto(`./?${q}#/post/write`);
  await ready(page);
  if (to) await page.fill('#post-to', to);
  await page.fill('#post-body', body);
  if (from) await page.fill('#post-from', from);
  await page.locator(`[data-k="m"][data-v="${m}"]`).click();
  await page.locator(`[data-k="c"][data-v="${c}"]`).click();
  await page.locator(`[data-k="when"][data-v="${when}"]`).click();
  await page.locator('[data-act="send"]').click();
  const share = page.locator('[data-post-link]');
  await expect(share).toBeVisible({ timeout: 15_000 });
  return share.getAttribute('data-post-link');
}
async function openEnvelope(page) {
  await page.locator('[data-act="open"]').click();
  await expect(page.locator('[data-post-body]')).toBeVisible({ timeout: 10_000 });
}

test('write, get the link, open it on another phone: the same words arrive', async ({ browser }) => {
  const a = await phone(browser);
  await a.page.goto('./?q=low#/post');
  await ready(a.page);
  await expect(a.page.locator('.post-win')).toHaveCount(3);
  await a.page.locator('[data-win="write"]').click();
  await expect(a.page.locator('#post-body')).toBeVisible();
  const body = 'إزيك يا ستّي؟\nشميت ريحة الكمون في السوق وافتكرت مطبخك يوم الجمعة.\n\nوحشتيني.';
  await a.page.fill('#post-to', 'ستّي');
  await a.page.fill('#post-body', body);
  await a.page.fill('#post-from', 'أحمد');
  await expect(a.page.locator('[data-post-count]')).toHaveText(ar(body.length));
  await a.page.locator('[data-k="m"][data-v="felucca"]').click();
  await a.page.locator('[data-k="c"][data-v="teal"]').click();
  await expect(a.page.locator('[data-post-preview] .post-stamp')).toHaveAttribute('data-m', 'felucca');
  await expect(a.page.locator('.post-form .post-privacy')).toHaveText('اللي هيتبعت هو الجواب ده بس، ومفيش أي حاجة تانية عنك');
  await a.page.locator('[data-act="send"]').click();
  const share = a.page.locator('[data-post-link]');
  await expect(share).toBeVisible({ timeout: 15_000 });
  await expect(share.locator('[data-post-privacy]')).toHaveText('اللي هيتبعت هو الجواب ده بس، ومفيش أي حاجة تانية عنك');
  await expect(a.page.locator('.post-env-mark')).toBeVisible();
  const link = await share.getAttribute('data-post-link');
  expect(link).toMatch(/^http:\/\/127\.0\.0\.1:4173\/app\/#\/post\/open\/[A-Za-z0-9_-]+$/);
  // "copy" falls back to a selectable field when the clipboard is not allowed
  await a.page.locator('[data-act="share"]').click();
  await expect(a.page.locator('.post-linkbox textarea').or(a.page.locator('.toast'))).toBeVisible();

  const b = await phone(browser);
  await b.page.goto(withQ(link));
  await ready(b.page);
  await expect(b.page.locator('.post-env .post-stamp')).toHaveAttribute('data-m', 'felucca');
  await expect(b.page.locator('.post-env-to')).toContainText('ستّي');
  await expect(b.page.locator('.post-env-mark')).toBeVisible();
  await openEnvelope(b.page);
  expect(await b.page.locator('[data-post-body]').textContent()).toBe(body);
  await expect(b.page.locator('[data-post-from]')).toHaveText('أحمد');
  await b.page.waitForTimeout(400);
  clean(a.w); clean(b.w);
  await a.context.close(); await b.context.close();
});

test('the payload is text only: markup in a letter is shown, never run', async ({ browser }) => {
  const { context, page, w } = await phone(browser, { reducedMotion: 'reduce' });
  const evil = '<img src=x onerror=alert(1)> <script>alert(2)</script>';
  const link = await send(page, { body: evil, to: '<b>x</b>' });
  await page.goto(withQ(link));
  await ready(page);
  await expect(page.locator('.post-env-to b')).toHaveText('<b>x</b>');
  await openEnvelope(page);
  expect(await page.locator('[data-post-body]').textContent()).toBe(evil);
  // a hand-made payload (plain JSON fallback) with markup in every text field
  await page.goto(`./?q=low#/post/open/${plain(letter({ t: '<img src=x onerror=alert(3)>', f: '"><svg onload=alert(4)>', b: '<iframe src=javascript:alert(5)>' }))}`);
  await ready(page);
  await openEnvelope(page);
  await expect(page.locator('[data-post-body]')).toHaveText('<iframe src=javascript:alert(5)>');
  await expect(page.locator('[data-post-from]')).toHaveText('"><svg onload=alert(4)>');
  await expect(page.locator('[data-post-root] img, [data-post-root] iframe, [data-post-root] script')).toHaveCount(0);
  await page.waitForTimeout(300);
  clean(w);
  await context.close();
});

test('a broken or tampered payload shows the torn envelope, never an error', async ({ browser }) => {
  const { context, page, w } = await phone(browser, { reducedMotion: 'reduce' });
  const link = await send(page, { body: 'جواب سليم' });
  const good = link.split('/open/')[1];
  const bad = [
    good.slice(0, Math.floor(good.length / 2)),            // cut while copying
    `${good}AAAA`,                                         // junk after the end
    `${good.slice(0, 10)}!!${good.slice(12)}`,             // not base64url
    'x'.repeat(7000),                                      // too long
    'abc',
    plain(letter({ m: 'skull' })),                         // motif not ours
    plain(letter({ c: 'constructor' })),                   // colour not ours
    plain(letter({ v: 2 })),
    plain(letter({ b: 42 })),
    plain(letter({ b: 'x'.repeat(701) })),
    plain(letter({ b: '   ' })),
    plain(letter({ a: min(Date.now()) + 30 * 1440 })),     // arrives too far away
    plain([1, 2, 3]),
    Buffer.from('not json at all').toString('base64url'),
  ];
  for (const p of bad) {
    await page.goto(`./?q=low#/post/open/${p}`);
    await ready(page);
    await expect(page.locator('[data-post-torn]'), p.slice(0, 40)).toContainText(TORN);
    await expect(page.locator('.post-env')).toHaveCount(0);
  }
  await page.goto('./?q=low#/post/open');
  await expect(page.locator('[data-post-torn]')).toContainText(TORN);
  clean(w);
  await context.close();
});

test('slow mail: a letter for next week waits in the road and cannot be opened yet', async ({ browser }) => {
  const { context, page, w } = await phone(browser, { reducedMotion: 'reduce' });
  const link = await send(page, { body: 'هتقرا ده الأسبوع الجاي', when: 'week', m: 'lantern' });
  await expect(page.locator('.post-share-when')).toContainText('هيتفتح');
  await page.goto(withQ(link));
  await ready(page);
  const wait = page.locator('[data-post-wait]');
  await expect(wait).toContainText('لسه في السكة');
  await expect(wait.locator('.post-tick-c b').first()).toHaveText(/^[٦٧]$/);
  await expect(page.locator('[data-act="open"]')).toHaveCount(0);
  await page.locator('.post-env').click();
  await page.waitForTimeout(400);
  await expect(page.locator('[data-post-body]')).toHaveCount(0);
  // eight days later (the ?now= test hook) it opens
  await page.goto(withQ(link, `q=low&now=${Date.now() + 8 * 864e5}`));
  await ready(page);
  await openEnvelope(page);
  await expect(page.locator('[data-post-body]')).toHaveText('هتقرا ده الأسبوع الجاي');
  clean(w);
  await context.close();
});

test('flat quality: the counter, the sealing animation and opening all work without WebGL', async ({ browser }) => {
  const { context, page, w } = await phone(browser);
  await page.goto('./?q=flat#/post');
  await ready(page);
  await expect(page.locator('#stage canvas')).toHaveCount(0);
  await page.locator('[data-win="idea"]').click();
  await expect(page.locator('.post-idea-slip')).not.toBeEmpty();
  await page.locator('[data-act="use"]').click();
  await expect(page.locator('.post-idea')).toBeVisible();
  const link = await send(page, { body: 'من غير تلاتة دي', q: 'q=flat', m: 'pigeon', c: 'olive' });
  await page.goto(withQ(link, 'q=flat'));
  await ready(page);
  await openEnvelope(page);
  await expect(page.locator('[data-post-body]')).toHaveText('من غير تلاتة دي');
  await expect(page.locator('#stage canvas')).toHaveCount(0);
  clean(w);
  await context.close();
});

test('the drawer keeps a saved letter after a reload, and holds at most 100', async ({ browser }) => {
  const { context, page, w } = await phone(browser, { reducedMotion: 'reduce' });
  await page.goto('./?q=low#/post/box');
  await ready(page);
  await expect(page.locator('[data-post-empty]')).toBeVisible();
  const L = letter({ b: 'خلّي الجواب ده عندك' });
  await page.goto(`./?q=low#/post/open/${plain(L)}`);
  await ready(page);
  await openEnvelope(page);
  await page.locator('[data-act="keep"]').click();
  await expect(page.locator('[data-act="keep"]')).toBeDisabled();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('zm:post:box')));
  expect(saved).toHaveLength(1);
  expect(Object.keys(saved[0]).sort()).toEqual(['a', 'b', 'c', 'f', 'id', 'm', 'p', 'r', 's', 't', 'v']);
  await page.reload();
  await ready(page);
  await openEnvelope(page);
  await expect(page.locator('[data-act="keep"]')).toBeDisabled(); // already in the drawer
  await page.goto('./?q=low#/post');
  await ready(page);
  await expect(page.locator('[data-win="box"] .post-win-count')).toHaveText(ar(1));
  await page.goto('./?q=low#/post/box');
  await page.reload();
  await ready(page);
  await expect(page.locator('.post-mini')).toHaveCount(1);
  await page.locator('.post-mini').click();
  await expect(page.locator('[data-post-body]')).toHaveText('خلّي الجواب ده عندك');

  // a full drawer drops the oldest
  await page.evaluate(L => {
    const box = Array.from({ length: 100 }, (_, i) => ({ ...L, b: `جواب رقم ${i}`, id: `x${i}`, r: Date.now() - i * 1000 }));
    localStorage.setItem('zm:post:box', JSON.stringify(box));
  }, L);
  await page.goto(`./?q=low#/post/open/${plain(letter({ b: 'الجديد' }))}`);
  await ready(page);
  await openEnvelope(page);
  await page.locator('[data-act="keep"]').click();
  const box = await page.evaluate(() => JSON.parse(localStorage.getItem('zm:post:box')));
  expect(box).toHaveLength(100);
  expect(box[0].b).toBe('الجديد');
  clean(w);
  await context.close();
});
