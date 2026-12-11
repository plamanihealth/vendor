import { OAuth2Client } from 'google-auth-library';
import jwt from 'jsonwebtoken';

import { NotFoundError, UnauthorizedError } from '../../common/errors/AppError';
import { config } from '../../config/env';
import { type SerializedUser, serializeUser } from '../../utils/serializer.util';
import { tryNormalizePhoneToInt64 } from '../../utils/validators.util';
import { authRepository } from './auth.repository';
import type { UpdateProfileBody } from './auth.schema';

const oauthClient = new OAuth2Client(config.googleWebClientId);

function getAllowedGoogleAudiences(): string[] {
  return [
    config.googleWebClientId,
    config.googleAndroidClientId,
    config.googleIosClientId,
  ].filter((value): value is string => Boolean(value && value.trim().length > 0));
}

export interface AuthLoginResponse {
  token: string;
  user: SerializedUser;
}

export class AuthService {
  async loginWithGoogle(idToken: string): Promise<AuthLoginResponse> {
    const audiences = getAllowedGoogleAudiences();

    let payload;
    try {
      const ticket = await oauthClient.verifyIdToken({
        idToken,
        audience: audiences,
      });
      payload = ticket.getPayload();
    } catch {
      throw new UnauthorizedError('Invalid or expired Google ID token');
    }

    if (!payload || !payload.sub || !payload.email) {
      throw new UnauthorizedError('Google ID token missing required subject or email');
    }

    const user = await authRepository.upsertByGoogleSub({
      googleSub: payload.sub,
      email: payload.email,
      name: payload.name && payload.name.trim().length > 0 ? payload.name : payload.email,
      avatarUrl: payload.picture,
    });

    const expiresIn = config.jwtExpiresIn as jwt.SignOptions['expiresIn'];
    const token = jwt.sign({ userId: user.id }, config.jwtSecret, { expiresIn });

    return {
      token,
      user: serializeUser(user),
    };
  }

  async getMe(userId: string): Promise<{ user: SerializedUser }> {
    const user = await authRepository.findById(userId);
    if (!user) {
      throw new NotFoundError('User account not found');
    }
    return { user: serializeUser(user) };
  }

  async updateMe(
    userId: string,
    input: UpdateProfileBody
  ): Promise<{ user: SerializedUser }> {
    const existing = await authRepository.findById(userId);
    if (!existing) {
      throw new NotFoundError('User account not found');
    }

    const updated = await authRepository.updateProfile(userId, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.companyName !== undefined ? { companyName: input.companyName } : {}),
      ...(input.phone !== undefined
        ? {
            phone: input.phone,
            phoneInt64: tryNormalizePhoneToInt64(input.phone),
          }
        : {}),
      ...(input.services !== undefined ? { services: input.services } : {}),
    });

    return { user: serializeUser(updated) };
  }
}

export const authService = new AuthService();
