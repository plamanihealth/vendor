import NetInfo, { type NetInfoSubscription } from '@react-native-community/netinfo';
import { AppState, type NativeEventSubscription } from 'react-native';
import {
  ApiError,
  deleteVendorById,
  getActiveVendorsList,
  getAuthToken,
  getMe,
  patchMe,
  pullCallLogsSync,
  pullNotesSync,
  pullVendorsSync,
  pushCallLogsSync,
  pushNotesSync,
  pushVendorsSync,
  type SyncMutationRequest,
} from '../api/client';
import { callLogRepo } from '../db/callLogRepo';
import { getSyncMeta, setSyncMeta } from '../db/database';
import { noteRepo } from '../db/noteRepo';
import {
  deleteOutboxItems,
  getPendingOutboxCount,
  getPendingOutboxItems,
  recordOutboxError,
  type SyncOutboxRow,
} from '../db/outboxRepo';
import { mapApiUserToUser, profileRepo } from '../db/profileRepo';
import { vendorRepo } from '../db/vendorRepo';
import type { User } from '../models/User';
import { CallerIdBridge } from '../native/CallerIdBridge';

const META_VENDOR_LAST_PULLED_AT = 'vendors_last_pulled_at';
const META_CALL_LOG_LAST_PULLED_AT = 'call_logs_last_pulled_at';
const META_NOTE_LAST_PULLED_AT = 'notes_last_pulled_at';

export interface SyncListenerCallbacks {
  onProfileSynced?: (user: User) => void;
  onDataSynced?: () => Promise<void> | void;
  onPendingCountChanged?: (count: number) => void;
  onSyncStateChanged?: (isSyncing: boolean) => void;
  onUnauthorized?: () => Promise<void> | void;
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

class SyncManagerImpl {
  private activeIngestPromise: Promise<number> | null = null;
  private activeFlushPromise: Promise<boolean> | null = null;
  private flushPendingAgain = false;
  private activePullPromise: Promise<boolean> | null = null;
  private netInfoUnsubscribe: NetInfoSubscription | null = null;
  private appStateSubscription: NativeEventSubscription | null = null;
  private callbacks: SyncListenerCallbacks = {};

  private async notifyPendingCount(): Promise<void> {
    if (!this.callbacks.onPendingCountChanged) {
      return;
    }
    const count = await getPendingOutboxCount();
    this.callbacks.onPendingCountChanged(count);
  }

  private async handleApiError(error: unknown): Promise<boolean> {
    if (error instanceof ApiError) {
      console.error(
        `[SyncManager] Backend API error [${error.status}] (${error.code}):`,
        error.message
      );
      if (error.status === 401) {
        if (this.callbacks.onUnauthorized) {
          await this.callbacks.onUnauthorized();
        }
        return true;
      }
    } else {
      console.error('[SyncManager] Non-API sync error:', error);
    }
    return false;
  }

  async getPendingCount(): Promise<number> {
    return getPendingOutboxCount();
  }

  async syncNow(): Promise<boolean> {
    await this.ingestNativeCompletedCalls();
    return this.flushOutbox();
  }

