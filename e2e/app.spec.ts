import { expect, test } from '@playwright/test';

test('city map, walk mode and photo interiors work in Chromium', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('/');
  await expect(page.locator('#loading-screen')).toBeHidden({ timeout: 90000 });
  await expect(page.locator('#map .maplibregl-canvas')).toBeVisible();
  await expect(page.locator('.landmark-card')).toHaveCount(3);

  await page.locator('#layers-toggle').click();
  await page.locator('input[data-layer="bavaria"] + i').click();
  await expect(page.locator('input[data-layer="bavaria"]')).toBeChecked();
  await page.locator('[data-close="layers-panel"]').click();

  await page.locator('.landmark-card').first().click();
  await expect(page.locator('#landmark-detail')).toBeVisible();
  await page.locator('#enter-landmark').click();
  await expect(page.locator('#interior-view')).toBeVisible();
  await expect(page.locator('#interior-loading')).toBeHidden({ timeout: 90000 });
  await expect(page.locator('#interior-canvas canvas')).toBeVisible();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'test-results/residence-interior.png' });
  await page.locator('#interior-exit').click();
  await expect(page.locator('#interior-view')).toBeHidden();

  await page.locator('#places-toggle').click();
  await page.locator('.landmark-card').nth(2).click();
  await page.locator('#enter-landmark').click();
  await expect(page.locator('#interior-loading')).toBeHidden({ timeout: 90000 });
  await expect(page.locator('#interior-panorama')).toBeVisible();
  await page.locator('#interior-panorama').click();
  await expect(page.locator('#interior-panorama')).toHaveText('Kirchenraum');
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'test-results/marienberg-panorama.png' });
  await page.keyboard.press('p');
  await expect(page.locator('#interior-panorama')).toHaveText('360°-Panorama');
  await page.locator('#interior-exit').click();

  await page.locator('#walk-toggle').click();
  await expect(page.locator('body')).toHaveAttribute('data-mode', 'walk');
  await page.keyboard.down('w');
  await page.waitForTimeout(400);
  await page.keyboard.up('w');
  await page.keyboard.press('v');
  await expect(page.locator('body')).toHaveAttribute('data-mode', 'orbit');
  expect(pageErrors).toEqual([]);
});
