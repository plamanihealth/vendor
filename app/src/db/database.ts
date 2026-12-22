import * as SQLite from 'expo-sqlite';

const DATABASE_NAME = 'plamani.db';

let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;
let writeQueue: Promise<void> = Promise.resolve();

async function tableExists(
  db: SQLite.SQLiteDatabase,
  tableName: string
): Promise<boolean> {
  const row = await db.getFirstAsync<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name = ? LIMIT 1`,
    tableName
  );
  return Boolean(row);
}

async function getTableColumns(
  db: SQLite.SQLiteDatabase,
  tableName: string
): Promise<Set<string>> {
  const cols = await db.getAllAsync<{ name: string }>(
    `PRAGMA table_info(${tableName})`
  );
  return new Set(cols.map((col) => col.name));
}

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

    CREATE TABLE IF NOT EXISTS my_contacts (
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

    CREATE INDEX IF NOT EXISTS idx_my_contacts_phone_int64
      ON my_contacts(phone_int64);
    CREATE INDEX IF NOT EXISTS idx_my_contacts_active
      ON my_contacts(deleted_at, name);

    CREATE TABLE IF NOT EXISTS call_logs (
      id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL,
      contact_id TEXT NOT NULL,
      os_call_key TEXT,
      direction TEXT NOT NULL,
      duration_seconds INTEGER NOT NULL DEFAULT 0,
      called_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'SYNCED',
      deleted_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS contact_notes (
      id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL,
      contact_id TEXT,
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

    CREATE TABLE IF NOT EXISTS sync_outbox (
      id TEXT PRIMARY KEY NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      operation TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING',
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
      contact_id TEXT,
      calendar_id TEXT NOT NULL,
      calendar_event_id TEXT NOT NULL,
      synced_follow_up_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  // Non-destructive upgrade migrations from legacy vendors / vendor_notes / vendor_id schema
  if (await tableExists(db, 'vendors')) {
    const legacyVendorCols = await getTableColumns(db, 'vendors');
    const alterStatements: Array<{ column: string; sql: string }> = [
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
    for (const item of alterStatements) {
      if (!legacyVendorCols.has(item.column)) {
        await db.execAsync(item.sql);
      }
    }

    await db.execAsync(`
      INSERT OR IGNORE INTO my_contacts (
        id, user_id, name, company_name, memory_tag,
        phone_raw, phone_e164, phone_int64, services_json,
        last_note_snippet, avatar_tone, location, payment_terms,
        owner_name, owner_company_name, owner_services_json, owner_avatar_url,
        sync_status, deleted_at, created_at, updated_at
      )
      SELECT
        id, user_id, name, company_name, memory_tag,
        phone_raw, phone_e164, phone_int64, services_json,
        last_note_snippet, avatar_tone, location, payment_terms,
        owner_name, owner_company_name, owner_services_json, owner_avatar_url,
        sync_status, deleted_at, created_at, updated_at
      FROM vendors;
      DROP TABLE vendors;
    `);
  }

  const callLogCols = await getTableColumns(db, 'call_logs');
  if (callLogCols.has('vendor_id') && !callLogCols.has('contact_id')) {
    await db.execAsync(`
      DROP INDEX IF EXISTS idx_call_logs_os_key;
      DROP INDEX IF EXISTS idx_call_logs_vendor;
      CREATE TABLE call_logs_next (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        contact_id TEXT NOT NULL,
        os_call_key TEXT,
        direction TEXT NOT NULL,
        duration_seconds INTEGER NOT NULL DEFAULT 0,
        called_at TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'SYNCED',
        deleted_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      INSERT INTO call_logs_next (
        id, user_id, contact_id, os_call_key, direction, duration_seconds,
        called_at, sync_status, deleted_at, created_at, updated_at
      )
      SELECT
        id, user_id, vendor_id, os_call_key, direction, duration_seconds,
        called_at, sync_status, deleted_at, created_at, updated_at
      FROM call_logs;
      DROP TABLE call_logs;
      ALTER TABLE call_logs_next RENAME TO call_logs;
    `);
  }

  await db.execAsync(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_call_logs_os_key
      ON call_logs(os_call_key)
      WHERE os_call_key IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_call_logs_contact
      ON call_logs(contact_id, called_at DESC);
  `);

  if (await tableExists(db, 'vendor_notes')) {
    const legacyNoteCols = await getTableColumns(db, 'vendor_notes');
    if (!legacyNoteCols.has('follow_up_at')) {
      await db.execAsync('ALTER TABLE vendor_notes ADD COLUMN follow_up_at TEXT;');
    }
    if (!legacyNoteCols.has('follow_up_status')) {
      await db.execAsync('ALTER TABLE vendor_notes ADD COLUMN follow_up_status TEXT;');
    }
    await db.execAsync(`
      INSERT OR IGNORE INTO contact_notes (
        id, user_id, contact_id, call_log_id, content, noted_at,
        follow_up_at, follow_up_status, sync_status, deleted_at, created_at, updated_at
      )
      SELECT
        id, user_id, vendor_id, call_log_id, content, noted_at,
        follow_up_at, follow_up_status, sync_status, deleted_at, created_at, updated_at
      FROM vendor_notes;
      DROP TABLE vendor_notes;
    `);
  }

  await db.execAsync(`
    CREATE INDEX IF NOT EXISTS idx_contact_notes_call
      ON contact_notes(call_log_id, noted_at ASC);
    CREATE INDEX IF NOT EXISTS idx_contact_notes_contact
      ON contact_notes(contact_id, noted_at DESC);
    CREATE INDEX IF NOT EXISTS idx_contact_notes_followup
      ON contact_notes(user_id, deleted_at, follow_up_status, follow_up_at);
  `);

  const calendarCols = await getTableColumns(db, 'follow_up_calendar_events');
  if (calendarCols.has('vendor_id') && !calendarCols.has('contact_id')) {
    await db.execAsync(`
      DROP INDEX IF EXISTS idx_followup_calendar_vendor;
      CREATE TABLE follow_up_calendar_events_next (
        note_id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        contact_id TEXT,
        calendar_id TEXT NOT NULL,
        calendar_event_id TEXT NOT NULL,
        synced_follow_up_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      INSERT INTO follow_up_calendar_events_next (
        note_id, user_id, contact_id, calendar_id, calendar_event_id, synced_follow_up_at, updated_at
      )
      SELECT
        note_id, user_id, vendor_id, calendar_id, calendar_event_id, synced_follow_up_at, updated_at
      FROM follow_up_calendar_events;
      DROP TABLE follow_up_calendar_events;
      ALTER TABLE follow_up_calendar_events_next RENAME TO follow_up_calendar_events;
    `);
  }

  await db.execAsync(`
    CREATE INDEX IF NOT EXISTS idx_followup_calendar_contact
      ON follow_up_calendar_events(contact_id);
  `);

  // Ensure legacy sync_outbox tables have explicit status column
  const outboxCols = await getTableColumns(db, 'sync_outbox');
  if (!outboxCols.has('status')) {
    await db.execAsync(
      "ALTER TABLE sync_outbox ADD COLUMN status TEXT NOT NULL DEFAULT 'PENDING';"
    );
  }

  // Migrate any legacy pending outbox items and sync cursor keys cleanly
  await db.execAsync(`
    UPDATE sync_outbox SET entity_type = 'CONTACT' WHERE entity_type = 'VENDOR';
    UPDATE OR IGNORE sync_meta
      SET key = 'contacts_last_pulled_at'
      WHERE key = 'vendors_last_pulled_at';
    DELETE FROM sync_meta WHERE key = 'vendors_last_pulled_at';
  `);

  const legacyOutboxRows = await db.getAllAsync<{
    id: string;
    payload_json: string;
  }>(
    `SELECT id, payload_json FROM sync_outbox WHERE payload_json LIKE '%"vendorId"%'`
  );
  for (const row of legacyOutboxRows) {
    try {
      const parsed = JSON.parse(row.payload_json) as Record<string, unknown>;
      if (parsed.payload && typeof parsed.payload === 'object') {
        const inner = parsed.payload as Record<string, unknown>;
        if ('vendorId' in inner) {
          inner.contactId = inner.vendorId;
          delete inner.vendorId;
          await db.runAsync(
            `UPDATE sync_outbox SET payload_json = ? WHERE id = ?`,
            JSON.stringify(parsed),
            row.id
          );
        }
      }
    } catch {
      // Ignore malformed rows safely
    }
  }

  // Lightweight SQLite cleanup step to sanitize existing local rows containing dummy artifacts
  await db.execAsync(`
    UPDATE my_contacts SET services_json = '[]' WHERE services_json LIKE '%B2B Supplier%';
    UPDATE my_contacts SET payment_terms = NULL WHERE payment_terms = 'Net 30 Days';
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
      DELETE FROM contact_notes;
      DELETE FROM call_logs;
      DELETE FROM my_contacts;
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
