// @ts-check
// Staging's start page and bar, served by the staging router's own code with
// invented pull requests (`npm run serve:staging`, see playwright.config.js).
import { test, expect } from '@playwright/test';

const STAGING = 'http://localhost:8001';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
});

test('the start page lists the open PRs and a card opens its preview', async ({ page }) => {
  await page.goto(`${STAGING}/`);
  await expect(page).toHaveTitle('Staging');
  await expect(page.locator('.page-title')).toHaveText('Choose a pull request to test');
  await expect(page.locator('.stg-card')).toHaveCount(4);
  await expect(page.locator('.stg-card').first()).toContainText('Updated Dec 6 at 11:12 AM');
  await expect(page.locator('.stg-card.is-no-app')).toContainText('Changes no app files.');
  await expect(page.locator('.app-footer')).toHaveText('Staging');
  // On the start page the bar holds only Home and the PR picker.
  await expect(page.locator('.stg-commit-button, .stg-edit-button')).toHaveCount(0);
  await expect(page.locator('.app-bar')).toHaveCount(0);

  await page.locator('.stg-card').first().click({ position: { x: 300, y: 90 } });
  await expect(page).toHaveURL(`${STAGING}/pr-21/`);
  await expect(page.locator('.stg-pr-button')).toContainText('#21');
  await expect(page.locator('.app-footer')).toHaveText('Local · PR #21 · a41f7d2');
});

test('a closed or unknown PR shows the start page with a note', async ({ page }) => {
  const res = await page.goto(`${STAGING}/pr-18/`);
  expect(res?.status()).toBe(404);
  await expect(page.locator('.stg-note')).toHaveText('PR #18 is closed or doesn’t exist. These are the open ones.');
  await expect(page.locator('.stg-card')).toHaveCount(4);
});

test('the bar sits above the app bar, which sticks right under it', async ({ page }) => {
  await page.goto(`${STAGING}/pr-21/`);
  const bar = await page.locator('.stg-bar').boundingBox();
  expect(bar?.y).toBe(0);
  expect(bar?.height).toBe(48); // 44, then its 4px indigo line
  expect((await page.locator('.app-bar').boundingBox())?.y).toBe(48);
  expect(await page.locator('.app-bar').evaluate((el) => getComputedStyle(el).top)).toBe('48px');
});

