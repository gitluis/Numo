// @ts-check
// A small seeded random number generator, so the same seed always gives the same
// sample data. Not for anything secret: keys come from the Web Crypto API.

/**
 * @typedef {object} Random
 * @property {() => number} next A number from 0 up to, not including, 1.
 * @property {(min: number, max: number) => number} int A whole number from min to max, both included.
 * @property {<T>(items: readonly T[]) => T} pick One of the items.
 */

/**
 * Mulberry32: fast, and the same on every device.
 * @param {number} seed
 * @returns {Random}
 */
export function seededRandom(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (items) => {
      if (items.length === 0) throw new RangeError('Nothing to pick from');
      return items[Math.floor(next() * items.length)];
    },
  };
}
