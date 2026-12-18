// @ts-check
// What the staging router writes around the app: the start page at / and the
// staging bar above every preview. Pure string building, so Node can test it.
// Every value from GitHub is escaped: a PR title is untrusted text.

/** @typedef {import('./pulls.js').Pull} Pull */
/** @typedef {import('./pulls.js').PullList} PullList */

/** Staging pages, the start page included, never show in search engines. */
export const ROBOTS = 'noindex, nofollow';

/** Where the bar's own files are served from. */
export const ASSET_PREFIX = '/_staging/';

/** The app's own styles and fonts for the start page, from Live. */
export const APP_ASSET_PREFIX = '/_staging/app/';

/**
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const WHEN = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Puerto_Rico', month: 'short', day: 'numeric' });
const CLOCK = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Puerto_Rico', hour: 'numeric', minute: '2-digit' });

/**
 * A moment in Puerto Rico time, "Dec 6 at 11:12 AM". Empty when unreadable.
 * @param {string} iso
 * @returns {string}
 */
export function formatWhen(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${WHEN.format(date)} at ${CLOCK.format(date)}`;
}

/**
 * A time of day in Puerto Rico time, "9:41 AM". Empty when unreadable.
 * @param {string} iso
 * @returns {string}
 */
export function formatClock(iso) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : CLOCK.format(date);
}

const ICON = {
  home: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-6h4v6"/></svg>',
  chevron: '<svg class="stg-chevron" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6"/></svg>',
  pencil: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg>',
};

/**
 * @param {Pull} pull
 * @returns {string}
 */
function statusPill(pull) {
  return pull.draft ? '<span class="stg-pill stg-pill-draft">Draft</span>' : '<span class="stg-pill stg-pill-ready">Ready</span>';
}

/**
 * @param {string} repo
 * @param {number} number
 * @param {'pull' | 'issues'} kind
 */
function githubUrl(repo, number, kind) {
  return `https://github.com/${repo}/${kind}/${number}`;
}

/**
 * The PR picker: its button and its popover of open PRs.
 * @param {Pull[]} pulls
 * @param {Pull | null} current
 * @param {number | null} currentNumber
 * @returns {string}
 */
