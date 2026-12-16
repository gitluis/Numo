// @ts-check
// Reading and writing records. Every record keeps a stable ID, an updated_at time
// set on every write, and a deleted_on time instead of being removed.
import { storeSpec } from './schema.js';
import { done, committed, asStorageError } from './db.js';

/**
 * A row in any store. `id` is absent only in app_settings, keyed by `key`.
 * `updated_at` and `deleted_on` are ISO 8601 instants.
 * @typedef {Record<string, unknown> & { id?: string, updated_at?: string, deleted_on?: string | null }} StoredRecord
 */

/** @returns {string} The current instant, as ISO 8601. */
export function nowIso() {
  return new Date().toISOString();
}

/** @returns {string} A new stable ID. */
export function newId() {
  return crypto.randomUUID();
}

/**
 * Whether a record is live: present and not marked deleted.
 * @param {StoredRecord | undefined} record
 * @returns {record is StoredRecord}
 */
export function isLive(record) {
  return record !== undefined && (record.deleted_on === undefined || record.deleted_on === null);
}

/**
 * The record as it will be saved: an ID if its store uses `id` and it has none,
 * `updated_at` set to now, and `deleted_on` kept or set to null. Never changes an ID.
 * @param {string} storeName
 * @param {Record<string, unknown>} record
 * @param {{ now: string, makeId: () => string }} clock
 * @returns {StoredRecord}
 */
export function stamp(storeName, record, clock) {
  const spec = storeSpec(storeName);
  /** @type {StoredRecord} */
  const saved = { ...record, updated_at: clock.now };
  if (spec.keyPath === 'id' && (saved.id === undefined || saved.id === null || saved.id === '')) {
    saved.id = clock.makeId();
  }
  const keyFields = Array.isArray(spec.keyPath) ? spec.keyPath : [spec.keyPath];
  for (const field of keyFields) {
    if (saved[field] === undefined || saved[field] === null || saved[field] === '') {
      throw new TypeError(`A ${storeName} record needs ${field}`);
    }
  }
  if (saved.deleted_on === undefined) saved.deleted_on = null;
  return saved;
}

/**
 * Saves a record, new or changed, and gives it back as saved.
 * @param {IDBDatabase} db
 * @param {string} storeName
 * @param {Record<string, unknown>} record
 * @returns {Promise<StoredRecord>}
 */
export async function put(db, storeName, record) {
  const saved = stamp(storeName, record, { now: nowIso(), makeId: newId });
  try {
    const transaction = db.transaction(storeName, 'readwrite');
    transaction.objectStore(storeName).put(saved);
    await committed(transaction);
  } catch (error) {
    throw asStorageError(error);
  }
  return saved;
}

/**
 * One live record by its key, or undefined if it is missing or deleted.
 * @param {IDBDatabase} db
 * @param {string} storeName
 * @param {IDBValidKey} key
 * @returns {Promise<StoredRecord | undefined>}
 */
export async function get(db, storeName, key) {
  const record = await getAny(db, storeName, key);
  return isLive(record) ? record : undefined;
}

/**
 * One record by its key, deleted or not. For undo and sync.
 * @param {IDBDatabase} db
 * @param {string} storeName
 * @param {IDBValidKey} key
 * @returns {Promise<StoredRecord | undefined>}
 */
export async function getAny(db, storeName, key) {
  try {
    return await done(db.transaction(storeName, 'readonly').objectStore(storeName).get(key));
  } catch (error) {
    throw asStorageError(error);
  }
}

/**
 * Every live record in a store, or only those whose `index` equals `value`.
 * @param {IDBDatabase} db
 * @param {string} storeName
 * @param {{ index: string, value: IDBValidKey }} [where]
 * @returns {Promise<StoredRecord[]>}
 */
export async function list(db, storeName, where) {
  try {
    const store = db.transaction(storeName, 'readonly').objectStore(storeName);
    /** @type {StoredRecord[]} */
    const records = where
      ? await done(store.index(where.index).getAll(where.value))
      : await done(store.getAll());
    return records.filter(isLive);
  } catch (error) {
    throw asStorageError(error);
  }
}

/**
 * Marks a record deleted. It stays in the store, so sync can carry the delete and
 * it can be undone; reads skip it. Stores kept forever refuse.
 * @param {IDBDatabase} db
 * @param {string} storeName
 * @param {IDBValidKey} key
 * @returns {Promise<StoredRecord | undefined>} The marked record, or undefined if there was none.
 */
export async function remove(db, storeName, key) {
  if (storeSpec(storeName).keepForever) throw new TypeError(`${storeName} rows are never deleted`);
  return setDeleted(db, storeName, key, true);
}

/**
 * Clears a record's delete marker, bringing it back.
 * @param {IDBDatabase} db
 * @param {string} storeName
 * @param {IDBValidKey} key
 * @returns {Promise<StoredRecord | undefined>}
 */
export async function undelete(db, storeName, key) {
  return setDeleted(db, storeName, key, false);
}

/**
 * @param {IDBDatabase} db
 * @param {string} storeName
 * @param {IDBValidKey} key
 * @param {boolean} deleted
 * @returns {Promise<StoredRecord | undefined>}
 */
async function setDeleted(db, storeName, key, deleted) {
  try {
    const transaction = db.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);
    /** @type {StoredRecord | undefined} */
    const record = await done(store.get(key));
    /** @type {StoredRecord | undefined} */
    let saved;
    if (record && isLive(record) === deleted) {
      const now = nowIso();
      saved = { ...record, deleted_on: deleted ? now : null, updated_at: now };
      store.put(saved);
    }
    await committed(transaction);
    return saved ?? record;
  } catch (error) {
    throw asStorageError(error);
  }
}
