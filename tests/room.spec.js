// أوضتي: the room opens, the calendar tears once a day (and stays torn after a reload), the TV runs its
// nine programmes to «انتهى الإرسال», the album keeps the calendar sheet, and the drawer holds the settings.
import { test, expect } from '@playwright/test';

function watchErrors(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}
const ready = page => expect(page.locator('#view[data-place="room"][data-ready="1"] [data-room-root]')).toBeVisible({ timeout: 20_000 });

test('the room opens with its objects', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./?q=low#/room');
  await ready(page);
  for (const name of [/النتيجة/, /التليفزيون/, /ألبوم الصور/, /الإعدادات/]) await expect(page.getByRole('link', { name })).toBeVisible();
  for (const name of [/الراديو/, /النجفة/]) await expect(page.getByRole('button', { name })).toBeVisible();
  for (const obj of await page.locator('.room-obj').all()) {
    const box = await obj.boundingBox();
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
  const root = page.locator('[data-room-root]');
  const lamp = await root.getAttribute('data-lamp');
  await page.locator('[data-obj="lamp"]').click();
  await expect(root).toHaveAttribute('data-lamp', lamp === 'on' ? 'off' : 'on');
  await page.waitForTimeout(500);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('the calendar tears once, shows a saying, and stays torn after a reload', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./?q=low#/room');
  await ready(page);
  await page.locator('[data-obj="calendar"]').click();
  await expect(page).toHaveURL(/#\/room\/calendar$/);
  const view = page.locator('.room-cal.room-in');
  await expect(view).toBeVisible();
  await expect(view.locator('.room-f-day')).not.toBeEmpty();
  await view.locator('[data-room-tear]').click();
  await expect(view).toHaveClass(/room-torn/, { timeout: 8_000 });
  await expect(view.locator('.room-b-say')).not.toBeEmpty();
  await expect(view.locator('.room-cal-say')).toHaveText('بكرة فيه ورقة جديدة');
  await expect(view.locator('.room-cal-count')).toContainText('قطعت ورق النتيجة يوم واحد');
  await expect(view.locator('[data-room-tear]')).toBeHidden();
  const saying = await view.locator('.room-b-say').textContent();

  await page.reload();
  const again = page.locator('.room-cal.room-in');
  await expect(again).toBeVisible({ timeout: 20_000 });
  await expect(again).toHaveClass(/room-torn/);
  await expect(again.locator('.room-b-say')).toHaveText(saying);
  await expect(again.locator('[data-room-tear]')).toBeHidden();
  await expect(again.locator('.room-cal-count')).toContainText('يوم واحد');

  // the torn sheet became a photo in the album
  await again.locator('.back').click();
  await expect(page.locator('.room-view')).toHaveCount(0);
  await page.locator('[data-obj="album"]').click();
  const album = page.locator('.room-alb.room-in');
  await expect(album).toBeVisible();
  await album.locator('[data-room-pnext]').click();
  await expect(album.locator('.room-photo figcaption', { hasText: 'ورقة النتيجة' })).toBeVisible();
  await expect(album.locator('.room-photo figcaption', { hasText: saying.trim() })).toHaveCount(1);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('the TV plays nine programmes, then «انتهى الإرسال», then stays off for today', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = watchErrors(page);
  await page.goto('./?q=low#/room/tv');
  const tv = page.locator('.room-tvv.room-in');
  await expect(tv).toBeVisible({ timeout: 20_000 });
  await tv.locator('[data-room-power]').click();
  await tv.locator('[data-room-next]').click();            // skip the warm-up ident
  const titles = new Set();
  for (let i = 0; i < 9; i++) {
    const prog = tv.locator(`.room-prog[data-i="${i}"]`);
    await expect(prog).toBeVisible({ timeout: 8_000 });
    titles.add(await prog.locator('h3').textContent());
    await tv.locator('[data-room-next]').click();
  }
  expect(titles.size).toBe(9);
  await expect(tv.locator('.room-tpcard')).toBeVisible();
  await expect(tv.locator('.room-endcard')).toContainText('انتهى الإرسال', { timeout: 8_000 });
  await expect(tv).toHaveAttribute('data-state', 'still', { timeout: 10_000 });
  await expect(tv.locator('.room-tv-note')).toHaveText('الإرسال خلص النهارده، نتقابل بكرة');

  await page.reload();
  const again = page.locator('.room-tvv.room-in');
  await expect(again).toBeVisible({ timeout: 20_000 });
  await expect(again).toHaveAttribute('data-state', 'still');
  await expect(again.locator('.room-tv-note')).toHaveText('الإرسال خلص النهارده، نتقابل بكرة');
  await expect(again.locator('[data-room-next]')).toBeDisabled();
  expect(errors, errors.join('\n')).toEqual([]);
});

test('a puzzle hides its solution until «اعرف الحل»', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./?q=low#/room/tv');
  const tv = page.locator('.room-tvv.room-in');
  await expect(tv).toBeVisible({ timeout: 20_000 });
  await tv.locator('[data-room-power]').click();
  await tv.locator('[data-room-next]').click();
  let found = false;
  for (let i = 0; i < 9 && !found; i++) {
    const prog = tv.locator(`.room-prog[data-i="${i}"]`);
    await expect(prog).toBeVisible({ timeout: 8_000 });
    const reveal = prog.locator('[data-room-reveal]');
    if (await reveal.count()) {
      await expect(prog.locator('.room-sol')).toBeHidden();
      await prog.locator('.room-tc').evaluate(e => e.classList.add('room-tc-gone'));
      await reveal.click();
      await expect(prog.locator('.room-sol')).toBeVisible();
      found = true;
    } else await tv.locator('[data-room-next]').click();
  }
  expect(found).toBe(true);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('the drawer holds the settings and asks before wiping', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./?q=low#/room');
  await ready(page);
  await page.locator('[data-obj="drawer"]').click();
  const drw = page.locator('.room-drw.room-in');
  await expect(drw).toBeVisible();
  await expect(drw.getByRole('radio', { name: /عادي/ })).toBeChecked();
  const sw = drw.getByRole('switch', { name: 'الصوت' });
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  await sw.click();
  await expect(sw).toHaveAttribute('aria-checked', 'false');
  expect(await page.evaluate(() => localStorage.getItem('zm:room:sound'))).toBe('false');
  await drw.locator('[data-room-wipe]').click();
  await expect(page.locator('.room-wipe-sheet')).toBeVisible();
  await page.locator('[data-room-wipe-no]').click();
  await expect(page.locator('.room-wipe-sheet')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/#\/room$/);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('the room works without WebGL (?q=flat)', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./?q=flat#/room/album');
  await expect(page.locator('.room-alb.room-in')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.room-blank figcaption')).toHaveText('الصور بتتجمع هنا لوحدها من أيامك في الحارة');
  await expect(page.locator('#stage canvas')).toHaveCount(0);
  await page.locator('.room-alb .back').click();
  await expect(page.locator('[data-obj="calendar"]')).toBeVisible();
  expect(errors, errors.join('\n')).toEqual([]);
});