  async ingestNativeCompletedCalls(): Promise<number> {
    if (this.activeIngestPromise) {
      return this.activeIngestPromise;
    }

    const task = (async (): Promise<number> => {
      const completed = await CallerIdBridge.consumeCompletedCalls();
      if (completed.length === 0) {
        return 0;
      }

      const profile = await profileRepo.getProfile();
      if (!profile) {
        return 0;
      }

      let insertedCount = 0;
      for (const item of completed) {
        const created = await callLogRepo.createCallLogLocally({
          userId: profile.id,
          vendorId: item.vendorId,
          direction: item.direction,
          durationSeconds: item.durationSeconds,
          calledAt: item.calledAt,
          osCallKey: item.osCallKey,
        });
        if (created) {
          insertedCount += 1;
        }
      }

      if (insertedCount > 0) {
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

  async flushOutbox(): Promise<boolean> {
    if (this.activeFlushPromise) {
      this.flushPendingAgain = true;
      return this.activeFlushPromise;
    }

    let lastResult = true;
    do {
      this.flushPendingAgain = false;
      const task = this.executeFlushOutbox();
      this.activeFlushPromise = task;
      try {
        lastResult = await task;
      } finally {
        this.activeFlushPromise = null;
      }
    } while (this.flushPendingAgain && lastResult);

    return lastResult;
  }

  private async executeFlushOutbox(): Promise<boolean> {
    const token = await getAuthToken();
    if (!token) {
      await this.notifyPendingCount();
      return false;
    }

    const netState = await NetInfo.fetch();
    if (netState.isConnected === false) {
      await this.notifyPendingCount();
      return false;
    }

    this.callbacks.onSyncStateChanged?.(true);

    try {
      const items = await getPendingOutboxItems();
      if (items.length === 0) {
        await this.notifyPendingCount();
        return true;
      }

      let idx = 0;
      while (idx < items.length) {
        const current = items[idx];

        if (current.entityType === 'PROFILE') {
          try {
            const payload = parseJsonPayload<{
              name?: string;
              companyName?: string | null;
              phone?: string | null;
              gstin?: string | null;
              services?: string[];
            }>(current.payloadJson);

            const response = await patchMe({
              name: payload.name,
              companyName: payload.companyName,
              phone: payload.phone,
              gstin: payload.gstin,
              services: payload.services,
            });
            const syncedUser = mapApiUserToUser(response.user);
            await profileRepo.upsertSyncedProfile(syncedUser);
            await deleteOutboxItems([current.id]);
            this.callbacks.onProfileSynced?.(syncedUser);
          } catch (error) {
            const message =
              error instanceof Error ? error.message : 'Failed to sync profile';
            await recordOutboxError(current.id, message);
            await this.handleApiError(error);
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

        try {
          if (current.entityType === 'VENDOR') {
            await this.flushVendorBatch(batch);
          } else if (current.entityType === 'CALL_LOG') {
            await this.flushCallLogBatch(batch);
          } else if (current.entityType === 'NOTE') {
            await this.flushNoteBatch(batch);
          }
          await deleteOutboxItems(batch.map((item) => item.id));
        } catch (error) {
          const message =
            error instanceof Error ? error.message : 'Sync batch failed';
          for (const row of batch) {
            await recordOutboxError(row.id, message);
          }
          await this.handleApiError(error);
          return false;
        }

        idx += batch.length;
      }

      await this.notifyPendingCount();
      return true;
    } finally {
      this.callbacks.onSyncStateChanged?.(false);
    }
  }

  private async flushVendorBatch(batch: SyncOutboxRow[]): Promise<void> {
    if (batch.every((row) => row.operation === 'DELETE')) {
      const deletedIds: string[] = [];
      for (const row of batch) {
        try {
          await deleteVendorById(row.entityId);
          deletedIds.push(row.entityId);
        } catch (error) {
          if (error instanceof ApiError && error.status === 404) {
            deletedIds.push(row.entityId);
            continue;
          }
          throw error;
        }
      }
      await vendorRepo.hardDeleteSyncedVendors(deletedIds);
      return;
    }

    const mutations = batch.map((row) =>
      buildSyncMutation<{
        name: string;
        companyName?: string | null;
        memoryTag?: string | null;
        category?: string | null;
        phoneRaw: string;
        gstin?: string | null;
      }>(row)
    );

    await pushVendorsSync(mutations);

    const deletedIds = batch
      .filter((row) => row.operation === 'DELETE')
      .map((row) => row.entityId);
    const upsertedIds = batch
      .filter((row) => row.operation !== 'DELETE')
      .map((row) => row.entityId);

    if (upsertedIds.length > 0) {
      await vendorRepo.markVendorsSynced(upsertedIds);
    }
    if (deletedIds.length > 0) {
      await vendorRepo.hardDeleteSyncedVendors(deletedIds);
    }
  }

  private async flushCallLogBatch(batch: SyncOutboxRow[]): Promise<void> {
    const mutations = batch.map((row) =>
      buildSyncMutation<{
        vendorId: string;
        osCallKey?: string | null;
        direction: 'INCOMING' | 'OUTGOING' | 'MISSED';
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
        vendorId: string;
        callLogId?: string | null;
        content: string;
        notedAt: string;
      }>(row)
    );

    await pushNotesSync(mutations);
    await noteRepo.markNotesSynced(batch.map((row) => row.entityId));
  }

  async pullAll(): Promise<boolean> {
    await this.ingestNativeCompletedCalls();

    if (this.activePullPromise) {
      return this.activePullPromise;
    }

    const task = this.executePullAll();
    this.activePullPromise = task;
    try {
      return await task;
    } finally {
      this.activePullPromise = null;
    }
  }

  private async executePullAll(): Promise<boolean> {
    const token = await getAuthToken();
    if (!token) {
      return false;
    }

    const netState = await NetInfo.fetch();
    if (netState.isConnected === false) {
      return false;
    }

    await this.flushOutbox();

    this.callbacks.onSyncStateChanged?.(true);

    try {
      const meResponse = await getMe();
      const syncedUser = mapApiUserToUser(meResponse.user);
      await profileRepo.upsertSyncedProfile(syncedUser);
      this.callbacks.onProfileSynced?.(syncedUser);

      // Keyset pagination pull for Vendors
      const vendorSince = await getSyncMeta(META_VENDOR_LAST_PULLED_AT);
      let vendorCursor: string | undefined;
      let latestVendorPullAt: string | undefined;
      for (;;) {
        const res = await pullVendorsSync({
          since: vendorSince ?? undefined,
          limit: 100,
          cursor: vendorCursor,
        });
        await vendorRepo.upsertVendorsFromServer(res.vendors);
        latestVendorPullAt = res.serverTimestamp;
        if (!res.hasMore || !res.nextCursor) {
          break;
        }
        vendorCursor = res.nextCursor;
      }
      if (latestVendorPullAt) {
        await setSyncMeta(META_VENDOR_LAST_PULLED_AT, latestVendorPullAt);
      }

      // Reconcile local synced vendors against live active server IDs so hard-deleted
      // vendors never linger across devices.
      const activeVendorsRes = await getActiveVendorsList();
      await vendorRepo.reconcileWithServerVendorIds(
        activeVendorsRes.vendors.map((v) => v.id)
      );

      // Keyset pagination pull for CallLogs
      const callLogSince = await getSyncMeta(META_CALL_LOG_LAST_PULLED_AT);
      let callLogCursor: string | undefined;
      let latestCallLogPullAt: string | undefined;
      for (;;) {
        const res = await pullCallLogsSync({
          since: callLogSince ?? undefined,
          limit: 100,
          cursor: callLogCursor,
        });
        await callLogRepo.upsertCallLogsFromServer(res.callLogs);
        latestCallLogPullAt = res.serverTimestamp;
        if (!res.hasMore || !res.nextCursor) {
          break;
        }
        callLogCursor = res.nextCursor;
      }
      if (latestCallLogPullAt) {
        await setSyncMeta(META_CALL_LOG_LAST_PULLED_AT, latestCallLogPullAt);
      }

      // Keyset pagination pull for Notes
      const noteSince = await getSyncMeta(META_NOTE_LAST_PULLED_AT);
      let noteCursor: string | undefined;
      let latestNotePullAt: string | undefined;
      for (;;) {
        const res = await pullNotesSync({
          since: noteSince ?? undefined,
          limit: 100,
          cursor: noteCursor,
        });
        await noteRepo.upsertNotesFromServer(res.notes);
        latestNotePullAt = res.serverTimestamp;
        if (!res.hasMore || !res.nextCursor) {
          break;
        }
        noteCursor = res.nextCursor;
      }
      if (latestNotePullAt) {
        await setSyncMeta(META_NOTE_LAST_PULLED_AT, latestNotePullAt);
      }

      await CallerIdBridge.syncDirectory();
      await this.notifyPendingCount();
      if (this.callbacks.onDataSynced) {
        await this.callbacks.onDataSynced();
      }
      return true;
    } catch (error) {
      await this.handleApiError(error);
      return false;
    } finally {
      this.callbacks.onSyncStateChanged?.(false);
    }
  }

  startListeners(callbacks: SyncListenerCallbacks): void {
    this.stopListeners();
    this.callbacks = callbacks;

    this.netInfoUnsubscribe = NetInfo.addEventListener((state) => {
      if (state.isConnected) {
        void this.flushOutbox().then((ok) => {
          if (ok) {
            void this.callbacks.onDataSynced?.();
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
  }

  stopListeners(): void {
    if (this.netInfoUnsubscribe) {
      this.netInfoUnsubscribe();
      this.netInfoUnsubscribe = null;
    }
    if (this.appStateSubscription) {
      this.appStateSubscription.remove();
      this.appStateSubscription = null;
    }
  }
}

export const SyncManager = new SyncManagerImpl();
