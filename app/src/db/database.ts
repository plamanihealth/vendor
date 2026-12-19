import * as SQLite from 'expo-sqlite';

const DATABASE_NAME = 'plamani.db';

let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;
let writeQueue: Promise<void> = Promise.resolve();

async function openAndInitializeDatabase(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);

  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA foreign_keys = ON;
  `);

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS user_profile (
      id TEXT PRIMARY KEY NOT NULL,
      google_sub TEXT,
      email TEXT NOT NULL,
      name TEXT NOT NULL,
      avatar_url TEXT,
      company_name TEXT,
      industry_tag TEXT,
      phone TEXT,
      services_json TEXT NOT NULL DEFAULT '[]',
      call_logs_cleared_before TEXT,
      sync_status TEXT NOT NULL DEFAULT 'SYNCED',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vendors (
      id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      company_name TEXT,
      memory_tag TEXT,
      phone_raw TEXT NOT NULL,
      phone_e164 TEXT NOT NULL,
      phone_int64 INTEGER NOT NULL,
      services_json TEXT NOT NULL DEFAULT '[]',
      last_note_snippet TEXT,
      avatar_tone TEXT,
      location TEXT,
      payment_terms TEXT,
      owner_name TEXT,
      owner_company_name TEXT,
      owner_services_json TEXT NOT NULL DEFAULT '[]',
      owner_avatar_url TEXT,
      sync_status TEXT NOT NULL DEFAULT 'SYNCED',
      deleted_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_vendors_phone_int64
      ON vendors(phone_int64);
    CREATE INDEX IF NOT EXISTS idx_vendors_active
      ON vendors(deleted_at, name);

    CREATE TABLE IF NOT EXISTS call_logs (
      id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL,
      vendor_id TEXT NOT NULL,
      os_call_key TEXT,
      direction TEXT NOT NULL,
      duration_seconds INTEGER NOT NULL DEFAULT 0,
      called_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'SYNCED',
      deleted_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_call_logs_os_key
      ON call_logs(os_call_key)
      WHERE os_call_key IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_call_logs_vendor
      ON call_logs(vendor_id, called_at DESC);

    CREATE TABLE IF NOT EXISTS vendor_notes (
      id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL,
      vendor_id TEXT NOT NULL,
      call_log_id TEXT,
      content TEXT NOT NULL,
      noted_at TEXT NOT NULL,
      follow_up_at TEXT,
      follow_up_status TEXT,
      sync_status TEXT NOT NULL DEFAULT 'SYNCED',
      deleted_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_vendor_notes_call
      ON vendor_notes(call_log_id, noted_at ASC);
    CREATE INDEX IF NOT EXISTS idx_vendor_notes_vendor
      ON vendor_notes(vendor_id, noted_at DESC);
    CREATE INDEX IF NOT EXISTS idx_vendor_notes_followup
      ON vendor_notes(user_id, deleted_at, follow_up_status, follow_up_at);

    CREATE TABLE IF NOT EXISTS sync_outbox (
      id TEXT PRIMARY KEY NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      operation TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      retry_count INTEGER NOT NULL DEFAULT 0,
      last_error TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_sync_outbox_created
      ON sync_outbox(created_at ASC);

    CREATE TABLE IF NOT EXISTS sync_meta (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS follow_up_calendar_events (
      note_id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL,
      vendor_id TEXT NOT NULL,
      calendar_id TEXT NOT NULL,
      calendar_event_id TEXT NOT NULL,
      synced_follow_up_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_followup_calendar_vendor
      ON follow_up_calendar_events(vendor_id);
  `);

  // Additive schema migration for existing installs
  const vendorColumns = await db.getAllAsync<{ name: string }>(
    'PRAGMA table_info(vendors)'
  );
  const existingCols = new Set(vendorColumns.map((col) => col.name));
  const ownerAlterStatements: Array<{ column: string; sql: string }> = [
    { column: 'owner_name', sql: 'ALTER TABLE vendors ADD COLUMN owner_name TEXT;' },
    {
      column: 'owner_company_name',
      sql: 'ALTER TABLE vendors ADD COLUMN owner_company_name TEXT;',
    },
    {
      column: 'owner_services_json',
      sql: "ALTER TABLE vendors ADD COLUMN owner_services_json TEXT NOT NULL DEFAULT '[]';",
    },
    {
      column: 'owner_avatar_url',
      sql: 'ALTER TABLE vendors ADD COLUMN owner_avatar_url TEXT;',
    },
  ];
  for (const item of ownerAlterStatements) {
    if (!existingCols.has(item.column)) {
      await db.execAsync(item.sql);
    }
  }

  const noteColumns = await db.getAllAsync<{ name: string }>(
    'PRAGMA table_info(vendor_notes)'
  );
  const existingNoteCols = new Set(noteColumns.map((col) => col.name));
  const noteAlterStatements: Array<{ column: string; sql: string }> = [
    { column: 'follow_up_at', sql: 'ALTER TABLE vendor_notes ADD COLUMN follow_up_at TEXT;' },
    {
      column: 'follow_up_status',
      sql: 'ALTER TABLE vendor_notes ADD COLUMN follow_up_status TEXT;',
    },
  ];
  for (const item of noteAlterStatements) {
    if (!existingNoteCols.has(item.column)) {
      await db.execAsync(item.sql);
    }
  }
  await db.execAsync(
    'CREATE INDEX IF NOT EXISTS idx_vendor_notes_followup ON vendor_notes(user_id, deleted_at, follow_up_status, follow_up_at);'
  );

  // Lightweight SQLite cleanup step to sanitize existing local rows containing dummy artifacts
  await db.execAsync(`
    UPDATE vendors SET company_name = NULL WHERE company_name LIKE '% Enterprises';
    UPDATE vendors SET services_json = '[]' WHERE services_json LIKE '%B2B Supplier%';
    UPDATE vendors SET payment_terms = NULL WHERE payment_terms = 'Net 30 Days';
  `);

  return db;
}

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!initPromise) {
    initPromise = openAndInitializeDatabase().catch((error) => {
      initPromise = null;
      throw error;
    });
  }
  return initPromise;
}

