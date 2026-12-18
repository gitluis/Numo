// @ts-check
// The open pull requests, as the start page and the staging bar show them.
// Pure: it shapes what GitHub answered, so Node can test it without GitHub.

/**
 * One open pull request from this repo's own branches.
 * @typedef {{
 *   number: number,
 *   title: string,
 *   draft: boolean,
 *   updatedAt: string,
 *   branch: string,
 *   commit: string,
 *   summary: string,
 *   closes: number[],
 *   appFiles: boolean,
 *   behind: number,
 *   message: string,
 *   committedAt: string,
 * }} Pull
 */

/**
 * The open PRs, lowest number first, with master's latest commit for Live.
 * `stale` is set when GitHub couldn't be reached and this is an earlier copy.
 * @typedef {{ pulls: Pull[], master: string | null, fetchedAt: string, stale: boolean }} PullList
 */

/** How long a summary may run before it's cut; the page shows three lines. */
const SUMMARY_MAX = 400;

/**
 * Markdown made plain: link text without its address, no bold, italics or code marks.
 * @param {string} line
 * @returns {string}
 */
function plain(line) {
  return line
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]*>/g, '')
    .replace(/[*_`]+/g, '')
    .replace(/^\s*(?:[-*+]|\d+\.)\s+/, '')
    .replace(/^>\s?/, '')
    .trim();
}

/**
 * The first lines under the PR description's "## Summary" heading, as plain
 * text: its first paragraph and list, up to the next blank line after them.
 * Empty when the description has no Summary.
 * @param {string | null | undefined} body
 * @returns {string}
 */
export function summaryOf(body) {
  const lines = (body ?? '').replace(/\r\n?/g, '\n').split('\n');
  const start = lines.findIndex((line) => /^##\s+summary\s*$/i.test(line.trim()));
  if (start === -1) return '';
  /** @type {string[]} */
  const kept = [];
  for (const line of lines.slice(start + 1)) {
    const trimmed = line.trim();
    if (/^#{1,6}\s/.test(trimmed)) break;
    if (trimmed === '') {
      if (kept.length > 0) break;
      continue;
    }
    const text = plain(trimmed);
    if (text !== '') kept.push(text);
  }
  const summary = kept.join(' ');
  return summary.length > SUMMARY_MAX ? `${summary.slice(0, SUMMARY_MAX - 1).trimEnd()}…` : summary;
}

/**
 * The issues a PR description says it closes ("Closes #13", "- Closes [#13](…)"),
 * in the order written, each once.
 * @param {string | null | undefined} body
 * @returns {number[]}
 */
export function closesOf(body) {
  /** @type {number[]} */
  const found = [];
  for (const match of (body ?? '').matchAll(/^\s*(?:[-*]\s+)?(?:closes|fixes|resolves)\s+\[?#(\d{1,6})\b/gim)) {
    const number = Number(match[1]);
    if (!found.includes(number)) found.push(number);
  }
  return found;
}

/**
 * Whether a PR changes anything the app serves, from the files GitHub lists.
 * When GitHub leaves the list out (too many files), it counts as yes.
 * @param {unknown} files
 * @returns {boolean}
 */
export function changesAppFiles(files) {
  if (!Array.isArray(files)) return true;
  return files.some((file) => typeof file?.filename === 'string' && (file.filename.startsWith('app/') || file.previous_filename?.startsWith?.('app/')));
}

/**
 * A PR as the pages show it, from GitHub's pull and its comparison with master.
 * @param {{ number: number, title: string, draft?: boolean, updated_at: string, body?: string | null, head: { ref: string, sha: string } }} pull
 * @param {{ behind_by?: number, files?: unknown, commits?: { sha: string, commit: { message: string, committer?: { date?: string } | null } }[] } | null} compare
 * @returns {Pull}
 */
export function pullFrom(pull, compare) {
  const last = compare?.commits?.at(-1);
  return {
    number: pull.number,
    title: pull.title,
    draft: pull.draft === true,
    updatedAt: pull.updated_at,
    branch: pull.head.ref,
    commit: pull.head.sha.slice(0, 7),
    summary: summaryOf(pull.body),
    closes: closesOf(pull.body),
    appFiles: compare ? changesAppFiles(compare.files) : true,
    behind: compare?.behind_by ?? 0,
    message: (last?.commit.message ?? '').split('\n')[0],
    committedAt: last?.commit.committer?.date ?? pull.updated_at,
  };
}

