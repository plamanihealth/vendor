import NetInfo, { type NetInfoSubscription } from '@react-native-community/netinfo';
import { AppState, type EventSubscription } from 'react-native';
import {
  ApiError,
  deleteContactById,
  getActiveContactsList,
  getAuthToken,
  getMe,
  isInvalidSessionApiError,
  patchMe,
  pullCallLogsSync,
  pullContactsSync,
  pullNotesSync,
  pushCallLogsSync,
  pushContactsSync,
  pushNotesSync,
  type SyncMutationRequest,
} from '../api/client';
import { callLogRepo } from '../db/callLogRepo';
import { contactRepo } from '../db/contactRepo';
import { getSyncMeta, setSyncMeta } from '../db/database';
import { noteRepo } from '../db/noteRepo';
import {
  deleteOutboxItems,
  dismissFailedOutboxItem,
  getFailedOutboxItems,
  getPendingOutboxCount,
  getPendingOutboxItems,
  getRetryableOutboxCount,
  markOutboxItemStatus,
  type OutboxStatus,
  recordOutboxError,
  retryFailedOutboxItems,
  type SyncOutboxRow,
} from '../db/outboxRepo';
import { mapApiUserToUser, profileRepo } from '../db/profileRepo';
import type { FollowUpStatus } from '../models/CallLog';
import type { User } from '../models/User';
import { CallerIdBridge } from '../native/CallerIdBridge';
import { logger } from '../utils/logger';

const META_CONTACT_LAST_PULLED_AT = 'contacts_last_pulled_at';
const META_CALL_LOG_LAST_PULLED_AT = 'call_logs_last_pulled_at';
const META_NOTE_LAST_PULLED_AT = 'notes_last_pulled_at';

const MAX_REFLUSH_ROUNDS = 3;
const BASE_RECONNECT_RETRY_DELAY_MS = 2500;
const MAX_RECONNECT_RETRY_DELAY_MS = 60_000;
const MAX_PERMANENT_ERROR_RETRIES = 2;
const OWNER_PROFILE_REFRESH_MIN_INTERVAL_MS = 10 * 60 * 1000;

export interface SyncListenerCallbacks {
  onProfileSynced?: (user: User) => void;
  onDataSynced?: () => Promise<void> | void;
  onPendingCountChanged?: (count: number) => void;
  onSyncStateChanged?: (isSyncing: boolean) => void;
  onUnauthorized?: () => Promise<void> | void;
}

export interface FlushOutboxOptions {
  bypassReachabilityCheck?: boolean;
}

interface StoredMutationEnvelope<TPayload> {
  id: string;
  clientUpdatedAt: string;
  payload?: TPayload;
}

function parseJsonPayload<T>(raw: string): T {
  return JSON.parse(raw) as T;
}

function buildSyncMutation<TPayload>(
  row: SyncOutboxRow
): SyncMutationRequest<TPayload> {
  const envelope = parseJsonPayload<StoredMutationEnvelope<TPayload>>(row.payloadJson);
  return {
    mutationId: row.id,
    op: row.operation === 'DELETE' ? 'DELETE' : 'UPSERT',
    id: envelope.id || row.entityId,
    clientUpdatedAt: envelope.clientUpdatedAt || row.createdAt,
    ...(row.operation === 'DELETE' || envelope.payload === undefined
      ? {}
      : { payload: envelope.payload }),
  };
}

function isSplittableClientError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    !isInvalidSessionApiError(error) &&
    error.status >= 400 &&
    error.status < 500 &&
    error.status !== 408 &&
    error.status !== 429
  );
}

function isUnrecoverableSingleItemError(error: unknown): boolean {
  if (!(error instanceof ApiError) || isInvalidSessionApiError(error)) {
    return false;
  }
  return error.status === 404;
}

function classifyTerminalRowFailure(
  error: unknown,
  row: SyncOutboxRow
): OutboxStatus | null {
  if (!(error instanceof ApiError) || isInvalidSessionApiError(error)) {
    return null;
  }
  if (error.status === 409) {
    return 'CONFLICT';
  }
  if (error.status === 403) {
    return 'FAILED';
  }
  if (
    (error.status === 400 || error.status === 422) &&
    row.retryCount >= MAX_PERMANENT_ERROR_RETRIES
  ) {
    return 'FAILED';
  }
  return null;
}

