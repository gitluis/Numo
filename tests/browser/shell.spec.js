// @ts-check
// The shell, served by `npm run serve` (see playwright.config.js).
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
});

test('the app bar shows the brand and the Accounts tab, with no environment pill', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Numo');
  await expect(page.locator('.brand-name')).toHaveText('Numo');
  await expect(page.locator('.nav-link')).toHaveText(['Accounts']);
  await expect(page.locator('.nav-link.is-active')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.env-pill')).toHaveCount(0);
  await expect(page.locator('.page-title')).toHaveText('Accounts');
  // The Design Reference's sizes: 64 of bar plus its 1px border, the tab filling the 64.
  expect((await page.locator('.app-bar').boundingBox())?.height).toBe(65);
  expect((await page.locator('.nav-link.is-active').boundingBox())?.height).toBe(64);
});

test('the footer stays at the bottom and names the local commit', async ({ page }) => {
  await page.goto('/');
  const footer = page.locator('.app-footer');
  await expect(footer).toHaveText(/^Local · [0-9a-f]{7}$/);
  const box = await footer.boundingBox();
  expect(box?.height).toBe(36);
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBe(800);
  // The page leaves room below its content, so nothing hides under the bar.
  const padding = await page.locator('.page').evaluate((el) => getComputedStyle(el).paddingBottom);
  expect(padding).toBe('76px');
});

test('below 1000 wide the nav moves into the menu', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 800 });
  await page.goto('/');
  const menu = page.locator('.menu-button');
  await expect(menu).toBeVisible();
  await expect(page.locator('.nav')).toBeHidden();
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.nav')).toBeVisible();
  await expect(page.locator('.nav-link.is-active')).toHaveText('Accounts');
  // The menu opens below the app bar's border, and its items are at least 44 tall.
  expect((await page.locator('.nav').boundingBox())?.y).toBe(65);
  expect((await page.locator('.nav-link.is-active').boundingBox())?.height).toBe(44);
});

test('the drawer covers the footer and closes on Close, the scrim and Escape, returning focus', async ({ page }) => {
  await page.goto('/');
  const brand = page.locator('.brand');
  const open = async () => {
    await brand.focus();
    await page.evaluate(async () => {
      const path = '/js/drawer.js'; // a URL in the browser, not a file path here
      /** @type {{ openDrawer(title: string): unknown }} */
      const drawer = await import(path);
      drawer.openDrawer('Test');
    });
    await expect(page.locator('.drawer')).toBeVisible();
    await expect(page.locator('.drawer-title')).toHaveText('Test');
  };
  const closed = async () => {
    await expect(page.locator('.drawer')).toBeHidden();
    await expect(page.locator('.scrim')).toBeHidden();
    await expect(brand).toBeFocused();
  };

  await open();
  const covered = await page.evaluate(() => {
    const footer = /** @type {HTMLElement} */ (document.querySelector('.app-footer'));
    const r = footer.getBoundingClientRect();
    return !footer.contains(document.elementFromPoint(r.left + 5, r.top + 5));
  });
  expect(covered).toBe(true);
  await page.locator('.drawer-close').click();
  await closed();

  await open();
  await page.mouse.click(10, 400);
  await closed();

  await open();
  await page.keyboard.press('Escape');
  await closed();
});

test('the page requests nothing outside the app and cdnjs', async ({ page, baseURL }) => {
  const origin = new URL(/** @type {string} */ (baseURL)).origin;
  /** @type {string[]} */
  const outside = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.origin !== origin && url.origin !== 'https://cdnjs.cloudflare.com' && url.protocol !== 'data:') outside.push(request.url());
  });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  expect(outside).toEqual([]);
});

test.describe('the outside-request check', () => {
  // The page's security policy already blocks outside requests, and WebKit then
  // reports none, so this proof turns the policy off to show the check can fail.
  test.use({ bypassCSP: true });

  test('the test above fails when a page reaches outside', async ({ page, baseURL }) => {
    const origin = new URL(/** @type {string} */ (baseURL)).origin;
    /** @type {string[]} */
    const outside = [];
    page.on('request', (request) => {
      if (new URL(request.url()).origin !== origin) outside.push(request.url());
    });
    await page.route('https://example.org/**', (route) => route.fulfill({ body: '' }));
    await page.goto('/');
    await page.evaluate(() => { new Image().src = 'https://example.org/pixel.png'; });
    await page.waitForTimeout(300);
    expect(outside.length).toBeGreaterThan(0);
  });
});

test.describe('the drawer keeps keyboard focus inside it', () => {
  /** @param {import('@playwright/test').Page} page */
  const openForm = async (page) => {
    await page.goto('/');
    await page.locator('.brand').focus();
    await page.evaluate(async () => {
      const path = '/js/drawer.js'; // a URL in the browser, not a file path here
      /** @type {{ openDrawer(title: string): { body: HTMLElement, footer: HTMLElement } }} */
      const drawer = await import(path);
      const { body, footer } = drawer.openDrawer('Sample form');
      body.innerHTML = '<input id="f-name" aria-label="Name"><select id="f-kind" aria-label="Kind"><option>A</option></select><textarea id="f-note" aria-label="Note"></textarea>';
      footer.innerHTML = '<button id="f-cancel" type="button">Cancel</button><button id="f-save" type="button">Save</button>';
    });
    await expect(page.locator('.drawer-close')).toBeFocused();
  };
  const order = ['.drawer-close', '#f-name', '#f-kind', '#f-note', '#f-cancel', '#f-save'];

  test('Tab moves through the drawer and wraps to the start', async ({ page }) => {
    await openForm(page);
    for (const selector of [...order.slice(1), order[0]]) {
      await page.keyboard.press('Tab');
      await expect(page.locator(selector)).toBeFocused();
    }
  });

  test('Shift+Tab moves backwards and wraps to the end', async ({ page }) => {
    await openForm(page);
    for (const selector of [...order.slice(1)].reverse()) {
      await page.keyboard.press('Shift+Tab');
      await expect(page.locator(selector)).toBeFocused();
    }
  });

  test('nothing behind the drawer can take focus, and closing gives it back', async ({ page }) => {
    await openForm(page);
    for (const selector of ['.app-bar', '.page', '.app-footer']) {
      await expect(page.locator(selector)).toHaveJSProperty('inert', true);
    }
    await page.locator('.nav-link').first().evaluate((el) => /** @type {HTMLElement} */ (el).focus());
    await expect(page.locator('.nav-link').first()).not.toBeFocused();

    await page.keyboard.press('Escape');
    await expect(page.locator('.drawer')).toBeHidden();
    await expect(page.locator('.brand')).toBeFocused();
    for (const selector of ['.app-bar', '.page', '.app-footer']) {
      await expect(page.locator(selector)).toHaveJSProperty('inert', false);
    }
  });
});
