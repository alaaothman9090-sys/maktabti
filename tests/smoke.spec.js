// One smoke test per place in the registry: it opens, mounts, and logs no errors. Branches may add their own
// deeper spec as tests/<place>.spec.js.
import { test, expect } from '@playwright/test';
import { places } from '../app/js/branches/registry.js';

function watchErrors(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}

for (const p of places) {
  test(`${p.id} (${p.name}) opens without errors`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(`./?q=low#/${p.hub ? '' : p.id}`);
    await expect(page.locator(`#view[data-place="${p.id}"][data-ready="1"]`)).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('#view .stamp', { hasText: 'عطل' })).toHaveCount(0);
    if (p.status === 'soon') await expect(page.locator(`[data-soon="${p.id}"]`)).toBeVisible();
    await page.waitForTimeout(800);
    expect(errors, errors.join('\n')).toEqual([]);
  });
}

test('alley without WebGL shows every place as a ticket', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./?q=flat#/');
  await expect(page.locator('#view.alley-flat, #view .alley-flat, #view[data-ready="1"]').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('#stage canvas')).toHaveCount(0);
  await expect(page.locator('.ticket')).toHaveCount(places.filter(p => !p.hub).length);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('alley in 3D draws a canvas and a ticket opens a place', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./?q=low#/');
  await expect(page.locator('#stage canvas')).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(2800); // the intro camera flight
  await page.locator('.ticket[data-go="room"]').click();
  await expect(page.locator('#view[data-place="room"][data-ready="1"]')).toBeVisible({ timeout: 20_000 });
  expect(errors, errors.join('\n')).toEqual([]);
});

test('service worker and manifest are served', async ({ page, request }) => {
  for (const f of ['sw.js', 'manifest.webmanifest', 'precache.json', 'img/icon-192.png']) expect((await request.get(f)).ok(), f).toBe(true);
  const list = await (await request.get('precache.json')).json();
  for (const f of list.files.slice(0, 400)) expect((await request.head(f)).ok(), f).toBe(true);
});
