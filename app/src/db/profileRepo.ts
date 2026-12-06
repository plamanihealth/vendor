import type { ApiUserDto } from '../api/client';
import type { UpdateUserProfileInput, User } from '../models/User';
import { normalizePhoneNumber } from '../utils/phoneNormalizer';
import { getDatabase, runSerializedDbWrite, runWriteTransaction } from './database';
import { enqueueOutboxEvent } from './outboxRepo';

interface RawProfileRow {
  id: string;
  google_sub: string | null;
  email: string;
  name: string;
  avatar_url: string | null;
  company_name: string | null;
  industry_tag: string | null;
  phone: string | null;
  gstin: string | null;
  services_json: string;
  call_logs_cleared_before: string | null;
  sync_status: string;
  updated_at: string;
}

function parseServicesJson(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === 'string');
    }
  } catch {
    // Fallback to empty array if malformed.
  }
  return [];
}

function buildIndustryTag(companyName: string | null): string {
  const cleaned = companyName?.trim() ?? '';
  if (cleaned.length === 0) {
    return 'Manufacturing Industry';
  }
  const shortCompany =
    cleaned.replace(/\s+Manufacturing$/i, '').trim() || cleaned;
  return `${shortCompany} • Manufacturing Industry`;
}

function mapRowToUser(row: RawProfileRow): User {
  return {
    id: row.id,
    googleSub: row.google_sub ?? undefined,
    fullName: row.name,
    email: row.email,
    avatarUrl: row.avatar_url ?? undefined,
    companyName: row.company_name ?? '',
    industryTag: row.industry_tag ?? buildIndustryTag(row.company_name),
    phone: row.phone ?? '',
    gstin: row.gstin ?? undefined,
    services: parseServicesJson(row.services_json),
    callLogsClearedBefore: row.call_logs_cleared_before,
    updatedAt: row.updated_at,
  };
}

export function mapApiUserToUser(dto: ApiUserDto): User {
  return {
    id: dto.id,
    googleSub: dto.googleSub,
    fullName: dto.name,
    email: dto.email,
    avatarUrl: dto.avatarUrl ?? undefined,
    companyName: dto.companyName ?? '',
    industryTag: buildIndustryTag(dto.companyName),
    phone: dto.phone ?? '',
    gstin: dto.gstin ?? undefined,
    services: dto.services,
    callLogsClearedBefore: dto.callLogsClearedBefore,
    updatedAt: dto.updatedAt,
  };
}

export const profileRepo = {
  async getProfile(): Promise<User | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<RawProfileRow>(
      'SELECT * FROM user_profile LIMIT 1'
    );
    return row ? mapRowToUser(row) : null;
  },

  async upsertSyncedProfile(user: User): Promise<User> {
    const now = user.updatedAt ?? new Date().toISOString();

    await runSerializedDbWrite(async (db) => {
      await db.runAsync(
        `INSERT INTO user_profile (
           id, google_sub, email, name, avatar_url, company_name, industry_tag,
           phone, gstin, services_json, call_logs_cleared_before, sync_status, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SYNCED', ?)
         ON CONFLICT(id) DO UPDATE SET
           google_sub = excluded.google_sub,
           email = excluded.email,
           name = excluded.name,
           avatar_url = excluded.avatar_url,
           company_name = excluded.company_name,
           industry_tag = excluded.industry_tag,
           phone = excluded.phone,
           gstin = excluded.gstin,
           services_json = excluded.services_json,
           call_logs_cleared_before = excluded.call_logs_cleared_before,
           sync_status = 'SYNCED',
           updated_at = excluded.updated_at
         WHERE user_profile.sync_status != 'PENDING'`,
        user.id,
        user.googleSub ?? null,
        user.email,
        user.fullName,
        user.avatarUrl ?? null,
        user.companyName || null,
        user.industryTag,
        user.phone || null,
        user.gstin ?? null,
        JSON.stringify(user.services),
        user.callLogsClearedBefore ?? null,
        now
      );
    });

    const fresh = await this.getProfile();
    return fresh ?? user;
  },

  async updateProfileLocally(
    currentUser: User,
    input: UpdateUserProfileInput
  ): Promise<User> {
    const normalizedPhone = input.phone.trim()
      ? normalizePhoneNumber(input.phone).display
      : '';
    const cleanedCompany = input.companyName.trim();
    const industryTag = buildIndustryTag(cleanedCompany);
    const cleanedGstin = input.gstin?.trim().toUpperCase() || undefined;
    const now = new Date().toISOString();

    const updated: User = {
      ...currentUser,
      fullName: input.fullName.trim(),
      companyName: cleanedCompany,
      industryTag,
      phone: normalizedPhone,
      gstin: cleanedGstin,
      services: input.services,
      updatedAt: now,
    };

    await runWriteTransaction(async (txn) => {
      await txn.runAsync(
        `INSERT INTO user_profile (
           id, google_sub, email, name, avatar_url, company_name, industry_tag,
           phone, gstin, services_json, call_logs_cleared_before, sync_status, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           company_name = excluded.company_name,
           industry_tag = excluded.industry_tag,
           phone = excluded.phone,
           gstin = excluded.gstin,
           services_json = excluded.services_json,
           sync_status = 'PENDING',
           updated_at = excluded.updated_at`,
        updated.id,
        updated.googleSub ?? null,
        updated.email,
        updated.fullName,
        updated.avatarUrl ?? null,
        updated.companyName || null,
        updated.industryTag,
        updated.phone || null,
        updated.gstin ?? null,
        JSON.stringify(updated.services),
        updated.callLogsClearedBefore ?? null,
        now
      );

      await enqueueOutboxEvent(txn, {
        entityType: 'PROFILE',
        entityId: updated.id,
        operation: 'UPDATE',
        payload: {
          name: updated.fullName,
          companyName: updated.companyName || null,
          phone: updated.phone || null,
          gstin: updated.gstin ?? null,
          services: updated.services,
        },
        createdAt: now,
      });
    });

    return updated;
  },

  async markProfileSynced(userId: string): Promise<void> {
    await runSerializedDbWrite(async (db) => {
      await db.runAsync(
        `UPDATE user_profile SET sync_status = 'SYNCED' WHERE id = ?`,
        userId
      );
    });
  },
};
