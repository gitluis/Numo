// @ts-check
// Opening the database, keeping it, and turning the browser's storage errors into plain messages.
import { SCHEMA_VERSION, MIGRATIONS, migrationSteps } from './schema.js';

/** @typedef {'unavailable' | 'blocked' | 'full' | 'newer' | 'failed'} StorageProblem */

/** @type {Record<StorageProblem, string>} */
export const PROBLEM_MESSAGES = {
  unavailable: 'This browser is not letting the app save data. Private windows and some privacy settings block it.',
  blocked: 'The app is open in another tab with an older version. Close the other tab, then reload.',
  full: 'There is no room left to save data on this device. Free up space, then try again.',
  newer: 'This data was saved by a newer version of the app. Reload to get the latest version.',
  failed: 'The app could not save or read its data. Reload and try again.',
};

/** A storage problem the user can act on, with a plain message. */
export class StorageError extends Error {
  /**
   * @param {StorageProblem} problem
   * @param {unknown} [cause]
   */
  constructor(problem, cause) {
    super(PROBLEM_MESSAGES[problem], { cause });
    this.name = 'StorageError';
    /** @type {StorageProblem} */
    this.problem = problem;
  }
}

/**
 * Which problem a browser error is.
 * @param {unknown} error
 * @returns {StorageProblem}
 */
export function problemOf(error) {
  const name = error instanceof Error || error instanceof DOMException ? error.name : '';
  if (name === 'QuotaExceededError') return 'full';
  if (name === 'VersionError') return 'newer';
  if (name === 'SecurityError' || name === 'InvalidStateError' || name === 'NotAllowedError') return 'unavailable';
  return 'failed';
}

/**
 * Wraps any error as a StorageError, keeping one that already is.
 * @param {unknown} error
 * @returns {StorageError}
 */
export function asStorageError(error) {
  return error instanceof StorageError ? error : new StorageError(problemOf(error), error);
}

/**
 * Settles when a request does.
 * @template T
 * @param {IDBRequest<T>} request
 * @returns {Promise<T>}
 */
export function done(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(asStorageError(request.error));
  });
}

/**
 * Settles when a transaction commits; rejects if it aborts.
 * @param {IDBTransaction} transaction
 * @returns {Promise<void>}
 */
export function committed(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(asStorageError(transaction.error));
    transaction.onerror = (event) => event.preventDefault();
  });
}

/**
 * Opens a database at `version`, running any migrations it needs on the way.
 * @param {string} name
 * @param {number | undefined} version Undefined opens it at whatever version it has.
 * @returns {Promise<IDBDatabase>}
 */
function openAt(name, version) {
  return new Promise((resolve, reject) => {
    /** @type {IDBOpenDBRequest} */
    let request;
    try {
      if (typeof indexedDB === 'undefined') throw new StorageError('unavailable');
      request = indexedDB.open(name, version);
    } catch (error) {
      reject(asStorageError(error));
      return;
    }
    /** @type {unknown} */
    let migrationError;
    request.onupgradeneeded = (event) => {
      const db = request.result;
      const transaction = /** @type {IDBTransaction} */ (request.transaction);
      try {
        for (const step of migrationSteps(event.oldVersion, event.newVersion ?? SCHEMA_VERSION)) {
          MIGRATIONS[step](db, transaction);
        }
      } catch (error) {
        // Undo the whole upgrade: the database stays at its old version, data untouched.
        migrationError = error;
        transaction.abort();
      }
    };
    request.onblocked = () => reject(new StorageError('blocked'));
    request.onerror = (event) => {
      if (migrationError) {
        event.preventDefault();
        reject(migrationError);
      } else {
        reject(asStorageError(request.error));
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      // Let another tab with a newer version upgrade instead of being blocked by this one.
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

/**
 * @callback BeforeMigrate
 * @param {IDBDatabase} db The database at its old version, open for reading.
 * @returns {Promise<void>}
 */

/**
 * Opens the database at the current schema version. When it exists at an older
 * version, `beforeMigrate` runs first on the old database (to save a backup), and
 * the migration runs only after it succeeds.
 * @param {string} name
 * @param {{ beforeMigrate?: BeforeMigrate, version?: number }} [options] `version` is for tests.
 * @returns {Promise<IDBDatabase>}
 */
export async function openDatabase(name, options = {}) {
  const target = options.version ?? SCHEMA_VERSION;
  if (options.beforeMigrate) {
    const current = await openExisting(name);
    if (current) {
      try {
        if (current.version < target) await options.beforeMigrate(current);
      } finally {
        current.close();
      }
    }
  }
  return openAt(name, target);
}

/**
 * Opens a database as it is, without migrating it, or gives null if it doesn't exist yet.
 * @param {string} name
 * @returns {Promise<IDBDatabase | null>}
 */
function openExisting(name) {
  return new Promise((resolve, reject) => {
    let isNew = false;
    /** @type {IDBOpenDBRequest} */
    let request;
    try {
      if (typeof indexedDB === 'undefined') throw new StorageError('unavailable');
      request = indexedDB.open(name);
    } catch (error) {
      reject(asStorageError(error));
      return;
    }
    request.onupgradeneeded = () => {
      // It didn't exist: undo the creation so the real open below starts from nothing.
      isNew = true;
      /** @type {IDBTransaction} */ (request.transaction).abort();
    };
    request.onerror = (event) => {
      if (isNew) {
        event.preventDefault();
        resolve(null);
      } else {
        reject(asStorageError(request.error));
      }
    };
    request.onsuccess = () => resolve(request.result);
  });
}

/**
 * Asks the browser to keep the app's data instead of clearing it under storage pressure.
 * @returns {Promise<boolean | null>} Whether it agreed, or null where the browser can't be asked.
 */
export async function requestPersistence() {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return null;
  try {
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}