test('the PR picker searches by number and title, and keeps the page when switching', async ({ page }) => {
  await page.goto(`${STAGING}/pr-21/#accounts`);
  const button = page.locator('.stg-pr-button');
  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  const search = page.locator('.stg-search');
  await expect(search).toBeFocused();
  const rows = page.locator('.stg-pr-pop li:not([hidden]) .stg-row');
  await expect(rows).toHaveCount(4);
  await search.fill('2');
  await expect(rows.locator('.stg-row-number')).toHaveText(['#21', '#23', '#24']);
  await search.fill('budgets');
  await expect(rows.locator('.stg-row-number')).toHaveText(['#23']);
  await search.fill('nothing like it');
  await expect(rows).toHaveCount(0);
  await expect(page.locator('.stg-pr-pop .stg-pop-empty')).toHaveText('No open pull request matches.');

  await page.keyboard.press('Escape');
  await expect(page.locator('.stg-pr-pop')).toBeHidden();
  await expect(button).toBeFocused();

  await button.click();
  await search.fill('23');
  await page.keyboard.press('ArrowDown');
  await expect(rows.first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${STAGING}/pr-23/#accounts`);
});

test('the commit picker offers the latest commit and Live, and Live can’t be edited', async ({ page }) => {
  await page.goto(`${STAGING}/pr-21/`);
  await page.locator('.stg-commit-button').click();
  const pop = page.locator('.stg-commit-pop');
  await expect(pop.locator('.stg-pop-head')).toHaveText('Latest commit + Live (master)');
  await expect(pop.locator('.stg-commit-row')).toContainText('a41f7d2');
  await expect(pop.locator('.stg-commit-row')).toContainText('Behind · 3');
  await expect(pop.locator('.stg-live-row')).toContainText('3fa92b6');

  await page.mouse.click(900, 500);
  await expect(pop).toBeHidden();

  await page.locator('.stg-commit-button').click();
  await pop.locator('.stg-live-row').click();
  await expect(page).toHaveURL(`${STAGING}/pr-21/live/`);
  await expect(page.locator('.stg-commit-button')).toContainText('Live');
  await expect(page.locator('.app-footer')).toHaveText('Local · Live · 3fa92b6');
  const edit = page.locator('.stg-edit-button');
  await expect(edit).toBeDisabled();
  await expect(edit).toHaveAttribute('title', 'Live is what’s on numodash.com. Pick the commit to edit.');

  // Picking Live while on Live goes back to the commit.
  await page.locator('.stg-commit-button').click();
  await expect(pop.locator('.stg-live-row')).toHaveAttribute('href', '/pr-21/');
});

test('a PR that changes no app files says so and can’t be edited', async ({ page }) => {
  await page.goto(`${STAGING}/pr-24/`);
  await expect(page.locator('.stg-callout')).toContainText('PR #24 changes no app files, so it looks the same as Live.');
  await expect(page.locator('.stg-edit-button')).toHaveCount(0);
});

test('a PR that conflicts says so in the commit picker only', async ({ page }) => {
  await page.goto(`${STAGING}/pr-31/`);
  await expect(page.locator('.stg-bar .stg-pill-conflicts')).toBeHidden();
  await page.locator('.stg-commit-button').click();
  await expect(page.locator('.stg-commit-row .stg-pill-conflicts')).toHaveText('Conflicts');
  await expect(page.locator('.stg-commit-row')).not.toContainText('Behind');
});

test('the Edit panel tries changes and copies them as a PR comment', async ({ page }) => {
  await page.addInitScript(() => {
    const copied = /** @type {string[]} */ ([]);
    Object.defineProperty(window, 'copied', { value: copied });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (/** @type {string} */ text) => { copied.push(text); } } });
  });
  await page.goto(`${STAGING}/pr-21/`);
  await page.locator('.stg-edit-button').click();
  const panel = page.locator('.stg-edit');
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('Click anything on the page to change its words, its layout or its style.');
  // The page narrows to make room for the panel.
  expect(await page.locator('body').evaluate((el) => getComputedStyle(el).paddingRight)).toBe('360px');
  await expect(panel.locator('.stg-primary')).toBeDisabled();

  // A click on the page picks, and does nothing else.
  await page.locator('.nav-link').click();
  await expect(page.locator('.nav-link')).toHaveClass(/stg-picked/);
  await expect(panel.locator('.stg-edit-name')).toHaveText('Link · Accounts');

  await page.locator('.page-title').click();
  await expect(panel.locator('.stg-edit-name')).toHaveText('Heading · Accounts');
  await panel.getByLabel('Words').fill('All accounts');
  await panel.getByLabel('Words').press('Enter');
  await expect(page.locator('.page-title')).toHaveText('All accounts');
  await panel.getByRole('group', { name: 'Weight' }).getByRole('button', { name: 'Medium' }).click();
  expect(await page.locator('.page-title').evaluate((el) => getComputedStyle(el).fontWeight)).toBe('500');
  await expect(panel.locator('.stg-change')).toHaveCount(2);

  await panel.locator('.stg-primary').click();
  await expect(panel.locator('.stg-status')).toContainText('Copied. Paste it into PR #21 on GitHub.');
  await expect(panel.locator('.stg-status a')).toHaveAttribute('href', 'https://github.com/gitluis/Numo/pull/21');
  const copied = await page.evaluate(() => /** @type {any} */ (window).copied);
  expect(copied).toEqual([[
    'Staging edits · PR #21 at a41f7d2 · All accounts',
    '1. Heading "Accounts": words "Accounts" → "All accounts" (this one only)',
    '2. Heading "All accounts": weight Bold → Medium (this one only)',
  ].join('\n')]);

  // Undo one, then Discard all needs a second click.
  await panel.locator('.stg-change').nth(1).getByRole('button', { name: /^Undo/ }).click();
  expect(await page.locator('.page-title').evaluate((el) => getComputedStyle(el).fontWeight)).toBe('700');
  const discard = panel.locator('.stg-ghost');
  await discard.click();
  await expect(discard).toHaveText('Click again to discard all');
  await discard.click();
  await expect(page.locator('.page-title')).toHaveText('Accounts');
  await expect(panel.locator('.stg-change')).toHaveCount(0);
});

