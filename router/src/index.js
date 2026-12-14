// @ts-check
// Staging router: dev.numodash.com/pr-N/... shows pull request N's Preview.
// It looks up the PR's branch on GitHub, then fetches that branch's Preview of
// the app Worker with an Access service token. See wrangler.jsonc for secrets.
import { FORWARDED_HEADERS, folderLocation, isAccessSignIn, previewHost, routeOf } from './routing.js';

/**
 * @typedef {{
 *   REPO: string,
 *   APP_WORKER: string,
 *   WORKERS_SUBDOMAIN: string,
 *   ACCESS_CLIENT_ID: string,
 *   ACCESS_CLIENT_SECRET: string,
 *   GITHUB_TOKEN?: string,
 * }} Env
 */

/** @typedef {{ waitUntil(promise: Promise<unknown>): void }} Context */

/** Workers' default cache; the DOM types don't know it. */
const cache = /** @type {{ default: Cache }} */ (/** @type {unknown} */ (caches)).default;

/** How long a PR's branch is remembered, in seconds. */
const BRANCH_CACHE_SECONDS = 300;

const SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
};

/**
 * @param {number} status
 * @param {string} body
 * @param {Record<string, string>} [extra]
 */
function text(status, body, extra = {}) {
  return new Response(`${body}\n`, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...SECURITY_HEADERS, ...extra },
  });
}

/**
 * The branch of open pull request `pr` in this repo, or null.
 * @param {number} pr
 * @param {Env} env
 * @param {Context} ctx
 * @returns {Promise<string | null>}
 */
async function branchOf(pr, env, ctx) {
  const key = new Request(`https://staging-router.cache/pulls/${pr}`);
  const hit = await cache.match(key);
  if (hit) {
    const branch = await hit.text();
    return branch || null;
  }

  /** @type {Record<string, string>} */
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'staging-router',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (env.GITHUB_TOKEN) headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  const res = await fetch(`https://api.github.com/repos/${env.REPO}/pulls/${pr}`, { headers });
  if (res.status !== 200 && res.status !== 404) throw new Error(`GitHub answered ${res.status}`);

  let branch = '';
  if (res.status === 200) {
    /** @type {{ state: string, head: { ref: string, repo: { full_name: string } | null } }} */
    const pull = await res.json();
    // Only open PRs from this repo's own branches have a Preview.
    if (pull.state === 'open' && pull.head.repo?.full_name === env.REPO) branch = pull.head.ref;
  }
  ctx.waitUntil(cache.put(key, new Response(branch, { headers: { 'Cache-Control': `max-age=${BRANCH_CACHE_SECONDS}` } })));
  return branch || null;
}

export default {
  /**
   * @param {Request} request
   * @param {Env} env
   * @param {Context} ctx
   */
  async fetch(request, env, ctx) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return text(405, 'Method not allowed.', { Allow: 'GET, HEAD' });

    const url = new URL(request.url);
    const route = routeOf(url.pathname);
    if (route.kind === 'home') return text(200, 'Staging. Open /pr-N/ to see pull request N.');
    if (route.kind === 'none') return text(404, 'Not found.');
    if (route.kind === 'redirect') return new Response(null, { status: 301, headers: { Location: route.location, ...SECURITY_HEADERS } });

    let branch;
    try {
      branch = await branchOf(route.pr, env, ctx);
    } catch (error) {
      return text(502, `Couldn't look up pull request ${route.pr} on GitHub: ${error instanceof Error ? error.message : 'unknown error'}.`);
    }
    if (!branch) return text(404, `Pull request ${route.pr} isn't open in this repo.`);

    const host = previewHost(branch, env.APP_WORKER, env.WORKERS_SUBDOMAIN);
    if (!host) return text(502, `Branch ${branch} can't have a Preview address: lowercase letters, digits and dashes only, and short enough for DNS.`);

    const headers = new Headers({
      'CF-Access-Client-Id': env.ACCESS_CLIENT_ID,
      'CF-Access-Client-Secret': env.ACCESS_CLIENT_SECRET,
    });
    for (const name of FORWARDED_HEADERS) {
      const value = request.headers.get(name);
      if (value !== null) headers.set(name, value);
    }

    const upstream = await fetch(new URL(`${route.rest}${url.search}`, `https://${host}`), {
      method: request.method,
      headers,
      redirect: 'manual',
    });

    const out = new Headers(upstream.headers);
    out.delete('set-cookie');
    const location = out.get('location');
    if (location !== null) {
      if (isAccessSignIn(location)) return text(502, "Staging couldn't get past Access to the Preview. Check the router's service token.");
      out.set('location', folderLocation(location, host, route.pr));
    }
    return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: out });
  },
};