class SyncManagerImpl {
  private sessionEpoch = 0;
  private activeIngestPromise: Promise<number> | null = null;
  private activeFlushPromise: Promise<boolean> | null = null;
  private flushPendingAgain = false;
  private pendingBypassReachability = false;
  private activePullPromise: Promise<boolean> | null = null;
  private activeSyncDepth = 0;
  private lastOwnerRefreshAtMs = 0;
  private reconnectRetryTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectRetryAttempt = 0;
  private netInfoUnsubscribe: NetInfoSubscription | null = null;
  private appStateSubscription: EventSubscription | null = null;
  private callerIdCallsUnsubscribe: (() => void) | null = null;
  private callbacks: SyncListenerCallbacks = {};

  private beginSyncUiState(): void {
    this.activeSyncDepth += 1;
    if (this.activeSyncDepth === 1) {
      this.callbacks.onSyncStateChanged?.(true);
    }
  }

  private endSyncUiState(): void {
    this.activeSyncDepth = Math.max(0, this.activeSyncDepth - 1);
    if (this.activeSyncDepth === 0) {
      this.callbacks.onSyncStateChanged?.(false);
    }
  }

  private clearReconnectRetryTimer(): void {
    if (this.reconnectRetryTimer) {
      clearTimeout(this.reconnectRetryTimer);
      this.reconnectRetryTimer = null;
    }
  }

  private scheduleReconnectRetry(): void {
    if (this.reconnectRetryTimer) {
      return;
    }
    const delayMs = Math.min(
      BASE_RECONNECT_RETRY_DELAY_MS * Math.pow(2, this.reconnectRetryAttempt),
      MAX_RECONNECT_RETRY_DELAY_MS
    );
    this.reconnectRetryAttempt += 1;
    this.reconnectRetryTimer = setTimeout(() => {
      this.reconnectRetryTimer = null;
      void this.flushOutbox({ bypassReachabilityCheck: true }).then(async (ok) => {
        if (ok) {
          this.reconnectRetryAttempt = 0;
          void this.callbacks.onDataSynced?.();
          return;
        }
        const retryable = await getRetryableOutboxCount();
        if (retryable > 0) {
          this.scheduleReconnectRetry();
        }
      });
    }, delayMs);
  }

  private async notifyPendingCount(): Promise<void> {
    if (!this.callbacks.onPendingCountChanged) {
      return;
    }
    const count = await getPendingOutboxCount();
    this.callbacks.onPendingCountChanged(count);
  }

  private async handleApiError(error: unknown): Promise<boolean> {
    if (error instanceof ApiError) {
      if (isInvalidSessionApiError(error)) {
        logger.warn(
          `[SyncManager] Session invalid [${error.status}] (${error.code}): ${error.message}`
        );
        this.sessionEpoch += 1;
        this.stopListeners();
        if (this.callbacks.onUnauthorized) {
          const onUnauthorized = this.callbacks.onUnauthorized;
          this.callbacks.onUnauthorized = undefined;
          setTimeout(() => {
            void onUnauthorized();
          }, 0);
        }
        return true;
      }
      logger.error(
        `[SyncManager] Backend API error [${error.status}] (${error.code}): ${error.message}`
      );
    } else {
      logger.error('[SyncManager] Non-API sync error', error);
    }
    return false;
  }

  async getPendingCount(): Promise<number> {
    return getPendingOutboxCount();
  }

  async getFailedItems(): Promise<SyncOutboxRow[]> {
    return getFailedOutboxItems();
  }

  async retryFailedItems(): Promise<boolean> {
    const retried = await retryFailedOutboxItems();
    await this.notifyPendingCount();
    if (retried === 0) {
      return true;
    }
    return this.syncNow({ bypassReachabilityCheck: true });
  }

  async dismissFailedItem(id: string): Promise<void> {
    await dismissFailedOutboxItem(id);
    await this.notifyPendingCount();
  }

  async resetForLogout(): Promise<void> {
    this.sessionEpoch += 1;
    this.stopListeners();
    this.lastOwnerRefreshAtMs = 0;
    this.reconnectRetryAttempt = 0;
    this.flushPendingAgain = false;
    this.pendingBypassReachability = false;
    await Promise.allSettled([
      this.activeIngestPromise,
      this.activeFlushPromise,
      this.activePullPromise,
    ]);
  }

