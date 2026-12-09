// الجنينة: choose a habit for a pot, water it once a day (drag down to pour), the plant grows through 6 stages,
// a plant that waits rests but never dies or shrinks, data stays after a reload, and the 2D garden works too.
import { test, expect } from '@playwright/test';

const DAY = '2026-03-10';
function watch(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('dialog', d => { errors.push(`dialog: ${d.message()}`); d.dismiss(); });
  return errors;
}
const root = page => page.locator('[data-garden-root]');
const tag = (page, i) => page.locator(`.garden-tag[data-pot="${i}"]`);
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('zm:garden:pots')));
const plants = page => page.evaluate(() => globalThis.__garden.plants());

async function open(page, { q = 'low', hash = '#/garden', day = DAY, pots = null, time = 'day' } = {}) {
  if (pots) await page.addInitScript(p => { if (!sessionStorage.getItem('garden-seeded')) { sessionStorage.setItem('garden-seeded', '1'); localStorage.setItem('zm:garden:pots', p); } }, JSON.stringify(pots));
  await page.goto(`./?q=${q}&debug&time=${time}&day=${day}${hash}`);
  await expect(page.locator('#view[data-place="garden"][data-ready="1"]')).toBeVisible({ timeout: 20_000 });
  await expect(root(page)).toBeVisible();
  await page.waitForFunction(() => globalThis.__garden);
}

/** Drag a finger down over the pot until the can has poured (or give up after a while). */
async function pourDown(page, until) {
  await page.waitForTimeout(400);
  await page.mouse.move(195, 300);
  await page.mouse.down();
  for (let k = 1; k <= 16; k++) { await page.mouse.move(195, 300 + k * 16); await page.waitForTimeout(25); }
  if (until) await until();
  await page.mouse.up();
}

const pot = (habit, kind, waterings, last) => ({ habit, kind, waterings, last });

