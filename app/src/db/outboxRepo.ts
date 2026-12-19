import type * as SQLite from 'expo-sqlite';

import { generateUuid } from '../utils/uuid';
import { getDatabase, runSerializedDbWrite } from './database';

export type OutboxEntityType = 'PROFILE' | 'CONTACT' | 'CALL_LOG' | 'NOTE';
export type OutboxOperation = 'CREATE' | 'UPDATE' | 'DELETE';

export interface SyncOutboxRow {
  id: string;
  entityType: OutboxEntityType;
  entityId: string;
  operation: OutboxOperation;
  payloadJson: string;
  createdAt: string;
  retryCount: number;
  lastError: string | null;
}

interface RawSyncOutboxRow {
  id: string;
  entity_type: string;
  entity_id: string;
  operation: string;
  payload_json: string;
  created_at: string;
  retry_count: number;
  last_error: string | null;
}

export type SqlExecutor = Pick<SQLite.SQLiteDatabase, 'runAsync'>;

export async function enqueueOutboxEvent(
  executor: SqlExecutor,
  params: {
    entityType: OutboxEntityType;
    entityId: string;
    operation: OutboxOperation;
    payload: Record<string, unknown>;
    createdAt?: string;
  }
): Promise<string> {
  const mutationId = generateUuid();
  const createdAt = params.createdAt ?? new Date().toISOString();

  await executor.runAsync(
    `INSERT INTO sync_outbox (
       id, entity_type, entity_id, operation, payload_json, created_at, retry_count, last_error
     ) VALUES (?, ?, ?, ?, ?, ?, 0, NULL)`,
    mutationId,
    params.entityType,
    params.entityId,
    params.operation,
    JSON.stringify(params.payload),
    createdAt
  );

  return mutationId;
}

export async function getPendingOutboxItems(): Promise<SyncOutboxRow[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<RawSyncOutboxRow>(
    `SELECT id, entity_type, entity_id, operation, payload_json, created_at, retry_count, last_error
     FROM sync_outbox
     ORDER BY created_at ASC, rowid ASC`
  );

  return rows.map((row) => ({
    id: row.id,
    entityType: row.entity_type as OutboxEntityType,
    entityId: row.entity_id,
    operation: row.operation as OutboxOperation,
    payloadJson: row.payload_json,
    createdAt: row.created_at,
    retryCount: row.retry_count,
    lastError: row.last_error,
  }));
}

export async function getPendingOutboxCount(): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM sync_outbox'
  );
  return row?.count ?? 0;
}

export async function hasPendingOutboxForEntity(
  entityType: OutboxEntityType
): Promise<boolean> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM sync_outbox WHERE entity_type = ?',
    entityType
  );
  return (row?.count ?? 0) > 0;
}

export async function deleteOutboxItems(ids: string[]): Promise<void> {
  if (ids.length === 0) {
    return;
  }
  const placeholders = ids.map(() => '?').join(', ');
  await runSerializedDbWrite(async (db) => {
    await db.runAsync(
      `DELETE FROM sync_outbox WHERE id IN (${placeholders})`,
      ...ids
    );
  });
}

export async function recordOutboxError(
  id: string,
  errorMessage: string
): Promise<void> {
  await runSerializedDbWrite(async (db) => {
    await db.runAsync(
      `UPDATE sync_outbox
       SET retry_count = retry_count + 1,
           last_error = ?
       WHERE id = ?`,
      errorMessage,
      id
    );
  });
}

export async function getLatestOutboxError(): Promise<string | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ last_error: string | null }>(
    `SELECT last_error FROM sync_outbox
     WHERE last_error IS NOT NULL
     ORDER BY created_at ASC, rowid ASC
     LIMIT 1`
  );
  return row?.last_error ?? null;
}