  async syncNow(options: FlushOutboxOptions = {}): Promise<boolean> {
    const epoch = this.sessionEpoch;
    await this.ingestNativeCompletedCalls();
    if (epoch !== this.sessionEpoch) {
      return false;
    }
    const flushed = await this.flushOutbox(options);
    if (flushed && epoch === this.sessionEpoch) {
      void this.refreshOwnerProfilesIfNeeded();
    }
    return flushed;
  }

  private async refreshOwnerProfilesIfNeeded(): Promise<void> {
    const epoch = this.sessionEpoch;
    if (this.activePullPromise) {
      return;
    }
    const nowMs = Date.now();
    if (nowMs - this.lastOwnerRefreshAtMs < OWNER_PROFILE_REFRESH_MIN_INTERVAL_MS) {
      return;
    }
    const token = await getAuthToken();
    if (!token || epoch !== this.sessionEpoch) {
      return;
    }
    const netState = await NetInfo.fetch();
    if (netState.isConnected === false || epoch !== this.sessionEpoch) {
      return;
    }

    this.lastOwnerRefreshAtMs = nowMs;
    try {
      const activeContactsRes = await getActiveContactsList();
      if (epoch !== this.sessionEpoch) {
        return;
      }
      await contactRepo.syncServerOwnerProfiles(activeContactsRes.contacts);
      await contactRepo.reconcileWithServerContactIds(
        activeContactsRes.contacts.map((c) => c.id)
      );
      if (epoch !== this.sessionEpoch) {
        return;
      }
      void CallerIdBridge.syncDirectory();
      if (this.callbacks.onDataSynced) {
        await this.callbacks.onDataSynced();
      }
    } catch (error) {
      this.lastOwnerRefreshAtMs = 0;
      if (epoch === this.sessionEpoch && error instanceof ApiError && error.status === 401) {
        await this.handleApiError(error);
      }
    }
  }

  async ingestNativeCompletedCalls(): Promise<number> {
    if (this.activeIngestPromise) {
      return this.activeIngestPromise;
    }

    const epoch = this.sessionEpoch;
    const task = (async (): Promise<number> => {
      const completed = await CallerIdBridge.consumeCompletedCalls();
      if (completed.length === 0 || epoch !== this.sessionEpoch) {
        return 0;
      }

      const profile = await profileRepo.getProfile();
      if (!profile || epoch !== this.sessionEpoch) {
        return 0;
      }

      let insertedCount = 0;
      for (const item of completed) {
        if (epoch !== this.sessionEpoch) {
          break;
        }
        const created = await callLogRepo.createCallLogLocally({
          userId: profile.id,
          contactId: item.contactId,
          direction: item.direction,
          durationSeconds: item.durationSeconds,
          calledAt: item.calledAt,
          osCallKey: item.osCallKey,
        });
        if (created) {
          insertedCount += 1;
        }
      }

      if (insertedCount > 0 && epoch === this.sessionEpoch) {
        await this.notifyPendingCount();
        if (this.callbacks.onDataSynced) {
          await this.callbacks.onDataSynced();
        }
      }

      return insertedCount;
    })();

    this.activeIngestPromise = task;
    try {
      return await task;
    } finally {
      this.activeIngestPromise = null;
    }
  }

  async flushOutbox(options: FlushOutboxOptions = {}): Promise<boolean> {
    if (options.bypassReachabilityCheck) {
      this.pendingBypassReachability = true;
    }

    if (this.activeFlushPromise) {
      this.flushPendingAgain = true;
      return this.activeFlushPromise;
    }

    const epoch = this.sessionEpoch;
    const runLoop = async (): Promise<boolean> => {
      let lastResult = true;
      let rounds = 0;

      do {
        if (epoch !== this.sessionEpoch) {
          return false;
        }
        this.flushPendingAgain = false;
        const bypassReachabilityCheck = this.pendingBypassReachability;
        this.pendingBypassReachability = false;
        rounds += 1;

        lastResult = await this.executeFlushOutbox(bypassReachabilityCheck, epoch);
      } while (
        this.flushPendingAgain &&
        rounds < MAX_REFLUSH_ROUNDS &&
        epoch === this.sessionEpoch
      );

      return lastResult;
    };

    const task = runLoop();
    this.activeFlushPromise = task;
    try {
      return await task;
    } finally {
      this.activeFlushPromise = null;
    }
  }

