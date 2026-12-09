// السطوح: the roof opens in 3D and in 2D with no errors, the moon phase shown for a fixed date is the one
// astro.js computes, «اطلع بص» turns the screen dark and a tap gives the minutes back, and the paper kite climbs
// with steady pulls, dips with jerky ones and comes down when the wind drops (once a day).
import { test, expect } from '@playwright/test';
import { moonPhase } from '../app/js/branches/roof/astro.js';

test.use({ timezoneId: 'Africa/Cairo' });

function watchErrors(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}
const root = page => page.locator('[data-roof-root]');
async function open(page, q, hash = '#/roof', extra = '') {
  await page.addInitScript(() => localStorage.setItem('zm:alley:welcomed', 'true'));
  await page.goto(`./?q=${q}&debug${extra}${hash}`);
  await expect(page.locator('#view[data-place="roof"][data-ready="1"]')).toBeVisible({ timeout: 20_000 });
  await expect(root(page)).toBeVisible();
}
/** A slow, steady pull on the string: a few pixels every frame, downwards. */
async function steadyPulls(page, strokes = 8) {
  for (let k = 0; k < strokes; k++) {
    await page.mouse.move(200, 260);
    await page.mouse.down();
    for (let i = 1; i <= 18; i++) { await page.mouse.move(200, 260 + i * 12); await page.waitForTimeout(28); }
    await page.mouse.up();
    await page.waitForTimeout(120);
  }
}

test('the roof opens in 3D with the moon card and no errors', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, 'low');
  await expect(page.locator('#stage canvas')).toBeVisible();
  await expect(page.locator('[data-roof-phase]')).not.toBeEmpty();
  await expect(page.locator('.roof-card')).toBeVisible();
  await page.waitForTimeout(1200);
  const stats = await page.evaluate(() => __roof.stats());
  expect(stats.calls).toBeLessThanOrEqual(60);
  expect(stats.triangles).toBeLessThan(60_000);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('the roof opens without WebGL (?q=flat) with no errors', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, 'flat');
  await expect(page.locator('#stage canvas')).toHaveCount(0);
  await expect(page.locator('.roof-flat-svg')).toBeVisible();
  await expect(page.locator('[data-roof-phase]')).not.toBeEmpty();
  await page.locator('.roof-go-look').click();
  await expect(page).toHaveURL(/#\/roof\/look$/);
  await expect(page.locator('.roof-look')).toBeVisible();
  await page.waitForTimeout(500);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('the phase shown for a fixed date is the one astro.js computes', async ({ page }) => {
  // Cairo is UTC+2 in December
  const cases = [['2026-12-23T20:00', '2026-12-23T18:00:00Z', 'بدر'], ['2026-12-17T15:00', '2026-12-17T13:00:00Z', 'تربيع أول'], ['2026-12-12T18:00', '2026-12-12T16:00:00Z', 'هلال']];
  for (const [local, utc, name] of cases) {
    const expected = moonPhase(new Date(utc)).name;
    expect(expected).toBe(name);
    await open(page, 'flat', '#/roof', `&date=${local}`);
    await expect(page.locator('[data-roof-phase]')).toHaveText(expected);
  }
});

test('«اطلع بص» goes dark, and a tap after a (fast) minute gives the minutes back', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, 'low', '#/roof/look', '&fast=1&date=2026-12-23T20:00');
  await expect(page.locator('.roof-look')).toContainText('بدر');
  await page.locator('[data-act="dark"]').click();
  const dark = page.locator('[data-roof-dark]');
  await expect(dark).toBeVisible();
  expect(await page.evaluate(() => __roof.dark)).toBe(true);
  await page.waitForTimeout(2300); // ?fast=1: a second stands for a minute
  await dark.click();
  await expect(dark).toHaveCount(0);
  await expect(page.locator('.roof-look')).toContainText('رجعت');
  const mem = await page.evaluate(() => {
    const d = new Date(), k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { day: JSON.parse(localStorage.getItem('zm:mem:days') || '{}')[k], album: JSON.parse(localStorage.getItem('zm:mem:album') || '[]') };
  });
  expect(mem.day.k.outside).toBeGreaterThanOrEqual(1);
  expect(mem.day.k.outside).toBeLessThanOrEqual(10);
  expect(mem.album.filter(a => a.place === 'roof')).toHaveLength(1);
  expect(mem.album[0]).toMatchObject({ title: 'بصّيت للسما', text: 'بدر' });
  // a second look the same day adds minutes but keeps one memory
  await page.locator('[data-act="again"]').click();
  await page.locator('[data-act="dark"]').click();
  await page.waitForTimeout(1500);
  await dark.click();
  const album = await page.evaluate(() => JSON.parse(localStorage.getItem('zm:mem:album')));
  expect(album.filter(a => a.place === 'roof')).toHaveLength(1);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('the kite climbs with steady pulls and comes down when the wind drops', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = watchErrors(page);
  await open(page, 'low', '#/roof/kite', '&fast=1');
  await expect(page.locator('.roof-hint')).toContainText('اسحب');
  const before = await page.evaluate(() => __roof.kite());
  expect(before.state).toBe('ready');
  await steadyPulls(page, 4);
  const after = await page.evaluate(() => __roof.kite());
  expect(['flying', 'landing', 'done']).toContain(after.state);
  expect(after.peak).toBeGreaterThan(before.alt + 0.05);
  await expect(page.locator('.roof-note')).toContainText('الهوا هدي، تعالى بكرة تطيّرها تاني', { timeout: 20_000 });
  expect((await page.evaluate(() => __roof.kite())).state).toBe('done');
  // once a day: coming back the same day, the kite rests
  await page.reload();
  await expect(page.locator('#view[data-place="roof"][data-ready="1"]')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.roof-note')).toContainText('تعالى بكرة');
  expect(errors, errors.join('\n')).toEqual([]);
});

test('a jerky pull shakes the kite and it dips (2D)', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, 'flat', '#/roof/kite');
  await steadyPulls(page, 6);
  const high = await page.evaluate(() => __roof.kite());
  expect(high.alt).toBeGreaterThan(0.2);
  // a fast flick, like scrolling a feed
  for (let k = 0; k < 2; k++) { await page.mouse.move(200, 200); await page.mouse.down(); await page.mouse.move(200, 700, { steps: 3 }); await page.mouse.up(); }
  await expect(page.locator('.roof-hint')).toContainText('براحة');
  const shaken = await page.evaluate(() => __roof.kite());
  expect(shaken.wobble).toBeGreaterThan(0.2);
  await page.waitForTimeout(1500);
  expect((await page.evaluate(() => __roof.kite())).alt).toBeLessThan(shaken.alt);
  expect(errors, errors.join('\n')).toEqual([]);
});
