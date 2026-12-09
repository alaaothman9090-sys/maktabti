// «بيت جدّو»: the family tape. Chromium's fake microphone records a tape; it lands on the shelf with its label and
// survives a reload (IndexedDB 'zm-family'); it plays, downloads and deletes with two taps; leaving mid-story
// keeps the tape and frees the mic; a denied or missing recorder shows a friendly card; flat and reduced motion
// work; the 'who' label is text; nothing leaves 127.0.0.1.
import { test, expect } from '@playwright/test';

test.use({
  launchOptions: { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] },
  permissions: ['microphone'],
});

function watch(page) {
  const errors = [], outside = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('dialog', d => { errors.push(`dialog: ${d.message()}`); d.dismiss().catch(() => {}); });
  page.on('request', r => { const u = new URL(r.url()); if (/^(https?|wss?):$/.test(u.protocol) && u.hostname !== '127.0.0.1') outside.push(r.url()); });
  return { errors, outside };
}
const clean = w => { expect(w.errors, w.errors.join('\n')).toEqual([]); expect(w.outside, w.outside.join('\n')).toEqual([]); };
const ready = page => expect(page.locator('#view[data-place="family"][data-ready="1"] [data-family-root]')).toBeVisible({ timeout: 20_000 });
const deck = page => page.locator('[data-family-deck]');
const NOPE = 'الموبايل ده مش بيسمح بالتسجيل هنا';

