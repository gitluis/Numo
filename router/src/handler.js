// @ts-check
// What the staging router answers, given where it gets things from. The Worker
// (index.js) plugs in GitHub, the Previews, Live and its own files; the local
// staging server (tools/serve-staging.js) plugs in sample PRs and app/ itself,
// so both answer the same way.
import { barHead, barHtml, injectPage, ROBOTS, startPage } from './pages.js';
import { commitMeta, routeOf } from './routing.js';

/** @typedef {import('./pulls.js').PullList} PullList */

/**
 * @typedef {{
 *   repo: string,
 *   pullList(): Promise<PullList>,
 *   pull(pr: number): Promise<{ branch: string, commit: string | null, conflicts: boolean } | null>,
 *   preview(branch: string, pr: number, rest: string, search: string, request: Request): Promise<Response>,
 *   live(pr: number, rest: string, search: string, request: Request): Promise<Response>,
 *   asset(file: string, request: Request): Promise<Response>,
 *   appAsset(rest: string, request: Request): Promise<Response>,
 * }} Sources
 *   `pullList` throws when GitHub can't be reached and there's no earlier copy.
 *   `pull` is null for a PR that is closed, unknown or from a fork.
 */

export const SECURITY_HEADERS = {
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
export function text(status, body, extra = {}) {
  return new Response(`${body}\n`, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': ROBOTS, ...SECURITY_HEADERS, ...extra },
  });
}

/**
 * The start page, framed like the app's own: no framing by other sites, no referrer.
 * @param {number} status
 * @param {string} html
 */
function page(status, html) {
  return new Response(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': ROBOTS,
      'Content-Security-Policy': "frame-ancestors 'none'",
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

/**
 * The open PRs, or null when GitHub can't be reached and there's no earlier copy.
 * @param {Sources} sources
 * @returns {Promise<PullList | null>}
 */
async function listOrNull(sources) {
  try {
    return await sources.pullList();
  } catch {
    return null;
  }
}

/**
 * A response passed on, marked not to be indexed.
 * @param {Response} upstream
 * @param {Headers} [headers]
 */
function passOn(upstream, headers = new Headers(upstream.headers)) {
  headers.set('X-Robots-Tag', ROBOTS);
  return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers });
}

/**
 * A page from a Preview or from Live, with the commit for its footer and the
 * staging bar on top. Anything else passes through as it came.
 * The PR list is only asked for when there is a page to put the bar on.
 * @param {Response} upstream
 * @param {() => Promise<{ commit: string | null, bar: string }>} build
 */
async function withBar(upstream, build) {
  const headers = new Headers(upstream.headers);
  const isPage = upstream.status === 200 && (headers.get('content-type') ?? '').startsWith('text/html');
  if (!isPage) return passOn(upstream, headers);
  const html = await upstream.text();
  const { commit, bar } = await build();
  const meta = commitMeta(commit) ?? '';
  // The page now differs from the file, and a new commit must always show.
  headers.delete('etag');
  headers.delete('last-modified');
  headers.delete('content-length');
  headers.delete('content-encoding');
  headers.set('cache-control', 'no-store');
  headers.set('X-Robots-Tag', ROBOTS);
  return new Response(injectPage(html, { head: `${meta}${barHead()}`, body: bar }), { status: 200, statusText: upstream.statusText, headers });
}

/**
 * @param {Sources} sources
 * @returns {(request: Request) => Promise<Response>}
 */
export function createHandler(sources) {
  /**
   * The start page, with a note when it stands in for a closed or unknown PR.
   * @param {URL} url
   * @param {number | null} missing
   */
  async function home(url, missing) {
    const list = await listOrNull(sources);
    const html = startPage({ repo: sources.repo, list, missing, retry: url.pathname });
    return page(missing === null ? 200 : 404, html);
  }

  return async function handle(request) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return text(405, 'Method not allowed.', { Allow: 'GET, HEAD' });

    const url = new URL(request.url);
    const route = routeOf(url.pathname);
    if (route.kind === 'home') return home(url, null);
    if (route.kind === 'none') return text(404, 'Not found.');
    if (route.kind === 'redirect') return new Response(null, { status: 301, headers: { Location: route.location, 'X-Robots-Tag': ROBOTS, ...SECURITY_HEADERS } });
    if (route.kind === 'asset') return passOn(await sources.asset(route.file, request));
    if (route.kind === 'app-asset') return passOn(await sources.appAsset(route.rest, request));

    let pull;
    try {
      pull = await sources.pull(route.pr);
    } catch (error) {
      return text(502, `Couldn't look up pull request ${route.pr} on GitHub: ${error instanceof Error ? error.message : 'unknown error'}.`);
    }
    if (!pull) return home(url, route.pr);

    const { pr } = route;
    const { commit, conflicts } = pull;
    if (route.kind === 'live') {
      const upstream = await sources.live(pr, route.rest, url.search, request);
      return withBar(upstream, async () => {
        const list = await listOrNull(sources);
        return { commit: list?.master ?? null, bar: barHtml({ repo: sources.repo, list, view: 'live', pr, commit, conflicts }) };
      });
    }
    const upstream = await sources.preview(pull.branch, pr, route.rest, url.search, request);
    return withBar(upstream, async () => {
      const list = await listOrNull(sources);
      return { commit, bar: barHtml({ repo: sources.repo, list, view: 'commit', pr, commit, conflicts }) };
    });
  };
}
