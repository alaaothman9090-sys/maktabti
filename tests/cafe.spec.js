// «القهوة»: the café table, the face-down tea game (with the ?fake test hook) and the shared puzzle.
import { test, expect } from '@playwright/test';
import { shadowKey, parseCells } from '../app/js/branches/cafe/shape.js';
import { createRequire } from 'node:module';

const JSQR = createRequire(import.meta.url).resolve('jsqr'); // devDependency, only for reading QR pixels in tests

function watchErrors(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}
const ready = page => expect(page.locator('#view[data-place="cafe"][data-ready="1"] [data-cafe-root]')).toBeVisible({ timeout: 20_000 });
async function open(browser, url) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = watchErrors(page);
  await page.goto(url);
  await ready(page);
  return { context, page, errors };
}
const fake = (page, fn, arg) => page.evaluate(([f, a]) => globalThis.__cafeFake[f](a), [fn, arg]);

test('the café table opens with the menu board and both games', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./?q=low#/cafe');
  await ready(page);
  await expect(page.locator('.cafe-menu')).toContainText('المشاريب');
  await expect(page.locator('.cafe-scene-svg')).toBeVisible();
  await expect(page.locator('[data-game="tea"]')).toContainText('اللي يرفع موبايله يدفع الشاي');
  await expect(page.locator('[data-game="puzzle"]')).toContainText('فزورة اللمّة');
  await page.locator('[data-game="tea"]').click();
  await expect(page.locator('[data-act="host"]')).toBeVisible();
  await page.goto('./?q=flat#/cafe');
  await ready(page);
  await expect(page.locator('#stage canvas')).toHaveCount(0);
  await expect(page.locator('[data-game="puzzle"]')).toBeVisible();
  await page.waitForTimeout(500);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('tea: the host gets a code and a friend with the same code gets the same start', async ({ browser }) => {
  const a = await open(browser, './?fake=1#/cafe/tea');
  await a.page.locator('[data-dur="15"]').click();
  await a.page.locator('[data-act="host"]').click();
  const box = a.page.locator('[data-cafe-code]');
  await expect(box).toBeVisible();
  const code = await box.getAttribute('data-cafe-code');
  const start = Number(await box.getAttribute('data-cafe-start'));
  expect(code).toMatch(/^\d{4}$/);
  expect(start % 60_000).toBe(0);
  const lead = start - Date.now();
  expect(lead).toBeGreaterThan(50_000);
  expect(lead).toBeLessThan(125_000);
  await expect(a.page.locator('.cafe-code')).toBeVisible();
  await expect(a.page.locator('.cafe-say')).toContainText('حطّوا الموبايلات على وشّها');

  // a friend types the code on another phone
  const b = await open(browser, './?fake=1#/cafe/tea');
  await b.page.locator('#cafe-tea-code').fill(code);
  await b.page.locator('[data-act="join"]').click();
  await expect(b.page.locator('[data-cafe-code]')).toHaveAttribute('data-cafe-start', String(start));
  // and another one opens the link
  const c = await open(browser, `./#/cafe/tea/${code}`);
  await expect(c.page.locator('[data-cafe-code]')).toHaveAttribute('data-cafe-start', String(start));
  // a wrong code is refused
  await b.page.goto('./?fake=1#/cafe/tea/1234');
  await expect(b.page.locator('.cafe-title')).toContainText('الكود ده مش مظبوط');
  for (const x of [a, b, c]) { expect(x.errors, x.errors.join('\n')).toEqual([]); await x.context.close(); }
});

test('tea: the host shows a QR ticket; a camera reading it opens the same session as the typed code', async ({ browser }) => {
  const a = await open(browser, './?fake=1#/cafe/tea');
  await a.page.locator('[data-act="host"]').click();
  const ticket = a.page.locator('[data-cafe-qr]');
  await expect(ticket).toBeVisible();
  const code = await a.page.locator('[data-cafe-code]').getAttribute('data-cafe-code');
  const start = await a.page.locator('[data-cafe-code]').getAttribute('data-cafe-start');
  await expect(ticket.locator('.cafe-code')).toHaveText(code.replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d])); // the digits under it
  const svg = ticket.locator('.cafe-qr-code svg');
  await expect(svg).toHaveAttribute('aria-label', 'كود للانضمام');
  const box = await svg.boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(200);
  expect(Math.abs(box.width - box.height)).toBeLessThan(1);

  // read the rendered pixels of the ticket (a screenshot, as a camera would) with jsQR
  const png = await ticket.screenshot({ animations: 'disabled' });
  await a.page.addScriptTag({ path: JSQR });
  const url = await a.page.evaluate(async b64 => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height);
    return globalThis.jsQR(d.data, d.width, d.height)?.data ?? null;
  }, png.toString('base64'));
  expect(url).toMatch(new RegExp(`#/cafe/tea/${code}$`));
  expect(new URL(url).origin).toBe(new URL(a.page.url()).origin);
  expect(url.split('#')[0]).toBe(a.page.url().split('#')[0]);

  // a friend's phone opens that address; another friend types the code: both reach the same waiting screen
  const b = await open(browser, url);
  const c = await open(browser, './?fake=1#/cafe/tea');
  await c.page.locator('#cafe-tea-code').fill(code);
  await c.page.locator('[data-act="join"]').click();
  for (const x of [b, c]) {
    await expect(x.page.locator('[data-cafe-code]')).toHaveAttribute('data-cafe-start', start);
    await expect(x.page.locator('[data-cafe-code]')).toHaveAttribute('data-cafe-code', code);
    await expect(x.page.locator('[data-phase="wait"]')).toBeVisible();
    await expect(x.page.locator('[data-act="arm"]')).toBeVisible();
    await expect(x.page.locator('[data-cafe-qr]')).toHaveCount(0); // only the host's phone shows the ticket
    expect(new URL(x.page.url()).hash).toBe(`#/cafe/tea/${code}`);
  }
  // the host's ticket stays after a reload, and after «جاهز»
  await a.page.reload();
  await ready(a.page);
  await a.page.locator('[data-act="arm"]').click();
  await expect(a.page.locator('[data-status]')).toBeVisible();
  await expect(a.page.locator('[data-cafe-qr] svg')).toBeVisible();
  for (const x of [a, b, c]) { expect(x.errors, x.errors.join('\n')).toEqual([]); await x.context.close(); }
});

