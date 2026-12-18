// @ts-check
// The footer line: which build of the app this is.
import { ENVIRONMENT_LABEL } from './environment.js';

/**
 * The commit being shown, as the server put it in the page: the staging router
 * on dev.numodash.com, or `npm run serve` locally. Production has none.
 * @param {ParentNode} doc
 * @returns {string | null} the short commit, 7 lowercase hex characters
 */
export function commitOf(doc) {
  const meta = doc.querySelector('meta[name="app-commit"]');
  const value = meta?.getAttribute('content') ?? '';
  return /^[0-9a-f]{7}$/.test(value) ? value : null;
}

/**
 * The footer's one line. Production: the name and version. Elsewhere: the
 * environment, the PR when known (or Live, when staging shows what
 * numodash.com runs), and the short commit, with no name or version.
 * @param {{
 *   name: string,
 *   version: string,
 *   environment: import('./environment.js').Environment,
 *   pullRequest: number | null,
 *   live?: boolean,
 *   commit: string | null,
 * }} build
 * @returns {string}
 */
export function footerText({ name, version, environment, pullRequest, live = false, commit }) {
  if (environment === 'production') return `${name} ${version}`;
  const parts = [ENVIRONMENT_LABEL[environment]];
  if (live) parts.push('Live');
  else if (pullRequest !== null) parts.push(`PR #${pullRequest}`);
  if (commit !== null) parts.push(commit);
  return parts.join(' · ');
}
