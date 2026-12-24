const { chromium } = require('@playwright/test');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 2400 } });
  await page.goto('http://localhost:5173/login', { waitUntil: 'load' });
  await page.waitForSelector('input[name="identifier"]', { timeout: 15000 });
  await page.fill('input[name="identifier"]', 'content.staff2@test.local');
  await page.fill('input[name="password"]', 'Test12345');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(1200);
  await page.goto('http://localhost:5173/inventory/gpu/cmy098zrj05t2ugn0238b0jyz/edit', { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: '_debug_gpu_edit_current.png', fullPage: true });
  await browser.close();
})();