function prPicker(pulls, current, currentNumber) {
  const label = currentNumber === null
    ? '<span class="stg-placeholder">Type a PR number or a word from its title</span>'
    : `<span class="stg-pr-number">#${currentNumber}</span>${current ? `<span class="stg-pr-title">${escapeHtml(current.title)}</span>` : ''}`;
  const rows = pulls.map((pull) => `
        <li><a class="stg-row${pull.number === currentNumber ? ' is-current' : ''}${pull.appFiles ? '' : ' is-no-app'}" href="/pr-${pull.number}/" data-number="${pull.number}" data-title="${escapeHtml(pull.title)}"${pull.number === currentNumber ? ' aria-current="page"' : ''}>
          <span class="stg-row-number">#${pull.number}</span><span class="stg-row-title">${escapeHtml(pull.title)}</span>${statusPill(pull)}
        </a></li>`).join('');
  return `
    <div class="stg-picker">
      <button class="stg-control stg-pr-button" type="button" aria-haspopup="true" aria-expanded="false" aria-controls="stg-pr-pop" aria-label="${currentNumber === null ? 'Choose a pull request' : `Pull request #${currentNumber}. Choose another`}">${label}${ICON.chevron}</button>
      <div class="stg-pop stg-pr-pop" id="stg-pr-pop" hidden>
        <input class="stg-search" type="search" placeholder="Type a PR number or a word from its title" aria-label="Find a pull request" autocomplete="off" spellcheck="false">
        <ul class="stg-rows">${rows}
        </ul>
        <p class="stg-pop-empty"${pulls.length === 0 ? '' : ' hidden'}>${pulls.length === 0 ? 'No open pull requests.' : 'No open pull request matches.'}</p>
      </div>
    </div>`;
}

/**
 * The commit picker: the PR's latest commit, and master as Live.
 * @param {{ number: number, commit: string | null, message: string, committedAt: string, behind: number, conflicts: boolean }} at
 * @param {string | null} master
 * @param {'commit' | 'live'} view
 * @returns {string}
 */
function commitPicker(at, master, view) {
  const button = view === 'live'
    ? '<span class="stg-live-dot" aria-hidden="true"></span><span>Live</span>'
    : `<span class="stg-mono">${escapeHtml(at.commit ?? 'Latest')}</span>`;
  const flags = [
    at.conflicts ? '<span class="stg-pill stg-pill-conflicts">Conflicts</span>' : '',
    !at.conflicts && at.behind > 0 ? `<span class="stg-pill stg-pill-behind">Behind · ${at.behind}</span>` : '',
  ].join('');
  return `
    <div class="stg-picker">
      <button class="stg-control stg-commit-button" type="button" aria-haspopup="true" aria-expanded="false" aria-controls="stg-commit-pop" aria-label="${view === 'live' ? 'Showing Live' : `Showing commit ${escapeHtml(at.commit ?? '')}`}. Choose another">${button}${ICON.chevron}</button>
      <div class="stg-pop stg-commit-pop" id="stg-commit-pop" hidden>
        <p class="stg-pop-head">Latest commit + Live (master)</p>
        <ul class="stg-rows">
          <li><a class="stg-row stg-commit-row${view === 'commit' ? ' is-current' : ''}" href="/pr-${at.number}/"${view === 'commit' ? ' aria-current="page"' : ''}>
            <span class="stg-mono">${escapeHtml(at.commit ?? '')}</span>
            <span class="stg-commit-text"><span class="stg-row-title">${escapeHtml(at.message || 'Latest commit')}</span><span class="stg-row-date">${escapeHtml(formatWhen(at.committedAt))}</span></span>${flags}
          </a></li>
          <li class="stg-divider" role="separator"></li>
          <li><a class="stg-row stg-live-row${view === 'live' ? ' is-current' : ''}" href="${view === 'live' ? `/pr-${at.number}/` : `/pr-${at.number}/live/`}"${view === 'live' ? ' aria-current="page"' : ''}>
            <span class="stg-mono">${escapeHtml(master ?? '')}</span>
            <span class="stg-commit-text"><span class="stg-row-title">master</span></span><span class="stg-pill stg-pill-live">Live</span>
          </a></li>
        </ul>
      </div>
    </div>`;
}

/**
 * The staging bar. On the start page it holds Home and the PR picker; above a
 * preview it adds the commit picker and Edit, and a callout for a PR that
 * changes no app files. Its data for the script rides along as JSON.
 * @param {{
 *   repo: string,
 *   list: PullList | null,
 *   view: 'home' | 'commit' | 'live',
 *   pr?: number,
 *   commit?: string | null,
 *   conflicts?: boolean,
 * }} input
 * @returns {string}
 */
export function barHtml({ repo, list, view, pr, commit = null, conflicts = false }) {
  const pulls = list?.pulls ?? [];
  const number = view === 'home' || pr === undefined ? null : pr;
  const current = pulls.find((pull) => pull.number === number) ?? null;
  const noAppFiles = view !== 'home' && current !== null && !current.appFiles;
  const parts = [
    `<a class="stg-control stg-icon stg-home" href="/" aria-label="All pull requests" title="All pull requests">${ICON.home}</a>`,
    prPicker(pulls, current, number),
  ];
  if (number !== null && view !== 'home') {
    parts.push(commitPicker({
      number,
      commit: current?.commit ?? commit,
      message: current?.message ?? '',
      committedAt: current?.committedAt ?? '',
      behind: current?.behind ?? 0,
      conflicts,
    }, list?.master ?? null, view));
    if (!noAppFiles) {
      const live = view === 'live';
      parts.push(`<button class="stg-control stg-edit-button" type="button" aria-pressed="false"${live ? ' disabled aria-disabled="true" title="Live is what’s on numodash.com. Pick the commit to edit."' : ''}>${ICON.pencil}<span class="stg-edit-label">Edit</span></button>`);
    }
  }
  const data = {
    repo,
    view,
    pr: number,
    commit: view === 'live' ? list?.master ?? null : current?.commit ?? commit,
  };
  const callout = noAppFiles
    ? `<div class="stg-callout" role="note">PR #${number} changes no app files, so it looks the same as Live. <a href="${githubUrl(repo, /** @type {number} */ (number), 'pull')}/files" rel="noreferrer">See its files on GitHub</a></div>`
    : '';
  // JSON in a script tag never runs; < is escaped so no text can close the tag.
  const json = JSON.stringify(data).replaceAll('<', '\\u003c');
  return `<div class="stg-top" id="stg-top"><div class="stg-bar" role="region" aria-label="Staging">${parts.join('')}
  </div></div>${callout}<script type="application/json" id="stg-data">${json}</script>`;
}

/** What goes in a preview page's head for the bar: its stylesheet and script. */
export function barHead() {
  return `<meta name="robots" content="${ROBOTS}"><link rel="stylesheet" href="${ASSET_PREFIX}bar.css"><script type="module" src="${ASSET_PREFIX}bar.js"></script>`;
}

