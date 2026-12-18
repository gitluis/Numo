// @ts-check
// The staging router's start page, bar and answers, on invented pull requests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { changesAppFiles, closesOf, pullFrom, summaryOf } from '../../router/src/pulls.js';
import { barHtml, formatClock, formatWhen, injectPage, startPage } from '../../router/src/pages.js';
import { createHandler } from '../../router/src/handler.js';
import { routeOf } from '../../router/src/routing.js';
import { commentText, matchesQuery } from '../../router/public/bar.js';
import { isLiveView } from '../../app/js/environment.js';
import { footerText } from '../../app/js/footer.js';
import { figureHtml } from '../../app/js/figures.js';

/** @typedef {import('../../router/src/pulls.js').Pull} Pull */
/** @typedef {import('../../router/src/pulls.js').PullList} PullList */

/**
 * @param {Partial<Pull>} [over]
 * @returns {Pull}
 */
function pull(over = {}) {
  return {
    number: 21, title: 'Build the Accounts page', draft: false, updatedAt: '2026-12-06T15:12:00Z',
    branch: '4-feat-accounts-page', commit: 'a41f7d2', summary: 'Add accounts.', closes: [4],
    appFiles: true, behind: 0, message: 'Add the drawer', committedAt: '2026-12-06T15:10:00Z', ...over,
  };
}

/**
 * @param {Pull[]} pulls
 * @param {Partial<PullList>} [over]
 * @returns {PullList}
 */
function list(pulls, over = {}) {
  return { pulls, master: '3fa92b6', fetchedAt: '2026-12-18T13:41:00Z', stale: false, ...over };
}

test('routeOf adds Live, the bar files and the start page styles', () => {
  assert.deepEqual(routeOf('/pr-21/live'), { kind: 'redirect', location: '/pr-21/live/' });
  assert.deepEqual(routeOf('/pr-21/live/'), { kind: 'live', pr: 21, rest: '/' });
  assert.deepEqual(routeOf('/pr-21/live/css/base.css'), { kind: 'live', pr: 21, rest: '/css/base.css' });
  assert.deepEqual(routeOf('/pr-21/lively/'), { kind: 'proxy', pr: 21, rest: '/lively/' });
  assert.deepEqual(routeOf('/_staging/bar.js'), { kind: 'asset', file: 'bar.js' });
  assert.deepEqual(routeOf('/_staging/bar.css'), { kind: 'asset', file: 'bar.css' });
  assert.deepEqual(routeOf('/_staging/other.js'), { kind: 'none' });
  assert.deepEqual(routeOf('/_staging/app/css/tokens.css'), { kind: 'app-asset', rest: '/css/tokens.css' });
  assert.deepEqual(routeOf('/_staging/app/fonts/inter.woff2'), { kind: 'app-asset', rest: '/fonts/inter.woff2' });
  for (const path of ['/_staging/app/js/main.js', '/_staging/app/index.html', '/_staging/app/css/../index.html', '/_staging/app/css/a/b.css']) {
    assert.deepEqual(routeOf(path), { kind: 'none' }, path);
  }
});

test('summaryOf takes the first paragraph under Summary, as plain text', () => {
  const body = '> **Needs update**\n\n## Summary\n\nA start page for **staging**, see [the sketch](https://x.test).\n- `code` here\n\n**Suggested version:** v0.2.0\n\n## Issues\n- Closes #13';
  assert.equal(summaryOf(body), 'A start page for staging, see the sketch. code here');
  assert.equal(summaryOf('No headings at all'), '');
  assert.equal(summaryOf(null), '');
  assert.ok(summaryOf(`## Summary\n\n${'word '.repeat(200)}`).endsWith('…'));
});

test('closesOf finds each issue a PR closes, once', () => {
  assert.deepEqual(closesOf('- Closes [#13](https://github.com/x/y/issues/13)\nCloses #4\nfixes #4\n- Blocked by #7'), [13, 4]);
  assert.deepEqual(closesOf('Related to #7'), []);
});

