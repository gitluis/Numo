// @ts-check
// Proves the logic test runner and the type check work. Real tests arrive with the first page.
import { test } from 'node:test';
import assert from 'node:assert/strict';

/**
 * Adds two amounts in whole cents.
 * @param {number} a cents
 * @param {number} b cents
 * @returns {number} cents
 */
function addCents(a, b) {
  return a + b;
}

test('whole cents add without float drift', () => {
  assert.equal(addCents(10, 20), 30);
  assert.notEqual(0.1 + 0.2, 0.3);
});
