const { test, expect } = require('@playwright/test');

test.describe('Our Work gallery', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/work.html');
  });

  test('shows every photo, filterable by job site and equipment', async ({ page }) => {
    const tiles = page.locator('.work-grid--all .work-tile');
    const visible = page.locator('.work-grid--all .work-tile:not([hidden])');
    const total = await tiles.count();
    const jobs = await page.locator('.work-grid--all .work-tile[data-kind="job"]').count();
    const equipment = await page.locator('.work-grid--all .work-tile[data-kind="equipment"]').count();

    expect(jobs).toBeGreaterThan(0);
    expect(equipment).toBeGreaterThan(0);
    expect(jobs + equipment).toBe(total);
    await expect(page.locator('.work-count')).toHaveText(`${total} photos`);

    await page.locator('.work-filter[data-filter="equipment"]').click();
    await expect(visible).toHaveCount(equipment);
    await expect(page.locator('.work-filter[data-filter="equipment"]')).toHaveAttribute('aria-pressed', 'true');

    await page.locator('.work-filter[data-filter="job"]').click();
    await expect(visible).toHaveCount(jobs);

    await page.locator('.work-filter[data-filter="all"]').click();
    await expect(visible).toHaveCount(total);
  });

  test('the viewer only steps through the photos currently shown', async ({ page }) => {
    const equipment = await page.locator('.work-grid--all .work-tile[data-kind="equipment"]').count();
    await page.locator('.work-filter[data-filter="equipment"]').click();
    await page.locator('.work-grid--all .work-tile:not([hidden]) .work-tile-link').first().click();
    await expect(page.locator('dialog.lightbox .lightbox-count')).toHaveText(`1 / ${equipment}`);
  });

  test('every photo has alt text and a real large version', async ({ page }) => {
    const links = page.locator('.work-grid--all .work-tile-link');
    const n = await links.count();
    for (let i = 0; i < n; i++) {
      const link = links.nth(i);
      await expect(link.locator('img')).toHaveAttribute('alt', /\S/);
      const href = await link.getAttribute('href');
      const res = await page.request.get(href);
      expect(res.status(), href).toBe(200);
    }
  });

  test('is reachable from the main navigation', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('nav a[href="work.html"]')).toHaveCount(1);
  });
});
