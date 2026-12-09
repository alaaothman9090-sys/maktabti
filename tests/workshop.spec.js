// الورشة: the wheel opens, slow drags shape the clay, fast flicks collapse it, a finished pot goes through the
// kiln and the glaze onto the shelf and stays there, three lumps a day, and the 2D version works without WebGL.
import { test, expect } from '@playwright/test';

function watchErrors(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}

const root = page => page.locator('[data-workshop-root]');
const model = page => page.evaluate(() => globalThis.__workshop.model());

async function open(page, q = 'low', hash = '#/workshop') {
  await page.goto(`./?q=${q}&debug${hash}`);
  await expect(page.locator('#view[data-place="workshop"][data-ready="1"]')).toBeVisible({ timeout: 20_000 });
  await expect(root(page)).toBeVisible();
  await page.waitForFunction(() => globalThis.__workshop?.anchor?.());
  await page.waitForTimeout(q === 'flat' ? 300 : 2300); // the camera settles on the wheel
}

/** A slow, steady drag: a few pixels every frame, like a calm hand. */
async function slowDrag(page, { level = 0.6, fromX = 110, dx = -2, n = 26 } = {}) {
  const a = await page.evaluate(() => __workshop.anchor());
  const y = a.bottom - (a.bottom - a.top) * level;
  await page.mouse.move(a.x + fromX, y);
  await page.mouse.down();
  for (let i = 1; i <= n; i++) { await page.mouse.move(a.x + fromX + dx * i, y + Math.sin(i / 4) * 2); await page.waitForTimeout(24); }
  await page.mouse.up();
}

/** A fast flick, like scrolling a feed. */
async function flick(page) {
  const a = await page.evaluate(() => __workshop.anchor());
  await page.mouse.move(a.x + 60, a.bottom + 40);
  await page.mouse.down();
  await page.mouse.move(a.x - 40, a.bottom - 260, { steps: 3 });
  await page.mouse.up();
  await page.waitForTimeout(60);
}

const radii = m => m.r;
const changed = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0);

test('the workshop opens on a 3D wheel with a lump of clay', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await expect(page.locator('#stage canvas')).toBeVisible();
  await expect(page.locator('.workshop-lumps')).toHaveAttribute('data-lumps', '3');
  await expect(page.locator('.workshop-lumps')).toContainText('فاضل معاك ٣ كُتل طين النهارده');
  expect(await page.evaluate(() => __workshop.state)).toBe('shaping');
  expect(errors, errors.join('\n')).toEqual([]);
});

