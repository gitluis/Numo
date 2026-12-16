// @ts-check
// Backup, Restore and Start over. All three go through STORE_NAMES, so a new store
// is covered the moment it is added to the schema.
import { SCHEMA_VERSION, STORE_NAMES, storeSpec } from './schema.js';
import { done, committed, asStorageError } from './db.js';

/** Marks a file as this app's backup, without naming the app. */
export const BACKUP_FORMAT = 'personal-ledger-backup';

/**
 * A backup: every row of every store, deleted ones included, so markers survive a restore.
 * Plain JSON until sync adds the lock.
 * @typedef {object} Backup
 * @property {string} format
 * @property {number} schema_version
 * @property {string} exported_at ISO 8601 instant.
 * @property {Record<string, Record<string, unknown>[]>} stores
 */

/**
 * @typedef {{ ok: true, backup: Backup, counts: Record<string, number> } | { ok: false, reason: string }} BackupCheck
 */

/**
 * Reads every store into a backup.
 * @param {IDBDatabase} db
 * @returns {Promise<Backup>}
 */
export async function exportBackup(db) {
  try {
    // The stores the database has, which before a migration can differ from STORE_NAMES.
    const names = Array.from(db.objectStoreNames);
    const transaction = db.transaction(names, 'readonly');
    /** @type {Record<string, Record<string, unknown>[]>} */
    const stores = {};
    const reads = names.map(async (name) => {
      stores[name] = await done(transaction.objectStore(name).getAll());
    });
    await Promise.all([...reads, committed(transaction)]);
    return { format: BACKUP_FORMAT, schema_version: db.version, exported_at: new Date().toISOString(), stores };
  } catch (error) {
    throw asStorageError(error);
  }
}

/**
 * The backup as the text of a file.
 * @param {Backup} backup
 * @returns {string}
 */
export function backupToText(backup) {
  return JSON.stringify(backup);
}

/**
 * Checks a backup file's text before anything is replaced, and counts what it holds.
 * @param {string} text
 * @returns {BackupCheck}
 */
export function checkBackupText(text) {
  /** @type {unknown} */
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'This file is not a backup: it is not readable JSON.' };
  }
  return checkBackup(parsed);
}

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Checks a parsed backup: its format, its schema version and every store's rows.
 * @param {unknown} value
 * @returns {BackupCheck}
 */
export function checkBackup(value) {
  if (!isObject(value) || value.format !== BACKUP_FORMAT) {
    return { ok: false, reason: 'This file is not a backup from this app.' };
  }
  const version = value.schema_version;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return { ok: false, reason: 'This backup has no valid schema version.' };
  }
  if (version > SCHEMA_VERSION) {
    return { ok: false, reason: 'This backup was made by a newer version of the app. Reload to get the latest version.' };
  }
  if (version < SCHEMA_VERSION) {
    // Older files will be migrated here when version 2 arrives; until then none exist.
    return { ok: false, reason: `This backup uses schema version ${version}, which this app can't read.` };
  }
  if (typeof value.exported_at !== 'string' || !isObject(value.stores)) {
    return { ok: false, reason: 'This backup is incomplete.' };
  }
  const stores = value.stores;
  const unknown = Object.keys(stores).filter((name) => !STORE_NAMES.includes(name));
  if (unknown.length > 0) return { ok: false, reason: `This backup has stores this app doesn't know: ${unknown.join(', ')}.` };

  /** @type {Record<string, number>} */
  const counts = {};
  for (const name of STORE_NAMES) {
    const rows = stores[name];
    if (!Array.isArray(rows)) return { ok: false, reason: `This backup is missing ${name}.` };
    const spec = storeSpec(name);
    const keyFields = Array.isArray(spec.keyPath) ? spec.keyPath : [spec.keyPath];
    const seen = new Set();
    for (const row of rows) {
      if (!isObject(row) || keyFields.some((field) => row[field] === undefined || row[field] === null || row[field] === '')) {
        return { ok: false, reason: `A row in ${name} has no ${keyFields.join(' and ')}.` };
      }
      const key = JSON.stringify(keyFields.map((field) => row[field]));
      if (seen.has(key)) return { ok: false, reason: `Two rows in ${name} share the same ${keyFields.join(' and ')}.` };
      seen.add(key);
    }
    counts[name] = rows.length;
  }
  return { ok: true, backup: /** @type {Backup} */ (value), counts };
}

/**
 * Replaces everything on the device with a checked backup, in one transaction:
 * either every store is replaced, or nothing changes. Never merges.
 * @param {IDBDatabase} db
 * @param {Backup} backup Must have passed checkBackup.
 * @returns {Promise<void>}
 */
export async function restoreBackup(db, backup) {
  const check = checkBackup(backup);
  if (!check.ok) throw new TypeError(check.reason);
  try {
    const transaction = db.transaction([...STORE_NAMES], 'readwrite');
    const finished = committed(transaction);
    try {
      for (const name of STORE_NAMES) {
        const store = transaction.objectStore(name);
        store.clear();
        for (const row of check.backup.stores[name]) store.add(row);
      }
    } catch (error) {
      // A row the browser can't store: undo the clears too, so nothing changes.
      transaction.abort();
      await finished.catch(() => {});
      throw error;
    }
    await finished;
  } catch (error) {
    throw asStorageError(error);
  }
}

/**
 * Start over: erases every store on this device, in one transaction. Never touches a synced copy.
 * @param {IDBDatabase} db
 * @returns {Promise<void>}
 */
export async function startOver(db) {
  try {
    const transaction = db.transaction([...STORE_NAMES], 'readwrite');
    const finished = committed(transaction);
    for (const name of STORE_NAMES) transaction.objectStore(name).clear();
    await finished;
  } catch (error) {
    throw asStorageError(error);
  }
}