/** Keep every microphone stream the page opens, to check that its tracks end. */
const keepStreams = page => page.addInitScript(() => {
  const md = navigator.mediaDevices; if (!md?.getUserMedia) return;
  const real = md.getUserMedia.bind(md); window.__streams = [];
  md.getUserMedia = async c => { const s = await real(c); window.__streams.push(s); return s; };
});
const micFree = page => page.evaluate(() => window.__streams.length > 0 && window.__streams.every(s => s.getTracks().every(t => t.readyState === 'ended')));
const idbTapes = page => page.evaluate(() => new Promise((res, rej) => {
  const r = indexedDB.open('zm-family', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('tapes', { keyPath: 'id' });
  r.onerror = () => rej(r.error);
  r.onsuccess = () => {
    const g = r.result.transaction('tapes').objectStore('tapes').getAll();
    g.onsuccess = () => { r.result.close(); res(g.result.map(t => ({ id: t.id, who: t.who, q: t.q, at: t.at, dur: t.dur, mime: t.mime, size: t.blob?.size || 0, isBlob: t.blob instanceof Blob }))); };
  };
}));

async function startRec(page, who, q = 'q=low') {
  await page.goto(`./?${q}#/family/rec`);
  await ready(page);
  await page.fill('#family-who', who);
  const question = await page.locator('[data-family-q]').textContent();
  await page.locator('[data-key="rec"]').click();
  const ok = page.locator('[data-act="mic-ok"]');
  if (await ok.count()) {
    await expect(page.locator('.family-note-sheet')).toContainText('الصوت بيتسجّل ويتحفظ على الموبايل ده بس. محدش غيرك بيسمعه');
    await ok.click();
  }
  await expect(deck(page)).toHaveAttribute('data-state', 'rec', { timeout: 10_000 });
  return question;
}
async function record(page, who, ms = 2000, q) {
  const question = await startRec(page, who, q);
  await page.waitForTimeout(ms);
  await page.locator('[data-key="stop"]').click();
  await expect(page.locator('[data-family-saved-card]')).toBeVisible({ timeout: 10_000 });
  return question;
}

test('the living room opens: clock, photo, calendar, recorder, an empty shelf', async ({ page }) => {
  const w = watch(page);
  await page.goto('./?q=low#/family');
  await ready(page);
  const room = page.locator('[data-family-room]');
  for (const s of ['.family-clock', '.family-photo', '.family-cal', '.family-doily', '.family-rug', '.family-vase']) await expect(room.locator(s)).toBeVisible();
  await expect(room.locator('.family-slip')).toHaveText('الرف لسه فاضي. أول شريط هيتحط هنا.');
  const box = await page.locator('[data-family-recorder]').boundingBox();
  expect(box.height).toBeGreaterThanOrEqual(44);
  await page.locator('[data-family-recorder]').click();
  await expect(page.locator('[data-family-root]')).toHaveAttribute('data-view', 'rec');
  // the question card flips to another one
  const q1 = await page.locator('[data-family-q]').textContent();
  await page.locator('[data-act="next-q"]').click();
  await expect(page.locator('[data-family-q]')).not.toHaveText(q1);
  for (const k of ['rec', 'play', 'pause', 'stop']) expect((await page.locator(`[data-key="${k}"]`).boundingBox()).height).toBeGreaterThanOrEqual(44);
  await page.waitForTimeout(500);
  clean(w);
});

test('record, shelve, reload, play, download, delete with two taps', async ({ page }) => {
  const w = watch(page);
  await keepStreams(page);
  const question = await startRec(page, 'جدّو');
  await expect(page.locator('[data-family-deck] [data-family-who]')).toHaveText('جدّو');
  await page.waitForTimeout(3000);
  await page.locator('[data-key="stop"]').click();
  await expect(page.locator('[data-family-saved-card]')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('[data-family-saved-card]')).toContainText('جدّو');
  expect(await micFree(page)).toBe(true);
  await expect(page.locator('[data-key="play"]')).toBeEnabled();

  // one memory per tape
  const album = await page.evaluate(() => JSON.parse(localStorage.getItem('zm:mem:album') || '[]'));
  expect(album.filter(a => a.place === 'family')).toEqual([expect.objectContaining({ place: 'family', title: 'سجّلت مع جدّو', text: question })]);

  const [t] = await idbTapes(page);
  expect(t).toMatchObject({ who: 'جدّو', q: question, isBlob: true });
  expect(t.dur).toBeGreaterThan(1500);
  expect(t.size).toBeGreaterThan(0);
  expect(t.mime).toMatch(/^audio\//);

  // the shelf, and again after a reload
  await page.goto('./?q=low#/family/tapes');
  await ready(page);
  await expect(page.locator('[data-family-rack] .family-rack-item')).toHaveCount(1);
  await expect(page.locator('[data-family-rack] [data-family-who]')).toHaveText('جدّو');
  await page.reload();
  await ready(page);
  await expect(page.locator('[data-family-rack] .family-rack-item')).toHaveCount(1);
  await page.goto('./?q=low#/family');
  await ready(page);
  await expect(page.locator('.family-case b')).toHaveText('جدّو');

  // play it in the recorder
  await page.locator('.family-case').click();
  await expect(page.locator('[data-family-root]')).toHaveAttribute('data-view', 'tape');
  await expect(page.locator('[data-family-title]')).toHaveText('شريط جدّو');
  await expect(page.locator('.family-card-q')).toHaveText(question);
  await page.locator('[data-key="play"]').click();
  await expect(deck(page)).toHaveAttribute('data-state', 'play');
  expect(await page.locator('.family-c-hub').first().evaluate(e => getComputedStyle(e).animationName)).toBe('family-spin');
  await expect.poll(() => page.locator('[data-family-bar]').evaluate(e => e.style.transform), { timeout: 5000 }).not.toMatch(/^(scaleX\(0(\.0+)?\))?$/);
  await page.locator('[data-key="pause"]').click();
  await expect(deck(page)).toHaveAttribute('data-state', 'pause');
  await page.locator('[data-key="stop"]').click();
  await expect(deck(page)).toHaveAttribute('data-state', 'idle');

  // download to the phone
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('[data-act="dl"]').click()]);
  expect(dl.suggestedFilename()).toMatch(/^shreet-gdo-\d{4}-\d{2}-\d{2}\.(webm|ogg|m4a)$/);

  // delete: the first tap only asks
  const del = page.locator('[data-act="del"]');
  await del.click();
  await expect(del).toHaveText('متأكد؟ دوس تاني');
  await page.waitForTimeout(300);
  expect(await idbTapes(page)).toHaveLength(1);
  await del.click();
  await expect(page.locator('[data-family-root]')).toHaveAttribute('data-view', 'tapes');
  await expect(page.locator('[data-family-empty]')).toBeVisible();
  expect(await idbTapes(page)).toHaveLength(0);
  clean(w);
});