  private async executeFlushOutbox(
    bypassReachabilityCheck: boolean,
    epoch: number = this.sessionEpoch
  ): Promise<boolean> {
    const token = await getAuthToken();
    if (!token || epoch !== this.sessionEpoch) {
      await this.notifyPendingCount();
      return false;
    }

    const netState = await NetInfo.fetch();
    if (
      epoch !== this.sessionEpoch ||
      netState.isConnected === false ||
      (!bypassReachabilityCheck && netState.isInternetReachable === false)
    ) {
      await this.notifyPendingCount();
      return false;
    }

    this.beginSyncUiState();

    try {
      const items = await getPendingOutboxItems();
      if (epoch !== this.sessionEpoch) {
        return false;
      }
      if (items.length === 0) {
        this.reconnectRetryAttempt = 0;
        this.clearReconnectRetryTimer();
        await this.notifyPendingCount();
        return true;
      }

      let idx = 0;
      while (idx < items.length) {
        if (epoch !== this.sessionEpoch) {
          return false;
        }
        const current = items[idx];

        if (current.entityType === 'PROFILE') {
          const ok = await this.flushProfileRow(current);
          if (!ok) {
            return false;
          }
          idx += 1;
          continue;
        }

        // Group contiguous items of the same entityType to preserve FIFO ordering
        const batch: SyncOutboxRow[] = [current];
        while (
          idx + batch.length < items.length &&
          items[idx + batch.length].entityType === current.entityType &&
          batch.length < 50
        ) {
          batch.push(items[idx + batch.length]);
        }

        const batchOk = await this.flushBatchWithFallback(current.entityType, batch);
        if (!batchOk) {
          return false;
        }

        idx += batch.length;
      }

      this.reconnectRetryAttempt = 0;
      this.clearReconnectRetryTimer();
      return true;
    } finally {
      await this.notifyPendingCount();
      this.endSyncUiState();
    }
  }

  private async handleSingleRowFailure(
    entityType: SyncOutboxRow['entityType'],
    row: SyncOutboxRow,
    error: unknown,
    fallbackMessage: string
  ): Promise<boolean> {
    await this.handleApiError(error);
    const message =
      error instanceof ApiError
        ? `[${error.status}] ${error.message}`
        : error instanceof Error
          ? error.message
          : fallbackMessage;

    const terminalStatus = classifyTerminalRowFailure(error, row);
    if (terminalStatus) {
      logger.warn(
        `[SyncManager] Marking ${entityType} outbox item ${row.id} as ${terminalStatus} (preserving local data): ${message}`
      );
      await markOutboxItemStatus(row.id, terminalStatus, message);
      await this.notifyPendingCount();
      return true;
    }

    await recordOutboxError(row.id, message);

    if (isUnrecoverableSingleItemError(error)) {
      logger.error(
        `[SyncManager] Dropping missing ${entityType} outbox item ${row.id}`,
        error
      );
      await deleteOutboxItems([row.id]);
      if (entityType === 'PROFILE') {
        await profileRepo.markProfileSynced(row.entityId);
      } else {
        await this.markSingleEntitySynced(entityType, row);
      }
      await this.notifyPendingCount();
      return true;
    }

    await this.notifyPendingCount();
    return false;
  }

  private async flushProfileRow(row: SyncOutboxRow): Promise<boolean> {
    try {
      const payload = parseJsonPayload<{
        name?: string;
        companyName?: string | null;
        phone?: string | null;
        services?: string[];
      }>(row.payloadJson);

      const response = await patchMe({
        name: payload.name,
        companyName: payload.companyName,
        phone: payload.phone,
        services: payload.services,
      });
      const syncedUser = mapApiUserToUser(response.user);
      await profileRepo.markProfileSynced(syncedUser.id);
      await profileRepo.upsertSyncedProfile(syncedUser);
      await deleteOutboxItems([row.id]);
      this.callbacks.onProfileSynced?.(syncedUser);
      return true;
    } catch (error) {
      return this.handleSingleRowFailure(
        'PROFILE',
        row,
        error,
        'Failed to sync profile'
      );
    }
  }