test('tea: with reduced motion the QR ticket does not animate', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  const errors = watchErrors(page);
  await page.goto('./?fake=1#/cafe/tea');
  await ready(page);
  await page.locator('[data-act="host"]').click();
  await expect(page.locator('[data-cafe-qr]')).toBeVisible();
  await expect(page.locator('[data-cafe-qr]')).not.toHaveClass(/is-printing/);
  expect(await page.locator('[data-cafe-qr]').evaluate(el => getComputedStyle(el).animationName)).toBe('none');
  expect(errors, errors.join('\n')).toEqual([]);
  await context.close();
});

test('tea: the lifted phone pays, the phone that stays down wins and its minutes are saved', async ({ browser }) => {
  const a = await open(browser, './?fake=1#/cafe/tea');
  await a.page.locator('[data-dur="15"]').click();
  await a.page.locator('[data-act="host"]').click();
  const code = await a.page.locator('[data-cafe-code]').getAttribute('data-cafe-code');

  // phone A: down, the session starts, five minutes later it is lifted for more than 3 s
  await a.page.locator('[data-act="arm"]').click();
  await expect(a.page.locator('[data-status]')).toBeVisible();
  await a.page.locator('[data-fake="down"]').click();
  await a.page.locator('[data-fake="start"]').click();
  await expect(a.page.locator('[data-phase="run"]')).toBeVisible();
  await fake(a.page, 'skip', 300);
  await a.page.locator('[data-fake="up"]').click();
  await expect(a.page.locator('[data-warn]')).toBeVisible();
  await fake(a.page, 'skip', 4);
  await expect(a.page.locator('[data-phase="lost"]')).toBeVisible();
  await expect(a.page.getByText('إنت اللي هتدفع الشاي')).toBeVisible();

  // phone B (another phone, its own storage): stays down to the end
  const b = await open(browser, `./?fake=1#/cafe/tea/${code}`);
  await b.page.locator('[data-act="arm"]').click();
  await expect(b.page.locator('[data-status]')).toBeVisible();
  await b.page.locator('[data-fake="down"]').click();
  await b.page.locator('[data-fake="end"]').click();
  await expect(b.page.locator('.cafe-card[data-result="win"]')).toBeVisible();
  await expect(b.page.getByText('كسبت، الشاي على غيرك')).toBeVisible();
  const mem = await b.page.evaluate(() => {
    const d = new Date(), k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { day: JSON.parse(localStorage['zm:mem:days'] || '{}')[k], album: JSON.parse(localStorage['zm:mem:album'] || '[]') };
  });
  expect(mem.day.m).toBe(15);
  expect(mem.day.k.facedown).toBe(15);
  expect(mem.album[0]).toMatchObject({ place: 'cafe', title: 'قعدة شاي' });

  // phone A at the end: the card says it pays, with only the five real minutes face-down
  await a.page.locator('[data-fake="end"]').click();
  await expect(a.page.locator('.cafe-card[data-result="lose"]')).toBeVisible();
  await expect(a.page.locator('[data-minutes]')).toHaveAttribute('data-minutes', '5');
  const aMin = await a.page.evaluate(() => Object.values(JSON.parse(localStorage['zm:mem:days'] || '{}'))[0]?.m);
  expect(aMin).toBe(5);
  for (const x of [a, b]) { expect(x.errors, x.errors.join('\n')).toEqual([]); await x.context.close(); }
});