test('the garden opens in 3D with three pots and no errors', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  await expect(page.locator('#stage canvas')).toBeVisible();
  await expect(page.locator('.garden-tag')).toHaveCount(3);
  for (const i of [0, 1, 2]) await expect(tag(page, i)).toHaveAttribute('data-empty', '1');
  await expect(tag(page, 0)).toHaveAttribute('data-kind', 'jasmine');
  await expect(tag(page, 2)).toHaveAttribute('data-kind', 'mango');
  // tapping a pot in the scene opens it (an empty one asks for a habit)
  const a = await page.evaluate(() => __garden.anchor(1));
  await page.mouse.click(a.x, a.y - 45);
  await expect(page).toHaveURL(/#\/garden\/new\/1$/);
  await expect(page.locator('[data-garden-pick]')).toBeVisible();
  await page.locator('.sheet-x').click();
  await expect(page).toHaveURL(/#\/garden$/);
  await page.waitForTimeout(800);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('the garden opens without WebGL as a painted 2D garden', async ({ page }) => {
  const errors = watch(page);
  await open(page, { q: 'flat', pots: [pot('اشرب مية', 'jasmine', 7, DAY), null, null] });
  await expect(page.locator('#stage canvas')).toHaveCount(0);
  await expect(page.locator('.garden-flat svg')).toBeVisible();
  await expect(tag(page, 0)).toHaveAttribute('data-stage', '3');
  await page.waitForTimeout(800);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('choose a habit, water once, a second watering is refused, and a reload keeps it', async ({ page }) => {
  const errors = watch(page);
  await open(page);
  await tag(page, 0).click();
  await expect(page).toHaveURL(/#\/garden\/new\/0$/);
  await page.locator('[data-garden-pick] .garden-sug', { hasText: 'اشرب مية' }).click();
  await expect(page).toHaveURL(/#\/garden\/pot\/0$/);
  await expect(page.locator('.garden-card-habit')).toHaveText('اشرب مية');
  await expect(tag(page, 0)).toHaveAttribute('data-empty', '0');
  await expect(tag(page, 0)).toHaveAttribute('data-waterings', '0');
  await page.waitForTimeout(1300); // the camera flies to the pot

  await pourDown(page, () => expect(tag(page, 0)).toHaveAttribute('data-waterings', '1', { timeout: 15_000 }));
  await expect(page.locator('.garden-card-n')).toHaveText('اتسقت مرة');
  await expect(tag(page, 0)).toHaveAttribute('data-stage', '1');
  await expect.poll(async () => (await plants(page))[0].wet).toBeGreaterThan(0.5);
  await expect(page.locator('.toast')).toHaveCount(0, { timeout: 8_000 }); // let the warm line go first

  await page.locator('.garden-water').click();
  await expect(page.locator('.toast')).toHaveText('سقيتها النهارده، تعالى بكرة');
  await page.waitForTimeout(2200);
  await expect(tag(page, 0)).toHaveAttribute('data-waterings', '1');

  await page.reload();
  await expect(page.locator('#view[data-place="garden"][data-ready="1"]')).toBeVisible({ timeout: 20_000 });
  await page.goto(page.url().replace(/#.*$/, '#/garden'));
  await expect(tag(page, 0)).toContainText('اشرب مية');
  await expect(tag(page, 0)).toContainText('اتسقت مرة');
  await expect(tag(page, 0)).toHaveAttribute('data-today', '1');
  expect(await stored(page)).toEqual([{ habit: 'اشرب مية', kind: 'jasmine', waterings: 1, last: DAY }, null, null]);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('the next day it can be watered again, and every 5th watering keeps a memory', async ({ page }) => {
  await open(page, { hash: '#/garden/pot/1', pots: [null, pot('نام بدري', 'basil', 4, '2026-03-09'), null] });
  await expect(page.locator('.garden-water')).toHaveText('اسقيها');
  await page.locator('.garden-water').click();
  await expect(tag(page, 1)).toHaveAttribute('data-waterings', '5', { timeout: 15_000 });
  await expect(page.locator('.toast')).toContainText('الألبوم');
  const album = await page.evaluate(() => JSON.parse(localStorage.getItem('zm:mem:album') || '[]'));
  expect(album[0]).toMatchObject({ place: 'garden', title: 'الزرعة كبرت', text: 'نام بدري' });
  // no «وقت رجعلك» minutes for screen time
  expect(await page.evaluate(() => localStorage.getItem('zm:mem:days'))).toBeNull();
});

test('plants visibly grow through the stages', async ({ page }) => {
  await open(page, { pots: [pot('أ', 'jasmine', 1, DAY), pot('ب', 'basil', 1, DAY), pot('ج', 'mango', 1, DAY)] });
  const small = await plants(page);
  await page.evaluate(() => localStorage.setItem('zm:garden:pots', JSON.stringify([
    { habit: 'أ', kind: 'jasmine', waterings: 21, last: '2026-03-10' }, { habit: 'ب', kind: 'basil', waterings: 10, last: '2026-03-10' }, { habit: 'ج', kind: 'mango', waterings: 30, last: '2026-03-10' }])));
  await page.reload();
  await expect(page.locator('#view[data-place="garden"][data-ready="1"]')).toBeVisible({ timeout: 20_000 });
  await page.waitForFunction(() => globalThis.__garden);
  await expect(tag(page, 0)).toHaveAttribute('data-stage', '6');
  await expect(tag(page, 1)).toHaveAttribute('data-stage', '4');
  await expect(tag(page, 2)).toHaveAttribute('data-stage', '6');
  await expect(tag(page, 2)).toContainText('اتسقت ٣٠ مرة');
  const big = await plants(page);
  for (const i of [0, 1, 2]) {
    expect(big[i].stage).toBeGreaterThan(small[i].stage);
    expect(big[i].height).toBeGreaterThan(small[i].height * 1.5);
    expect(big[i].tris).toBeGreaterThan(small[i].tris * 3);
  }
  // the same in the 2D garden
  await page.goto(page.url().replace('q=low', 'q=flat'));
  await expect(page.locator('.garden-flat svg')).toBeVisible({ timeout: 20_000 });
  await page.waitForFunction(() => globalThis.__garden?.kind === 'flat');
  const flat = await plants(page);
  expect(flat[2].stage).toBe(6);
  expect(flat[2].height).toBeGreaterThan(150);
  expect(flat[0].parts).toBeGreaterThan(80);
});

test('a pot not watered for 3 days rests, and is never removed or shrunk', async ({ page }) => {
  const pots = [pot('امشي ربع ساعة', 'jasmine', 10, '2026-03-07'), pot('اقرا صفحتين', 'basil', 6, '2026-03-09'), null];
  await open(page, { pots, day: '2026-03-08' });
  await expect(tag(page, 0)).toHaveAttribute('data-resting', '0');
  const before = await plants(page);
  await page.goto(page.url().replace('day=2026-03-08', `day=${DAY}`));
  await expect(page.locator('#view[data-place="garden"][data-ready="1"]')).toBeVisible({ timeout: 20_000 });
  await page.waitForFunction(() => globalThis.__garden);
  await expect(tag(page, 0)).toHaveAttribute('data-resting', '1');
  await expect(tag(page, 0)).toHaveAttribute('data-stage', '4');
  await expect(tag(page, 0)).toContainText('مرتاحة شوية');
  await expect(tag(page, 0)).toContainText('امشي ربع ساعة');
  await expect(tag(page, 1)).toHaveAttribute('data-resting', '0');
  await expect(page.locator('.garden-zzz[data-pot="0"]')).toBeVisible();
  await expect.poll(async () => (await plants(page))[0].droop).toBeGreaterThan(0.9);
  const after = await plants(page);
  expect(after[0].height).toBeGreaterThanOrEqual(before[0].height);
  expect(after[0].tris).toBe(before[0].tris);
  expect(await stored(page)).toEqual(pots);
  // and in 2D
  await page.goto(page.url().replace('q=low', 'q=flat'));
  await expect(tag(page, 0)).toHaveAttribute('data-resting', '1', { timeout: 20_000 });
  await expect(page.locator('.garden-zzz[data-pot="0"]')).toBeVisible();
});

test('a habit written by hand is shown as text, never as HTML', async ({ page }) => {
  const errors = watch(page);
  const evil = '<img src=x onerror=alert(1)>';
  await open(page, { hash: '#/garden/new/1' });
  await page.locator('#garden-own-in').fill(evil);
  await page.locator('.garden-own button[type="submit"]').click();
  await expect(page).toHaveURL(/#\/garden\/pot\/1$/);
  await expect(page.locator('.garden-card-habit')).toHaveText(evil);
  await expect(tag(page, 1)).toContainText(evil);
  await expect(page.locator('#view img, .toast img')).toHaveCount(0);
  await page.waitForTimeout(500);
  expect(errors, errors.join('\n')).toEqual([]);
  expect((await stored(page))[1].habit).toBe(evil);
});

test('a pot is emptied only after you confirm', async ({ page }) => {
  await open(page, { hash: '#/garden/pot/0', pots: [pot('اشرب مية', 'jasmine', 3, DAY), null, null] });
  await page.locator('.garden-empty').click();
  await page.locator('.garden-no').click();
  await expect(tag(page, 0)).toHaveAttribute('data-empty', '0');
  await page.locator('.garden-empty').click();
  await page.locator('.garden-yes').click();
  await expect(tag(page, 0)).toHaveAttribute('data-empty', '1');
  expect(await stored(page)).toEqual([null, null, null]);
});

test('the 2D garden: choose, drag down to water, refused the same day', async ({ page }) => {
  const errors = watch(page);
  await open(page, { q: 'flat' });
  await tag(page, 2).click();
  await page.locator('.garden-sug', { hasText: 'اتصل بحد بتحبه' }).click();
  await expect(page).toHaveURL(/#\/garden\/pot\/2$/);
  await page.waitForTimeout(1100);
  await pourDown(page, () => expect(tag(page, 2)).toHaveAttribute('data-waterings', '1', { timeout: 15_000 }));
  await expect(page.locator('.toast')).toHaveCount(0, { timeout: 8_000 });
  await pourDown(page);
  await expect(page.locator('.toast')).toHaveText('سقيتها النهارده، تعالى بكرة');
  await expect(tag(page, 2)).toHaveAttribute('data-waterings', '1');
  expect(errors, errors.join('\n')).toEqual([]);
});

test("the garden follows the alley's time of day for today only", async ({ page }) => {
  await page.addInitScript(() => {
    const d = new Date(), k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    localStorage.setItem('zm:alley:time', JSON.stringify({ n: 'night', d: k }));
  });
  await page.goto('./?q=flat#/garden');
  await expect(root(page)).toHaveAttribute('data-tod', 'night', { timeout: 20_000 });
  await page.evaluate(() => localStorage.setItem('zm:alley:time', JSON.stringify({ n: 'night', d: '2000-01-01' })));
  await page.goto('./?q=flat&time=maghrib#/garden');
  await expect(root(page)).toHaveAttribute('data-tod', 'maghrib', { timeout: 20_000 });
});

test('no request leaves this computer', async ({ page }) => {
  const away = [];
  page.on('request', r => { const u = new URL(r.url()); if (!['data:', 'blob:'].includes(u.protocol) && u.hostname !== '127.0.0.1') away.push(r.url()); });
  await open(page, { pots: [pot('اشرب مية', 'jasmine', 12, DAY), null, null] });
  await page.waitForTimeout(1000);
  await page.goto(page.url().replace('q=low', 'q=flat'));
  await expect(page.locator('.garden-flat svg')).toBeVisible({ timeout: 20_000 });
  expect(away).toEqual([]);
});
