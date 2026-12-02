import { query } from '../../config/database.js';
import { ROLES } from '../enums/index.js';
import { AppError } from '../errors/AppError.js';

export const authorizationService = {
  requireRoles(user, allowedRoles, message = 'You are not authorized to perform this action') {
    if (!user || !allowedRoles.includes(user.role)) {
      throw AppError.forbidden(message);
    }
  },

  ensureOrganizationAccess(user, resourceOrganizationId) {
    if (!user || !resourceOrganizationId || user.organizationId !== resourceOrganizationId) {
      throw AppError.forbidden('Access denied: resource belongs to another organization');
    }
  },

  canViewAllOrgProjects(role) {
    return role === ROLES.COMPANY_ADMIN;
  },

  canManageOrganization(role) {
    return role === ROLES.COMPANY_ADMIN;
  },

  canManageUsers(role) {
    return role === ROLES.COMPANY_ADMIN;
  },

  canCreateProject(role) {
    return [ROLES.COMPANY_ADMIN, ROLES.PROJECT_MANAGER].includes(role);
  },

  canUpdateProject(role) {
    return [ROLES.COMPANY_ADMIN, ROLES.PROJECT_MANAGER].includes(role);
  },

  canArchiveProject(role) {
    return [ROLES.COMPANY_ADMIN, ROLES.PROJECT_MANAGER].includes(role);
  },

  canManageProjectMembers(role) {
    return [ROLES.COMPANY_ADMIN, ROLES.PROJECT_MANAGER].includes(role);
  },

  canCreateOrAssignTask(role) {
    return [ROLES.COMPANY_ADMIN, ROLES.PROJECT_MANAGER, ROLES.ENGINEER].includes(role);
  },

  canEditTaskDetails(role) {
    return [ROLES.COMPANY_ADMIN, ROLES.PROJECT_MANAGER, ROLES.ENGINEER].includes(role);
  },

  canDeleteTask(role) {
    return [ROLES.COMPANY_ADMIN, ROLES.PROJECT_MANAGER].includes(role);
  },

  canReportDefect(role) {
    return [ROLES.COMPANY_ADMIN, ROLES.PROJECT_MANAGER, ROLES.ENGINEER, ROLES.SUPERVISOR].includes(role);
  },

  canAssignDefect(role) {
    return [ROLES.COMPANY_ADMIN, ROLES.PROJECT_MANAGER, ROLES.ENGINEER, ROLES.SUPERVISOR].includes(role);
  },

  canVerifyOrRejectDefect(role) {
    return [ROLES.PROJECT_MANAGER, ROLES.ENGINEER].includes(role);
  },

  canCloseDefect(role) {
    return [ROLES.PROJECT_MANAGER, ROLES.ENGINEER, ROLES.COMPANY_ADMIN].includes(role);
  },

  canCancelDefect(role) {
    return [ROLES.COMPANY_ADMIN, ROLES.PROJECT_MANAGER, ROLES.ENGINEER].includes(role);
  },

  canManageInspections(role) {
    return [ROLES.COMPANY_ADMIN, ROLES.PROJECT_MANAGER, ROLES.ENGINEER].includes(role);
  },

  canViewReports(role) {
    return [ROLES.COMPANY_ADMIN, ROLES.PROJECT_MANAGER, ROLES.ENGINEER, ROLES.SUPERVISOR].includes(role);
  },

  async ensureProjectAccess(user, projectId, dbClient = null) {
    const exec = dbClient ? (sql, params) => dbClient.query(sql, params) : query;
    const { rows } = await exec(
      'SELECT id, organization_id, project_manager_id, status FROM projects WHERE id = $1',
      [projectId]
    );
    if (rows.length === 0) {
      throw AppError.notFound('Project not found');
    }

    const project = rows[0];
    this.ensureOrganizationAccess(user, project.organization_id);

    if (this.canViewAllOrgProjects(user.role)) {
      return project;
    }

    if (user.role === ROLES.PROJECT_MANAGER && project.project_manager_id === user.id) {
      return project;
    }

    const memberRes = await exec(
      'SELECT id FROM project_members WHERE project_id = $1 AND user_id = $2',
      [projectId, user.id]
    );
    if (memberRes.rowCount === 0) {
      throw AppError.forbidden('You are not assigned to this project');
    }

    return project;
  },

  ensureTaskViewAccess(user, task) {
    this.ensureOrganizationAccess(user, task.organization_id);
    if ([ROLES.WORKER, ROLES.SUBCONTRACTOR].includes(user.role)) {
      if (task.assigned_to !== user.id) {
        throw AppError.forbidden('You can only view tasks assigned to you');
      }
    }
  },

  ensureTaskStatusUpdateAccess(user, task) {
    this.ensureOrganizationAccess(user, task.organization_id);
    if ([ROLES.WORKER, ROLES.SUBCONTRACTOR].includes(user.role)) {
      if (task.assigned_to !== user.id) {
        throw AppError.forbidden('You can only update tasks assigned to you');
      }
    }
  },

  ensureDefectViewAccess(user, defect) {
    this.ensureOrganizationAccess(user, defect.organization_id);
    if (user.role === ROLES.SUBCONTRACTOR && defect.assigned_to !== user.id) {
      throw AppError.forbidden('Subcontractors can only access assigned defects');
    }
    if (user.role === ROLES.WORKER && defect.assigned_to !== user.id && defect.reported_by !== user.id) {
      throw AppError.forbidden('Workers can only access defects assigned to them');
    }
  },
};
