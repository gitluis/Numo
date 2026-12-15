// @ts-check
// The storage layer against each browser's real IndexedDB, on synthetic data.
// The app's files are served from disk by a route, so no server is needed.
import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { join, normalize } from 'node:path';

const ORIGIN = 'http://localhost:4173';
const APP_DIR = join(import.meta.dirname, '..', '..', 'app');

test.beforeEach(async ({ page }) => {
  await page.route(`${ORIGIN}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/blank.html') {
      await route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><title>test</title>' });
      return;
    }
    const file = normalize(join(APP_DIR, path));
    if (!file.startsWith(APP_DIR)) return route.fulfill({ status: 404 });
    try {
      await route.fulfill({ contentType: 'text/javascript', body: await readFile(file, 'utf8') });
    } catch {
      await route.fulfill({ status: 404 });
    }
  });
  await page.goto(`${ORIGIN}/blank.html`);
});

/** A synthetic row for every store, in the data model's shapes. */
const SAMPLE = {
  accounts: { id: 'acc-1', name: 'Everyday checking', kind: 'checking', start_balance_cents: 125000, start_date: '2026-01-01' },
  starting_balance_history: { account_id: 'acc-1', start_balance_cents: 125000, start_date: '2026-01-01', saved_at: '2026-01-01T09:00:00.000Z' },
};

test('opens at schema version 1 with every store', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const storage = /** @type {typeof import('../../app/js/storage/index.js')} */ (await import(location.origin + `/js/storage/index.js`));
    const db = await storage.openStorage({ environment: 'local', pullRequest: null });
    const open = await new Promise((resolve) => {
      const request = indexedDB.open('personal-ledger');
      request.onsuccess = () => {
        resolve({ version: request.result.version, stores: Array.from(request.result.objectStoreNames).sort() });
        request.result.close();
      };
    });
    db.close();
    return { schemaVersion: db.schemaVersion, open, expected: [...storage.STORE_NAMES].sort() };
  });
  expect(result.schemaVersion).toBe(1);
  expect(result.open).toEqual({ version: 1, stores: result.expected });
});

test('records get stable IDs and updated times; deletes leave a marker that reads skip', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { openStorage } = /** @type {typeof import('../../app/js/storage/index.js')} */ (await import(location.origin + `/js/storage/index.js`));
    const s = await openStorage({ environment: 'local', pullRequest: null });
    const first = await s.put('accounts', { name: 'Everyday checking' });
    await new Promise((resolve) => setTimeout(resolve, 5));
    const second = await s.put('accounts', { ...first, name: 'Main checking' });
    const other = await s.put('accounts', { name: 'Travel card' });
    const removed = await s.remove('accounts', String(first.id));
    const afterDelete = { got: await s.get('accounts', String(first.id)), listed: (await s.list('accounts')).map((r) => r.name) };
    const back = await s.undelete('accounts', String(first.id));
    const afterUndo = (await s.list('accounts')).map((r) => r.name).sort();
    s.close();
    return { first, second, other, removed, afterDelete, back, afterUndo };
  });
  expect(result.first.id).toMatch(/^[0-9a-f-]{36}$/);
  expect(result.second.id).toBe(result.first.id);
  expect(result.other.id).not.toBe(result.first.id);
  expect(result.first.deleted_on).toBeNull();
  expect(Date.parse(String(result.second.updated_at))).toBeGreaterThan(Date.parse(String(result.first.updated_at)));
  expect(result.removed?.deleted_on).toEqual(expect.any(String));
  expect(result.afterDelete).toEqual({ got: undefined, listed: ['Travel card'] });
  expect(result.back?.deleted_on).toBeNull();
  expect(result.afterUndo).toEqual(['Main checking', 'Travel card']);
});

test('an index lookup finds the history of one account, and the history refuses deletes', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { openStorage } = /** @type {typeof import('../../app/js/storage/index.js')} */ (await import(location.origin + `/js/storage/index.js`));
    const s = await openStorage({ environment: 'local', pullRequest: null });
    const row = await s.put('starting_balance_history', { account_id: 'acc-1', start_balance_cents: 100 });
    await s.put('starting_balance_history', { account_id: 'acc-1', start_balance_cents: 200 });
    await s.put('starting_balance_history', { account_id: 'acc-2', start_balance_cents: 300 });
    const forAccount = (await s.list('starting_balance_history', { index: 'account_id', value: 'acc-1' })).map((r) => r.start_balance_cents).sort();
    let refused = '';
    try {
      await s.remove('starting_balance_history', String(row.id));
    } catch (error) {
      refused = String(error);
    }
    s.close();
    return { forAccount, refused };
  });
  expect(result.forAccount).toEqual([100, 200]);
  expect(result.refused).toMatch(/never deleted/);
});

test('Backup round-trips every store, deleted rows included', async ({ page }) => {
  const result = await page.evaluate(async (sample) => {
    const { openStorage, backupToText, checkBackupText } = /** @type {typeof import('../../app/js/storage/index.js')} */ (await import(location.origin + `/js/storage/index.js`));
    const s = await openStorage({ environment: 'local', pullRequest: null });
    for (const [store, row] of Object.entries(sample)) await s.put(store, row);
    const gone = await s.put('accounts', { name: 'Old savings' });
    await s.remove('accounts', String(gone.id));
    const before = await s.exportBackup();
    await s.startOver();
    const check = checkBackupText(backupToText(before));
    if (!check.ok) throw new Error(check.reason);
    await s.restoreBackup(check.backup);
    const after = await s.exportBackup();
    s.close();
    return { before: before.stores, after: after.stores, counts: check.counts, version: before.schema_version };
  }, SAMPLE);
  expect(result.version).toBe(1);
  for (const store of Object.keys(SAMPLE)) {
    expect(result.counts[store], store).toBeGreaterThan(0);
  }
  expect(result.counts.accounts).toBe(2);
  expect(result.after).toEqual(result.before);
});

test('Restore replaces everything and never merges; a bad file changes nothing', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { openStorage } = /** @type {typeof import('../../app/js/storage/index.js')} */ (await import(location.origin + `/js/storage/index.js`));
    const s = await openStorage({ environment: 'local', pullRequest: null });
    await s.put('accounts', { id: 'from-file', name: 'Everyday checking' });
    const file = await s.exportBackup();
    await s.startOver();
    await s.put('accounts', { id: 'on-device', name: 'Travel card' });
    await s.put('starting_balance_history', { account_id: 'on-device', start_balance_cents: 500 });
    await s.restoreBackup(file);
    const restored = { accounts: (await s.list('accounts')).map((r) => r.id), history: (await s.list('starting_balance_history')).length };

    // A duplicate key is caught by the check, before anything is touched.
    let refused = '';
    try {
      await s.restoreBackup({ ...file, stores: { ...file.stores, accounts: [{ id: 'a' }, { id: 'a' }] } });
    } catch (error) {
      refused = String(error);
    }
    // A key the browser can't store fails while writing: the whole restore is undone.
    let failed = '';
    try {
      await s.restoreBackup(/** @type {any} */ ({ ...file, stores: { ...file.stores, starting_balance_history: [{ id: 'ok' }, { id: true }] } }));
    } catch (error) {
      failed = String(error);
    }
    const untouched = { accounts: (await s.list('accounts')).map((r) => r.id), history: (await s.list('starting_balance_history')).length };
    s.close();
    return { restored, refused, failed, untouched };
  });
  expect(result.restored).toEqual({ accounts: ['from-file'], history: 0 });
  expect(result.refused).toMatch(/share the same id/);
  expect(result.failed).not.toBe('');
  expect(result.untouched).toEqual({ accounts: ['from-file'], history: 0 });
});

test('Start over leaves every store empty, deleted rows included', async ({ page }) => {
  const result = await page.evaluate(async (sample) => {
    const { openStorage } = /** @type {typeof import('../../app/js/storage/index.js')} */ (await import(location.origin + `/js/storage/index.js`));
    const s = await openStorage({ environment: 'local', pullRequest: null });
    for (const [store, row] of Object.entries(sample)) await s.put(store, row);
    const gone = await s.put('accounts', { name: 'Old loan account' });
    await s.remove('accounts', String(gone.id));
    await s.startOver();
    const all = await s.exportBackup();
    s.close();
    return Object.fromEntries(Object.entries(all.stores).map(([name, rows]) => [name, rows.length]));
  }, SAMPLE);
  expect(Object.keys(result).sort()).toEqual(Object.keys(SAMPLE).sort());
  for (const [store, count] of Object.entries(result)) expect(count, store).toBe(0);
});

test('each staging PR folder keeps its own database', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { openStorage } = /** @type {typeof import('../../app/js/storage/index.js')} */ (await import(location.origin + `/js/storage/index.js`));
    const pr1 = await openStorage({ environment: 'staging', pullRequest: 1 });
    const pr2 = await openStorage({ environment: 'staging', pullRequest: 2 });
    await pr1.put('accounts', { name: 'Only in PR 1' });
    const seen = { pr1: (await pr1.list('accounts')).length, pr2: (await pr2.list('accounts')).length };
    pr1.close();
    pr2.close();
    return seen;
  });
  expect(result).toEqual({ pr1: 1, pr2: 0 });
});

test('before a migration, the old data is handed over for a backup; a new database skips it', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const db = /** @type {typeof import('../../app/js/storage/db.js')} */ (await import(location.origin + `/js/storage/db.js`));
    const { exportBackup } = /** @type {typeof import('../../app/js/storage/backup.js')} */ (await import(location.origin + `/js/storage/backup.js`));
    /** @type {string[]} */
    const calls = [];
    const beforeMigrate = async (/** @type {IDBDatabase} */ old) => {
      const file = await exportBackup(old);
      calls.push(`v${old.version}:${file.stores.accounts.length}`);
    };
    // A new database: nothing to back up.
    const fresh = await db.openDatabase('migrate-test', { beforeMigrate });
    const tx = fresh.transaction('accounts', 'readwrite');
    tx.objectStore('accounts').put({ id: 'a1', name: 'Everyday checking', deleted_on: null });
    await db.committed(tx);
    fresh.close();
    // Same version again: no migration, no backup.
    (await db.openDatabase('migrate-test', { beforeMigrate })).close();
    // A newer version would migrate: the backup runs first, on the old data.
    let error = '';
    try {
      await db.openDatabase('migrate-test', { beforeMigrate, version: 2 });
    } catch (e) {
      error = String(e);
    }
    return { calls, error };
  });
  // Version 2 has no migration yet, so the upgrade stops; the backup still ran first.
  expect(result.calls).toEqual(['v1:1']);
  expect(result.error).toMatch(/No migration to schema version 2/);
});

test('a database saved by a newer version gives a plain message', async ({ page }) => {
  const message = await page.evaluate(async () => {
    await new Promise((resolve) => {
      const request = indexedDB.open('personal-ledger', 5);
      request.onsuccess = () => {
        request.result.close();
        resolve(null);
      };
    });
    const { openStorage } = /** @type {typeof import('../../app/js/storage/index.js')} */ (await import(location.origin + `/js/storage/index.js`));
    try {
      await openStorage({ environment: 'local', pullRequest: null });
      return 'opened';
    } catch (error) {
      return /** @type {Error} */ (error).message;
    }
  });
  expect(message).toMatch(/saved by a newer version/);
});
