import { DEFECT_STATUS, ROLES } from '../../common/enums/index.js';
import { AppError } from '../../common/errors/AppError.js';
import { authorizationService } from '../../common/security/authorizationService.js';

export const ALLOWED_TRANSITIONS = Object.freeze({
  [DEFECT_STATUS.REPORTED]: [DEFECT_STATUS.ASSIGNED, DEFECT_STATUS.CANCELLED],
  [DEFECT_STATUS.ASSIGNED]: [
    DEFECT_STATUS.ASSIGNED,
    DEFECT_STATUS.IN_PROGRESS,
    DEFECT_STATUS.CANCELLED,
  ],
  [DEFECT_STATUS.IN_PROGRESS]: [DEFECT_STATUS.SUBMITTED_FOR_VERIFICATION],
  [DEFECT_STATUS.SUBMITTED_FOR_VERIFICATION]: [DEFECT_STATUS.VERIFIED, DEFECT_STATUS.REJECTED],
  [DEFECT_STATUS.REJECTED]: [DEFECT_STATUS.IN_PROGRESS],
  [DEFECT_STATUS.VERIFIED]: [DEFECT_STATUS.CLOSED],
  [DEFECT_STATUS.CLOSED]: [],
  [DEFECT_STATUS.CANCELLED]: [],
});

export const defectWorkflow = {
  assertValidTransition(currentStatus, targetStatus) {
    const allowed = ALLOWED_TRANSITIONS[currentStatus] || [];
    if (!allowed.includes(targetStatus)) {
      throw AppError.badRequest(
        `Invalid defect status transition from ${currentStatus} to ${targetStatus}`
      );
    }
  },

  validateAssign(user, defect, assigneeId) {
    if (!authorizationService.canAssignDefect(user.role)) {
      throw AppError.forbidden('You are not authorized to assign defects');
    }
    if (!assigneeId) {
      throw AppError.badRequest('A responsible person must be specified to assign a defect');
    }
    this.assertValidTransition(defect.status, DEFECT_STATUS.ASSIGNED);
  },

  validateStart(user, defect) {
    if (!defect.assigned_to) {
      throw AppError.badRequest(
        'A responsible person must be assigned before defect correction can begin'
      );
    }
    if ([ROLES.WORKER, ROLES.SUBCONTRACTOR].includes(user.role) && defect.assigned_to !== user.id) {
      throw AppError.forbidden('You can only start correction on defects assigned to you');
    }
    if (
      ![
        ROLES.COMPANY_ADMIN,
        ROLES.PROJECT_MANAGER,
        ROLES.ENGINEER,
        ROLES.SUPERVISOR,
        ROLES.WORKER,
        ROLES.SUBCONTRACTOR,
      ].includes(user.role)
    ) {
      throw AppError.forbidden('You are not authorized to start defect correction');
    }
    this.assertValidTransition(defect.status, DEFECT_STATUS.IN_PROGRESS);
  },

  validateSubmitForVerification(user, defect) {
    if (!defect.assigned_to) {
      throw AppError.badRequest('A defect must have an assigned responsible person');
    }
    if ([ROLES.WORKER, ROLES.SUBCONTRACTOR].includes(user.role) && defect.assigned_to !== user.id) {
      throw AppError.forbidden('You can only submit defects assigned to you');
    }
    this.assertValidTransition(defect.status, DEFECT_STATUS.SUBMITTED_FOR_VERIFICATION);
  },

  validateVerify(user, defect) {
    if (!authorizationService.canVerifyOrRejectDefect(user.role)) {
      throw AppError.forbidden(
        'Only an authorized Engineer or Project Manager can verify a submitted correction'
      );
    }
    this.assertValidTransition(defect.status, DEFECT_STATUS.VERIFIED);
    if (defect.corrected_by && defect.corrected_by === user.id) {
      throw AppError.forbidden(
        'The person who performed the correction cannot verify their own correction'
      );
    }
  },

  validateReject(user, defect, reason) {
    if (!authorizationService.canVerifyOrRejectDefect(user.role)) {
      throw AppError.forbidden(
        'Only an authorized Engineer or Project Manager can reject a submitted correction'
      );
    }
    this.assertValidTransition(defect.status, DEFECT_STATUS.REJECTED);
    if (defect.corrected_by && defect.corrected_by === user.id) {
      throw AppError.forbidden(
        'The person who performed the correction cannot verify or reject their own correction'
      );
    }
    if (!reason || !reason.trim()) {
      throw AppError.badRequest('A rejection reason is mandatory');
    }
  },

  validateClose(user, defect) {
    if (!authorizationService.canCloseDefect(user.role)) {
      throw AppError.forbidden('You are not authorized to close defects');
    }
    if (defect.status !== DEFECT_STATUS.VERIFIED) {
      throw AppError.badRequest('A defect cannot be closed until it has been verified');
    }
    this.assertValidTransition(defect.status, DEFECT_STATUS.CLOSED);
  },

  validateCancel(user, defect, reason) {
    if (!authorizationService.canCancelDefect(user.role)) {
      throw AppError.forbidden('You are not authorized to cancel defects');
    }
    if (![DEFECT_STATUS.REPORTED, DEFECT_STATUS.ASSIGNED].includes(defect.status)) {
      throw AppError.badRequest('Cancellation is allowed only from REPORTED or ASSIGNED status');
    }
    if (!reason || !reason.trim()) {
      throw AppError.badRequest('A cancellation reason is mandatory');
    }
    this.assertValidTransition(defect.status, DEFECT_STATUS.CANCELLED);
  },

  getAllowedActions(user, defect) {
    const actions = [];
    if (
      [DEFECT_STATUS.REPORTED, DEFECT_STATUS.ASSIGNED].includes(defect.status) &&
      authorizationService.canAssignDefect(user.role)
    ) {
      actions.push('ASSIGN');
    }
    if (
      [DEFECT_STATUS.ASSIGNED, DEFECT_STATUS.REJECTED].includes(defect.status) &&
      defect.assigned_to &&
      (![ROLES.WORKER, ROLES.SUBCONTRACTOR].includes(user.role) || defect.assigned_to === user.id)
    ) {
      actions.push('START');
    }
    if (
      defect.status === DEFECT_STATUS.IN_PROGRESS &&
      defect.assigned_to &&
      (![ROLES.WORKER, ROLES.SUBCONTRACTOR].includes(user.role) || defect.assigned_to === user.id)
    ) {
      actions.push('SUBMIT_FOR_VERIFICATION');
    }
    if (
      defect.status === DEFECT_STATUS.SUBMITTED_FOR_VERIFICATION &&
      authorizationService.canVerifyOrRejectDefect(user.role) &&
      defect.corrected_by !== user.id
    ) {
      actions.push('VERIFY', 'REJECT');
    }
    if (
      defect.status === DEFECT_STATUS.VERIFIED &&
      authorizationService.canCloseDefect(user.role)
    ) {
      actions.push('CLOSE');
    }
    if (
      [DEFECT_STATUS.REPORTED, DEFECT_STATUS.ASSIGNED].includes(defect.status) &&
      authorizationService.canCancelDefect(user.role)
    ) {
      actions.push('CANCEL');
    }
    return actions;
  },
};
