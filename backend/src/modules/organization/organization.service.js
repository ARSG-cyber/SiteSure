import bcrypt from 'bcryptjs';
import { withTransaction } from '../../config/database.js';
import { ROLES } from '../../common/enums/index.js';
import { AppError } from '../../common/errors/AppError.js';
import { authorizationService } from '../../common/security/authorizationService.js';
import { organizationRepository } from './organization.repository.js';
import { activityService } from '../activity/activity.service.js';

export const organizationService = {
  async getCurrent(user) {
    const org = await organizationRepository.findById(user.organizationId);
    if (!org) {
      throw AppError.notFound('Organization not found');
    }
    return org;
  },

  async updateCurrent(user, payload) {
    authorizationService.requireRoles(
      user,
      [ROLES.COMPANY_ADMIN],
      'Only Company Admins can update organization settings'
    );
    const updated = await organizationRepository.update(user.organizationId, payload);
    await activityService.log({
      organizationId: user.organizationId,
      actorId: user.id,
      action: 'ORGANIZATION_UPDATED',
      entityType: 'ORGANIZATION',
      entityId: user.organizationId,
      summary: `${user.fullName} updated organization settings`,
    });
    return updated;
  },

  async listMembers(user, queryParams = {}) {
    authorizationService.requireRoles(
      user,
      [ROLES.COMPANY_ADMIN, ROLES.PROJECT_MANAGER, ROLES.ENGINEER, ROLES.SUPERVISOR],
      'You are not authorized to list organization members'
    );
    return organizationRepository.listMembers(user.organizationId, queryParams);
  },

  async addMember(user, payload) {
    authorizationService.requireRoles(
      user,
      [ROLES.COMPANY_ADMIN],
      'Only Company Admins can add organization members'
    );

    const existing = await organizationRepository.findUserByEmail(payload.email);
    if (existing) {
      throw AppError.conflict('A user with this email already exists');
    }

    const passwordHash = await bcrypt.hash(payload.password, 10);

    return withTransaction(async (client) => {
      const created = await organizationRepository.createUserAndMembership(client, {
        organizationId: user.organizationId,
        fullName: payload.fullName,
        email: payload.email,
        passwordHash,
        role: payload.role,
        phone: payload.phone,
      });

      await activityService.log(
        {
          organizationId: user.organizationId,
          actorId: user.id,
          action: 'MEMBER_ADDED',
          entityType: 'USER',
          entityId: created.user_id,
          summary: `${user.fullName} added ${created.full_name} (${created.role}) to the organization`,
        },
        client
      );

      return created;
    });
  },

  async updateMember(user, memberId, payload) {
    authorizationService.requireRoles(
      user,
      [ROLES.COMPANY_ADMIN],
      'Only Company Admins can update organization members'
    );

    const member = await organizationRepository.findMember(user.organizationId, memberId);
    if (!member) {
      throw AppError.notFound('Organization member not found');
    }

    if (member.user_id === user.id && payload.isActive === false) {
      throw AppError.badRequest('You cannot deactivate your own Company Admin account');
    }

    await withTransaction(async (client) => {
      await organizationRepository.updateMember(client, {
        membershipId: member.membership_id,
        userId: member.user_id,
        role: payload.role,
        isActive: payload.isActive,
        fullName: payload.fullName,
        phone: payload.phone,
      });

      await activityService.log(
        {
          organizationId: user.organizationId,
          actorId: user.id,
          action: 'MEMBER_UPDATED',
          entityType: 'USER',
          entityId: member.user_id,
          summary: `${user.fullName} updated member ${member.full_name}`,
          metadata: payload,
        },
        client
      );
    });

    return organizationRepository.findMember(user.organizationId, member.membership_id);
  },

  async removeMember(user, memberId) {
    authorizationService.requireRoles(
      user,
      [ROLES.COMPANY_ADMIN],
      'Only Company Admins can deactivate or remove organization members'
    );

    const member = await organizationRepository.findMember(user.organizationId, memberId);
    if (!member) {
      throw AppError.notFound('Organization member not found');
    }

    if (member.user_id === user.id) {
      throw AppError.badRequest('You cannot deactivate your own account');
    }

    await withTransaction(async (client) => {
      await organizationRepository.deactivateOrRemoveMember(client, {
        membershipId: member.membership_id,
        userId: member.user_id,
      });

      await activityService.log(
        {
          organizationId: user.organizationId,
          actorId: user.id,
          action: 'MEMBER_DEACTIVATED',
          entityType: 'USER',
          entityId: member.user_id,
          summary: `${user.fullName} deactivated ${member.full_name}`,
        },
        client
      );
    });

    return { deactivated: true, userId: member.user_id };
  },
};