/**
 * Serializes all SQLite write operations through a single sequential promise queue
 * so overlapping UI actions and background sync never trigger SQLITE_BUSY (Error code 5).
 */
export async function runSerializedDbWrite<T>(
  task: (db: SQLite.SQLiteDatabase) => Promise<T>
): Promise<T> {
  const run = writeQueue.then(async () => {
    const db = await getDatabase();
    return task(db);
  });

  writeQueue = run.then(
    () => undefined,
    () => undefined
  );

  return run;
}

/**
 * Runs an exclusive write transaction serialized on the shared write queue.
 */
export async function runWriteTransaction<T>(
  task: (txn: SQLite.SQLiteDatabase) => Promise<T>
): Promise<T> {
  return runSerializedDbWrite(async (db) => {
    let result!: T;
    await db.withExclusiveTransactionAsync(async (txn) => {
      result = await task(txn);
    });
    return result;
  });
}

export async function clearAllDatabaseTables(): Promise<void> {
  await runSerializedDbWrite(async (db) => {
    await db.execAsync(`
      DELETE FROM sync_outbox;
      DELETE FROM sync_meta;
      DELETE FROM follow_up_calendar_events;
      DELETE FROM vendor_notes;
      DELETE FROM call_logs;
      DELETE FROM vendors;
      DELETE FROM user_profile;
    `);
  });
}

export async function getSyncMeta(key: string): Promise<string | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM sync_meta WHERE key = ? LIMIT 1',
    key
  );
  return row?.value ?? null;
}

export async function setSyncMeta(key: string, value: string): Promise<void> {
  await runSerializedDbWrite(async (db) => {
    await db.runAsync(
      `INSERT INTO sync_meta (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      key,
      value
    );
  });
}
