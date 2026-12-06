import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const AUTH_TOKEN_KEY = 'plamani_auth_jwt';

const PRODUCTION_API_BASE_URL = 'https://vendor-api.plamani.com/api/v1';

const DEV_API_BASE_URL =
  Platform.OS === 'android'
    ? 'http://10.0.2.2:4000/api/v1'
    : 'http://localhost:4000/api/v1';

const configuredApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');

export const API_BASE_URL =
  configuredApiUrl && configuredApiUrl.length > 0
    ? configuredApiUrl
    : __DEV__
      ? DEV_API_BASE_URL
      : PRODUCTION_API_BASE_URL;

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
  gstin: string | null;
  services: string[];
  callLogsClearedBefore: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApiVendorDto {
  id: string;
  userId: string;
  name: string;
  companyName: string | null;
  memoryTag: string | null;
  category: string | null;
  phoneRaw: string;
  phoneE164: string;
  phoneInt64: string;
  gstin: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApiVendorNoteDto {
  id: string;
  userId: string;
  vendorId: string;
  callLogId: string | null;
  content: string;
  notedAt: string;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApiCallLogDto {
  id: string;
  userId: string;
  vendorId: string;
  osCallKey: string | null;
  direction: 'INCOMING' | 'OUTGOING' | 'MISSED';
  durationSeconds: number;
  calledAt: string;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  notes?: ApiVendorNoteDto[];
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
  } = {}
): Promise<T> {
  const { method = 'GET', body, requiresAuth = true } = options;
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

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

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
  gstin?: string | null;
  services?: string[];
}): Promise<{ user: ApiUserDto }> {
  return apiRequest('/auth/me', {
    method: 'PATCH',
    body: payload,
  });
}

export async function pushVendorsSync(
  mutations: Array<
    SyncMutationRequest<{
      name: string;
      companyName?: string | null;
      memoryTag?: string | null;
      category?: string | null;
      phoneRaw: string;
      gstin?: string | null;
    }>
  >
): Promise<SyncPushResponseDto> {
  return apiRequest('/vendors/sync', {
    method: 'POST',
    body: { mutations },
  });
}

export async function deleteVendorById(
  vendorId: string
): Promise<{ id: string; deletedAt: string } | void> {
  return apiRequest(`/vendors/${encodeURIComponent(vendorId)}`, {
    method: 'DELETE',
  });
}

export async function getActiveVendorsList(): Promise<{ vendors: ApiVendorDto[] }> {
  return apiRequest('/vendors', { method: 'GET' });
}

export async function pullVendorsSync(params: {
  since?: string;
  limit?: number;
  cursor?: string;
}): Promise<{
  vendors: ApiVendorDto[];
  nextCursor: string | null;
  hasMore: boolean;
  serverTimestamp: string;
}> {
  const search = new URLSearchParams();
  if (params.since) search.set('since', params.since);
  if (params.limit) search.set('limit', String(params.limit));
  if (params.cursor) search.set('cursor', params.cursor);
  const qs = search.toString();
  return apiRequest(`/vendors/sync${qs ? `?${qs}` : ''}`, { method: 'GET' });
}

export async function pushCallLogsSync(
  mutations: Array<
    SyncMutationRequest<{
      vendorId: string;
      osCallKey?: string | null;
      direction: 'INCOMING' | 'OUTGOING' | 'MISSED';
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

export async function pushNotesSync(
  mutations: Array<
    SyncMutationRequest<{
      vendorId: string;
      callLogId?: string | null;
      content: string;
      notedAt: string;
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
  notes: ApiVendorNoteDto[];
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
