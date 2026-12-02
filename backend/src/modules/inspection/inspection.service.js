import { withTransaction } from '../../config/database.js';
import {
  DEFECT_STATUS,
  INSPECTION_STATUS,
  NOTIFICATION_TYPE,
} from '../../common/enums/index.js';
import { AppError } from '../../common/errors/AppError.js';
import { authorizationService } from '../../common/security/authorizationService.js';
import { buildPaginatedResult, parsePagination } from '../../common/utils/pagination.js';
import { organizationRepository } from '../organization/organization.repository.js';
import { activityService } from '../activity/activity.service.js';
import { notificationService } from '../notification/notification.service.js';
import { storageService } from '../storage/storage.service.js';
import { defectRepository } from '../defect/defect.repository.js';
import { inspectionRepository } from './inspection.repository.js';

export const inspectionService = {
  async list(user, queryParams = {}) {
    if (queryParams.projectId) {
      await authorizationService.ensureProjectAccess(user, queryParams.projectId);
    }
    const pagination = parsePagination(queryParams);
    const result = await inspectionRepository.list(user, {
      projectId: queryParams.projectId || '',
      status: queryParams.status || '',
      search: queryParams.search || '',
      limit: pagination.limit,
      offset: pagination.offset,
    });
    return buildPaginatedResult(result.items, result.total, pagination);
  },

  async create(user, payload, files = []) {
    if (!authorizationService.canManageInspections(user.role)) {
      throw AppError.forbidden('Only Engineers, Project Managers, and Admins can schedule inspections');
    }
    await authorizationService.ensureProjectAccess(user, payload.projectId);

    let inspectorId = payload.inspectorId || user.id;
    const member = await organizationRepository.findMember(user.organizationId, inspectorId);
    if (!member) {
      throw AppError.badRequest('Selected inspector does not belong to your organization');
    }
    inspectorId = member.user_id;

    const uploadedPhotos = [];
    for (const file of files) {
      const uploaded = await storageService.uploadEvidenceFile(file, 'inspections');
      uploadedPhotos.push(uploaded);
    }

    const inspectionId = await withTransaction(async (client) => {
      const created = await inspectionRepository.create(client, {
        organizationId: user.organizationId,
        projectId: payload.projectId,
        title: payload.title,
        description: payload.description,
        location: payload.location,
        inspectionDate: payload.inspectionDate,
        inspectorId,
        createdBy: user.id,
      });

      for (const photo of uploadedPhotos) {
        await inspectionRepository.addEvidence(client, {
          organizationId: user.organizationId,
          inspectionId: created.id,
          uploadedBy: user.id,
          ...photo,
        });
      }

      if (inspectorId !== user.id) {
        await notificationService.notify(
          {
            organizationId: user.organizationId,
            recipientId: inspectorId,
            title: 'Inspection Assigned',
            message: `You were assigned to conduct inspection "${created.title}" at ${created.location}.`,
            type: NOTIFICATION_TYPE.INSPECTION_ASSIGNED,
            relatedEntityType: 'INSPECTION',
            relatedEntityId: created.id,
          },
          client
        );
      }

      await activityService.log(
        {
          organizationId: user.organizationId,
          projectId: payload.projectId,
          actorId: user.id,
          action: 'INSPECTION_CREATED',
          entityType: 'INSPECTION',
          entityId: created.id,
          summary: `${user.fullName} scheduled inspection "${created.title}"`,
        },
        client
      );

      return created.id;
    });

    return this.getById(user, inspectionId);
  },

  async getById(user, inspectionId) {
    const inspection = await inspectionRepository.findById(inspectionId);
    if (!inspection) {
      throw AppError.notFound('Inspection not found');
    }
    await authorizationService.ensureProjectAccess(user, inspection.project_id);

    const [findings, evidence] = await Promise.all([
      inspectionRepository.getFindings(inspectionId),
      inspectionRepository.getEvidence(inspectionId),
    ]);

    return {
      ...inspection,
      findings,
      evidence,
    };
  },

  async update(user, inspectionId, payload) {
    if (!authorizationService.canManageInspections(user.role)) {
      throw AppError.forbidden('You are not authorized to update inspections');
    }
    const existing = await inspectionRepository.findById(inspectionId);
    if (!existing) throw AppError.notFound('Inspection not found');
    await authorizationService.ensureProjectAccess(user, existing.project_id);

    if (payload.inspectorId) {
      const member = await organizationRepository.findMember(
        user.organizationId,
        payload.inspectorId
      );
      if (!member) {
        throw AppError.badRequest('Selected inspector does not belong to your organization');
      }
      payload.inspectorId = member.user_id;
    }

    await inspectionRepository.update(inspectionId, payload);
    return this.getById(user, inspectionId);
  },

  async complete(user, inspectionId) {
    if (!authorizationService.canManageInspections(user.role)) {
      throw AppError.forbidden('You are not authorized to complete inspections');
    }
    const existing = await inspectionRepository.findById(inspectionId);
    if (!existing) throw AppError.notFound('Inspection not found');
    await authorizationService.ensureProjectAccess(user, existing.project_id);

    await inspectionRepository.update(inspectionId, { status: INSPECTION_STATUS.COMPLETED });
    await activityService.log({
      organizationId: user.organizationId,
      projectId: existing.project_id,
      actorId: user.id,
      action: 'INSPECTION_COMPLETED',
      entityType: 'INSPECTION',
      entityId: inspectionId,
      summary: `${user.fullName} completed inspection "${existing.title}"`,
    });

    return this.getById(user, inspectionId);
  },

  async addFinding(user, inspectionId, payload, files = []) {
    if (!authorizationService.canManageInspections(user.role)) {
      throw AppError.forbidden('You are not authorized to record inspection findings');
    }
    const inspection = await inspectionRepository.findById(inspectionId);
    if (!inspection) throw AppError.notFound('Inspection not found');
    await authorizationService.ensureProjectAccess(user, inspection.project_id);

    if (payload.linkedDefectId) {
      const linked = await defectRepository.findById(payload.linkedDefectId);
      if (!linked || linked.organization_id !== user.organizationId) {
        throw AppError.badRequest('Linked defect not found in your organization');
      }
    }

    const uploadedPhotos = [];
    for (const file of files) {
      const uploaded = await storageService.uploadEvidenceFile(file, 'inspections/findings');
      uploadedPhotos.push(uploaded);
    }

    const finding = await withTransaction(async (client) => {
      const created = await inspectionRepository.createFinding(client, {
        organizationId: user.organizationId,
        inspectionId,
        title: payload.title,
        description: payload.description,
        severity: payload.severity,
        linkedDefectId: payload.linkedDefectId,
        createdBy: user.id,
      });

      for (const photo of uploadedPhotos) {
        await inspectionRepository.addEvidence(client, {
          organizationId: user.organizationId,
          inspectionId,
          findingId: created.id,
          uploadedBy: user.id,
          ...photo,
        });
      }

      if (inspection.status === INSPECTION_STATUS.SCHEDULED) {
        await client.query(
          `UPDATE inspections SET status = 'IN_PROGRESS', updated_at = NOW() WHERE id = $1`,
          [inspectionId]
        );
      }

      return created;
    });

    return finding;
  },

  async convertFindingToDefect(user, findingId, payload = {}) {
    if (!authorizationService.canManageInspections(user.role)) {
      throw AppError.forbidden('You are not authorized to convert findings into defects');
    }

    const defectId = await withTransaction(async (client) => {
      const finding = await inspectionRepository.findFindingById(findingId, client);
      if (!finding) {
        throw AppError.notFound('Inspection finding not found');
      }
      authorizationService.ensureOrganizationAccess(user, finding.organization_id);
      await authorizationService.ensureProjectAccess(user, finding.project_id, client);

      if (finding.converted_to_defect_id) {
        throw AppError.conflict('This inspection finding has already been converted into a defect');
      }

      let assigneeId = payload.assignedTo || null;
      if (assigneeId) {
        const member = await organizationRepository.findMember(user.organizationId, assigneeId);
        if (!member) {
          throw AppError.badRequest('Assigned user does not belong to your organization');
        }
        assigneeId = member.user_id;
      }

      const defect = await defectRepository.create(client, {
        organizationId: user.organizationId,
        projectId: finding.project_id,
        title: finding.title,
        description: `${finding.description}\n\n[Converted from Inspection: ${finding.inspection_title}]`,
        location: payload.location || finding.inspection_location,
        priority: finding.severity,
        status: assigneeId ? DEFECT_STATUS.ASSIGNED : DEFECT_STATUS.REPORTED,
        reportedBy: user.id,
        assignedTo: assigneeId,
        correctionDeadline: payload.correctionDeadline || null,
        sourceInspectionFindingId: finding.id,
      });

      await defectRepository.addStatusHistory(client, {
        organizationId: user.organizationId,
        defectId: defect.id,
        previousStatus: null,
        newStatus: DEFECT_STATUS.REPORTED,
        actingUserId: user.id,
        comment: `Converted from inspection finding "${finding.title}"`,
      });

      if (assigneeId) {
        await defectRepository.addStatusHistory(client, {
          organizationId: user.organizationId,
          defectId: defect.id,
          previousStatus: DEFECT_STATUS.REPORTED,
          newStatus: DEFECT_STATUS.ASSIGNED,
          actingUserId: user.id,
          comment: 'Assigned during finding conversion',
        });

        if (assigneeId !== user.id) {
          await notificationService.notify(
            {
              organizationId: user.organizationId,
              recipientId: assigneeId,
              title: 'New Defect Assigned',
              message: `You were assigned defect "${defect.title}" converted from an inspection finding.`,
              type: NOTIFICATION_TYPE.DEFECT_ASSIGNED,
              relatedEntityType: 'DEFECT',
              relatedEntityId: defect.id,
            },
            client
          );
        }
      }

      const findingEvidence = await inspectionRepository.getFindingEvidence(finding.id, client);
      for (const ev of findingEvidence) {
        await defectRepository.addEvidence(client, {
          organizationId: user.organizationId,
          defectId: defect.id,
          uploadedBy: ev.uploaded_by,
          evidenceType: 'INITIAL',
          fileUrl: ev.file_url,
          storageKey: ev.storage_key,
          fileName: ev.file_name,
          mimeType: ev.mime_type,
          fileSizeBytes: ev.file_size_bytes,
        });
      }

      await inspectionRepository.markFindingConverted(client, finding.id, defect.id);

      await activityService.log(
        {
          organizationId: user.organizationId,
          projectId: finding.project_id,
          actorId: user.id,
          action: 'FINDING_CONVERTED_TO_DEFECT',
          entityType: 'DEFECT',
          entityId: defect.id,
          summary: `${user.fullName} converted inspection finding "${finding.title}" into a defect`,
        },
        client
      );

      return defect.id;
    });

    return defectRepository.findById(defectId);
  },
};