  private async pushEntityBatch(
    entityType: SyncOutboxRow['entityType'],
    batch: SyncOutboxRow[]
  ): Promise<void> {
    if (entityType === 'CONTACT') {
      await this.flushContactBatch(batch);
    } else if (entityType === 'CALL_LOG') {
      await this.flushCallLogBatch(batch);
    } else if (entityType === 'NOTE') {
      await this.flushNoteBatch(batch);
    }
  }

  private async flushBatchWithFallback(
    entityType: SyncOutboxRow['entityType'],
    batch: SyncOutboxRow[]
  ): Promise<boolean> {
    if (batch.length === 1) {
      return this.flushSingleEntityRow(entityType, batch[0]);
    }

    try {
      await this.pushEntityBatch(entityType, batch);
      await deleteOutboxItems(batch.map((item) => item.id));
      await this.notifyPendingCount();
      return true;
    } catch (error) {
      if (isSplittableClientError(error)) {
        logger.warn(
          `[SyncManager] Splitting ${entityType} batch (${batch.length} items) after client error`,
          error
        );
        for (const row of batch) {
          const itemOk = await this.flushSingleEntityRow(entityType, row);
          if (!itemOk) {
            return false;
          }
        }
        return true;
      }

      const message =
        error instanceof ApiError
          ? `[${error.status}] ${error.message}`
          : error instanceof Error
            ? error.message
            : 'Sync batch failed';
      for (const row of batch) {
        await recordOutboxError(row.id, message);
      }
      await this.handleApiError(error);
      await this.notifyPendingCount();
      return false;
    }
  }

  private async flushSingleEntityRow(
    entityType: SyncOutboxRow['entityType'],
    row: SyncOutboxRow
  ): Promise<boolean> {
    try {
      await this.pushEntityBatch(entityType, [row]);
      await deleteOutboxItems([row.id]);
      await this.notifyPendingCount();
      return true;
    } catch (error) {
      return this.handleSingleRowFailure(
        entityType,
        row,
        error,
        'Sync item failed'
      );
    }
  }

  private async markSingleEntitySynced(
    entityType: SyncOutboxRow['entityType'],
    row: SyncOutboxRow
  ): Promise<void> {
    if (entityType === 'CONTACT') {
      if (row.operation === 'DELETE') {
        await contactRepo.hardDeleteSyncedContacts([row.entityId]);
      } else {
        await contactRepo.markContactsSynced([row.entityId]);
      }
    } else if (entityType === 'CALL_LOG') {
      await callLogRepo.markCallLogsSynced([row.entityId]);
    } else if (entityType === 'NOTE') {
      if (row.operation === 'DELETE') {
        await noteRepo.hardDeleteSyncedNotes([row.entityId]);
      } else {
        await noteRepo.markNotesSynced([row.entityId]);
      }
    }
  }

  private async flushContactBatch(batch: SyncOutboxRow[]): Promise<void> {
    if (batch.every((row) => row.operation === 'DELETE')) {
      const deletedIds: string[] = [];
      for (const row of batch) {
        try {
          await deleteContactById(row.entityId);
          deletedIds.push(row.entityId);
        } catch (error) {
          if (error instanceof ApiError && error.status === 404) {
            deletedIds.push(row.entityId);
            continue;
          }
          throw error;
        }
      }
      await contactRepo.hardDeleteSyncedContacts(deletedIds);
      return;
    }

    const mutations = batch.map((row) =>
      buildSyncMutation<{
        name: string;
        companyName?: string | null;
        memoryTag?: string | null;
        phoneRaw: string;
        deletedAt?: string | null;
      }>(row)
    );

    await pushContactsSync(mutations);

    const deletedIds = batch
      .filter((row) => row.operation === 'DELETE')
      .map((row) => row.entityId);
    const upsertedIds = batch
      .filter((row) => row.operation !== 'DELETE')
      .map((row) => row.entityId);

    if (upsertedIds.length > 0) {
      await contactRepo.markContactsSynced(upsertedIds);
      try {
        const activeContactsRes = await getActiveContactsList();
        await contactRepo.syncServerOwnerProfiles(activeContactsRes.contacts);
      } catch {
        // Non-fatal; next pullAll() will populate original-owner fallback metadata.
      }
    }
    if (deletedIds.length > 0) {
      await contactRepo.hardDeleteSyncedContacts(deletedIds);
    }
  }

