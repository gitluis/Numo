// @ts-check
// Staging router on dev.numodash.com: the start page at /, pull request N's
// Preview at /pr-N/, and Live (the version numodash.com runs) at /pr-N/live/,
// each page with the staging bar on top. It asks GitHub for the open PRs, and
// reaches each Preview with an Access service token and Live through a direct
// link to the app Worker. See wrangler.jsonc for bindings and secrets.
import { createHandler, text } from './handler.js';
import { pullFrom } from './pulls.js';
import { FORWARDED_HEADERS, folderLocation, isAccessSignIn, previewHost, previewUrl, sameRepo, shortCommit } from './routing.js';

/** @typedef {import('./pulls.js').PullList} PullList */

/**
 * @typedef {{ fetch(request: Request): Promise<Response> }} Fetcher
 * @typedef {{
 *   REPO: string,
 *   APP_WORKER: string,
 *   WORKERS_SUBDOMAIN: string,
 *   ACCESS_CLIENT_ID: string,
 *   ACCESS_CLIENT_SECRET: string,
 *   GITHUB_TOKEN?: string,
 *   ASSETS: Fetcher,
 *   LIVE: Fetcher,
 * }} Env
 */

/** @typedef {{ waitUntil(promise: Promise<unknown>): void }} Context */

/** Workers' default cache; the DOM types don't know it. */
const cache = /** @type {{ default: Cache }} */ (/** @type {unknown} */ (caches)).default;

/** How long GitHub's answers are remembered, in seconds. */
const CACHE_SECONDS = 60;

/** How long the last good PR list is kept for when GitHub can't be reached, in seconds. */
const LAST_LIST_SECONDS = 24 * 60 * 60;

/** Live's address as the app Worker sees it; the request never leaves Cloudflare. */
const LIVE_ORIGIN = 'https://numodash.com';

/**
 * @param {string} name
 * @returns {Request}
 */
function cacheKey(name) {
  return new Request(`https://staging-router.cache/${name}`);
}

/**
 * @param {Context} ctx
 * @param {string} name
 * @param {unknown} value
 * @param {number} seconds
 */
function remember(ctx, name, value, seconds) {
  ctx.waitUntil(cache.put(cacheKey(name), Response.json(value, { headers: { 'Cache-Control': `max-age=${seconds}` } })));
}

/**
 * @param {string} name
 * @returns {Promise<unknown>}
 */
async function recall(name) {
  const hit = await cache.match(cacheKey(name));
  return hit ? hit.json() : undefined;
}

/**
 * Asks GitHub's API. Null for 404; throws for anything else but 200.
 * @param {Env} env
 * @param {string} path
 * @returns {Promise<any>}
 */
async function github(env, path) {
  /** @type {Record<string, string>} */
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'staging-router',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (env.GITHUB_TOKEN) headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  const res = await fetch(`https://api.github.com${path}`, { headers });
  if (res.status === 404) return null;
  if (res.status !== 200) throw new Error(`GitHub answered ${res.status}`);
  return res.json();
}

/**
 * The open PRs from this repo's own branches, each compared with master, and
 * master's latest commit.
 * @param {Env} env
 * @returns {Promise<PullList>}
 */
async function fetchPullList(env) {
  const repo = env.REPO;
  /** @type {any[]} */
  const open = (await github(env, `/repos/${repo}/pulls?state=open&per_page=100`)) ?? [];
  const own = open.filter((pull) => sameRepo(pull.head?.repo?.full_name, repo));
  const [branch, ...compares] = await Promise.all([
    github(env, `/repos/${repo}/branches/master`),
    ...own.map((pull) => github(env, `/repos/${repo}/compare/master...${pull.head.sha}`)),
  ]);
  const pulls = own.map((pull, i) => pullFrom(pull, compares[i])).sort((a, b) => a.number - b.number);
  return { pulls, master: shortCommit(branch?.commit?.sha), fetchedAt: new Date().toISOString(), stale: false };
}

/**
 * The open PRs, remembered for a minute. When GitHub can't be reached, the
 * last good list from the past day, marked stale; with none, it throws.
 * @param {Env} env
 * @param {Context} ctx
 * @returns {Promise<PullList>}
 */
