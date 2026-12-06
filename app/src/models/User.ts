export type SyncStatus = 'SYNCED' | 'PENDING' | 'FAILED';

export interface User {
  id: string;
  googleSub?: string;
  fullName: string;
  email: string;
  avatarUrl?: string;
  idToken?: string | null;
  companyName: string;
  industryTag: string;
  phone: string;
  gstin?: string;
  services: string[];
  callLogsClearedBefore?: string | null;
  updatedAt?: string;
}

export interface UpdateUserProfileInput {
  fullName: string;
  companyName: string;
  phone: string;
  gstin?: string;
  services: string[];
}

export interface GoogleUserInfo {
  id: string;
  name: string;
  email: string;
  picture?: string;
  idToken: string | null;
}
