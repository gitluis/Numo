// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { folderLocation, isAccessSignIn, previewHost, previewUrl, routeOf, sameRepo } from '../../router/src/routing.js';
import { pullRequestOf } from '../../app/js/environment.js';

test('routeOf reads /pr-N folders', () => {
  assert.deepEqual(routeOf('/'), { kind: 'home' });
  assert.deepEqual(routeOf('/pr-9'), { kind: 'redirect', location: '/pr-9/' });
  assert.deepEqual(routeOf('/pr-9/'), { kind: 'proxy', pr: 9, rest: '/' });
  assert.deepEqual(routeOf('/pr-174/css/base.css'), { kind: 'proxy', pr: 174, rest: '/css/base.css' });
  for (const path of ['/pr-0/', '/pr-09/', '/pr-/', '/pr-9x/', '/css/base.css', '/pr-1234567/']) {
    assert.deepEqual(routeOf(path), { kind: 'none' }, path);
  }
});

test('previewHost accepts only branch names that fit a DNS label', () => {
  assert.equal(previewHost('7-feat-shell-hosting', 'app', 'sub'), '7-feat-shell-hosting-app.sub.workers.dev');
  assert.equal(previewHost('Feature/x', 'app', 'sub'), null);
  assert.equal(previewHost('a--b', 'app', 'sub'), null);
  assert.equal(previewHost('x'.repeat(59), 'app', 'sub'), `${'x'.repeat(59)}-app.sub.workers.dev`);
  assert.equal(previewHost('x'.repeat(60), 'app', 'sub'), null);
});

test('previewUrl never leaves the Preview host', () => {
  const host = 'b-app.sub.workers.dev';
  assert.equal(String(previewUrl(host, '/css/base.css', '?v=1')), `https://${host}/css/base.css?v=1`);
  for (const rest of ['//example.org/x', '/..//example.org/x', '/\\\\example.org/x', '/@example.org/x']) {
    assert.equal(previewUrl(host, rest, '').host, host, rest);
  }
  const route = routeOf(new URL('https://dev.numodash.com/pr-9//example.org/x').pathname);
  assert.equal(route.kind, 'proxy');
  if (route.kind === 'proxy') assert.equal(previewUrl(host, route.rest, '').host, host);
});

test('folderLocation keeps redirects inside the PR folder', () => {
  const host = 'b-app.sub.workers.dev';
  assert.equal(folderLocation('/accounts/', host, 9), '/pr-9/accounts/');
  assert.equal(folderLocation(`https://${host}/a?b=1`, host, 9), '/pr-9/a?b=1');
  assert.equal(folderLocation('https://example.org/x', host, 9), 'https://example.org/x');
  assert.equal(folderLocation('//example.org/x', host, 9), '//example.org/x');
  assert.equal(folderLocation('page.html', host, 9), 'page.html');
});

test('isAccessSignIn spots an Access sign-in redirect', () => {
  assert.equal(isAccessSignIn('https://team.cloudflareaccess.com/cdn-cgi/access/login'), true);
  assert.equal(isAccessSignIn('/pr-9/'), false);
});

test('sameRepo ignores letter case, as GitHub does', () => {
  assert.equal(sameRepo('gitluis/Numo', 'gitluis/Numo'), true);
  assert.equal(sameRepo('gitluis/numo', 'gitluis/Numo'), true);
  assert.equal(sameRepo('gitluis/Numo', 'gitluis/numo'), true);
  assert.equal(sameRepo('someone/Numo', 'gitluis/Numo'), false);
  assert.equal(sameRepo(undefined, 'gitluis/Numo'), false);
  assert.equal(sameRepo(null, 'gitluis/Numo'), false);
});

test('pullRequestOf reads the PR number from a staging path', () => {
  assert.equal(pullRequestOf('/pr-9/'), 9);
  assert.equal(pullRequestOf('/pr-174'), 174);
  assert.equal(pullRequestOf('/'), null);
  assert.equal(pullRequestOf('/pr-09/'), null);
});
