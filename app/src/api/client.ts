import * as SecureStore from 'expo-secure-store';

import { appConfig } from '../config/env';
import { logger } from '../utils/logger';

const AUTH_TOKEN_KEY = 'plamani_auth_jwt';
const DEFAULT_REQUEST_TIMEOUT_MS = 25_000;
const RETRY_DELAY_MS = 350;

function isAbortError(error: unknown): boolean {
  if (error instanceof Error && error.name === 'AbortError') {
    return true;
  }
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: unknown }).name === 'AbortError'
  );
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const normalizedOrigin = appConfig.apiUrl
  .replace(/\/+$/, '')
  .replace(/\/api\/v1$/, '');

export const API_BASE_URL = `${normalizedOrigin}/api/v1`;

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function isInvalidSessionApiError(error: unknown): boolean {
  if (!(error instanceof ApiError)) {
    return false;
  }
  if (error.status === 401) {
    return true;
  }
  return (
    error.status === 404 &&
    error.message.toLowerCase().includes('user account not found')
  );
}

export async function saveAuthToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(AUTH_TOKEN_KEY, token);
}

export async function getAuthToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function clearAuthToken(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY);
  } catch {
    // Ignore cleanup errors if key does not exist.
  }
}

export interface ApiUserDto {
  id: string;
  googleSub: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  companyName: string | null;
  phone: string | null;
  services: string[];
  callLogsClearedBefore: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApiOwnerPublicProfileDto {
  name: string;
  companyName: string | null;
  services: string[];
  avatarUrl: string | null;
}

export interface ApiContactDto {
  id: string;
  userId: string;
  name: string;
  companyName: string | null;
  memoryTag: string | null;
  phoneRaw: string;
  phoneE164: string;
  phoneInt64: string;
  ownerProfile?: ApiOwnerPublicProfileDto | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

import type { FollowUpStatus } from '../models/CallLog';

export interface ApiContactNoteDto {
  id: string;
  userId: string;
  contactId: string | null;
  callLogId: string | null;
  content: string;
  notedAt: string;
  followUpAt: string | null;
  followUpStatus: FollowUpStatus | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApiCallLogDto {
  id: string;
  userId: string;
  contactId: string;
  osCallKey: string | null;
  direction: 'INCOMING' | 'OUTGOING' | 'MISSED' | 'MANUAL';
  durationSeconds: number;
  calledAt: string;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  notes?: ApiContactNoteDto[];
}

export interface SyncMutationRequest<TPayload> {
  mutationId: string;
  op: 'UPSERT' | 'DELETE';
  id: string;
  clientUpdatedAt: string;
  payload?: TPayload;
}

export interface SyncPushResponseDto {
  appliedMutationIds: string[];
  serverTimestamp: string;
}

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: {
    code?: string;
    message?: string;
  };
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    requiresAuth?: boolean;
    timeoutMs?: number;
    retryOnNetworkError?: boolean;
  } = {}
): Promise<T> {
  const {
    method = 'GET',
    body,
    requiresAuth = true,
    timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
    retryOnNetworkError = method === 'GET' || path === '/auth/google',
  } = options;
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (requiresAuth) {
    const token = await getAuthToken();
    if (!token) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Authentication token missing');
    }
    headers.Authorization = `Bearer ${token}`;
  }

  const maxAttempts = retryOnNetworkError ? 2 : 1;
  let response: Response | undefined;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timerId = setTimeout(() => {
      controller.abort();
    }, timeoutMs);

