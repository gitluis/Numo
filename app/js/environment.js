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

/** @type {Record<Environment, string>} */
export const ENVIRONMENT_LABEL = {
  production: '',
  staging: 'Staging',
  local: 'Local',
};
