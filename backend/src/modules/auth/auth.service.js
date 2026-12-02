import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { withTransaction } from '../../config/database.js';
import { ROLES } from '../../common/enums/index.js';
import { AppError } from '../../common/errors/AppError.js';
import { authRepository } from './auth.repository.js';
import { activityService } from '../activity/activity.service.js';

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function signAccessToken(user, organizationId, role) {
  return jwt.sign(
    {
      sub: user.id,
      orgId: organizationId,
      role,
      email: user.email,
    },
    env.jwt.accessSecret,
    { expiresIn: env.jwt.accessExpiresIn }
  );
}

function signRefreshToken(userId, organizationId) {
  return jwt.sign(
    {
      sub: userId,
      orgId: organizationId,
      jti: crypto.randomUUID(),
    },
    env.jwt.refreshSecret,
    { expiresIn: env.jwt.refreshExpiresIn }
  );
}

function refreshExpiryDate() {
  return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
}

function serializeUserContext(record) {
  return {
    user: {
      id: record.id,
      fullName: record.full_name,
      email: record.email,
      avatarUrl: record.avatar_url,
      phone: record.phone,
      role: record.role,
      isActive: record.is_active && record.membership_active,
      createdAt: record.created_at,
    },
    organization: {
      id: record.organization_id,
      name: record.organization_name,
      logoUrl: record.organization_logo_url,
      email: record.organization_email,
      phone: record.organization_phone,
      address: record.organization_address,
      status: record.organization_status,
      createdAt: record.organization_created_at,
    },
  };
}

export const authService = {
  async register({ fullName, companyName, email, password }) {
    const existing = await authRepository.findUserByEmail(email);
    if (existing) {
      throw AppError.conflict('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const { user, organization, refreshToken } = await withTransaction(async (client) => {
      const org = await authRepository.createOrganization(client, {
        name: companyName,
        email,
      });

      const createdUser = await authRepository.createUser(client, {
        fullName,
        email,
        passwordHash,
      });

      await authRepository.createMembership(client, {
        organizationId: org.id,
        userId: createdUser.id,
        role: ROLES.COMPANY_ADMIN,
      });

      const rawRefresh = signRefreshToken(createdUser.id, org.id);
      await authRepository.saveRefreshToken(client, {
        userId: createdUser.id,
        tokenHash: hashToken(rawRefresh),
        expiresAt: refreshExpiryDate(),
      });

      await activityService.log(
        {
          organizationId: org.id,
          actorId: createdUser.id,
          action: 'ORGANIZATION_REGISTERED',
          entityType: 'ORGANIZATION',
          entityId: org.id,
          summary: `${fullName} registered organization ${companyName}`,
        },
        client
      );

      return { user: createdUser, organization: org, refreshToken: rawRefresh };
    });

    const accessToken = signAccessToken(user, organization.id, ROLES.COMPANY_ADMIN);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        fullName: user.full_name,
        email: user.email,
        avatarUrl: user.avatar_url,
        phone: user.phone,
        role: ROLES.COMPANY_ADMIN,
        isActive: true,
        createdAt: user.created_at,
      },
      organization: {
        id: organization.id,
        name: organization.name,
        logoUrl: organization.logo_url,
        email: organization.email,
        phone: organization.phone,
        address: organization.address,
        status: organization.status,
        createdAt: organization.created_at,
      },
    };
  },

  async login({ email, password }) {
    const record = await authRepository.findUserWithMembershipByEmail(email);
    if (!record) {
      throw AppError.unauthorized('Invalid email or password');
    }

    const passwordValid = await bcrypt.compare(password, record.password_hash);
    if (!passwordValid) {
      throw AppError.unauthorized('Invalid email or password');
    }

    if (!record.is_active || !record.membership_active) {
      throw AppError.forbidden('Your account has been deactivated. Contact your organization administrator.');
    }

    if (record.organization_status !== 'ACTIVE') {
      throw AppError.forbidden('Your organization account is not active');
    }

    const accessToken = signAccessToken(record, record.organization_id, record.role);
    const refreshToken = signRefreshToken(record.id, record.organization_id);

    await authRepository.saveRefreshToken(null, {
      userId: record.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: refreshExpiryDate(),
    });

    return {
      accessToken,
      refreshToken,
      ...serializeUserContext(record),
    };
  },

  async refresh({ refreshToken }) {
    let payload;
    try {
      payload = jwt.verify(refreshToken, env.jwt.refreshSecret);
    } catch {
      throw AppError.unauthorized('Invalid or expired refresh token');
    }

    const tokenHash = hashToken(refreshToken);
    const stored = await authRepository.findRefreshToken(tokenHash);
    if (!stored || stored.revoked_at || new Date(stored.expires_at) <= new Date()) {
      throw AppError.unauthorized('Refresh token has been revoked or expired');
    }

    const record = await authRepository.findUserWithMembershipById(payload.sub);
    if (!record || !record.is_active || !record.membership_active) {
      throw AppError.forbidden('User account is deactivated');
    }

    const newAccessToken = signAccessToken(record, record.organization_id, record.role);
    const newRefreshToken = signRefreshToken(record.id, record.organization_id);
    const newHash = hashToken(newRefreshToken);

    await authRepository.revokeRefreshToken(tokenHash, newHash);
    await authRepository.saveRefreshToken(null, {
      userId: record.id,
      tokenHash: newHash,
      expiresAt: refreshExpiryDate(),
    });

    return {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      ...serializeUserContext(record),
    };
  },

  async logout({ refreshToken }) {
    if (refreshToken) {
      await authRepository.revokeRefreshToken(hashToken(refreshToken));
    }
    return { loggedOut: true };
  },

  async forgotPassword({ email }) {
    const record = await authRepository.findUserWithMembershipByEmail(email);
    if (!record) {
      return {
        message: 'If an account exists for this email, a password reset link has been generated.',
      };
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    await authRepository.savePasswordResetToken({
      userId: record.id,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    return {
      message: 'If an account exists for this email, a password reset link has been generated.',
      ...(env.nodeEnv !== 'production' ? { resetToken: rawToken } : {}),
    };
  },

  async resetPassword({ token, password }) {
    const tokenHash = hashToken(token);
    const resetRecord = await authRepository.findPasswordResetToken(tokenHash);
    if (!resetRecord || resetRecord.used_at || new Date(resetRecord.expires_at) <= new Date()) {
      throw AppError.badRequest('Invalid or expired password reset token');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await withTransaction(async (client) => {
      await authRepository.markResetTokenUsedAndUpdatePassword(client, {
        tokenId: resetRecord.id,
        userId: resetRecord.user_id,
        passwordHash,
      });
    });

    return { reset: true };
  },

  async getCurrentUser(userId) {
    const record = await authRepository.findUserWithMembershipById(userId);
    if (!record) {
      throw AppError.notFound('User not found');
    }
    return serializeUserContext(record);
  },

  async updateCurrentProfile(userId, payload) {
    await authRepository.updateProfile(userId, payload);
    return this.getCurrentUser(userId);
  },
};
