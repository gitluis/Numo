// @ts-check
// Pure rules for the staging router, kept apart so Node can test them.

/** Longest DNS label: a Preview's host is `<branch>-<worker>`. */
const MAX_LABEL = 63;

/**
 * @typedef {{ kind: 'home' }
 *   | { kind: 'redirect', location: string }
 *   | { kind: 'proxy', pr: number, rest: string }
 *   | { kind: 'none' }} Route
 */

/**
 * What a path on dev.numodash.com asks for.
 * @param {string} pathname
 * @returns {Route}
 */
export function routeOf(pathname) {
  if (pathname === '/') return { kind: 'home' };
  const match = /^\/pr-([1-9][0-9]{0,5})(\/.*)?$/.exec(pathname);
  if (!match) return { kind: 'none' };
  const pr = Number(match[1]);
  if (match[2] === undefined) return { kind: 'redirect', location: `/pr-${pr}/` };
  return { kind: 'proxy', pr, rest: match[2] };
}

/**
 * The workers.dev host of a branch's Preview, or null when the branch name
 * can't be one: lowercase letters, digits and dashes, short enough for DNS.
 * @param {string} branch
 * @param {string} worker
 * @param {string} subdomain
 * @returns {string | null}
 */
export function previewHost(branch, worker, subdomain) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(branch)) return null;
  const label = `${branch}-${worker}`;
  if (label.length > MAX_LABEL) return null;
  return `${label}.${subdomain}.workers.dev`;
}

/**
 * The Preview URL a request inside the PR folder is passed on to. The host is
 * always the Preview's: a path such as `//example.org/x` stays a path, so the
 * router's Access service token is never sent anywhere else.
 * @param {string} host  the Preview's host
 * @param {string} rest  the path after /pr-N, starting with /
 * @param {string} search  the query string, with its ? or empty
 * @returns {URL}
 */
export function previewUrl(host, rest, search) {
  const url = new URL(`https://${host}/`);
  url.pathname = rest;
  url.search = search;
  return url;
}

/**
 * Points a redirect from the Preview back into the PR's folder.
 * Redirects to any other host are left as they are.
 * @param {string} location
 * @param {string} host  the Preview's host
 * @param {number} pr
 * @returns {string}
 */
export function folderLocation(location, host, pr) {
  if (location.startsWith('/') && !location.startsWith('//')) return `/pr-${pr}${location}`;
  try {
    const url = new URL(location);
    if (url.host === host) return `/pr-${pr}${url.pathname}${url.search}${url.hash}`;
  } catch {
    // Relative to the current path: already inside the folder.
  }
  return location;
}

/**
 * Whether a redirect is Access asking for a sign-in, which means the router's
 * service token was refused.
 * @param {string} location
 * @returns {boolean}
 */
export function isAccessSignIn(location) {
  try {
    return new URL(location).hostname.endsWith('.cloudflareaccess.com');
  } catch {
    return false;
  }
}

/**
 * Whether a PR's repo is this repo. GitHub ignores letter case in owner and
 * repo names, so a rename that changes only case still matches.
 * @param {string | null | undefined} fullName  the PR's `owner/name`
 * @param {string} repo  this repo's `owner/name`
 * @returns {boolean}
 */
export function sameRepo(fullName, repo) {
  return typeof fullName === 'string' && fullName.toLowerCase() === repo.toLowerCase();
}

/**
 * The first 7 characters of a full commit hash, or null when it isn't one.
 * @param {unknown} sha
 * @returns {string | null}
 */
export function shortCommit(sha) {
  return typeof sha === 'string' && /^[0-9a-f]{40}$/.test(sha) ? sha.slice(0, 7) : null;
}

/**
 * The tag the router adds to a page's head so its footer can show the commit.
 * Only a short hex commit ever goes in, so nothing needs escaping.
 * @param {string | null} commit
 * @returns {string | null}
 */
export function commitMeta(commit) {
  return commit !== null && /^[0-9a-f]{7}$/.test(commit) ? `<meta name="app-commit" content="${commit}">` : null;
}

/** Request headers passed on to the Preview. Cookies never are. */
export const FORWARDED_HEADERS = ['accept', 'accept-encoding', 'accept-language', 'if-none-match', 'if-modified-since', 'range'];