    try {
      response = await fetch(`${API_BASE_URL}${path}`, {
        method,
        headers,
        signal: controller.signal,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
      break;
    } catch (error: unknown) {
      const aborted = isAbortError(error);
      logger.error(
        `[ApiClient] ${method} ${path} attempt ${attempt}/${maxAttempts} failed`,
        error
      );

      if (attempt < maxAttempts) {
        await delay(RETRY_DELAY_MS);
        continue;
      }

      if (aborted) {
        throw new ApiError(
          408,
          'REQUEST_TIMEOUT',
          'Request timed out. Please check your internet connection.'
        );
      }
      throw new ApiError(
        0,
        'NETWORK_ERROR',
        'Unable to reach server. Please check your internet connection.'
      );
    } finally {
      clearTimeout(timerId);
    }
  }

  if (!response) {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Unable to reach server. Please check your internet connection.'
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  let parsed: ApiEnvelope<T> | null = null;
  try {
    parsed = (await response.json()) as ApiEnvelope<T>;
  } catch {
    parsed = null;
  }

  if (!response.ok || !parsed || !parsed.success || parsed.data === undefined) {
    const code = parsed?.error?.code ?? 'REQUEST_FAILED';
    const message =
      parsed?.error?.message ?? `Request failed with status ${response.status}`;
    throw new ApiError(response.status, code, message);
  }

  return parsed.data;
}

export async function postGoogleAuth(idToken: string): Promise<{
  token: string;
  user: ApiUserDto;
}> {
  return apiRequest('/auth/google', {
    method: 'POST',
    body: { idToken },
    requiresAuth: false,
  });
}

export async function getMe(): Promise<{ user: ApiUserDto }> {
  return apiRequest('/auth/me', { method: 'GET' });
}

export async function patchMe(payload: {
  name?: string;
  companyName?: string | null;
  phone?: string | null;
  services?: string[];
}): Promise<{ user: ApiUserDto }> {
  return apiRequest('/auth/me', {
    method: 'PATCH',
    body: payload,
  });
}

export async function pushContactsSync(
  mutations: Array<
    SyncMutationRequest<{
      name: string;
      companyName?: string | null;
      memoryTag?: string | null;
      phoneRaw: string;
      deletedAt?: string | null;
    }>
  >
): Promise<SyncPushResponseDto> {
  return apiRequest('/contacts/sync', {
    method: 'POST',
    body: { mutations },
  });
}

export async function deleteContactById(
  contactId: string
): Promise<{ id: string; deletedAt: string } | void> {
  return apiRequest(`/contacts/${encodeURIComponent(contactId)}`, {
    method: 'DELETE',
  });
}

export async function getActiveContactsList(params?: {
  cursor?: string;
  limit?: number;
}): Promise<{
  contacts: ApiContactDto[];
  nextCursor?: string | null;
  hasMore?: boolean;
}> {
  const search = new URLSearchParams();
  if (params?.limit) search.set('limit', String(params.limit));
  if (params?.cursor) search.set('cursor', params.cursor);
  const qs = search.toString();
  return apiRequest(`/contacts${qs ? `?${qs}` : ''}`, { method: 'GET' });
}

export async function pullContactsSync(params: {
  since?: string;
  limit?: number;
  cursor?: string;
}): Promise<{
  contacts: ApiContactDto[];
  nextCursor: string | null;
  hasMore: boolean;
  serverTimestamp: string;
}> {
  const search = new URLSearchParams();
  if (params.since) search.set('since', params.since);
  if (params.limit) search.set('limit', String(params.limit));
  if (params.cursor) search.set('cursor', params.cursor);
  const qs = search.toString();
  return apiRequest(`/contacts/sync${qs ? `?${qs}` : ''}`, { method: 'GET' });
}

export async function pushCallLogsSync(
  mutations: Array<
    SyncMutationRequest<{
      contactId: string;
      osCallKey?: string | null;
      direction: 'INCOMING' | 'OUTGOING' | 'MISSED' | 'MANUAL';
      durationSeconds: number;
      calledAt: string;
    }>
  >
): Promise<SyncPushResponseDto> {
  return apiRequest('/call-logs/sync', {
    method: 'POST',
    body: { mutations },
  });
}

export async function pullCallLogsSync(params: {
  since?: string;
  limit?: number;
  cursor?: string;
}): Promise<{
  callLogs: ApiCallLogDto[];
  nextCursor: string | null;
  hasMore: boolean;
  serverTimestamp: string;
}> {
  const search = new URLSearchParams();
  if (params.since) search.set('since', params.since);
  if (params.limit) search.set('limit', String(params.limit));
  if (params.cursor) search.set('cursor', params.cursor);
  const qs = search.toString();
  return apiRequest(`/call-logs/sync${qs ? `?${qs}` : ''}`, { method: 'GET' });
}

export async function fetchCallLogsHistoryPage(params: {
  contactId?: string;
  direction?: 'ALL' | 'MISSED';
  includeManual?: boolean;
  q?: string;
  limit?: number;
  cursor?: string;
}): Promise<{
  callLogs: ApiCallLogDto[];
  items?: ApiCallLogDto[];
  nextCursor: string | null;
  hasMore: boolean;
  missedCount?: number;
  serverTimestamp: string;
}> {
  const search = new URLSearchParams();
  if (params.contactId) search.set('contactId', params.contactId);
  if (params.direction) search.set('direction', params.direction);
  if (params.includeManual) search.set('includeManual', 'true');
  if (params.q && params.q.trim().length > 0) search.set('q', params.q.trim());
  if (params.limit) search.set('limit', String(params.limit));
  if (params.cursor) search.set('cursor', params.cursor);
  const qs = search.toString();
  return apiRequest(`/call-logs${qs ? `?${qs}` : ''}`, { method: 'GET' });
}

export async function pushNotesSync(
  mutations: Array<
    SyncMutationRequest<{
      contactId?: string | null;
      callLogId?: string | null;
      content: string;
      notedAt: string;
      followUpAt?: string | null;
      followUpStatus?: FollowUpStatus | null;
    }>
  >
): Promise<SyncPushResponseDto> {
  return apiRequest('/notes/sync', {
    method: 'POST',
    body: { mutations },
  });
}

export async function pullNotesSync(params: {
  since?: string;
  limit?: number;
  cursor?: string;
}): Promise<{
  notes: ApiContactNoteDto[];
  nextCursor: string | null;
  hasMore: boolean;
  serverTimestamp: string;
}> {
  const search = new URLSearchParams();
  if (params.since) search.set('since', params.since);
  if (params.limit) search.set('limit', String(params.limit));
  if (params.cursor) search.set('cursor', params.cursor);
  const qs = search.toString();
  return apiRequest(`/notes/sync${qs ? `?${qs}` : ''}`, { method: 'GET' });
}
