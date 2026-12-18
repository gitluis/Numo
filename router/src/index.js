// @ts-check
// Staging router: dev.numodash.com/pr-N/... shows pull request N's Preview.
// It looks up the PR's branch and latest commit on GitHub, then fetches that
// branch's Preview of the app Worker with an Access service token, adding the
// commit to each page for its footer. See wrangler.jsonc for secrets.
import { FORWARDED_HEADERS, commitMeta, folderLocation, isAccessSignIn, previewHost, previewUrl, routeOf, sameRepo, shortCommit } from './routing.js';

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

/** How long a PR's branch and latest commit are remembered, in seconds. */
const PULL_CACHE_SECONDS = 60;

/** Workers' HTML rewriter; the DOM types don't know it. */
const HTMLRewriter = /** @type {new () => { on(selector: string, handler: { element(el: { append(html: string, options: { html: boolean }): void }): void }): { transform(response: Response): Response } }} */ (
  /** @type {any} */ (globalThis).HTMLRewriter
);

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
 * Open pull request `pr` in this repo: its branch and the short commit at its
 * head. Null when it's closed, unknown or from a fork.
 * @param {number} pr
 * @param {Env} env
 * @param {Context} ctx
 * @returns {Promise<{ branch: string, commit: string | null } | null>}
 */
async function pullOf(pr, env, ctx) {
  const key = new Request(`https://staging-router.cache/pulls/${pr}`);
  const hit = await cache.match(key);
  if (hit) return /** @type {{ branch: string, commit: string | null } | null} */ (await hit.json());

  /** @type {Record<string, string>} */
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'staging-router',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (env.GITHUB_TOKEN) headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  const res = await fetch(`https://api.github.com/repos/${env.REPO}/pulls/${pr}`, { headers });
  if (res.status !== 200 && res.status !== 404) throw new Error(`GitHub answered ${res.status}`);

  /** @type {{ branch: string, commit: string | null } | null} */
  let found = null;
  if (res.status === 200) {
    /** @type {{ state: string, head: { ref: string, sha: string, repo: { full_name: string } | null } }} */
    const pull = await res.json();
    // Only open PRs from this repo's own branches have a Preview.
    if (pull.state === 'open' && sameRepo(pull.head.repo?.full_name, env.REPO)) {
      found = { branch: pull.head.ref, commit: shortCommit(pull.head.sha) };
    }
  }
  ctx.waitUntil(cache.put(key, Response.json(found, { headers: { 'Cache-Control': `max-age=${PULL_CACHE_SECONDS}` } })));
  return found;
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

    let pull;
    try {
      pull = await pullOf(route.pr, env, ctx);
    } catch (error) {
      return text(502, `Couldn't look up pull request ${route.pr} on GitHub: ${error instanceof Error ? error.message : 'unknown error'}.`);
    }
    if (!pull) return text(404, `Pull request ${route.pr} isn't open in this repo.`);
    const { branch, commit } = pull;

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

    const upstream = await fetch(previewUrl(host, route.rest, url.search), {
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
    // Pages get the PR's latest commit for the footer. They aren't kept by the
    // browser, so a new commit always shows.
    const meta = commitMeta(commit);
    const isPage = upstream.status === 200 && (out.get('content-type') ?? '').startsWith('text/html');
    if (meta === null || !isPage) {
      return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: out });
    }
    out.delete('etag');
    out.delete('last-modified');
    out.set('cache-control', 'no-store');
    return new HTMLRewriter()
      .on('head', { element(el) { el.append(meta, { html: true }); } })
      .transform(new Response(upstream.body, { status: 200, statusText: upstream.statusText, headers: out }));
  },
};
