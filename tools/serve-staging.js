// @ts-check
// Staging as dev.numodash.com shows it, on this computer: the staging router's
// own code answers at http://localhost:8001, with invented pull requests in
// place of GitHub and this checkout's app/ in place of each Preview and Live.
// For the browser tests and for trying the staging bar. Run with
// `npm run serve:staging`. Not part of the app.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHandler, text } from '../router/src/handler.js';

const APP = fileURLToPath(new URL('../app/', import.meta.url));
const BAR = fileURLToPath(new URL('../router/public/', import.meta.url));
const PORT = Number(process.env.PORT ?? 8001);

/** @type {Record<string, string>} */
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

/** Invented pull requests: no real PR, account or figure. */
const LIST = {
  master: '3fa92b6',
  fetchedAt: '2026-12-18T13:41:00Z',
  stale: false,
  pulls: [
    {
      number: 21, title: 'Build the Accounts page', draft: false, updatedAt: '2026-12-06T15:12:00Z',
      branch: '4-feat-accounts-page', commit: 'a41f7d2', summary: 'Add, edit, close and delete accounts with their starting balances.',
      closes: [4], appFiles: true, behind: 3, message: 'Add the account drawer', committedAt: '2026-12-06T15:10:00Z',
    },
    {
      number: 23, title: 'Add budgets to the Overview', draft: true, updatedAt: '2026-12-07T13:05:00Z',
      branch: '22-feat-budgets', commit: 'b52e8c1', summary: 'A budget per category, with what is left this month.',
      closes: [22], appFiles: true, behind: 0, message: 'Draw the budget bars', committedAt: '2026-12-07T13:00:00Z',
    },
    {
      number: 24, title: 'Tidy the contributing guide', draft: false, updatedAt: '2026-12-08T12:00:00Z',
      branch: '20-task-contributing', commit: 'c6390de', summary: 'Shorter steps for opening a pull request.',
      closes: [20], appFiles: false, behind: 0, message: 'Shorten the PR steps', committedAt: '2026-12-08T11:58:00Z',
    },
    {
      number: 31, title: 'Show savings buckets', draft: true, updatedAt: '2026-12-09T18:30:00Z',
      branch: '30-feat-buckets', commit: 'd7a14f0', summary: 'Savings split into named buckets.',
      closes: [30], appFiles: true, behind: 5, message: 'Add the buckets panel', committedAt: '2026-12-09T18:29:00Z',
    },
  ],
};

/**
 * A file from a folder, or a 404 when it's missing or would leave the folder.
 * Folders serve their index.html; the app's headers file is never served.
 * @param {string} root
 * @param {string} pathname
 * @param {string} method
 * @returns {Promise<Response>}
 */
async function fileResponse(root, pathname, method) {
  let path;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    return text(404, 'Not found.');
  }
  if (path.endsWith('/')) path += 'index.html';
  const file = normalize(join(root, path));
  if (!file.startsWith(root) || file.endsWith(`${sep}_headers`)) return text(404, 'Not found.');
  try {
    const body = await readFile(file);
    return new Response(method === 'HEAD' ? null : body, {
      status: 200,
      headers: { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
    });
  } catch {
    return text(404, 'Not found.');
  }
}

const handle = createHandler({
  repo: 'gitluis/Numo',
  pullList: async () => LIST,
  async pull(pr) {
    const found = LIST.pulls.find((pull) => pull.number === pr);
    return found ? { branch: found.branch, commit: found.commit, conflicts: pr === 31 } : null;
  },
  preview: async (_branch, _pr, rest, _search, request) => fileResponse(APP, rest, request.method),
  live: async (_pr, rest, _search, request) => fileResponse(APP, rest, request.method),
  asset: async (file, request) => fileResponse(BAR, `/${file}`, request.method),
  appAsset: async (rest, request) => fileResponse(APP, rest, request.method),
});

const server = createServer(async (incoming, outgoing) => {
  /** @type {Record<string, string>} */
  const headers = {};
  for (const [name, value] of Object.entries(incoming.headers)) {
    if (typeof value === 'string') headers[name] = value;
  }
  const request = new Request(`http://localhost:${PORT}${incoming.url ?? '/'}`, { method: incoming.method, headers });
  const response = await handle(request);
  outgoing.writeHead(response.status, Object.fromEntries(response.headers));
  outgoing.end(Buffer.from(await response.arrayBuffer()));
});

server.listen(PORT, () => {
  console.log(`Serving staging, with invented pull requests, at http://localhost:${PORT}`);
});
