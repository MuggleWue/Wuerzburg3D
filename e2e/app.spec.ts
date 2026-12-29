import { expect, test } from '@playwright/test';

test('city map, walk mode and photo interiors work in Chromium', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('/');
  await expect(page.locator('#loading-screen')).toBeHidden({ timeout: 90000 });
  await expect(page.locator('#map .maplibregl-canvas')).toBeVisible();
  await expect(page.locator('.landmark-card')).toHaveCount(11);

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

test('living city, vehicle controls and environment work in Chromium', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('/');
  await expect(page.locator('#loading-screen')).toBeHidden({ timeout: 90000 });
  await expect(page.locator('body')).toHaveAttribute('data-coverage', 'complete');
  await expect(page.locator('body')).toHaveAttribute('data-people', '120', { timeout: 90000 });
  await expect(page.locator('body')).toHaveAttribute('data-trams', '9');

  const initialRevision = Number(await page.locator('body').getAttribute('data-simulation-revision'));
  await page.waitForFunction(revision => Number(document.body.dataset.simulationRevision) > revision, initialRevision);

  await page.locator('#simulation-toggle').click();
  await expect(page.locator('#simulation-panel')).toBeVisible();
  await expect(page.locator('#simulation-stats')).toContainText('120 Personen');
  await page.locator('#vehicle-mode').selectOption('GT-F');
  await expect(page.locator('#simulation-stats')).toContainText('0 GT-N / 9 GT-F Test');
  await page.locator('#suspended-trams + i').click();
  await expect(page.locator('#suspended-trams')).toBeChecked();
  await expect(page.locator('body')).toHaveAttribute('data-trams', '13');
  await page.locator('#simulation-enabled + i').click();
  await expect(page.locator('body')).toHaveAttribute('data-simulation', 'paused');
  const pausedRevision = await page.locator('body').getAttribute('data-simulation-revision');
  await page.waitForTimeout(500);
  await expect(page.locator('body')).toHaveAttribute('data-simulation-revision', pausedRevision ?? '0');
  await page.locator('#simulation-enabled + i').click();
  await expect(page.locator('body')).toHaveAttribute('data-simulation', 'running');
  await page.locator('[data-close="simulation-panel"]').click();

  await page.locator('#environment-toggle').click();
  await expect(page.locator('#environment-panel')).toBeVisible();
  await page.locator('#time-of-day').evaluate(input => {
    (input as HTMLInputElement).value = '0';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('body')).toHaveAttribute('data-night', 'true');
  await expect(page.locator('#auto-cycle')).not.toBeChecked();
  expect(await page.locator('#day-night-overlay').evaluate(element => Number(getComputedStyle(element).opacity))).toBeGreaterThan(0.5);
  await page.locator('#season-select').selectOption('winter');
  await page.locator('#weather-select').selectOption('snow');
  await expect(page.locator('body')).toHaveAttribute('data-season', 'winter');
  await expect(page.locator('body')).toHaveAttribute('data-weather', 'snow');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/winter-night.png' });

  await page.locator('#time-of-day').evaluate(input => {
    (input as HTMLInputElement).value = '13';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('body')).toHaveAttribute('data-night', 'false');
  await page.locator('#season-select').selectOption('autumn');
  await page.locator('#weather-select').selectOption('rain');
  await expect(page.locator('body')).toHaveAttribute('data-season', 'autumn');
  await expect(page.locator('body')).toHaveAttribute('data-weather', 'rain');
  await page.locator('#weather-select').selectOption('fog');
  await expect(page.locator('body')).toHaveAttribute('data-weather', 'fog');
  await page.locator('#weather-select').selectOption('clouds');
  await expect(page.locator('body')).toHaveAttribute('data-weather', 'clouds');
  await page.screenshot({ path: 'test-results/living-city.png' });
  expect(pageErrors).toEqual([]);
});

test('source-labelled sights and additional interiors work in Chromium', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('/');
  await expect(page.locator('#loading-screen')).toBeHidden({ timeout: 90000 });
  await expect(page.locator('.landmark-card')).toHaveCount(11);
  await expect(page.locator('.landmark-card[data-interior-status="walkable"]')).toHaveCount(5);
  await expect(page.locator('.landmark-card[data-interior-status="exterior-only"]')).toHaveCount(6);

  await page.locator('[data-landmark-id="rathaus"]').click();
  await expect(page.locator('#landmark-detail')).toBeVisible();
  await expect(page.locator('#enter-landmark')).toBeHidden();
  await expect(page.locator('#landmark-access')).toContainText('Nur Außenansicht');
  await expect(page.locator('#landmark-cover-credit')).toContainText('Lars Steffens');
  await expect(page.locator('#landmark-cover-credit a')).toHaveCount(2);
  await expect(page.locator('#landmark-sources a')).toBeVisible();
  await page.locator('[data-close="landmark-detail"]').click();

  await page.locator('#places-toggle').click();
  await page.locator('[data-landmark-id="neumuenster"]').click();
  await expect(page.locator('#enter-landmark')).toBeVisible();
  await expect(page.locator('#landmark-sources')).toContainText('Grundriss von 1915');
  await page.locator('#enter-landmark').click();
  await expect(page.locator('#interior-loading')).toBeHidden({ timeout: 90000 });
  await expect(page.locator('#interior-canvas canvas')).toBeVisible();
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'test-results/neumuenster-interior.png' });
  await page.locator('#interior-exit').click();

  await page.locator('#places-toggle').click();
  await page.locator('[data-landmark-id="kaeppele"]').click();
  await page.locator('#enter-landmark').click();
  await expect(page.locator('#interior-loading')).toBeHidden({ timeout: 90000 });
  await expect(page.locator('#interior-canvas canvas')).toBeVisible();
  await expect(page.locator('#interior-panorama')).toBeHidden();
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'test-results/kaeppele-interior.png' });
  await page.locator('#interior-canvas canvas').click();
  await page.mouse.move(720, 120);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/kaeppele-dome.png' });
  await page.evaluate(() => document.exitPointerLock());
  await page.locator('#interior-exit').click();
  expect(pageErrors).toEqual([]);
});
