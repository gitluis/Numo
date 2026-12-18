// @ts-check
// Serves app/ locally at http://localhost:8000, the way the hosted app is
// served, and adds the checked-out commit to each page so the footer reads
// "Local · 4e1c7a2". Run with `npm run serve`. Not part of the app.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../app/', import.meta.url));
const PORT = Number(process.env.PORT ?? 8000);

/** @type {Record<string, string>} */
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

/** The short commit checked out, or null outside a git checkout. */
function localCommit() {
  try {
    const sha = execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], { encoding: 'utf8' }).trim();
    return /^[0-9a-f]{7}$/.test(sha) ? sha : null;
  } catch {
    return null;
  }
}

/**
 * The file a URL path asks for inside app/, or null if it would leave app/.
 * Folders serve their index.html. The headers file is never served.
 * @param {string} pathname
 * @returns {string | null}
 */
function fileFor(pathname) {
  let path;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (path.endsWith('/')) path += 'index.html';
  const file = normalize(join(ROOT, path));
  if (!file.startsWith(ROOT) || file.endsWith(`${sep}_headers`)) return null;
  return file;
}

const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const { pathname } = new URL(request.url ?? '/', 'http://localhost');
  const file = fileFor(pathname);
  if (file === null) {
    response.writeHead(404).end();
    return;
  }
  let body;
  try {
    body = await readFile(file);
  } catch {
    response.writeHead(404).end();
    return;
  }
  const type = TYPES[extname(file)] ?? 'application/octet-stream';
  if (type.startsWith('text/html')) {
    const commit = localCommit();
    if (commit !== null) {
      body = Buffer.from(body.toString('utf8').replace('</head>', `  <meta name="app-commit" content="${commit}">\n</head>`));
    }
  }
  response.writeHead(200, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  });
  response.end(request.method === 'HEAD' ? undefined : body);
});

server.listen(PORT, () => {
  console.log(`Serving app/ at http://localhost:${PORT}`);
});