/**
 * Adds to a page: `head` at the end of its head, `body` at the start of its body.
 * A page with neither tag comes back unchanged.
 * @param {string} html
 * @param {{ head?: string, body?: string }} parts
 * @returns {string}
 */
export function injectPage(html, { head = '', body = '' }) {
  let out = html;
  if (head !== '') {
    const at = out.search(/<\/head\s*>/i);
    if (at !== -1) out = `${out.slice(0, at)}${head}\n${out.slice(at)}`;
  }
  if (body !== '') {
    const match = /<body\b[^>]*>/i.exec(out);
    if (match) {
      const at = match.index + match[0].length;
      out = `${out.slice(0, at)}\n${body}${out.slice(at)}`;
    }
  }
  return out;
}

/**
 * One card on the start page.
 * @param {string} repo
 * @param {Pull} pull
 * @returns {string}
 */
function card(repo, pull) {
  const closes = pull.closes.length === 0
    ? ''
    : `<p class="stg-card-closes">Closes: ${pull.closes.map((n) => `<a href="${githubUrl(repo, n, 'issues')}" rel="noreferrer">#${n}</a>`).join(', ')}</p>`;
  return `
      <article class="stg-card${pull.appFiles ? '' : ' is-no-app'}">
        <div class="stg-card-top">
          <a class="stg-card-number" href="${githubUrl(repo, pull.number, 'pull')}" rel="noreferrer">#${pull.number}</a>${statusPill(pull)}
          <span class="stg-card-updated">Updated ${escapeHtml(formatWhen(pull.updatedAt))}</span>
        </div>
        <h2 class="stg-card-title"><a class="stg-card-link" href="/pr-${pull.number}/">${escapeHtml(pull.title)}</a></h2>
        ${pull.summary ? `<p class="stg-card-summary">${escapeHtml(pull.summary)}</p>` : ''}
        ${pull.appFiles ? '' : '<p class="stg-card-note">Changes no app files.</p>'}
        ${closes}
      </article>`;
}

/**
 * The start page at dev.numodash.com: the staging bar, then a card per open PR.
 * @param {{
 *   repo: string,
 *   list: PullList | null,
 *   missing?: number | null,
 *   retry?: string,
 * }} input
 *   `list` is null when GitHub couldn't be reached and there's no earlier copy.
 *   `missing` is a /pr-N that is closed or unknown.
 * @returns {string}
 */
export function startPage({ repo, list, missing = null, retry = '/' }) {
  const notes = [];
  if (missing !== null) {
    notes.push(`<div class="stg-note stg-note-warn" role="status">PR #${missing} is closed or doesn’t exist. These are the open ones.</div>`);
  }
  if (list?.stale) {
    notes.push(`<div class="stg-note stg-note-warn" role="status"><span>Couldn’t get the list from GitHub. This is the list from ${escapeHtml(formatClock(list.fetchedAt))}.</span><a class="stg-small-button" href="${escapeHtml(retry)}">Try again</a></div>`);
  }
  let body;
  if (list === null) {
    body = `<div class="stg-empty"><p>Couldn’t get the list from GitHub.</p><a class="stg-small-button" href="${escapeHtml(retry)}">Try again</a></div>`;
  } else if (list.pulls.length === 0) {
    body = '<div class="stg-empty"><p>No open pull requests.</p></div>';
  } else {
    body = `<div class="stg-cards">${list.pulls.map((pull) => card(repo, pull)).join('')}
    </div>`;
  }
  const css = ['fonts', 'tokens', 'base', 'shell'].map((name) => `<link rel="stylesheet" href="${APP_ASSET_PREFIX}css/${name}.css">`).join('\n  ');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">
  <meta name="referrer" content="no-referrer">
  <meta name="robots" content="${ROBOTS}">
  <title>Staging</title>
  ${css}
  <link rel="stylesheet" href="${ASSET_PREFIX}bar.css">
  <script type="module" src="${ASSET_PREFIX}bar.js"></script>
</head>
<body class="stg-start-page">
${barHtml({ repo, list, view: 'home' })}
  <main class="page stg-start" id="page">
    <h1 class="page-title">Choose a pull request to test</h1>
    <p class="stg-start-lead">Type its number or a word from its title in the bar above, or pick one below. Its latest commit, and what’s live now, are in the bar.</p>
    ${notes.join('\n    ')}
    ${body}
  </main>
  <footer class="app-footer"><p class="app-footer-line">Staging</p></footer>
</body>
</html>
`;
}
