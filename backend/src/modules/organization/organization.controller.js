import { asyncHandler, successResponse } from '../../common/response/apiResponse.js';
import { organizationService } from './organization.service.js';

export const organizationController = {
  getCurrent: asyncHandler(async (req, res) => {
    const data = await organizationService.getCurrent(req.user);
    return successResponse(res, 'Organization retrieved', data);
  }),

  updateCurrent: asyncHandler(async (req, res) => {
    const data = await organizationService.updateCurrent(req.user, req.body);
    return successResponse(res, 'Organization updated', data);
  }),

  listMembers: asyncHandler(async (req, res) => {
    const data = await organizationService.listMembers(req.user, req.query);
    return successResponse(res, 'Organization members retrieved', data);
  }),

  addMember: asyncHandler(async (req, res) => {
    const data = await organizationService.addMember(req.user, req.body);
    return successResponse(res, 'Organization member added', data, 201);
  }),

  updateMember: asyncHandler(async (req, res) => {
    const data = await organizationService.updateMember(req.user, req.params.id, req.body);
    return successResponse(res, 'Organization member updated', data);
  }),

  removeMember: asyncHandler(async (req, res) => {
    const data = await organizationService.removeMember(req.user, req.params.id);
    return successResponse(res, 'Organization member deactivated', data);
  }),
};