test('changesAppFiles looks for anything under app/', () => {
  assert.equal(changesAppFiles([{ filename: 'CHANGELOG.md' }, { filename: 'router/src/index.js' }]), false);
  assert.equal(changesAppFiles([{ filename: 'app/js/main.js' }]), true);
  assert.equal(changesAppFiles([{ filename: 'docs/x.md', previous_filename: 'app/x.md' }]), true);
  assert.equal(changesAppFiles(undefined), true, 'unknown counts as yes');
});

test('pullFrom shapes a GitHub pull and its comparison with master', () => {
  const shaped = pullFrom(
    { number: 14, title: 'Add a staging bar', draft: true, updated_at: '2026-12-18T20:00:00Z', body: '## Summary\n\nA bar.\n\n- Closes #13', head: { ref: '13-feat-staging-bar', sha: 'f7493c96f9af384a2520ddd0884b3e2b3f549d84' } },
    { behind_by: 2, files: [{ filename: 'router/src/index.js' }], commits: [{ sha: 'x', commit: { message: 'First\n\nbody', committer: { date: '2026-12-18T19:00:00Z' } } }] },
  );
  assert.deepEqual(shaped, {
    number: 14, title: 'Add a staging bar', draft: true, updatedAt: '2026-12-18T20:00:00Z', branch: '13-feat-staging-bar',
    commit: 'f7493c9', summary: 'A bar.', closes: [13], appFiles: false, behind: 2, message: 'First', committedAt: '2026-12-18T19:00:00Z',
  });
});

test('times are shown in Puerto Rico time', () => {
  assert.equal(formatWhen('2026-12-06T15:12:00Z'), 'Dec 6 at 11:12 AM');
  assert.equal(formatClock('2026-12-18T13:41:00Z'), '9:41 AM');
  assert.equal(formatWhen('not a date'), '');
});

test('the bar escapes titles and holds its data as JSON that cannot close its tag', () => {
  const html = barHtml({ repo: 'gitluis/Numo', list: list([pull({ title: '<img src=x onerror=alert(1)></script>' })]), view: 'commit', pr: 21 });
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  const json = /<script type="application\/json" id="stg-data">(.*)<\/script>$/.exec(html)?.[1] ?? '';
  assert.ok(!json.includes('<'));
  assert.deepEqual(JSON.parse(json), { repo: 'gitluis/Numo', view: 'commit', pr: 21, commit: 'a41f7d2' });
});

test('the bar shows what each view needs', () => {
  const pulls = [pull(), pull({ number: 24, title: 'Docs only', appFiles: false, commit: 'c6390de' })];
  const home = barHtml({ repo: 'gitluis/Numo', list: list(pulls), view: 'home' });
  assert.ok(home.includes('Type a PR number or a word from its title'));
  assert.ok(!home.includes('stg-commit-button') && !home.includes('stg-edit-button'));

  const commit = barHtml({ repo: 'gitluis/Numo', list: list([pull({ behind: 3 })]), view: 'commit', pr: 21 });
  assert.ok(commit.includes('Behind · 3') && commit.includes('stg-edit-button') && !commit.includes('disabled'));
  assert.ok(commit.includes('href="/pr-21/live/"'));

  const conflicts = barHtml({ repo: 'gitluis/Numo', list: list([pull({ behind: 3 })]), view: 'commit', pr: 21, conflicts: true });
  assert.ok(conflicts.includes('Conflicts') && !conflicts.includes('Behind'));

  const live = barHtml({ repo: 'gitluis/Numo', list: list([pull()]), view: 'live', pr: 21 });
  assert.ok(live.includes('Live is what’s on numodash.com. Pick the commit to edit.'));
  assert.ok(/stg-edit-button[^>]*disabled/.test(live));
  assert.ok(live.includes('stg-live-row is-current" href="/pr-21/"'), 'picking Live on Live goes back to the commit');
  assert.ok(live.includes('"commit":"3fa92b6"'), 'Live names master’s commit');

  const docs = barHtml({ repo: 'gitluis/Numo', list: list(pulls), view: 'commit', pr: 24 });
  assert.ok(docs.includes('PR #24 changes no app files, so it looks the same as Live.'));
  assert.ok(!docs.includes('stg-edit-button'));
});

