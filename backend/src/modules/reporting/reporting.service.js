import { ROLES } from '../../common/enums/index.js';
import { AppError } from '../../common/errors/AppError.js';
import { authorizationService } from '../../common/security/authorizationService.js';
import { reportingRepository } from './reporting.repository.js';

export const reportingService = {
  ensureAccess(user) {
    if (!authorizationService.canViewReports(user.role)) {
      throw AppError.forbidden('You are not authorized to access reports');
    }
  },

  async validateProjectFilter(user, projectId) {
    if (projectId) {
      await authorizationService.ensureProjectAccess(user, projectId);
    }
  },

  async projects(user, filters = {}) {
    this.ensureAccess(user);
    await this.validateProjectFilter(user, filters.projectId);
    return reportingRepository.getProjectReport(user, filters);
  },

  async tasks(user, filters = {}) {
    this.ensureAccess(user);
    await this.validateProjectFilter(user, filters.projectId);
    return reportingRepository.getTaskReport(user, filters);
  },

  async defects(user, filters = {}) {
    this.ensureAccess(user);
    await this.validateProjectFilter(user, filters.projectId);
    return reportingRepository.getDefectReport(user, filters);
  },

  async inspections(user, filters = {}) {
    this.ensureAccess(user);
    await this.validateProjectFilter(user, filters.projectId);
    return reportingRepository.getInspectionReport(user, filters);
  },

  async team(user, filters = {}) {
    if (![ROLES.COMPANY_ADMIN, ROLES.PROJECT_MANAGER, ROLES.ENGINEER, ROLES.SUPERVISOR].includes(user.role)) {
      throw AppError.forbidden('You are not authorized to access team reports');
    }
    await this.validateProjectFilter(user, filters.projectId);
    return reportingRepository.getTeamReport(user, filters);
  },
};