async function pullList(env, ctx) {
  const fresh = /** @type {PullList | undefined} */ (await recall('pull-list'));
  if (fresh) return fresh;
  try {
    const list = await fetchPullList(env);
    remember(ctx, 'pull-list', list, CACHE_SECONDS);
    remember(ctx, 'pull-list-last', list, LAST_LIST_SECONDS);
    return list;
  } catch (error) {
    const last = /** @type {PullList | undefined} */ (await recall('pull-list-last'));
    if (last) return { ...last, stale: true };
    throw error;
  }
}

/**
 * Open pull request `pr` in this repo: its branch, the short commit at its
 * head, and whether it conflicts with master. Null when it's closed, unknown
 * or from a fork.
 * @param {number} pr
 * @param {Env} env
 * @param {Context} ctx
 * @returns {Promise<{ branch: string, commit: string | null, conflicts: boolean } | null>}
 */
async function pullOf(pr, env, ctx) {
  const name = `pulls/${pr}`;
  const hit = await recall(name);
  if (hit !== undefined) return /** @type {{ branch: string, commit: string | null, conflicts: boolean } | null} */ (hit);
  const pull = await github(env, `/repos/${env.REPO}/pulls/${pr}`);
  /** @type {{ branch: string, commit: string | null, conflicts: boolean } | null} */
  let found = null;
  // Only open PRs from this repo's own branches have a Preview.
  if (pull && pull.state === 'open' && sameRepo(pull.head?.repo?.full_name, env.REPO)) {
    found = { branch: pull.head.ref, commit: shortCommit(pull.head.sha), conflicts: pull.mergeable_state === 'dirty' };
  }
  remember(ctx, name, found, CACHE_SECONDS);
  return found;
}

/**
 * The request headers passed on: a few of the browser's, never its cookies.
 * @param {Request} request
 * @returns {Headers}
 */
function forwarded(request) {
  const headers = new Headers();
  for (const name of FORWARDED_HEADERS) {
    const value = request.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  return headers;
}

/**
 * Keeps a response's redirects inside its folder and drops its cookies.
 * @param {Response} upstream
 * @param {string} host
 * @param {string} folder
 */
function settle(upstream, host, folder) {
  const out = new Headers(upstream.headers);
  out.delete('set-cookie');
  const location = out.get('location');
  if (location !== null) {
    if (isAccessSignIn(location)) return text(502, "Staging couldn't get past Access. Check the router's service token.");
    out.set('location', folderLocation(location, host, folder));
  }
  return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: out });
}

export default {
  /**
   * @param {Request} request
   * @param {Env} env
   * @param {Context} ctx
   */
  async fetch(request, env, ctx) {
    const handle = createHandler({
      repo: env.REPO,
      pullList: () => pullList(env, ctx),
      pull: (pr) => pullOf(pr, env, ctx),
      async preview(branch, pr, rest, search) {
        const host = previewHost(branch, env.APP_WORKER, env.WORKERS_SUBDOMAIN);
        if (!host) return text(502, `Branch ${branch} can't have a Preview address: lowercase letters, digits and dashes only, and short enough for DNS.`);
        const headers = forwarded(request);
        headers.set('CF-Access-Client-Id', env.ACCESS_CLIENT_ID);
        headers.set('CF-Access-Client-Secret', env.ACCESS_CLIENT_SECRET);
        const upstream = await fetch(previewUrl(host, rest, search), { method: request.method, headers, redirect: 'manual' });
        return settle(upstream, host, `/pr-${pr}`);
      },
      async live(pr, rest, search) {
        const url = previewUrl(new URL(LIVE_ORIGIN).host, rest, search);
        const upstream = await env.LIVE.fetch(new Request(url, { method: request.method, headers: forwarded(request), redirect: 'manual' }));
        return settle(upstream, url.host, `/pr-${pr}/live`);
      },
      async asset(file) {
        return env.ASSETS.fetch(new Request(new URL(`/${file}`, request.url), { method: request.method, headers: forwarded(request) }));
      },
      async appAsset(rest) {
        const url = previewUrl(new URL(LIVE_ORIGIN).host, rest, '');
        return env.LIVE.fetch(new Request(url, { method: request.method, headers: forwarded(request) }));
      },
    });
    return handle(request);
  },
};