test('the start page lists cards, and says when a PR is missing or GitHub is down', () => {
  const page = startPage({ repo: 'gitluis/Numo', list: list([pull(), pull({ number: 24, appFiles: false, draft: true })]) });
  assert.ok(page.includes('Choose a pull request to test'));
  assert.equal(page.match(/class="stg-card[ "]/g)?.length, 2);
  assert.ok(page.includes('Updated Dec 6 at 11:12 AM'));
  assert.ok(page.includes('href="https://github.com/gitluis/Numo/issues/4"'));
  assert.ok(page.includes('Changes no app files.'));
  assert.ok(page.includes('<meta name="robots" content="noindex, nofollow">'));
  assert.ok(page.includes('<p class="app-footer-line">Staging</p>'));
  assert.ok(page.includes("connect-src 'none'"));

  assert.ok(startPage({ repo: 'r/r', list: list([pull()]), missing: 18 }).includes('PR #18 is closed or doesn’t exist. These are the open ones.'));
  assert.ok(startPage({ repo: 'r/r', list: list([pull()], { stale: true }) }).includes('Couldn’t get the list from GitHub. This is the list from 9:41 AM.'));
  const down = startPage({ repo: 'r/r', list: null });
  assert.ok(down.includes('Couldn’t get the list from GitHub.') && down.includes('Try again'));
  assert.ok(startPage({ repo: 'r/r', list: list([]) }).includes('No open pull requests.'));
});

test('injectPage adds to the head and the start of the body', () => {
  assert.equal(injectPage('<html><head><title>x</title></head><body class="a"><p>y</p></body></html>', { head: '<meta a>', body: '<div b></div>' }),
    '<html><head><title>x</title><meta a>\n</head><body class="a">\n<div b></div><p>y</p></body></html>');
  assert.equal(injectPage('plain', { head: 'x', body: 'y' }), 'plain');
});

test('matchesQuery finds numbers from their first digit and words in any order', () => {
  const pulls = [{ number: 21, title: 'Build the Accounts page' }, { number: 23, title: 'Add budgets' }, { number: 24, title: 'Tidy docs' }, { number: 9, title: 'Shell' }];
  const find = (/** @type {string} */ q) => pulls.filter((p) => matchesQuery(p, q)).map((p) => p.number);
  assert.deepEqual(find('2'), [21, 23, 24]);
  assert.deepEqual(find('#23'), [23]);
  assert.deepEqual(find('page accounts'), [21]);
  assert.deepEqual(find('BUDGETS'), [23]);
  assert.deepEqual(find(''), [21, 23, 24, 9]);
  assert.deepEqual(find('nothing like it'), []);
});

test('commentText names the PR, the commit and the page, then each change with its scope', () => {
  const text = commentText({
    pr: 21,
    commit: 'a41f7d2',
    page: 'Accounts',
    changes: [
      { subject: 'Button "Add account"', name: 'Button · Add account', what: 'Words: "Add account" → "New account"', scope: 'one' },
      { subject: 'Label "Cash in bank"', name: 'Label · Cash in bank', what: 'Weight: Medium → Bold', scope: 'all' },
    ],
  });
  assert.equal(text, [
    'Staging edits · PR #21 at a41f7d2 · Accounts',
    '1. Button "Add account": words "Add account" → "New account" (this one only)',
    '2. Label "Cash in bank": weight Medium → Bold (all like this)',
  ].join('\n'));
});

test('the app knows the Live view and says so in the footer', () => {
  assert.equal(isLiveView('/pr-21/live/'), true);
  assert.equal(isLiveView('/pr-21/live'), true);
  assert.equal(isLiveView('/pr-21/'), false);
  assert.equal(isLiveView('/live/'), false);
  assert.equal(footerText({ name: 'Numo', version: '0.1.0', environment: 'staging', pullRequest: 21, live: true, commit: '3fa92b6' }), 'Staging · Live · 3fa92b6');
  assert.equal(footerText({ name: 'Numo', version: '0.1.0', environment: 'staging', pullRequest: 21, commit: 'a41f7d2' }), 'Staging · PR #21 · a41f7d2');
});

test('figureHtml marks a figure and escapes it', () => {
  assert.equal(figureHtml('$1,240.00'), '<span data-figure>$1,240.00</span>');
  assert.equal(figureHtml('<b>'), '<span data-figure>&lt;b&gt;</span>');
});

