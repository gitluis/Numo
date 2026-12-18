// @ts-check
// The tab icon is a file, so it can't read the app's CSS variables. These tests
// keep its colours and its mark the same as the app bar's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (/** @type {string} */ path) => readFile(new URL(`../../${path}`, import.meta.url), 'utf8');

/**
 * The value of a CSS variable in tokens.css.
 * @param {string} css
 * @param {string} name  without the leading dashes
 * @returns {string | undefined}
 */
function token(css, name) {
  return new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{3,8})\\s*;`).exec(css)?.[1]?.toLowerCase();
}

test('the tab icon uses the accent and on-fill colours from tokens.css', async () => {
  const [svg, css] = await Promise.all([read('app/icons/favicon.svg'), read('app/css/tokens.css')]);
  const tile = /<rect\b[^>]*\bfill="([^"]+)"/.exec(svg)?.[1]?.toLowerCase();
  const mark = /<path\b[^>]*\bstroke="([^"]+)"/.exec(svg)?.[1]?.toLowerCase();
  assert.ok(token(css, 'accent'), 'tokens.css defines --accent');
  assert.equal(tile, token(css, 'accent'));
  assert.equal(mark, token(css, 'text-on-fill'));
});

test('the tab icon draws the same tile and mark as the app bar', async () => {
  const [svg, shell] = await Promise.all([read('app/icons/favicon.svg'), read('app/js/shell.js')]);
  const pathOf = (/** @type {string} */ text) => /<path\b[^>]*\bd="([^"]+)"/.exec(text)?.[1];
  const radiusOf = (/** @type {string} */ text) => /<rect\b[^>]*\brx="([^"]+)"/.exec(text)?.[1];
  const viewBoxOf = (/** @type {string} */ text) => /<svg\b[^>]*\bviewBox="([^"]+)"/.exec(text)?.[1];
  assert.ok(pathOf(shell), 'shell.js draws the mark');
  assert.equal(pathOf(svg), pathOf(shell));
  assert.equal(radiusOf(svg), radiusOf(shell));
  assert.equal(viewBoxOf(svg), viewBoxOf(shell));
});