  private async flushCallLogBatch(batch: SyncOutboxRow[]): Promise<void> {
    const mutations = batch.map((row) =>
      buildSyncMutation<{
        contactId: string;
        osCallKey?: string | null;
        direction: 'INCOMING' | 'OUTGOING' | 'MISSED' | 'MANUAL';
        durationSeconds: number;
        calledAt: string;
      }>(row)
    );

    await pushCallLogsSync(mutations);
    await callLogRepo.markCallLogsSynced(batch.map((row) => row.entityId));
  }

  private async flushNoteBatch(batch: SyncOutboxRow[]): Promise<void> {
    const mutations = batch.map((row) =>
      buildSyncMutation<{
        contactId?: string | null;
        callLogId?: string | null;
        content: string;
        notedAt: string;
        followUpAt?: string | null;
        followUpStatus?: FollowUpStatus | null;
      }>(row)
    );

    await pushNotesSync(mutations);
    const deletedIds = batch
      .filter((row) => row.operation === 'DELETE')
      .map((row) => row.entityId);
    const upsertedIds = batch
      .filter((row) => row.operation !== 'DELETE')
      .map((row) => row.entityId);

    if (upsertedIds.length > 0) {
      await noteRepo.markNotesSynced(upsertedIds);
    }
    if (deletedIds.length > 0) {
      await noteRepo.hardDeleteSyncedNotes(deletedIds);
    }
  }

  async pullAll(options: { notifyDataSynced?: boolean } = {}): Promise<boolean> {
    const { notifyDataSynced = true } = options;
    await this.ingestNativeCompletedCalls();

    if (this.activePullPromise) {
      return this.activePullPromise;
    }

    const task = this.executePullAll(notifyDataSynced);
    this.activePullPromise = task;
    try {
      return await task;
    } finally {
      this.activePullPromise = null;
    }
  }

  private async pullProfileFromServer(epoch: number): Promise<void> {
    const meResponse = await getMe();
    if (epoch !== this.sessionEpoch) {
      return;
    }
    const syncedUser = mapApiUserToUser(meResponse.user);
    await profileRepo.upsertSyncedProfile(syncedUser);
    if (epoch === this.sessionEpoch) {
      this.callbacks.onProfileSynced?.(syncedUser);
    }
  }

  private async pullContactsFromServer(epoch: number): Promise<void> {
    const contactSince = await getSyncMeta(META_CONTACT_LAST_PULLED_AT);
    let contactCursor: string | undefined;
    let latestContactPullAt: string | undefined;
    for (;;) {
      if (epoch !== this.sessionEpoch) {
        return;
      }
      const res = await pullContactsSync({
        since: contactSince ?? undefined,
        limit: 100,
        cursor: contactCursor,
      });
      if (epoch !== this.sessionEpoch) {
        return;
      }
      await contactRepo.upsertContactsFromServer(res.contacts);
      latestContactPullAt = res.serverTimestamp;
      if (!res.hasMore || !res.nextCursor) {
        break;
      }
      contactCursor = res.nextCursor;
    }
    if (latestContactPullAt && epoch === this.sessionEpoch) {
      await setSyncMeta(META_CONTACT_LAST_PULLED_AT, latestContactPullAt);
    }
  }

  private async pullCallLogsFromServer(epoch: number): Promise<void> {
    const callLogSince = await getSyncMeta(META_CALL_LOG_LAST_PULLED_AT);
    let callLogCursor: string | undefined;
    let latestCallLogPullAt: string | undefined;
    for (;;) {
      if (epoch !== this.sessionEpoch) {
        return;
      }
      const res = await pullCallLogsSync({
        since: callLogSince ?? undefined,
        limit: 100,
        cursor: callLogCursor,
      });
      if (epoch !== this.sessionEpoch) {
        return;
      }
      await callLogRepo.upsertCallLogsFromServer(res.callLogs);
      latestCallLogPullAt = res.serverTimestamp;
      if (!res.hasMore || !res.nextCursor) {
        break;
      }
      callLogCursor = res.nextCursor;
    }
    if (latestCallLogPullAt && epoch === this.sessionEpoch) {
      await setSyncMeta(META_CALL_LOG_LAST_PULLED_AT, latestCallLogPullAt);
    }
  }

