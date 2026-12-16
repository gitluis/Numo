// @ts-check
// The storage layer: the only way pages read and write saved data.
// Pages import this file and nothing else under storage/.
import { DATABASE_NAME, SCHEMA_VERSION, STORE_NAMES } from './schema.js';
import { openDatabase, requestPersistence, StorageError, PROBLEM_MESSAGES } from './db.js';
import * as records from './records.js';
import * as backup from './backup.js';

export { SCHEMA_VERSION, STORE_NAMES, StorageError, PROBLEM_MESSAGES };
export const { checkBackupText, backupToText } = backup;

/** @typedef {import('./records.js').StoredRecord} StoredRecord */
/** @typedef {import('./backup.js').Backup} Backup */
/** @typedef {import('./backup.js').BackupCheck} BackupCheck */
/** @typedef {import('../environment.js').Environment} Environment */

/**
 * The database's name for where the app runs. On staging each /pr-N folder keeps
 * its own database, so one PR's data or schema never reaches another's.
 * @param {Environment} environment
 * @param {number | null} pullRequest
 * @returns {string}
 */
export function databaseNameFor(environment, pullRequest) {
  return environment === 'staging' && pullRequest !== null ? `${DATABASE_NAME}-pr-${pullRequest}` : DATABASE_NAME;
}

/**
 * @typedef {object} Storage
 * @property {number} schemaVersion
 * @property {boolean | null} persisted Whether the browser agreed to keep the data; null if it can't be asked.
 * @property {(store: string, record: Record<string, unknown>) => Promise<StoredRecord>} put
 * @property {(store: string, key: IDBValidKey) => Promise<StoredRecord | undefined>} get
 * @property {(store: string, where?: { index: string, value: IDBValidKey }) => Promise<StoredRecord[]>} list
 * @property {(store: string, key: IDBValidKey) => Promise<StoredRecord | undefined>} remove
 * @property {(store: string, key: IDBValidKey) => Promise<StoredRecord | undefined>} undelete
 * @property {() => Promise<Backup>} exportBackup
 * @property {(backup: Backup) => Promise<void>} restoreBackup
 * @property {() => Promise<void>} startOver
 * @property {() => void} close
 */

/**
 * Opens the app's storage. Throws a StorageError with a plain message when the
 * browser blocks storage, another tab holds an older version, or the disk is full.
 * @param {{ environment: Environment, pullRequest: number | null, beforeMigrate?: (backup: Backup) => Promise<void> }} where
 *   `beforeMigrate` gets a backup of the old data before any migration runs, to save it.
 * @returns {Promise<Storage>}
 */
export async function openStorage({ environment, pullRequest, beforeMigrate }) {
  const db = await openDatabase(databaseNameFor(environment, pullRequest), {
    beforeMigrate: beforeMigrate ? async (old) => beforeMigrate(await backup.exportBackup(old)) : undefined,
  });
  const persisted = await requestPersistence();
  return {
    schemaVersion: db.version,
    persisted,
    put: (store, record) => records.put(db, store, record),
    get: (store, key) => records.get(db, store, key),
    list: (store, where) => records.list(db, store, where),
    remove: (store, key) => records.remove(db, store, key),
    undelete: (store, key) => records.undelete(db, store, key),
    exportBackup: () => backup.exportBackup(db),
    restoreBackup: (file) => backup.restoreBackup(db, file),
    startOver: () => backup.startOver(db),
    close: () => db.close(),
  };
}
