import { asyncHandler, successResponse } from '../../common/response/apiResponse.js';
import { inspectionService } from './inspection.service.js';

export const inspectionController = {
  list: asyncHandler(async (req, res) => {
    const data = await inspectionService.list(req.user, req.query);
    return successResponse(res, 'Inspections retrieved', data);
  }),

  create: asyncHandler(async (req, res) => {
    const data = await inspectionService.create(req.user, req.body, req.files || []);
    return successResponse(res, 'Inspection created successfully', data, 201);
  }),

  getById: asyncHandler(async (req, res) => {
    const data = await inspectionService.getById(req.user, req.params.id);
    return successResponse(res, 'Inspection retrieved', data);
  }),

  update: asyncHandler(async (req, res) => {
    const data = await inspectionService.update(req.user, req.params.id, req.body);
    return successResponse(res, 'Inspection updated successfully', data);
  }),

  complete: asyncHandler(async (req, res) => {
    const data = await inspectionService.complete(req.user, req.params.id);
    return successResponse(res, 'Inspection completed', data);
  }),

  addFinding: asyncHandler(async (req, res) => {
    const data = await inspectionService.addFinding(
      req.user,
      req.params.id,
      req.body,
      req.files || []
    );
    return successResponse(res, 'Inspection finding recorded', data, 201);
  }),

  convertFinding: asyncHandler(async (req, res) => {
    const data = await inspectionService.convertFindingToDefect(
      req.user,
      req.params.id,
      req.body || {}
    );
    return successResponse(res, 'Finding converted to defect successfully', data, 201);
  }),
};
