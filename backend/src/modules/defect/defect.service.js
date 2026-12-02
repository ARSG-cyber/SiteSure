import { withTransaction } from '../../config/database.js';
import { DEFECT_STATUS, NOTIFICATION_TYPE, ROLES } from '../../common/enums/index.js';
import { AppError } from '../../common/errors/AppError.js';
import { authorizationService } from '../../common/security/authorizationService.js';
import { buildPaginatedResult, parsePagination } from '../../common/utils/pagination.js';
import { organizationRepository } from '../organization/organization.repository.js';
import { activityService } from '../activity/activity.service.js';
import { notificationService } from '../notification/notification.service.js';
import { storageService } from '../storage/storage.service.js';
import { defectRepository } from './defect.repository.js';
import { defectWorkflow } from './defect.workflow.js';

export const defectService = {
  async list(user, queryParams = {}) {
    if (queryParams.projectId) {
      await authorizationService.ensureProjectAccess(user, queryParams.projectId);
    }
    const pagination = parsePagination(queryParams);
    const result = await defectRepository.list(user, {
      projectId: queryParams.projectId || '',
      status: queryParams.status || '',
      priority: queryParams.priority || '',
      assignedTo: queryParams.assignedTo || '',
      search: queryParams.search || '',
      limit: pagination.limit,
      offset: pagination.offset,
    });
    return buildPaginatedResult(result.items, result.total, pagination);
  },

  async create(user, payload, files = []) {
    if (!authorizationService.canReportDefect(user.role)) {
      throw AppError.forbidden('You are not authorized to report defects');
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

    const uploadedPhotos = [];
    for (const file of files) {
      const uploaded = await storageService.uploadEvidenceFile(file, 'defects/initial');
      uploadedPhotos.push(uploaded);
    }

    const defectId = await withTransaction(async (client) => {
      const defect = await defectRepository.create(client, {
        organizationId: user.organizationId,
        projectId: payload.projectId,
        title: payload.title,
        description: payload.description,
        location: payload.location,
        priority: payload.priority,
        status: assigneeId ? DEFECT_STATUS.ASSIGNED : DEFECT_STATUS.REPORTED,
        reportedBy: user.id,
        assignedTo: assigneeId,
        correctionDeadline: payload.correctionDeadline,
      });

      await defectRepository.addStatusHistory(client, {
        organizationId: user.organizationId,
        defectId: defect.id,
        previousStatus: null,
        newStatus: DEFECT_STATUS.REPORTED,
        actingUserId: user.id,
        comment: 'Defect reported',
      });

      if (assigneeId) {
        await defectRepository.addStatusHistory(client, {
          organizationId: user.organizationId,
          defectId: defect.id,
          previousStatus: DEFECT_STATUS.REPORTED,
          newStatus: DEFECT_STATUS.ASSIGNED,
          actingUserId: user.id,
          comment: 'Assigned on creation',
        });

        if (assigneeId !== user.id) {
          await notificationService.notify(
            {
              organizationId: user.organizationId,
              recipientId: assigneeId,
              title: 'New Defect Assigned',
              message: `You were assigned defect "${defect.title}" at ${defect.location}.`,
              type: NOTIFICATION_TYPE.DEFECT_ASSIGNED,
              relatedEntityType: 'DEFECT',
              relatedEntityId: defect.id,
            },
            client
          );
        }
      }

      for (const photo of uploadedPhotos) {
        await defectRepository.addEvidence(client, {
          organizationId: user.organizationId,
          defectId: defect.id,
          uploadedBy: user.id,
          evidenceType: 'INITIAL',
          ...photo,
        });
      }

      await activityService.log(
        {
          organizationId: user.organizationId,
          projectId: payload.projectId,
          actorId: user.id,
          action: 'DEFECT_REPORTED',
          entityType: 'DEFECT',
          entityId: defect.id,
          summary: `${user.fullName} reported defect "${defect.title}"`,
        },
        client
      );

      return defect.id;
    });

    return this.getById(user, defectId);
  },

  async getById(user, defectId) {
    const defect = await defectRepository.findById(defectId);
    if (!defect) {
      throw AppError.notFound('Defect not found');
    }
    await authorizationService.ensureProjectAccess(user, defect.project_id);
    authorizationService.ensureDefectViewAccess(user, defect);

    const [evidence, comments, history] = await Promise.all([
      defectRepository.getEvidence(defectId),
      defectRepository.getComments(defectId),
      defectRepository.getStatusHistory(defectId),
    ]);

    return {
      ...defect,
      initialEvidence: evidence.filter((e) => e.evidence_type === 'INITIAL'),
      correctionEvidence: evidence.filter((e) => e.evidence_type === 'CORRECTION'),
      allEvidence: evidence,
      comments,
      history,
      allowedActions: defectWorkflow.getAllowedActions(user, defect),
    };
  },

  async update(user, defectId, payload) {
    if (!authorizationService.canReportDefect(user.role)) {
      throw AppError.forbidden('You are not authorized to edit defects');
    }
    const existing = await defectRepository.findById(defectId);
    if (!existing) {
      throw AppError.notFound('Defect not found');
    }
    await authorizationService.ensureProjectAccess(user, existing.project_id);
    await defectRepository.updateDetails(defectId, payload);
    return this.getById(user, defectId);
  },

  async remove(user, defectId) {
    authorizationService.requireRoles(
      user,
      [ROLES.COMPANY_ADMIN, ROLES.PROJECT_MANAGER],
      'Only Company Admins and Project Managers can delete defects'
    );
    const existing = await defectRepository.findById(defectId);
    if (!existing) {
      throw AppError.notFound('Defect not found');
    }
    await authorizationService.ensureProjectAccess(user, existing.project_id);
    await defectRepository.delete(defectId, user.organizationId);
    return { deleted: true };
  },

  async assign(user, defectId, payload) {
    const defect = await defectRepository.findById(defectId);
    if (!defect) throw AppError.notFound('Defect not found');
    await authorizationService.ensureProjectAccess(user, defect.project_id);

    const member = await organizationRepository.findMember(user.organizationId, payload.assignedTo);
    if (!member) {
      throw AppError.badRequest('Assigned user does not belong to your organization');
    }

    defectWorkflow.validateAssign(user, defect, member.user_id);

    await withTransaction(async (client) => {
      await defectRepository.updateStatus(client, defectId, {
        status: DEFECT_STATUS.ASSIGNED,
        assignedTo: member.user_id,
        correctionDeadline: payload.correctionDeadline,
      });

      await defectRepository.addStatusHistory(client, {
        organizationId: user.organizationId,
        defectId,
        previousStatus: defect.status,
        newStatus: DEFECT_STATUS.ASSIGNED,
        actingUserId: user.id,
        comment: payload.comment || `Assigned to ${member.full_name}`,
      });

      if (member.user_id !== user.id) {
        await notificationService.notify(
          {
            organizationId: user.organizationId,
            recipientId: member.user_id,
            title: 'Defect Assigned to You',
            message: `You were assigned defect "${defect.title}" at ${defect.location}.`,
            type: NOTIFICATION_TYPE.DEFECT_ASSIGNED,
            relatedEntityType: 'DEFECT',
            relatedEntityId: defectId,
          },
          client
        );
      }

      await activityService.log(
        {
          organizationId: user.organizationId,
          projectId: defect.project_id,
          actorId: user.id,
          action: 'DEFECT_ASSIGNED',
          entityType: 'DEFECT',
          entityId: defectId,
          summary: `${user.fullName} assigned defect "${defect.title}" to ${member.full_name}`,
        },
        client
      );
    });

    return this.getById(user, defectId);
  },

  async start(user, defectId, payload = {}) {
    const defect = await defectRepository.findById(defectId);
    if (!defect) throw AppError.notFound('Defect not found');
    await authorizationService.ensureProjectAccess(user, defect.project_id);

    defectWorkflow.validateStart(user, defect);

    await withTransaction(async (client) => {
      await defectRepository.updateStatus(client, defectId, {
        status: DEFECT_STATUS.IN_PROGRESS,
      });

      await defectRepository.addStatusHistory(client, {
        organizationId: user.organizationId,
        defectId,
        previousStatus: defect.status,
        newStatus: DEFECT_STATUS.IN_PROGRESS,
        actingUserId: user.id,
        comment: payload.comment || 'Correction started',
      });

      await activityService.log(
        {
          organizationId: user.organizationId,
          projectId: defect.project_id,
          actorId: user.id,
          action: 'DEFECT_STARTED',
          entityType: 'DEFECT',
          entityId: defectId,
          summary: `${user.fullName} started correction on defect "${defect.title}"`,
        },
        client
      );
    });

    return this.getById(user, defectId);
  },

  async submitForVerification(user, defectId, payload = {}, files = []) {
    const defect = await defectRepository.findById(defectId);
    if (!defect) throw AppError.notFound('Defect not found');
    await authorizationService.ensureProjectAccess(user, defect.project_id);

    defectWorkflow.validateSubmitForVerification(user, defect);

    const uploadedPhotos = [];
    for (const file of files) {
      const uploaded = await storageService.uploadEvidenceFile(file, 'defects/corrections');
      uploadedPhotos.push(uploaded);
    }

    await withTransaction(async (client) => {
      await defectRepository.updateStatus(client, defectId, {
        status: DEFECT_STATUS.SUBMITTED_FOR_VERIFICATION,
        correctedBy: user.id,
      });

      for (const photo of uploadedPhotos) {
        await defectRepository.addEvidence(client, {
          organizationId: user.organizationId,
          defectId,
          uploadedBy: user.id,
          evidenceType: 'CORRECTION',
          ...photo,
        });
      }

      await defectRepository.addStatusHistory(client, {
        organizationId: user.organizationId,
        defectId,
        previousStatus: defect.status,
        newStatus: DEFECT_STATUS.SUBMITTED_FOR_VERIFICATION,
        actingUserId: user.id,
        comment: payload.comment || 'Correction submitted for verification',
      });

      if (defect.reported_by && defect.reported_by !== user.id) {
        await notificationService.notify(
          {
            organizationId: user.organizationId,
            recipientId: defect.reported_by,
            title: 'Defect Correction Submitted',
            message: `${user.fullName} submitted correction for defect "${defect.title}" for verification.`,
            type: NOTIFICATION_TYPE.DEFECT_SUBMITTED,
            relatedEntityType: 'DEFECT',
            relatedEntityId: defectId,
          },
          client
        );
      }

      await activityService.log(
        {
          organizationId: user.organizationId,
          projectId: defect.project_id,
          actorId: user.id,
          action: 'DEFECT_SUBMITTED',
          entityType: 'DEFECT',
          entityId: defectId,
          summary: `${user.fullName} submitted defect "${defect.title}" for verification`,
        },
        client
      );
    });

    return this.getById(user, defectId);
  },

  async verify(user, defectId, payload = {}) {
    const defect = await defectRepository.findById(defectId);
    if (!defect) throw AppError.notFound('Defect not found');
    await authorizationService.ensureProjectAccess(user, defect.project_id);

    defectWorkflow.validateVerify(user, defect);

    await withTransaction(async (client) => {
      await defectRepository.updateStatus(client, defectId, {
        status: DEFECT_STATUS.VERIFIED,
        verifiedBy: user.id,
      });

      await defectRepository.addStatusHistory(client, {
        organizationId: user.organizationId,
        defectId,
        previousStatus: defect.status,
        newStatus: DEFECT_STATUS.VERIFIED,
        actingUserId: user.id,
        comment: payload.comment || 'Correction verified',
      });

      if (defect.assigned_to && defect.assigned_to !== user.id) {
        await notificationService.notify(
          {
            organizationId: user.organizationId,
            recipientId: defect.assigned_to,
            title: 'Defect Verification Approved',
            message: `Your correction for defect "${defect.title}" was verified by ${user.fullName}.`,
            type: NOTIFICATION_TYPE.DEFECT_VERIFIED,
            relatedEntityType: 'DEFECT',
            relatedEntityId: defectId,
          },
          client
        );
      }

      await activityService.log(
        {
          organizationId: user.organizationId,
          projectId: defect.project_id,
          actorId: user.id,
          action: 'DEFECT_VERIFIED',
          entityType: 'DEFECT',
          entityId: defectId,
          summary: `${user.fullName} verified correction for defect "${defect.title}"`,
        },
        client
      );
    });

    return this.getById(user, defectId);
  },

  async reject(user, defectId, payload) {
    const defect = await defectRepository.findById(defectId);
    if (!defect) throw AppError.notFound('Defect not found');
    await authorizationService.ensureProjectAccess(user, defect.project_id);

    defectWorkflow.validateReject(user, defect, payload.reason);

    await withTransaction(async (client) => {
      await defectRepository.updateStatus(client, defectId, {
        status: DEFECT_STATUS.REJECTED,
      });

      await defectRepository.addStatusHistory(client, {
        organizationId: user.organizationId,
        defectId,
        previousStatus: defect.status,
        newStatus: DEFECT_STATUS.REJECTED,
        actingUserId: user.id,
        reason: payload.reason,
        comment: payload.comment || null,
      });

      if (defect.assigned_to && defect.assigned_to !== user.id) {
        await notificationService.notify(
          {
            organizationId: user.organizationId,
            recipientId: defect.assigned_to,
            title: 'Defect Correction Rejected',
            message: `Correction for "${defect.title}" was rejected: ${payload.reason}`,
            type: NOTIFICATION_TYPE.DEFECT_REJECTED,
            relatedEntityType: 'DEFECT',
            relatedEntityId: defectId,
          },
          client
        );
      }

      await activityService.log(
        {
          organizationId: user.organizationId,
          projectId: defect.project_id,
          actorId: user.id,
          action: 'DEFECT_REJECTED',
          entityType: 'DEFECT',
          entityId: defectId,
          summary: `${user.fullName} rejected correction for defect "${defect.title}"`,
        },
        client
      );
    });

    return this.getById(user, defectId);
  },

  async close(user, defectId, payload = {}) {
    const defect = await defectRepository.findById(defectId);
    if (!defect) throw AppError.notFound('Defect not found');
    await authorizationService.ensureProjectAccess(user, defect.project_id);

    defectWorkflow.validateClose(user, defect);

    await withTransaction(async (client) => {
      await defectRepository.updateStatus(client, defectId, {
        status: DEFECT_STATUS.CLOSED,
      });

      await defectRepository.addStatusHistory(client, {
        organizationId: user.organizationId,
        defectId,
        previousStatus: defect.status,
        newStatus: DEFECT_STATUS.CLOSED,
        actingUserId: user.id,
        comment: payload.comment || 'Defect closed',
      });

      await activityService.log(
        {
          organizationId: user.organizationId,
          projectId: defect.project_id,
          actorId: user.id,
          action: 'DEFECT_CLOSED',
          entityType: 'DEFECT',
          entityId: defectId,
          summary: `${user.fullName} closed defect "${defect.title}"`,
        },
        client
      );
    });

    return this.getById(user, defectId);
  },

  async cancel(user, defectId, payload) {
    const defect = await defectRepository.findById(defectId);
    if (!defect) throw AppError.notFound('Defect not found');
    await authorizationService.ensureProjectAccess(user, defect.project_id);

    defectWorkflow.validateCancel(user, defect, payload.reason);

    await withTransaction(async (client) => {
      await defectRepository.updateStatus(client, defectId, {
        status: DEFECT_STATUS.CANCELLED,
      });

      await defectRepository.addStatusHistory(client, {
        organizationId: user.organizationId,
        defectId,
        previousStatus: defect.status,
        newStatus: DEFECT_STATUS.CANCELLED,
        actingUserId: user.id,
        reason: payload.reason,
        comment: payload.comment || null,
      });

      await activityService.log(
        {
          organizationId: user.organizationId,
          projectId: defect.project_id,
          actorId: user.id,
          action: 'DEFECT_CANCELLED',
          entityType: 'DEFECT',
          entityId: defectId,
          summary: `${user.fullName} cancelled defect "${defect.title}"`,
        },
        client
      );
    });

    return this.getById(user, defectId);
  },

  async getHistory(user, defectId) {
    const defect = await defectRepository.findById(defectId);
    if (!defect) throw AppError.notFound('Defect not found');
    await authorizationService.ensureProjectAccess(user, defect.project_id);
    authorizationService.ensureDefectViewAccess(user, defect);
    return defectRepository.getStatusHistory(defectId);
  },

  async getComments(user, defectId) {
    const defect = await defectRepository.findById(defectId);
    if (!defect) throw AppError.notFound('Defect not found');
    await authorizationService.ensureProjectAccess(user, defect.project_id);
    authorizationService.ensureDefectViewAccess(user, defect);
    return defectRepository.getComments(defectId);
  },

  async addComment(user, defectId, payload, file = null) {
    const defect = await defectRepository.findById(defectId);
    if (!defect) throw AppError.notFound('Defect not found');
    await authorizationService.ensureProjectAccess(user, defect.project_id);
    authorizationService.ensureDefectViewAccess(user, defect);

    let uploaded = null;
    if (file) {
      uploaded = await storageService.uploadEvidenceFile(file, 'defects/comments');
    }

    const comment = await defectRepository.addComment(null, {
      organizationId: user.organizationId,
      defectId,
      authorId: user.id,
      commentText: payload.commentText,
      attachmentUrl: uploaded ? uploaded.fileUrl : null,
      attachmentName: uploaded ? uploaded.fileName : null,
    });

    return {
      ...comment,
      author_name: user.fullName,
      author_avatar: user.avatarUrl,
    };
  },

  async uploadEvidence(user, defectId, evidenceType, files = []) {
    const defect = await defectRepository.findById(defectId);
    if (!defect) throw AppError.notFound('Defect not found');
    await authorizationService.ensureProjectAccess(user, defect.project_id);
    authorizationService.ensureDefectViewAccess(user, defect);

    if (!files || files.length === 0) {
      throw AppError.badRequest('Please select at least one image file to upload');
    }

    const normalizedType = ['INITIAL', 'CORRECTION', 'COMMENT_ATTACHMENT'].includes(evidenceType)
      ? evidenceType
      : 'CORRECTION';

    if (
      normalizedType === 'INITIAL' &&
      !authorizationService.canReportDefect(user.role)
    ) {
      throw AppError.forbidden('You are not authorized to upload initial defect evidence');
    }

    const folder = normalizedType === 'INITIAL' ? 'defects/initial' : 'defects/corrections';
    const createdRecords = [];

    for (const file of files) {
      const uploaded = await storageService.uploadEvidenceFile(file, folder);
      const record = await defectRepository.addEvidence(null, {
        organizationId: user.organizationId,
        defectId,
        uploadedBy: user.id,
        evidenceType: normalizedType,
        ...uploaded,
      });
      createdRecords.push({
        ...record,
        uploaded_by_name: user.fullName,
      });
    }

    return createdRecords;
  },
};
