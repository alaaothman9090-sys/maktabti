// /maktabti/ opens «زمان»; the old app stays reachable at classic.html (without its old offline worker).
import { test, expect } from '@playwright/test';

test('the site root opens «زمان» and keeps ?query and #/place', async ({ page }) => {
  await page.goto('../');
  await expect(page).toHaveURL(/\/app\/$/);
  await expect(page.locator('#view[data-place="alley"]')).toBeVisible({ timeout: 20_000 });
  await page.goto('../?q=flat#/post');
  await expect(page).toHaveURL(/\/app\/\?q=flat#\/post$/);
  await expect(page.locator('#view[data-place="post"][data-ready="1"]')).toBeVisible({ timeout: 20_000 });
});

test('the old app still opens at classic.html and registers no service worker', async ({ page }) => {
  await page.goto('../classic.html');
  await expect(page).toHaveTitle('مكتبتي');
  await page.waitForTimeout(1500);
  expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
});
