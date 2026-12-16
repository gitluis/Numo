// @ts-check
// Proves the browser test runner works in each engine. Real page tests arrive with the first page.
import { test, expect } from '@playwright/test';

test('a page renders text', async ({ page }) => {
  await page.setContent('<p id="check">ready</p>');
  await expect(page.locator('#check')).toHaveText('ready');
});
