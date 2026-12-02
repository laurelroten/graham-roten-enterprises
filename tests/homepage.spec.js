const { test, expect } = require('@playwright/test');

test.describe('Homepage Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should load homepage successfully', async ({ page }) => {
    // Check page title
    await expect(page).toHaveTitle(/GR Enterprises/);
    
    // The hero is the page's h1 (it used to be an h2, which left the
    // homepage with no h1 at all).
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toContainText('Construction Services & Materials Delivery');
    
    // Check logo is visible
    await expect(page.locator('.logo img')).toBeVisible();
    
    // Check company name is visible
    await expect(page.locator('.company-name')).toContainText('GR Enterprises');
  });

  test('should show a dismissible work-in-progress notice', async ({ page }) => {
    const notice = page.locator('#site-notice');
    await expect(notice).toBeVisible();

    // The point of the notice is the phone number, so it must be callable.
    // Desktop and mobile carry different copy lengths, only one rendered at a
    // time, so match the visible one rather than the first in the DOM.
    await expect(notice.locator('a[href="tel:+18282625593"]:visible')).toBeVisible();

    // Dismissing hides it and is remembered on the next page load.
    await notice.locator('.site-notice-close').click();
    await expect(notice).toBeHidden();

    await page.reload();
    await expect(page.locator('#site-notice')).toBeHidden();
  });

  test('should expose structured data for local search', async ({ page }) => {
    const ld = page.locator('script[type="application/ld+json"]');
    await expect(ld).toHaveCount(1);

    const parsed = JSON.parse(await ld.innerText());
    expect(parsed['@type']).toBe('GeneralContractor');
    expect(parsed.telephone).toBe('+1-828-262-5593');
    expect(parsed.address.addressLocality).toBe('Boone');
    // His six services, matching the homepage cards.
    expect(parsed.hasOfferCatalog.itemListElement.length).toBe(6);
    expect(parsed.openingHoursSpecification[0].opens).toBe('07:00');
  });

  test('mobile menu opens and reports its state', async ({ page }) => {
    const toggle = page.locator('.menu-toggle');
    test.skip(!(await toggle.isVisible()), 'menu button only shows on narrow screens');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#nav')).toHaveClass(/active/);
  });

  test('should have working navigation menu', async ({ page }) => {
    const viewport = page.viewportSize();
    const isMobile = viewport.width <= 768;
    
    if (isMobile) {
      // On mobile, check that menu toggle is visible and nav links exist (even if hidden)
      await expect(page.locator('.menu-toggle')).toBeVisible();
      await expect(page.locator('nav a[href="#home"]')).toBeAttached();
      await expect(page.locator('nav a[href="#services"]')).toBeAttached();
      await expect(page.locator('nav a[href="#about"]')).toBeAttached();
      await expect(page.locator('nav a[href="#contact"]:not(.cta-button)')).toBeAttached();
    } else {
      // On desktop, check all main navigation links are visible
      await expect(page.locator('nav a[href="#home"]')).toBeVisible();
      await expect(page.locator('nav a[href="#services"]')).toBeVisible();
      await expect(page.locator('nav a[href="#about"]')).toBeVisible();
      await expect(page.locator('nav a[href="#contact"]:not(.cta-button)')).toBeVisible();
    }
    
    // Check CTA button (should be visible on all devices)
    await expect(page.locator('.cta-button')).toContainText('Get Quote');
  });

  test('should display hero section correctly', async ({ page }) => {
    // Check hero content
    await expect(page.locator('.hero-content h1')).toContainText('Construction Services & Materials Delivery');
    await expect(page.locator('.hero-subtitle')).toContainText('unlimited general contractor');
    // The business card's own tagline.
    await expect(page.locator('.hero-quote')).toContainText('Estimates on any job');
    await expect(page.locator('img.hero-lockup')).toHaveAttribute('alt', 'GR Enterprises');
    
    // Check hero buttons
    await expect(page.locator('.hero-buttons .btn-primary')).toContainText('Our Services');
    await expect(page.locator('.hero-buttons .btn-secondary')).toContainText('Get Quote');
  });

  test('should display statistics section', async ({ page }) => {
    // Check stats are visible
    await expect(page.locator('.stats-section')).toBeVisible();
    await expect(page.locator('.stat-number').first()).toContainText('10+');
    await expect(page.locator('.stat-label').first()).toContainText('Years Experience');
    
    // Check all 4 stats are present
    const statItems = page.locator('.stat-item');
    await expect(statItems).toHaveCount(4);
  });

  test('should display all service cards', async ({ page }) => {
    // Check services section
    await expect(page.locator('#services')).toBeVisible();
    await expect(page.locator('.services-section h2')).toContainText('Our Services');
    
    // Check all service cards are present
    const serviceCards = page.locator('.service-card');
    // His six services, in the order he gave them.
    await expect(serviceCards).toHaveCount(6);
    
    // Check first service card content
    const firstCard = serviceCards.first();
    await expect(firstCard.locator('h3')).toContainText('Commercial Site Work');
    await expect(firstCard.locator('.service-learn-more')).toContainText('Learn More');
  });

  test('should have working service card links', async ({ page }) => {
    // Scope to the service card. A bare href selector also matches the
    // Recent Projects tile pointing at the same page, which trips strict mode.
    const link = page.locator('.service-card a[href="commercial-site-work.html"]');
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', 'commercial-site-work.html');
  });

  test('should list his hauling and business hours', async ({ page }) => {
    await expect(page.locator('#hauling h2')).toContainText('Hauling');
    await expect(page.locator('#hauling')).toContainText('75,000 tons');
    await expect(page.locator('.hauling-col')).toHaveCount(2);
    await expect(page.locator('.hauling-col').first().locator('li')).toHaveCount(6);
    await expect(page.locator('.hauling-col').last().locator('li')).toHaveCount(5);
    await expect(page.locator('.contact-details')).toContainText(['7:00 AM']);
  });

  test('should display equipment showcase', async ({ page }) => {
    // Check equipment section
    await expect(page.locator('.equipment-section')).toBeVisible();
    await expect(page.locator('.equipment-section h2')).toContainText('Our Fleet & Equipment');
    
    // The six featured equipment photos, each with a caption.
    const tiles = page.locator('.equipment-section .work-tile');
    await expect(tiles).toHaveCount(6);
    await expect(tiles.first().locator('figcaption')).not.toBeEmpty();
  });

  test('should display projects section', async ({ page }) => {
    // Check projects section
    await expect(page.locator('.projects-section')).toBeVisible();
    await expect(page.locator('.projects-section h2')).toContainText('Recent Work');

    // The nine featured job photos, and a way through to the full gallery.
    await expect(page.locator('.projects-section .work-tile')).toHaveCount(9);
    await expect(page.locator('.projects-section a[href="work.html"]')).toBeVisible();
  });

  test('should open a photo in the viewer and close it again', async ({ page }) => {
    const first = page.locator('.projects-section .work-tile-link').first();
    await first.scrollIntoViewIfNeeded();
    await first.click();

    const viewer = page.locator('dialog.lightbox');
    await expect(viewer).toBeVisible();
    await expect(viewer.locator('.lightbox-count')).toHaveText('1 / 9');
    // Page scroll is locked only while the viewer is open.
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe('hidden');

    await viewer.locator('.lightbox-next').click();
    await expect(viewer.locator('.lightbox-count')).toHaveText('2 / 9');

    // Closing from the button must release the scroll lock; it once stayed on.
    await viewer.locator('.lightbox-close').click();
    await expect(viewer).toBeHidden();
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe('visible');
  });

  test('should display about section', async ({ page }) => {
    // Check about section
    await expect(page.locator('#about')).toBeVisible();
    await expect(page.locator('.about-section h2')).toContainText('About GRE');
    
    // Check about content
    await expect(page.locator('.lead')).toContainText('decade of experience');
    await expect(page.locator('.about-image img')).toBeVisible();
    
    // Check features list
    const features = page.locator('.feature');
    await expect(features).toHaveCount(3);
  });

  test('should display contact section', async ({ page }) => {
    // Check contact section
    await expect(page.locator('#contact')).toBeVisible();
    await expect(page.locator('.contact-section h2')).toContainText('Get In Touch');
    
    // Check contact info
    await expect(page.locator('.contact-details a[href="mailto:grahamroten@gmail.com"]')).toBeVisible();
    
    // Phone is the primary contact route while the form is hidden.
    await expect(page.locator('.contact-details a[href="tel:+18282625593"]')).toBeVisible();

    // The contact form is intentionally not on the page yet — no delivery
    // backend. Assert it stays absent so it can't reappear unnoticed.
    await expect(page.locator('.contact-form')).toHaveCount(0);
  });

  // The payment section no longer exists on the site — #pay-bill is absent and
  // the links to it were removed. Kept, skipped, in case billing is rebuilt.
  test.skip('should display payment section', async ({ page }) => {
    // Check payment section
    await expect(page.locator('#pay-bill')).toBeVisible();
    await expect(page.locator('.payment-section h2')).toContainText('Pay Your Bill');
    
    // Check payment form
    await expect(page.locator('#payment-form')).toBeVisible();
    await expect(page.locator('#invoice-number')).toBeVisible();
    await expect(page.locator('#amount')).toBeVisible();
    await expect(page.locator('#customer-name')).toBeVisible();
    await expect(page.locator('#customer-email')).toBeVisible();
  });

  test('should display footer', async ({ page }) => {
    // Check footer
    await expect(page.locator('.footer')).toBeVisible();
    await expect(page.locator('.footer-info h3')).toContainText('GR Enterprises');
    
    // Check footer links
    await expect(page.locator('.footer-links ul li a[href="#home"]')).toBeVisible();
    await expect(page.locator('.footer-bottom')).toContainText('2026 GR Enterprises');
  });
});