test('tea without sensors: touching the screen after the start counts as lifting', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = watchErrors(page);
  await page.clock.install();
  await page.goto('./#/cafe/tea');
  await ready(page);
  await page.locator('[data-act="host"]').click();
  await page.locator('[data-act="arm"]').click();
  await page.clock.runFor(2000); // the sensor check waits up to 1.5 s for a reading
  await expect(page.getByText('مفيش حساس: سيب الصفحة مفتوحة وما تلمسش الشاشة')).toBeVisible();
  await page.clock.runFor(125_000);
  await expect(page.locator('[data-phase="run"]')).toBeVisible();
  await page.mouse.click(200, 400);
  await expect(page.getByText('إنت اللي هتدفع الشاي')).toBeVisible();
  expect(errors, errors.join('\n')).toEqual([]);
  await context.close();
});

test('puzzle: each seat sees a different shadow, all see the same options, and the right one says صح', async ({ browser }) => {
  const code = String(1000 + Math.floor(Math.random() * 9000));
  const seats = [];
  for (const s of [1, 2, 3]) seats.push(await open(browser, `./#/cafe/puzzle/${code}/${s}`));
  const read = async p => ({
    view: await p.locator('.cafe-shadowcard').getAttribute('data-view'),
    shadow: await p.locator('.cafe-shadowcard').getAttribute('data-shadow'),
    options: await p.locator('.cafe-opt').evaluateAll(els => els.map(e => e.dataset.cells)),
  });
  const seen = [];
  for (const x of seats) seen.push(await read(x.page));
  expect(seen.map(s => s.view)).toEqual(['top', 'front', 'side']);
  expect(new Set(seen.map(s => s.shadow)).size).toBe(3);
  expect(seen[0].options).toHaveLength(4);
  expect(seen[1].options).toEqual(seen[0].options);
  expect(seen[2].options).toEqual(seen[0].options);
  // together the three shadows point at exactly one option
  const fits = seen[0].options.map(o => seen.every(s => shadowKey(parseCells(o), s.view) === s.shadow));
  expect(fits.filter(Boolean)).toHaveLength(1);
  const right = fits.indexOf(true), wrong = fits.indexOf(false);
  const p = seats[1].page;
  await p.locator(`[data-opt="${wrong}"]`).click();
  await expect(p.getByText('لأ، فكّروا تاني')).toBeVisible();
  await p.locator(`[data-opt="${right}"]`).click();
  await expect(p.getByText('صح! الشاي عليّا')).toBeVisible();
  await expect(p.getByText('بكرة فزورة جديدة')).toBeVisible();
  // same day, same code: still solved after a reload
  await p.reload();
  await ready(p);
  await expect(p.locator('.cafe-solved')).toBeVisible();
  await p.waitForTimeout(400);
  for (const x of seats) { expect(x.errors, x.errors.join('\n')).toEqual([]); await x.context.close(); }
});
