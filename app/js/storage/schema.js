// @ts-check
// The shape of the on-device database: its version, its stores and how it migrates.
// Store names follow the data model in the design and never use the app's name.
// Version 1 holds only the stores the Accounts page needs; each later page adds
// its own stores with a new version and a migration.

/** The database's schema version. Every change to its shape bumps this and adds a migration. */
export const SCHEMA_VERSION = 1;

/** The database's name, generic so a rename of the app touches no saved data. */
export const DATABASE_NAME = 'personal-ledger';

/**
 * @typedef {object} IndexSpec
 * @property {string} name
 * @property {string | string[]} keyPath
 */

/**
 * @typedef {object} StoreSpec
 * @property {string} name
 * @property {string | string[]} keyPath The stable ID: `id`, or the store's natural key.
 * @property {IndexSpec[]} indexes
 * @property {boolean} [keepForever] Rows are never marked deleted.
 */

/** @type {readonly StoreSpec[]} */
export const STORES = Object.freeze([
  { name: 'accounts', keyPath: 'id', indexes: [] },
  {
    name: 'starting_balance_history',
    keyPath: 'id',
    indexes: [{ name: 'account_id', keyPath: 'account_id' }],
    keepForever: true,
  },
]);

/** Every store's name, in one list, so Backup, Restore and Start over can't miss one. */
export const STORE_NAMES = Object.freeze(STORES.map((store) => store.name));

/**
 * @param {string} name
 * @returns {StoreSpec}
 */
export function storeSpec(name) {
  const spec = STORES.find((store) => store.name === name);
  if (!spec) throw new Error(`Unknown store: ${name}`);
  return spec;
}

/**
 * @callback Migration
 * @param {IDBDatabase} db
 * @param {IDBTransaction} transaction The upgrade transaction.
 * @returns {void}
 */

/**
 * Migrations by the version they lead to. Version N's migration turns a version N-1
 * database into a version N one. Each new version adds one here, with a test that
 * opens a database saved at the version before and checks its data afterwards.
 * @type {Readonly<Record<number, Migration>>}
 */
export const MIGRATIONS = Object.freeze({
  1: (db) => {
    for (const spec of STORES) {
      const store = db.createObjectStore(spec.name, { keyPath: spec.keyPath });
      for (const index of spec.indexes) store.createIndex(index.name, index.keyPath);
    }
  },
});

/**
 * The versions a database at `from` must pass through to reach `to`, in order.
 * @param {number} from
 * @param {number} to
 * @returns {number[]}
 */
export function migrationSteps(from, to) {
  /** @type {number[]} */
  const steps = [];
  for (let version = from + 1; version <= to; version += 1) {
    if (!MIGRATIONS[version]) throw new Error(`No migration to schema version ${version}`);
    steps.push(version);
  }
  return steps;
}
