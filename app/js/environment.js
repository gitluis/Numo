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

/** @type {Record<Environment, string>} */
export const ENVIRONMENT_LABEL = {
  production: '',
  staging: 'Staging',
  local: 'Local',
};
