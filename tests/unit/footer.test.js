// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { footerText } from '../../app/js/footer.js';
import { commitMeta, shortCommit } from '../../router/src/routing.js';

const base = { name: 'Numo', version: '0.1.0' };

test('production shows the name and version, never a commit', () => {
  assert.equal(footerText({ ...base, environment: 'production', pullRequest: null, commit: '4e1c7a2' }), 'Numo 0.1.0');
});

test('staging shows the PR and its commit, with no name or version', () => {
  assert.equal(footerText({ ...base, environment: 'staging', pullRequest: 9, commit: '4e1c7a2' }), 'Staging · PR #9 · 4e1c7a2');
  assert.equal(footerText({ ...base, environment: 'staging', pullRequest: 9, commit: null }), 'Staging · PR #9');
});

test('a local checkout shows the commit, and the PR only when the path names one', () => {
  assert.equal(footerText({ ...base, environment: 'local', pullRequest: null, commit: '4e1c7a2' }), 'Local · 4e1c7a2');
  assert.equal(footerText({ ...base, environment: 'local', pullRequest: 9, commit: '4e1c7a2' }), 'Local · PR #9 · 4e1c7a2');
  assert.equal(footerText({ ...base, environment: 'local', pullRequest: null, commit: null }), 'Local');
});

test('the router keeps only a real commit hash, shortened to 7', () => {
  assert.equal(shortCommit('4e1c7a2b'.padEnd(40, '0')), '4e1c7a2');
  for (const bad of ['4e1c7a2', 'G'.repeat(40), '', null, 42]) assert.equal(shortCommit(bad), null, String(bad));
});

test('the router adds a commit tag only for a short hex commit', () => {
  assert.equal(commitMeta('4e1c7a2'), '<meta name="app-commit" content="4e1c7a2">');
  assert.equal(commitMeta(null), null);
  assert.equal(commitMeta('"><script>'), null);
});
