// @ts-check
// The storage layer's pure parts: the schema, record stamping, backup checks,
// and the rule that only the storage layer touches IndexedDB. Synthetic data only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { SCHEMA_VERSION, DATABASE_NAME, STORES, STORE_NAMES, migrationSteps } from '../../app/js/storage/schema.js';
import { stamp, isLive } from '../../app/js/storage/records.js';
import { checkBackup, checkBackupText, backupToText, BACKUP_FORMAT } from '../../app/js/storage/backup.js';
import { databaseNameFor } from '../../app/js/storage/index.js';
import { APP_NAME } from '../../app/js/config.js';

const clock = { now: '2026-01-15T12:00:00.000Z', makeId: () => 'id-new' };

/** @returns {Record<string, Record<string, unknown>[]>} */
function emptyStores() {
  return Object.fromEntries(STORE_NAMES.map((name) => [name, []]));
}

/** @param {Record<string, Record<string, unknown>[]>} [stores] */
function backupWith(stores = emptyStores()) {
  return { format: BACKUP_FORMAT, schema_version: SCHEMA_VERSION, exported_at: clock.now, stores };
}

test('schema version 1 has the two stores the Accounts page needs, keyed by id', () => {
  assert.equal(SCHEMA_VERSION, 1);
  assert.deepEqual(
    STORES.map((store) => [store.name, store.keyPath]),
    [
      ['accounts', 'id'],
      ['starting_balance_history', 'id'],
    ],
  );
});

test('only the starting-balance history is kept forever', () => {
  assert.deepEqual(STORES.filter((store) => store.keepForever).map((store) => store.name), ['starting_balance_history']);
});

test('storage names are generic, never the app name', () => {
  assert.equal(DATABASE_NAME, 'personal-ledger');
  assert.equal(BACKUP_FORMAT, 'personal-ledger-backup');
  const name = APP_NAME.toLowerCase();
  assert.ok(!DATABASE_NAME.toLowerCase().includes(name));
  assert.ok(!BACKUP_FORMAT.toLowerCase().includes(name));
  for (const store of STORE_NAMES) assert.ok(!store.includes(name));
});

test('migrations run in order, and a missing one stops the upgrade', () => {
  assert.deepEqual(migrationSteps(0, 1), [1]);
  assert.deepEqual(migrationSteps(1, 1), []);
  assert.throws(() => migrationSteps(1, 2), /No migration to schema version 2/);
});

test('each staging PR folder gets its own database; production and local share the plain name', () => {
  assert.equal(databaseNameFor('staging', 12), `${DATABASE_NAME}-pr-12`);
  assert.equal(databaseNameFor('staging', null), DATABASE_NAME);
  assert.equal(databaseNameFor('production', null), DATABASE_NAME);
  assert.equal(databaseNameFor('local', null), DATABASE_NAME);
});

test('a new record gets an ID, an updated time and an empty delete marker', () => {
  const saved = stamp('accounts', { name: 'Everyday checking', kind: 'checking' }, clock);
  assert.equal(saved.id, 'id-new');
  assert.equal(saved.updated_at, clock.now);
  assert.equal(saved.deleted_on, null);
});

test('saving again keeps the ID and moves the updated time', () => {
  const first = stamp('accounts', { name: 'Everyday checking' }, clock);
  const later = stamp('accounts', { ...first, name: 'Main checking' }, { now: '2026-01-16T08:00:00.000Z', makeId: () => 'other' });
  assert.equal(later.id, first.id);
  assert.equal(later.updated_at, '2026-01-16T08:00:00.000Z');
});

test('stamping keeps an existing delete marker', () => {
  const saved = stamp('accounts', { id: 'a1', deleted_on: '2026-01-10T00:00:00.000Z' }, clock);
  assert.equal(saved.deleted_on, '2026-01-10T00:00:00.000Z');
});

test('a record without its key is refused', () => {
  assert.throws(() => stamp('starting_balance_history', { id: '', account_id: 'a1' }, { ...clock, makeId: () => '' }), /needs id/);
});

test('an unknown store is refused', () => {
  assert.throws(() => stamp('nope', {}, clock), /Unknown store: nope/);
});

test('a record is live until it has a delete marker', () => {
  assert.equal(isLive({ id: 'a', deleted_on: null }), true);
  assert.equal(isLive({ id: 'a' }), true);
  assert.equal(isLive({ id: 'a', deleted_on: '2026-01-10T00:00:00.000Z' }), false);
  assert.equal(isLive(undefined), false);
});

test('a backup round-trips through text and counts every store', () => {
  const stores = emptyStores();
  stores.accounts = [{ id: 'a1', name: 'Everyday checking', updated_at: clock.now, deleted_on: null }];
  stores.starting_balance_history = [{ id: 'h1', account_id: 'a1', start_balance_cents: 125000, updated_at: clock.now, deleted_on: null }];
  const check = checkBackupText(backupToText(backupWith(stores)));
  assert.equal(check.ok, true);
  if (!check.ok) return;
  assert.deepEqual(Object.keys(check.counts), [...STORE_NAMES]);
  assert.deepEqual(check.counts, { accounts: 1, starting_balance_history: 1 });
});

test('a backup check refuses what it cannot safely restore', () => {
  /** @type {[unknown, RegExp][]} */
  const cases = [
    ['not json', /not readable JSON/],
    [{ format: 'something-else' }, /not a backup from this app/],
    [{ ...backupWith(), schema_version: 'one' }, /no valid schema version/],
    [{ ...backupWith(), schema_version: SCHEMA_VERSION + 1 }, /newer version/],
    [{ ...backupWith(), stores: { ...emptyStores(), transactions: [] } }, /doesn't know: transactions/],
    [{ ...backupWith(), stores: { ...emptyStores(), starting_balance_history: undefined } }, /missing starting_balance_history/],
    [{ ...backupWith(), stores: { ...emptyStores(), accounts: [{ name: 'Checking' }] } }, /accounts has no id/],
    [{ ...backupWith(), stores: { ...emptyStores(), accounts: [{ id: 'a1' }, { id: 'a1' }] } }, /share the same id/],
  ];
  for (const [input, reason] of cases) {
    const check = typeof input === 'string' ? checkBackupText(input) : checkBackup(input);
    assert.equal(check.ok, false, String(reason));
    if (!check.ok) assert.match(check.reason, reason);
  }
});

/**
 * Every .js file under a folder.
 * @param {string} dir
 * @returns {Promise<string[]>}
 */
async function jsFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  return entries.filter((entry) => entry.isFile() && entry.name.endsWith('.js')).map((entry) => join(entry.parentPath, entry.name));
}

test('only the storage layer touches IndexedDB, and pages reach it only through its index', async () => {
  const appDir = join(import.meta.dirname, '..', '..', 'app');
  const storageDir = join(appDir, 'js', 'storage') + sep;
  const offenders = [];
  for (const file of await jsFiles(appDir)) {
    if (file.startsWith(storageDir)) continue;
    const source = await readFile(file, 'utf8');
    if (/\bindexedDB\b|\bIDB[A-Z]\w*/.test(source)) offenders.push(`${relative(appDir, file)} touches IndexedDB`);
    for (const match of source.matchAll(/from\s+['"]([^'"]*storage\/[^'"]+)['"]/g)) {
      if (!match[1].endsWith('storage/index.js')) offenders.push(`${relative(appDir, file)} imports ${match[1]}`);
    }
  }
  assert.deepEqual(offenders, []);
});