test('a figure can be restyled but never reworded', async ({ page }) => {
  await page.goto(`${STAGING}/pr-21/`);
  await page.evaluate(() => {
    const figure = document.createElement('span');
    figure.setAttribute('data-figure', '');
    figure.className = 'sample-figure';
    figure.textContent = '$1,240.00';
    document.querySelector('.page-title')?.after(figure);
  });
  await page.locator('.stg-edit-button').click();
  await page.locator('.sample-figure').click();
  const panel = page.locator('.stg-edit');
  await expect(panel).toContainText('Figures come from the data and can’t be reworded.');
  await expect(panel.getByLabel('Words')).toHaveCount(0);
  await expect(panel.getByLabel('Text size')).toBeVisible();
});

test('a block can move among its siblings and hide', async ({ page }) => {
  await page.goto(`${STAGING}/pr-21/`);
  await page.evaluate(() => {
    const row = document.createElement('div');
    row.className = 'sample-row';
    for (const name of ['one', 'two', 'three']) {
      const tile = document.createElement('div');
      tile.className = `sample-tile tile-${name}`;
      tile.setAttribute('aria-label', name);
      tile.style.padding = '12px';
      tile.append(document.createElement('div'));
      tile.firstElementChild?.append(document.createTextNode(name));
      row.append(tile);
    }
    document.querySelector('.page-title')?.after(row);
  });
  const order = () => page.locator('.sample-tile').evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')));
  await page.locator('.stg-edit-button').click();
  await page.locator('.tile-two').click({ position: { x: 2, y: 2 } });
  const panel = page.locator('.stg-edit');
  await expect(panel.locator('.stg-edit-name')).toHaveText('Tile · two');
  await panel.getByRole('button', { name: 'Move earlier' }).click();
  expect(await order()).toEqual(['two', 'one', 'three']);
  await expect(panel.getByRole('button', { name: 'Move earlier' })).toBeDisabled();
  await panel.getByRole('button', { name: 'Hide' }).click();
  await expect(page.locator('.tile-two')).toBeHidden();
  await expect(panel.getByRole('button', { name: 'Show' })).toBeVisible();
  await expect(panel.locator('.stg-change-what').first()).toHaveText('Order: moved earlier');
  await panel.locator('.stg-ghost').click();
  await panel.locator('.stg-ghost').click();
  expect(await order()).toEqual(['one', 'two', 'three']);
  await expect(page.locator('.tile-two')).toBeVisible();
});

test('staging pages connect to nothing beyond their own host', async ({ page }) => {
  /** @type {string[]} */
  const outside = [];
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== STAGING) outside.push(request.url());
  });
  await page.goto(`${STAGING}/`);
  await page.goto(`${STAGING}/pr-21/`);
  await page.locator('.stg-edit-button').click();
  await page.goto(`${STAGING}/pr-21/live/`);
  expect(outside).toEqual([]);
});

test('a local checkout shows no staging bar and no start page', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.app-bar')).toBeVisible();
  await expect(page.locator('#stg-top, .stg-bar, .stg-card')).toHaveCount(0);
  const css = await page.evaluate(() => [...document.styleSheets].map((s) => s.href ?? ''));
  expect(css.some((href) => href.includes('_staging'))).toBe(false);
});
