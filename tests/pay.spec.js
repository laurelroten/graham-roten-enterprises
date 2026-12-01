const { test, expect } = require('@playwright/test');

// The local test server has no Worker, so /api/pay/config doesn't exist —
// the same as a site whose Square settings aren't filled in yet. The page must
// fall back to "call us", never show a form that can't take a card.
test.describe('Pay Your Bill', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/pay.html');
  });

  test('says to call when payments are not set up', async ({ page }) => {
    await expect(page.locator('.service-hero h1')).toContainText('Pay Your Bill');
    await expect(page.locator('#pay-unavailable')).toBeVisible();
    await expect(page.locator('#pay-unavailable a[href="tel:+18282625593"]')).toBeVisible();
    await expect(page.locator('#payment-form')).toBeHidden();
  });

  test('every field has a label for when the form is shown', async ({ page }) => {
    for (const [id, text] of [
      ['invoice-number', 'Invoice Number'],
      ['amount', 'Amount'],
      ['customer-name', 'Customer Name'],
      ['customer-email', 'Email Address'],
    ]) {
      await expect(page.locator(`label[for="${id}"]`)).toHaveText(text);
    }
  });

  test('stays out of search results', async ({ page }) => {
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  });

  test('has no inline event handlers, which its security policy would block', async ({ page }) => {
    expect(await page.locator('[onclick], [onload], [onsubmit], [onchange]').count()).toBe(0);
  });
});
