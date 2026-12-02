const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

// Every page except the 404. Links are root-absolute clean URLs (/grading);
// scripts/serve.py resolves them locally the way Cloudflare does.
const pages = fs.readdirSync(path.join(__dirname, '..'))
  .filter((f) => f.endsWith('.html') && f !== '404.html' && !f.startsWith('google'));

test.describe('Links', () => {
  test('no page links to a page or file that does not exist', async ({ page, request }) => {
    const checked = new Map();
    const broken = [];
    for (const file of pages) {
      await page.goto('/' + file);
      const targets = await page.$$eval('a[href], img[src]', (els) =>
        els.map((el) => el.getAttribute('href') || el.getAttribute('src')));
      for (const target of targets) {
        if (/^(https?:|mailto:|tel:|#|data:)/.test(target)) continue;
        const local = target.split('#')[0].split('?')[0];
        if (!local) continue;
        if (!checked.has(local)) checked.set(local, (await request.get(local.startsWith('/') ? local : '/' + local)).status());
        if (checked.get(local) !== 200) broken.push(`${file} -> ${target} (${checked.get(local)})`);
      }
    }
    expect(broken, broken.join('\n')).toEqual([]);
  });

  test('retired pages are redirected, not dropped', async () => {
    const rules = fs.readFileSync(path.join(__dirname, '..', '_redirects'), 'utf8')
      .split('\n').filter((l) => l.trim() && !l.startsWith('#'));
    for (const retired of ['heavy-hauling', 'residential', 'septic', 'site-preparation', 'welding', 'equipment-services']) {
      expect(rules.some((r) => r.startsWith(`/${retired} `)), retired).toBe(true);
      expect(fs.existsSync(path.join(__dirname, '..', `${retired}.html`)), `${retired}.html still exists`).toBe(false);
    }
  });
});