test('leaving mid-story keeps the tape and frees the microphone', async ({ page }) => {
  const w = watch(page);
  await keepStreams(page);
  await startRec(page, 'تيتة');
  await page.waitForTimeout(1500);
  await page.locator('.family-back').click();
  await expect(page.locator('[data-family-root]')).toHaveAttribute('data-view', 'room');
  await expect(page.locator('.family-case b')).toHaveText('تيتة', { timeout: 10_000 });
  expect(await micFree(page)).toBe(true);
  clean(w);
});

test('a who label with markup is shown as text', async ({ page }) => {
  const w = watch(page);
  const evil = '<img src=x onerror=alert(1)>';
  await record(page, evil, 1200);
  await expect(page.locator('[data-family-deck] [data-family-who]')).toHaveText(evil);
  await expect(page.locator('[data-family-saved-card] b')).toHaveText(evil);
  await page.goto('./?q=low#/family/tapes');
  await ready(page);
  await expect(page.locator('[data-family-rack] [data-family-who]')).toHaveText(evil);
  await page.goto('./?q=low#/family');
  await ready(page);
  await expect(page.locator('.family-case b')).toHaveText(evil);
  await page.locator('.family-case').click();
  await expect(page.locator('[data-family-title]')).toHaveText(`شريط ${evil}`);
  await expect(page.locator('[data-family-root] img')).toHaveCount(0);
  await page.waitForTimeout(400);
  clean(w);
});

test('a denied microphone shows a friendly card and the place keeps working', async ({ page }) => {
  const w = watch(page);
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('denied', 'NotAllowedError')); });
  await page.goto('./?q=low#/family/rec');
  await ready(page);
  await page.fill('#family-who', 'خالتي');
  await page.locator('[data-key="rec"]').click();
  await page.locator('[data-act="mic-ok"]').click();
  const card = page.locator('[data-family-nope="denied"]');
  await expect(card).toBeVisible();
  await expect(card.locator('h2')).toHaveText(NOPE);
  await expect(deck(page)).toHaveAttribute('data-state', 'idle');
  const q1 = await page.locator('[data-family-q]').textContent();
  await page.locator('[data-act="next-q"]').click();
  await expect(page.locator('[data-family-q]')).not.toHaveText(q1);
  await card.locator('a[href="#/family/tapes"]').click();
  await expect(page.locator('[data-family-empty]')).toBeVisible();
  clean(w);
});

test('without MediaRecorder the recorder says so up front', async ({ page }) => {
  const w = watch(page);
  await page.addInitScript(() => { delete window.MediaRecorder; });
  await page.goto('./?q=low#/family/rec');
  await ready(page);
  await expect(page.locator('[data-family-nope="nomedia"] h2')).toHaveText(NOPE);
  await expect(page.locator('[data-key="rec"]')).toBeDisabled();
  clean(w);
});

test('a tape stops by itself at the end of the tape (?fast=1)', async ({ page }) => {
  const w = watch(page);
  await startRec(page, 'عمّي', 'q=low&fast=1');
  await expect(page.locator('[data-family-saved-card]')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('.toast')).toContainText('وصل لآخره');
  const [t] = await idbTapes(page);
  expect(t.dur).toBeGreaterThanOrEqual(2900);
  expect(t.dur).toBeLessThan(4500);
  clean(w);
});

test('flat mode and reduced motion: 2D, no reel spin', async ({ page }) => {
  const w = watch(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./?q=flat#/family');
  await ready(page);
  await expect(page.locator('#stage canvas')).toHaveCount(0);
  await expect(page.locator('[data-family-root]')).toHaveClass(/family-calm/);
  await record(page, 'بابا', 1200, 'q=flat');
  await page.locator('[data-act="play-last"]').click();
  await expect(deck(page)).toHaveAttribute('data-state', 'play');
  expect(await page.locator('.family-c-hub').first().evaluate(e => getComputedStyle(e).animationName)).toBe('none');
  clean(w);
});
