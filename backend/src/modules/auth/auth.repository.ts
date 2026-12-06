import type { Prisma, User } from '@prisma/client';

import { prisma } from '../../lib/prisma';

export interface UpsertGoogleUserData {
  googleSub: string;
  email: string;
  name: string;
  avatarUrl?: string;
}

export class AuthRepository {
  async findById(userId: string): Promise<User | null> {
    return prisma.user.findUnique({
      where: { id: userId },
    });
  }

  /**
   * Upserts user by `googleSub` on login without overwriting user-edited
   * profile fields (`name`, `companyName`, `phone`, `gstin`, `services`).
   */
  async upsertByGoogleSub(data: UpsertGoogleUserData): Promise<User> {
    return prisma.user.upsert({
      where: { googleSub: data.googleSub },
      create: {
        googleSub: data.googleSub,
        email: data.email,
        name: data.name,
        avatarUrl: data.avatarUrl ?? null,
      },
      update: {
        email: data.email,
        ...(data.avatarUrl !== undefined ? { avatarUrl: data.avatarUrl } : {}),
      },
    });
  }

  async updateProfile(
    userId: string,
    data: Prisma.UserUpdateInput
  ): Promise<User> {
    return prisma.user.update({
      where: { id: userId },
      data,
    });
  }
}

export const authRepository = new AuthRepository();
