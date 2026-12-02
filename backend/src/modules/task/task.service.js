import { withTransaction } from '../../config/database.js';
import { NOTIFICATION_TYPE } from '../../common/enums/index.js';
import { AppError } from '../../common/errors/AppError.js';
import { authorizationService } from '../../common/security/authorizationService.js';
import { buildPaginatedResult, parsePagination } from '../../common/utils/pagination.js';
import { organizationRepository } from '../organization/organization.repository.js';
import { activityService } from '../activity/activity.service.js';
import { notificationService } from '../notification/notification.service.js';
import { taskRepository } from './task.repository.js';

export const taskService = {
  async list(user, queryParams = {}) {
    if (queryParams.projectId) {
      await authorizationService.ensureProjectAccess(user, queryParams.projectId);
    }
    const pagination = parsePagination(queryParams);
    const result = await taskRepository.list(user, {
      projectId: queryParams.projectId || '',
      assignedTo: queryParams.assignedTo || '',
      priority: queryParams.priority || '',
      status: queryParams.status || '',
      view: queryParams.view || 'all',
      search: queryParams.search || '',
      limit: pagination.limit,
      offset: pagination.offset,
    });
    return buildPaginatedResult(result.items, result.total, pagination);
  },

  async create(user, payload) {
    if (!authorizationService.canCreateOrAssignTask(user.role)) {
      throw AppError.forbidden('You are not authorized to create tasks');
    }
    await authorizationService.ensureProjectAccess(user, payload.projectId);

    let assigneeId = payload.assignedTo || null;
    if (assigneeId) {
      const member = await organizationRepository.findMember(user.organizationId, assigneeId);
      if (!member) {
        throw AppError.badRequest('Assigned user does not belong to your organization');
      }
      assigneeId = member.user_id;
    }

    const created = await withTransaction(async (client) => {
      const task = await taskRepository.create(client, {
        organizationId: user.organizationId,
        projectId: payload.projectId,
        title: payload.title,
        description: payload.description,
        assignedTo: assigneeId,
        createdBy: user.id,
        priority: payload.priority,
        status: payload.status,
        deadline: payload.deadline,
      });

      if (assigneeId) {
        await taskRepository.recordAssignment(client, {
          organizationId: user.organizationId,
          taskId: task.id,
          userId: assigneeId,
          assignedBy: user.id,
        });

        if (assigneeId !== user.id) {
          await notificationService.notify(
            {
              organizationId: user.organizationId,
              recipientId: assigneeId,
              title: 'New Task Assigned',
              message: `You have been assigned task "${task.title}".`,
              type: NOTIFICATION_TYPE.TASK_ASSIGNED,
              relatedEntityType: 'TASK',
              relatedEntityId: task.id,
            },
            client
          );
        }
      }

      await activityService.log(
        {
          organizationId: user.organizationId,
          projectId: payload.projectId,
          actorId: user.id,
          action: 'TASK_CREATED',
          entityType: 'TASK',
          entityId: task.id,
          summary: `${user.fullName} created task "${task.title}"`,
        },
        client
      );

      return task;
    });

    return taskRepository.findById(created.id);
  },

  async getById(user, taskId) {
    const task = await taskRepository.findById(taskId);
    if (!task) {
      throw AppError.notFound('Task not found');
    }
    await authorizationService.ensureProjectAccess(user, task.project_id);
    authorizationService.ensureTaskViewAccess(user, task);
    return task;
  },

  async update(user, taskId, payload) {
    if (!authorizationService.canEditTaskDetails(user.role)) {
      throw AppError.forbidden('You are not authorized to edit task details');
    }
    const existing = await taskRepository.findById(taskId);
    if (!existing) {
      throw AppError.notFound('Task not found');
    }
    await authorizationService.ensureProjectAccess(user, existing.project_id);

    let nextAssignee = payload.assignedTo;
    if (nextAssignee) {
      const member = await organizationRepository.findMember(user.organizationId, nextAssignee);
      if (!member) {
        throw AppError.badRequest('Assigned user does not belong to your organization');
      }
      nextAssignee = member.user_id;
    }

    await withTransaction(async (client) => {
      await taskRepository.update(client, taskId, {
        ...payload,
        assignedTo: nextAssignee,
      });

      if (nextAssignee !== undefined && nextAssignee !== existing.assigned_to) {
        await taskRepository.recordAssignment(client, {
          organizationId: user.organizationId,
          taskId,
          userId: nextAssignee,
          assignedBy: user.id,
        });

        if (nextAssignee && nextAssignee !== user.id) {
          await notificationService.notify(
            {
              organizationId: user.organizationId,
              recipientId: nextAssignee,
              title: 'Task Assigned to You',
              message: `You were assigned to task "${payload.title || existing.title}".`,
              type: NOTIFICATION_TYPE.TASK_ASSIGNED,
              relatedEntityType: 'TASK',
              relatedEntityId: taskId,
            },
            client
          );
        }
      }

      await activityService.log(
        {
          organizationId: user.organizationId,
          projectId: existing.project_id,
          actorId: user.id,
          action: 'TASK_UPDATED',
          entityType: 'TASK',
          entityId: taskId,
          summary: `${user.fullName} updated task "${payload.title || existing.title}"`,
        },
        client
      );
    });

    return taskRepository.findById(taskId);
  },

  async updateStatus(user, taskId, status) {
    const existing = await taskRepository.findById(taskId);
    if (!existing) {
      throw AppError.notFound('Task not found');
    }
    await authorizationService.ensureProjectAccess(user, existing.project_id);
    authorizationService.ensureTaskStatusUpdateAccess(user, existing);

    await withTransaction(async (client) => {
      await taskRepository.update(client, taskId, { status });

      await activityService.log(
        {
          organizationId: user.organizationId,
          projectId: existing.project_id,
          actorId: user.id,
          action: 'TASK_STATUS_UPDATED',
          entityType: 'TASK',
          entityId: taskId,
          summary: `${user.fullName} changed task "${existing.title}" status from ${existing.status} to ${status}`,
        },
        client
      );
    });

    return taskRepository.findById(taskId);
  },

  async remove(user, taskId) {
    if (!authorizationService.canDeleteTask(user.role)) {
      throw AppError.forbidden('Only Company Admins and Project Managers can delete tasks');
    }
    const existing = await taskRepository.findById(taskId);
    if (!existing) {
      throw AppError.notFound('Task not found');
    }
    await authorizationService.ensureProjectAccess(user, existing.project_id);
    await taskRepository.delete(taskId, user.organizationId);

    await activityService.log({
      organizationId: user.organizationId,
      projectId: existing.project_id,
      actorId: user.id,
      action: 'TASK_DELETED',
      entityType: 'TASK',
      entityId: taskId,
      summary: `${user.fullName} deleted task "${existing.title}"`,
    });

    return { deleted: true };
  },
};
