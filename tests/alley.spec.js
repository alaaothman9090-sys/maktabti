// The alley reads other places' saved things (the workshop's pots). Broken or odd saved data must never break the hub.
import { test, expect } from '@playwright/test';

function watchErrors(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}

test('alley shows saved pots and survives broken saved data', async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    localStorage.setItem('zm:alley:welcomed', 'true');
    const r = Array.from({ length: 28 }, (_, j) => 0.06 + 0.1 * Math.sin(Math.PI * (0.1 + j / 45)));
    localStorage.setItem('zm:workshop:pots', JSON.stringify([
      { r: 'not a list' }, { r: [1, 2, 3] },
      { id: 'a', r, H: 0.4, o: 1, g: 'teal' },
      { id: 'b', r, H: 0.3, o: 0, g: 'no-such-glaze' }, null, 7,
    ]));
  });
  await page.goto('./?q=low#/');
  await expect(page.locator('#view[data-place="alley"][data-ready="1"]')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('#stage canvas')).toHaveCount(1);
  await page.waitForTimeout(1500);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('alley survives a workshop store that is not a list', async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    localStorage.setItem('zm:alley:welcomed', 'true');
    localStorage.setItem('zm:workshop:pots', '{"oops":1}');
  });
  await page.goto('./?q=low#/');
  await expect(page.locator('#view[data-place="alley"][data-ready="1"]')).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(1000);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('alley sound: off at first, a click turns it on, and the room drawer setting wins', async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => localStorage.setItem('zm:alley:welcomed', 'true'));
  await page.goto('./?q=low#/');
  const btn = page.locator('.alley-sound');
  await expect(btn).toHaveAttribute('aria-pressed', 'false', { timeout: 20_000 });
  await btn.click();
  await expect(btn).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(1500);
  await btn.click();
  await expect(btn).toHaveAttribute('aria-pressed', 'false');
  // sound turned off in the room's drawer: the button cannot turn it on
  await page.evaluate(() => localStorage.setItem('zm:room:sound', 'false'));
  await btn.click();
  await expect(btn).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.toast, [role="status"]').filter({ hasText: 'درج الأوضة' }).first()).toBeVisible();
  expect(errors, errors.join('\n')).toEqual([]);
});