test('nothing of staging is part of the app', async () => {
  const root = fileURLToPath(new URL('../../app/', import.meta.url));
  /** @param {string} dir @returns {Promise<string[]>} */
  async function files(dir) {
    const out = [];
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) out.push(...(await files(path)));
      else if (/\.(js|css|html)$/.test(entry.name)) out.push(path);
    }
    return out;
  }
  for (const file of await files(root)) {
    const text = await readFile(file, 'utf8');
    assert.ok(!/stg-|_staging/.test(text), `${file} mentions the staging bar`);
  }
});

/**
 * A handler over invented sources, recording what it was asked for.
 * @param {{ down?: boolean }} [opts]
 */
function handlerFor({ down = false } = {}) {
  /** @type {string[]} */
  const asked = [];
  const page = (/** @type {string} */ body) => new Response(body, { headers: { 'Content-Type': 'text/html; charset=utf-8', ETag: '"1"' } });
  const handle = createHandler({
    repo: 'gitluis/Numo',
    async pullList() {
      asked.push('list');
      if (down) throw new Error('down');
      return list([pull()]);
    },
    pull: async (pr) => (pr === 21 ? { branch: '4-feat-accounts-page', commit: 'a41f7d2', conflicts: false } : null),
    preview: async (branch, pr, rest) => {
      asked.push(`preview ${branch} ${rest}`);
      return rest === '/' ? page('<html><head></head><body><div id="app"></div></body></html>') : new Response('body{}', { headers: { 'Content-Type': 'text/css' } });
    },
    live: async (pr, rest) => {
      asked.push(`live ${rest}`);
      return page('<html><head></head><body></body></html>');
    },
    asset: async (file) => new Response(`/* ${file} */`, { headers: { 'Content-Type': 'text/css' } }),
    appAsset: async (rest) => new Response(`/* ${rest} */`, { headers: { 'Content-Type': 'text/css' } }),
  });
  return { handle, asked };
}

test('the handler puts the bar and the commit on preview pages only', async () => {
  const { handle, asked } = handlerFor();
  const res = await handle(new Request('https://dev.numodash.com/pr-21/'));
  const html = await res.text();
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.equal(res.headers.get('etag'), null);
  assert.ok(html.includes('<meta name="app-commit" content="a41f7d2">'));
  assert.ok(html.includes('id="stg-top"') && html.includes('/_staging/bar.js'));
  assert.deepEqual(asked, ['preview 4-feat-accounts-page /', 'list']);

  asked.length = 0;
  const css = await handle(new Request('https://dev.numodash.com/pr-21/css/base.css'));
  assert.equal(await css.text(), 'body{}');
  assert.equal(css.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.deepEqual(asked, ['preview 4-feat-accounts-page /css/base.css'], 'no list for a file');
});

test('the handler serves Live with master’s commit, and the start page for a missing PR', async () => {
  const { handle } = handlerFor();
  const live = await (await handle(new Request('https://dev.numodash.com/pr-21/live/'))).text();
  assert.ok(live.includes('<meta name="app-commit" content="3fa92b6">'));
  assert.ok(live.includes('"view":"live"'));

  const missing = await handle(new Request('https://dev.numodash.com/pr-18/'));
  assert.equal(missing.status, 404);
  assert.ok((await missing.text()).includes('PR #18 is closed or doesn’t exist.'));

  const home = await handle(new Request('https://dev.numodash.com/'));
  assert.equal(home.status, 200);
  assert.equal(home.headers.get('x-frame-options'), 'DENY');

  const post = await handle(new Request('https://dev.numodash.com/', { method: 'POST' }));
  assert.equal(post.status, 405);
});

test('the handler still shows a page when GitHub is down', async () => {
  const { handle } = handlerFor({ down: true });
  const home = await (await handle(new Request('https://dev.numodash.com/'))).text();
  assert.ok(home.includes('Couldn’t get the list from GitHub.'));
  const preview = await (await handle(new Request('https://dev.numodash.com/pr-21/'))).text();
  assert.ok(preview.includes('id="stg-top"'), 'the bar still shows, with the PR it knows');
});
