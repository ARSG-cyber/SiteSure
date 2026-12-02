import { withTransaction } from '../../config/database.js';
import { NOTIFICATION_TYPE, PROJECT_STATUS } from '../../common/enums/index.js';
import { AppError } from '../../common/errors/AppError.js';
import { authorizationService } from '../../common/security/authorizationService.js';
import { buildPaginatedResult, parsePagination } from '../../common/utils/pagination.js';
import { organizationRepository } from '../organization/organization.repository.js';
import { activityService } from '../activity/activity.service.js';
import { notificationService } from '../notification/notification.service.js';
import { projectRepository } from './project.repository.js';

export const projectService = {
  async list(user, queryParams = {}) {
    const pagination = parsePagination(queryParams);
    const result = await projectRepository.listForUser(user, {
      search: queryParams.search || '',
      status: queryParams.status || '',
      limit: pagination.limit,
      offset: pagination.offset,
    });
    return buildPaginatedResult(result.items, result.total, pagination);
  },

  async create(user, payload) {
    if (!authorizationService.canCreateProject(user.role)) {
      throw AppError.forbidden('Only Company Admins and Project Managers can create projects');
    }

    let managerId = payload.projectManagerId || user.id;
    const managerMember = await organizationRepository.findMember(user.organizationId, managerId);
    if (!managerMember) {
      throw AppError.badRequest('Selected project manager does not belong to your organization');
    }
    managerId = managerMember.user_id;

    const project = await withTransaction(async (client) => {
      const created = await projectRepository.create(client, {
        organizationId: user.organizationId,
        name: payload.name,
        code: payload.code,
        description: payload.description,
        location: payload.location,
        clientName: payload.clientName,
        startDate: payload.startDate,
        expectedCompletionDate: payload.expectedCompletionDate,
        status: payload.status,
        projectManagerId: managerId,
        createdBy: user.id,
      });

      await projectRepository.addMember(client, {
        organizationId: user.organizationId,
        projectId: created.id,
        userId: managerId,
        projectRole: 'Project Manager',
        assignedBy: user.id,
      });

      if (user.id !== managerId) {
        await projectRepository.addMember(client, {
          organizationId: user.organizationId,
          projectId: created.id,
          userId: user.id,
          projectRole: 'Creator',
          assignedBy: user.id,
        });
      }

      await activityService.log(
        {
          organizationId: user.organizationId,
          projectId: created.id,
          actorId: user.id,
          action: 'PROJECT_CREATED',
          entityType: 'PROJECT',
          entityId: created.id,
          summary: `${user.fullName} created project ${created.name} (${created.code})`,
        },
        client
      );

      if (managerId !== user.id) {
        await notificationService.notify(
          {
            organizationId: user.organizationId,
            recipientId: managerId,
            title: 'Assigned as Project Manager',
            message: `You were assigned as Project Manager for ${created.name} (${created.code}).`,
            type: NOTIFICATION_TYPE.PROJECT_UPDATED,
            relatedEntityType: 'PROJECT',
            relatedEntityId: created.id,
          },
          client
        );
      }

      return created;
    });

    return projectRepository.findById(project.id);
  },

  async getById(user, projectId) {
    await authorizationService.ensureProjectAccess(user, projectId);
    return projectRepository.findById(projectId);
  },

  async update(user, projectId, payload) {
    if (!authorizationService.canUpdateProject(user.role)) {
      throw AppError.forbidden('Only Company Admins and Project Managers can update projects');
    }
    await authorizationService.ensureProjectAccess(user, projectId);

    if (payload.projectManagerId) {
      const member = await organizationRepository.findMember(
        user.organizationId,
        payload.projectManagerId
      );
      if (!member) {
        throw AppError.badRequest('Selected project manager does not belong to your organization');
      }
    }

    const updated = await projectRepository.update(projectId, payload);
    await activityService.log({
      organizationId: user.organizationId,
      projectId,
      actorId: user.id,
      action: 'PROJECT_UPDATED',
      entityType: 'PROJECT',
      entityId: projectId,
      summary: `${user.fullName} updated project ${updated.name}`,
    });

    return projectRepository.findById(projectId);
  },

  async archive(user, projectId) {
    if (!authorizationService.canArchiveProject(user.role)) {
      throw AppError.forbidden('Only Company Admins and Project Managers can archive projects');
    }
    await authorizationService.ensureProjectAccess(user, projectId);

    const updated = await projectRepository.update(projectId, { status: PROJECT_STATUS.ARCHIVED });
    await activityService.log({
      organizationId: user.organizationId,
      projectId,
      actorId: user.id,
      action: 'PROJECT_ARCHIVED',
      entityType: 'PROJECT',
      entityId: projectId,
      summary: `${user.fullName} archived project ${updated.name}`,
    });

    return projectRepository.findById(projectId);
  },

  async getOverview(user, projectId) {
    await authorizationService.ensureProjectAccess(user, projectId);
    const project = await projectRepository.findById(projectId);
    const stats = await projectRepository.getOverviewStats(projectId, user.organizationId);
    const members = await projectRepository.listMembers(projectId, user.organizationId);
    const recentActivity = await activityService.listForOrganization(
      user.organizationId,
      15,
      projectId
    );

    const totalTasks = stats.taskSummary.total_tasks;
    const completedTasks = stats.taskSummary.completed_tasks;
    const progressPercentage =
      totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

    return {
      project,
      progressPercentage,
      taskSummary: stats.taskSummary,
      defectSummary: stats.defectSummary,
      inspectionSummary: stats.inspectionSummary,
      members,
      upcomingDeadlines: stats.upcomingDeadlines,
      recentActivity,
    };
  },

  async listMembers(user, projectId) {
    await authorizationService.ensureProjectAccess(user, projectId);
    return projectRepository.listMembers(projectId, user.organizationId);
  },

  async addMember(user, projectId, payload) {
    if (!authorizationService.canManageProjectMembers(user.role)) {
      throw AppError.forbidden('Only Company Admins and Project Managers can assign project members');
    }
    const project = await authorizationService.ensureProjectAccess(user, projectId);

    const orgMember = await organizationRepository.findMember(user.organizationId, payload.userId);
    if (!orgMember) {
      throw AppError.badRequest('User does not belong to your organization');
    }
    if (!orgMember.user_active || !orgMember.membership_active) {
      throw AppError.badRequest('Cannot assign a deactivated user to a project');
    }

    await withTransaction(async (client) => {
      await projectRepository.addMember(client, {
        organizationId: user.organizationId,
        projectId,
        userId: orgMember.user_id,
        projectRole: payload.projectRole,
        assignedBy: user.id,
      });

      const fullProject = await projectRepository.findById(projectId);

      await activityService.log(
        {
          organizationId: user.organizationId,
          projectId,
          actorId: user.id,
          action: 'PROJECT_MEMBER_ADDED',
          entityType: 'PROJECT',
          entityId: projectId,
          summary: `${user.fullName} added ${orgMember.full_name} to ${fullProject.name} as ${payload.projectRole}`,
        },
        client
      );

      if (orgMember.user_id !== user.id) {
        await notificationService.notify(
          {
            organizationId: user.organizationId,
            recipientId: orgMember.user_id,
            title: 'Added to Project Team',
            message: `You have been assigned to ${fullProject.name} as ${payload.projectRole}.`,
            type: NOTIFICATION_TYPE.PROJECT_UPDATED,
            relatedEntityType: 'PROJECT',
            relatedEntityId: project.id,
          },
          client
        );
      }
    });

    return projectRepository.listMembers(projectId, user.organizationId);
  },

  async removeMember(user, projectId, userId) {
    if (!authorizationService.canManageProjectMembers(user.role)) {
      throw AppError.forbidden('Only Company Admins and Project Managers can remove project members');
    }
    await authorizationService.ensureProjectAccess(user, projectId);
    const removed = await projectRepository.removeMember(projectId, userId, user.organizationId);
    if (!removed) {
      throw AppError.notFound('Project member not found');
    }
    await activityService.log({
      organizationId: user.organizationId,
      projectId,
      actorId: user.id,
      action: 'PROJECT_MEMBER_REMOVED',
      entityType: 'PROJECT',
      entityId: projectId,
      summary: `${user.fullName} removed a member from the project`,
    });
    return { removed: true };
  },
};
