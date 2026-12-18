// @ts-check
// Which environment the app runs in, from its address.

/** @typedef {'production' | 'staging' | 'local'} Environment */

/**
 * @param {string} hostname
 * @returns {Environment}
 */
export function environmentOf(hostname) {
  if (hostname === 'numodash.com') return 'production';
  if (hostname === 'dev.numodash.com') return 'staging';
  return 'local';
}

/**
 * The pull request a staging address serves, from its folder: /pr-9/ gives 9.
 * Staging keeps one database per pull request, named from this number.
 * @param {string} pathname
 * @returns {number | null}
 */
export function pullRequestOf(pathname) {
  const match = /^\/pr-([1-9][0-9]{0,5})(\/|$)/.exec(pathname);
  return match ? Number(match[1]) : null;
}

/**
 * Whether a staging address shows Live, the version numodash.com runs, beside
 * the PR's own commit: /pr-9/live/. Live keeps a database of its own, so it
 * never opens one the PR's newer code has upgraded.
 * @param {string} pathname
 * @returns {boolean}
 */
export function isLiveView(pathname) {
  return /^\/pr-[1-9][0-9]{0,5}\/live(\/|$)/.test(pathname);
}

/** @type {Record<Environment, string>} */
export const ENVIRONMENT_LABEL = {
  production: '',
  staging: 'Staging',
  local: 'Local',
};
