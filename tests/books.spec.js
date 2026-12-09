// سور الأزبكية: the wall, a book sheet, the reader (next chapter, font, lamp, position), صندوق الدنيا (button
// and crank), flat mode with a machine-converted book, a retold classic on its kind shelf, and finishing a book once. No page or console errors.
import { test, expect } from '@playwright/test';

function watchErrors(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}
const ready = page => expect(page.locator('#view[data-place="books"][data-ready="1"]')).toBeVisible({ timeout: 20_000 });
const albumCount = page => page.evaluate(() => JSON.parse(localStorage.getItem('zm:mem:album') || '[]').filter(a => a.place === 'books').length);

test('wall → book sheet → reader → next chapter → back → صندوق الدنيا', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./?q=low#/books');
  await ready(page);
  const wall = page.locator('[data-books-root] [data-books-view="wall"]');
  await expect(wall).toBeVisible();
  await expect(wall.locator('.books-spine').first()).toBeVisible();
  await expect(wall.locator('.books-shelf')).not.toHaveCount(0);

  // a book slides out and its sheet shows the big procedural cover
  await wall.locator('[data-book="n4"]').first().click();
  const sheet = page.locator('[data-books-sheet="n4"]');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('svg.books-svg')).toBeVisible();
  await sheet.locator('[data-books-read]').click();

  const reader = page.locator('[data-books-view="reader"]');
  await expect(reader).toBeVisible();
  await expect(page).toHaveURL(/#\/books\/read\/n4$/);
  await expect(reader.locator('.books-text p').first()).toBeVisible();
  await expect(reader.locator('.books-rnum')).toContainText('الفصل الأول');

  // «الفصل اللي بعده» routes in place
  await reader.locator('[data-books-next]').click();
  await expect(page).toHaveURL(/#\/books\/read\/n4\/1$/);
  await expect(page.locator('[data-books-view="reader"] .books-rnum')).toContainText('الفصل التاني');

  // font size and the lamp are kept on the phone
  await page.locator('[data-fs="1"]').click();
  await page.locator('[data-lamp]').click();
  await expect(page.locator('.books-reader.is-lamp')).toBeVisible();
  expect(await page.evaluate(() => [localStorage.getItem('zm:books:fs'), localStorage.getItem('zm:books:lamp')])).toEqual(['3', 'true']);

  // back on the wall, «كمّل من مكانك» points at the chapter we were reading
  await page.locator('.books-rbar .back').click();
  const cont = page.locator('[data-books-continue]');
  await expect(cont).toBeVisible();
  await expect(cont).toHaveAttribute('href', '#/books/read/n4/1');

  // صندوق الدنيا: three stories today; the button turns one scene
  await page.locator('[data-books-boxlink]').click();
  const box = page.locator('[data-books-view="box"]');
  await expect(box).toBeVisible();
  await expect(box.locator('.books-reel')).toHaveCount(3);
  await box.locator('.books-reel').first().click();
  await expect(page.locator('.books-win[data-story][data-scene="0"]')).toBeVisible();
  await page.locator('[data-books-turn]').click();
  await expect(page.locator('.books-win[data-story][data-scene="1"]')).toBeVisible();
  await page.waitForTimeout(500);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('turning the crank in a circle shows the next scene', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./?q=low#/books/box');
  await ready(page);
  await page.locator('.books-reel').first().click();
  await expect(page.locator('.books-win[data-story][data-scene="0"]')).toBeVisible();
  const crank = page.locator('[data-books-crank]');
  await crank.scrollIntoViewIfNeeded();
  const b = await crank.boundingBox();
  const cx = b.x + b.width / 2, cy = b.y + b.height / 2, r = b.width * 0.35;
  await page.mouse.move(cx + r, cy);
  await page.mouse.down();
  for (let i = 1; i <= 36; i++) { const a = (i / 36) * Math.PI * 2; await page.mouse.move(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
  await page.mouse.up();
  await expect(page.locator('.books-win[data-story][data-scene="1"]')).toBeVisible();
  expect(errors, errors.join('\n')).toEqual([]);
});

test('flat mode: no WebGL, and a machine-converted book wears its badge', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./?q=flat#/books');
  await ready(page);
  await expect(page.locator('#stage canvas')).toHaveCount(0);
  await expect(page.locator('[data-books-view="wall"] .books-spine').first()).toBeVisible();
  const auto = page.locator('[data-shelf="engine"] [data-book]');
  if (await auto.count()) {
    await auto.first().click();
    await expect(page.locator('[data-books-sheet] .books-auto')).toContainText('تحويل آلي');
    await page.locator('[data-books-sheet] [data-books-read]').click();
    await expect(page.locator('[data-books-view="reader"] .books-autonote')).toBeVisible();
    await expect(page.locator('.books-text p').first()).toBeVisible({ timeout: 15_000 });
  }
  // عند الجيران: links leave the app in a new tab
  await page.goto('./?q=flat#/books');
  await page.locator('[data-books-neighbors]').click();
  const link = page.locator('[data-books-nb] a').first();
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', 'noopener');
  expect(errors, errors.join('\n')).toEqual([]);
});

test('a retold classic sits on its kind shelf, says it is public domain, and reads', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./?q=flat#/books');
  await ready(page);
  const shelf = page.locator('[data-shelf="k:مغامرات"]');
  await expect(shelf).toBeVisible();
  await expect(page.locator('[data-shelf="novels"] [data-book^="z"]')).toHaveCount(0);
  await shelf.locator('[data-book="z001"]').first().click();
  const sheet = page.locator('[data-books-sheet="z001"]');
  await expect(sheet.locator('.books-retold')).toContainText('Treasure Island');
  await expect(sheet.locator('.books-retold .stamp')).toContainText('ملكية عامة');
  await sheet.locator('[data-books-read]').click();
  await expect(page).toHaveURL(/#\/books\/read\/z001$/);
  await expect(page.locator('.books-text p').first()).toBeVisible({ timeout: 15_000 });
  expect(errors, errors.join('\n')).toEqual([]);
});

test('finishing a book keeps one memory in the album, once', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./?q=low#/books/read/tariq');
  await ready(page);
  await expect(page.locator('.books-text p').first()).toBeVisible();
  await page.locator('.books-rscroll').evaluate(el => { el.scrollTop = el.scrollHeight; });
  await expect(page.locator('.books-fin')).toBeVisible();
  await expect.poll(() => albumCount(page)).toBe(1);
  await page.reload();
  await ready(page);
  await page.locator('.books-rscroll').evaluate(el => { el.scrollTop = el.scrollHeight; });
  await page.waitForTimeout(800);
  expect(await albumCount(page)).toBe(1);
  expect(errors, errors.join('\n')).toEqual([]);
});