test('slow drags shape the clay; kiln, glaze and the pot stays on the shelf after a reload', async ({ page }) => {
  test.setTimeout(120_000); // the kiln, the glaze dip and the flights run in real time
  const errors = watchErrors(page);
  await open(page);
  const before = radii(await model(page));
  await slowDrag(page, { level: 0.75 });
  await slowDrag(page, { level: 0.3, fromX: 70, dx: 1.5 });
  const after = await model(page);
  expect(changed(before, radii(after))).toBeGreaterThan(0.02);
  expect(after.wobble).toBeLessThan(0.3);
  // the lump on the wheel is now in use
  await expect(page.locator('.workshop-lumps')).toHaveAttribute('data-lumps', '2');

  // «افتح الطينة»: press and hold
  const btn = await page.locator('.workshop-open').boundingBox();
  await page.mouse.move(btn.x + btn.width / 2, btn.y + btn.height / 2);
  await page.mouse.down(); await page.waitForTimeout(1200); await page.mouse.up();
  expect((await model(page)).o).toBeGreaterThan(0);

  await page.locator('.workshop-done').click();
  await expect(root(page)).toHaveAttribute('data-state', 'firing', { timeout: 10_000 });
  await expect(page.locator('.workshop-glaze')).toBeVisible({ timeout: 30_000 });
  await page.locator('[data-glaze="teal"]').click();
  await expect(page).toHaveURL(/#\/workshop\/shelf$/, { timeout: 30_000 });
  await expect(root(page)).toHaveAttribute('data-route', 'shelf');
  await expect(page.locator('.workshop-pot-name')).toContainText('فيروزي');
  await expect(page.locator('.workshop-pot-date')).toContainText('اتعملت يوم');
  const pots = await page.evaluate(() => __workshop.pots());
  expect(pots).toHaveLength(1);
  expect(pots[0].g).toBe('teal');
  const album = await page.evaluate(() => JSON.parse(localStorage.getItem('zm:mem:album') || '[]'));
  expect(album[0]).toMatchObject({ place: 'workshop', title: 'عملت قُلّة', text: 'فيروزي' });

  await page.reload();
  await expect(root(page)).toHaveAttribute('data-route', 'shelf', { timeout: 20_000 });
  await page.waitForFunction(() => globalThis.__workshop);
  expect(await page.evaluate(() => __workshop.pots().length)).toBe(1);
  await expect(page.locator('.workshop-count')).toBeAttached();
  // back at the wheel a fresh lump is waiting, and the counter still says two
  await page.locator('.workshop-to-wheel').click();
  await expect(root(page)).toHaveAttribute('data-route', 'wheel');
  await expect(page.locator('.workshop-lumps')).toHaveAttribute('data-lumps', '2');
  await expect(page.locator('.workshop-count')).toHaveText('١');
  expect(errors, errors.join('\n')).toEqual([]);
});

test('fast flicks make the clay wobble and collapse, gently', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await flick(page);
  expect((await model(page)).wobble).toBeGreaterThan(0.2);
  for (let i = 0; i < 10 && (await page.evaluate(() => __workshop.state)) === 'shaping'; i++) await flick(page);
  await expect(root(page)).toHaveAttribute('data-state', 'collapsed');
  await expect(page.locator('.workshop-note')).toContainText('الطين بيحب الهدوء', { timeout: 5_000 });
  await expect(page.locator('.workshop-lumps')).toHaveAttribute('data-lumps', '2');
  // a new lump; touching it takes the next one from today's three
  await page.locator('.workshop-note [data-act="new"]').click();
  await expect(root(page)).toHaveAttribute('data-state', 'shaping');
  await page.waitForTimeout(900);
  await slowDrag(page, { level: 0.5, n: 12 });
  await expect(page.locator('.workshop-lumps')).toHaveAttribute('data-lumps', '1');
  expect(errors, errors.join('\n')).toEqual([]);
});

test('without WebGL (?q=flat) the 2D wheel shapes, fires and shelves a pot', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, 'flat');
  await expect(page.locator('#stage canvas')).toHaveCount(0);
  await expect(page.locator('.workshop-flat svg')).toBeVisible();
  const before = radii(await model(page));
  await slowDrag(page, { level: 0.7, fromX: 100 });
  expect(changed(before, radii(await model(page)))).toBeGreaterThan(0.02);
  await expect(page.locator('.workshop-lumps')).toHaveAttribute('data-lumps', '2');
  await page.locator('.workshop-done').click();
  await expect(page.locator('.workshop-glaze')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-glaze="mustard"]').click();
  await expect(page).toHaveURL(/#\/workshop\/shelf$/, { timeout: 20_000 });
  await expect(page.locator('.workshop-pot-name')).toContainText('مستردة');
  expect(await page.evaluate(() => __workshop.pots().length)).toBe(1);
  // flicks collapse the 2D clay too
  await page.locator('.workshop-to-wheel').click();
  await expect(root(page)).toHaveAttribute('data-state', 'shaping');
  for (let i = 0; i < 10 && (await page.evaluate(() => __workshop.state)) === 'shaping'; i++) await flick(page);
  await expect(root(page)).toHaveAttribute('data-state', 'collapsed');
  expect(errors, errors.join('\n')).toEqual([]);
});