  private async pullNotesFromServer(epoch: number): Promise<void> {
    const noteSince = await getSyncMeta(META_NOTE_LAST_PULLED_AT);
    let noteCursor: string | undefined;
    let latestNotePullAt: string | undefined;
    for (;;) {
      if (epoch !== this.sessionEpoch) {
        return;
      }
      const res = await pullNotesSync({
        since: noteSince ?? undefined,
        limit: 100,
        cursor: noteCursor,
      });
      if (epoch !== this.sessionEpoch) {
        return;
      }
      await noteRepo.upsertNotesFromServer(res.notes);
      latestNotePullAt = res.serverTimestamp;
      if (!res.hasMore || !res.nextCursor) {
        break;
      }
      noteCursor = res.nextCursor;
    }
    if (latestNotePullAt && epoch === this.sessionEpoch) {
      await setSyncMeta(META_NOTE_LAST_PULLED_AT, latestNotePullAt);
    }
  }

  private async executePullAll(notifyDataSynced: boolean): Promise<boolean> {
    const epoch = this.sessionEpoch;
    const token = await getAuthToken();
    if (!token || epoch !== this.sessionEpoch) {
      await this.notifyPendingCount();
      return false;
    }

    const netState = await NetInfo.fetch();
    if (netState.isConnected === false || epoch !== this.sessionEpoch) {
      await this.notifyPendingCount();
      return false;
    }

    this.beginSyncUiState();

    try {
      const flushed = await this.flushOutbox({ bypassReachabilityCheck: true });

      if (epoch !== this.sessionEpoch || !(await getAuthToken())) {
        return false;
      }

      if (!flushed) {
        await this.notifyPendingCount();
        return false;
      }

      await Promise.all([
        this.pullProfileFromServer(epoch),
        this.pullContactsFromServer(epoch),
        this.pullCallLogsFromServer(epoch),
        this.pullNotesFromServer(epoch),
      ]);

      if (epoch !== this.sessionEpoch) {
        return false;
      }

      void CallerIdBridge.syncDirectory();
      await this.notifyPendingCount();
      if (notifyDataSynced && this.callbacks.onDataSynced) {
        await this.callbacks.onDataSynced();
      }
      return true;
    } catch (error) {
      if (epoch === this.sessionEpoch) {
        await this.handleApiError(error);
      }
      await this.notifyPendingCount();
      return false;
    } finally {
      this.endSyncUiState();
    }
  }

  startListeners(callbacks: SyncListenerCallbacks): void {
    this.stopListeners();
    this.callbacks = callbacks;

    this.netInfoUnsubscribe = NetInfo.addEventListener((state) => {
      if (state.isConnected && state.isInternetReachable !== false) {
        void this.flushOutbox().then(async (ok) => {
          if (ok) {
            this.reconnectRetryAttempt = 0;
            void this.callbacks.onDataSynced?.();
            return;
          }
          const retryable = await getRetryableOutboxCount();
          if (retryable > 0) {
            this.scheduleReconnectRetry();
          }
        });
      }
    });

    this.appStateSubscription = AppState.addEventListener(
      'change',
      (nextAppState) => {
        if (nextAppState === 'active') {
          void this.syncNow();
        }
      }
    );

    this.callerIdCallsUnsubscribe = CallerIdBridge.subscribeCompletedCalls(() => {
      void this.syncNow();
    });
  }

  stopListeners(): void {
    this.clearReconnectRetryTimer();
    if (this.netInfoUnsubscribe) {
      this.netInfoUnsubscribe();
      this.netInfoUnsubscribe = null;
    }
    if (this.appStateSubscription) {
      this.appStateSubscription.remove();
      this.appStateSubscription = null;
    }
    if (this.callerIdCallsUnsubscribe) {
      this.callerIdCallsUnsubscribe();
      this.callerIdCallsUnsubscribe = null;
    }
  }
}

export const SyncManager = new SyncManagerImpl();
