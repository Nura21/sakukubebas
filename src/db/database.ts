import { Capacitor } from '@capacitor/core';
import type { Database as SqlJsDatabase, SqlValue } from 'sql.js';

import initSqlRaw from './v1_init.sql?raw';

const DB_NAME = 'sakubebas_v1';
const IDB_NAME = 'SakuBebasSQLiteStore';
const IDB_STORE = 'databases';
const IDB_KEY = 'sakubebas_v1_bytes';

export interface DbAdapter {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  run(sql: string, params?: unknown[]): Promise<void>;
  exec(sql: string): Promise<void>;
  transaction<T>(fn: () => Promise<T>): Promise<T>;
}

/**
 * FIFO async mutex that serializes write transactions so concurrent
 * async operations never interleave BEGIN/COMMIT/ROLLBACK statements.
 */
function createAsyncMutex() {
  let queue: Promise<void> = Promise.resolve();

  return async function runExclusive<T>(task: () => Promise<T>): Promise<T> {
    let release!: () => void;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    const prev = queue;
    queue = prev.then(() => next);
    await prev;
    try {
      return await task();
    } finally {
      release();
    }
  };
}

let adapterInstance: DbAdapter | null = null;
let initPromise: Promise<DbAdapter> | null = null;
let webDbRef: SqlJsDatabase | null = null;

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function loadWebDbBytes(): Promise<Uint8Array | null> {
  const idb = await openIdb();
  if (!idb) return null;
  return new Promise((resolve) => {
    try {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);
      req.onsuccess = () => {
        const val = req.result;
        if (val instanceof Uint8Array) {
          resolve(val);
        } else if (val instanceof ArrayBuffer) {
          resolve(new Uint8Array(val));
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function saveWebDbBytes(bytes: Uint8Array): Promise<void> {
  const idb = await openIdb();
  if (!idb) return;
  return new Promise((resolve) => {
    try {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(bytes, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function createNativeAdapter(): Promise<DbAdapter> {
  const { CapacitorSQLite, SQLiteConnection } = await import('@capacitor-community/sqlite');
  const sqlite = new SQLiteConnection(CapacitorSQLite);
  const ret = await sqlite.checkConnectionsConsistency();
  const isConn = (await sqlite.isConnection(DB_NAME, false)).result;

  const db =
    ret.result && isConn
      ? await sqlite.retrieveConnection(DB_NAME, false)
      : await sqlite.createConnection(DB_NAME, false, 'no-encryption', 1, false);

  await db.open();
  // Native Android already enables foreign keys in open(); enable WAL outside any transaction
  try {
    await db.query('PRAGMA journal_mode = WAL;');
  } catch {
    // Non-fatal if platform does not allow WAL switch
  }
  // Normalize CRLF -> LF because @capacitor-community/sqlite splits execute() on ";\n"
  const normalizedInitSql = initSqlRaw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  await db.execute(normalizedInitSql, true);

  const runExclusive = createAsyncMutex();
  let inTx = false;

  const adapter: DbAdapter = {
    async query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
      const res = await db.query(sql, params);
      return (res.values ?? []) as T[];
    },
    async run(sql: string, params: unknown[] = []): Promise<void> {
      await db.run(sql, params, !inTx);
    },
    async exec(sql: string): Promise<void> {
      await db.execute(sql.replace(/\r\n/g, '\n').replace(/\r/g, '\n'), !inTx);
    },
    async transaction<T>(fn: () => Promise<T>): Promise<T> {
      return runExclusive(async () => {
        inTx = true;
        await db.beginTransaction();
        try {
          const result = await fn();
          await db.commitTransaction();
          return result;
        } catch (err) {
          try {
            const active = await db.isTransactionActive();
            if (active.result) {
              await db.rollbackTransaction();
            }
          } catch {
            // ignore rollback error when already rolled back
          }
          throw err;
        } finally {
          inTx = false;
        }
      });
    },
  };

  return adapter;
}

function toSqlParams(params?: unknown[]): SqlValue[] | undefined {
  if (!params || params.length === 0) return undefined;
  return params.map((p) => {
    if (p === undefined || p === null) return null;
    if (typeof p === 'boolean') return p ? 1 : 0;
    if (typeof p === 'number' || typeof p === 'string' || p instanceof Uint8Array) return p;
    return String(p);
  });
}

async function createWebAdapter(): Promise<DbAdapter> {
  const isVitest = typeof process !== 'undefined' && Boolean(process.env?.VITEST);
  const [sqlJsModule, wasmUrlModule] = await Promise.all([
    import('sql.js'),
    isVitest ? Promise.resolve(null) : import('sql.js/dist/sql-wasm-browser.wasm?url'),
  ]);

  const rawExport = sqlJsModule.default;
  const loader =
    typeof rawExport === 'function' ? rawExport : (rawExport as unknown as { default: typeof rawExport }).default;

  const SQL = await loader({
    locateFile: (file: string) => {
      if (isVitest) {
        return `node_modules/sql.js/dist/${file}`;
      }
      if (wasmUrlModule?.default) {
        return wasmUrlModule.default;
      }
      return `/assets/${file}`;
    },
  });

  const saved = isVitest ? null : await loadWebDbBytes();
  const db = saved ? new SQL.Database(saved) : new SQL.Database();
  webDbRef = db;

  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(initSqlRaw);

  if (!isVitest) {
    await saveWebDbBytes(db.export());
  }

  const runExclusive = createAsyncMutex();
  let inTx = false;

  const persistIfNeeded = async () => {
    if (!inTx && !isVitest) {
      await saveWebDbBytes(db.export());
    }
  };

  const adapter: DbAdapter = {
    async query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
      const stmt = db.prepare(sql);
      try {
        const bound = toSqlParams(params);
        if (bound) {
          stmt.bind(bound);
        }
        const rows: T[] = [];
        while (stmt.step()) {
          rows.push(stmt.getAsObject() as T);
        }
        return rows;
      } finally {
        stmt.free();
      }
    },
    async run(sql: string, params: unknown[] = []): Promise<void> {
      const bound = toSqlParams(params);
      db.run(sql, bound);
      await persistIfNeeded();
    },
    async exec(sql: string): Promise<void> {
      db.exec(sql);
      await persistIfNeeded();
    },
    async transaction<T>(fn: () => Promise<T>): Promise<T> {
      return runExclusive(async () => {
        inTx = true;
        db.exec('BEGIN TRANSACTION;');
        try {
          const result = await fn();
          db.exec('COMMIT;');
          inTx = false;
          await persistIfNeeded();
          return result;
        } catch (err) {
          try {
            db.exec('ROLLBACK;');
          } catch {
            // ignore rollback error when already rolled back
          }
          inTx = false;
          throw err;
        }
      });
    },
  };

  return adapter;
}

export async function getDatabase(): Promise<DbAdapter> {
  if (adapterInstance) return adapterInstance;
  if (!initPromise) {
    initPromise = (async () => {
      try {
        const adapter = Capacitor.isNativePlatform() ? await createNativeAdapter() : await createWebAdapter();
        adapterInstance = adapter;
        return adapter;
      } catch (err) {
        initPromise = null;
        throw err;
      }
    })();
  }
  return initPromise;
}

export async function resetDatabaseForTesting(): Promise<void> {
  if (webDbRef) {
    webDbRef.close();
    webDbRef = null;
  }
  adapterInstance = null;
  initPromise = null;
  await getDatabase();
}
