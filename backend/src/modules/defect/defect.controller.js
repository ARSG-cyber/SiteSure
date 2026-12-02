import { asyncHandler, successResponse } from '../../common/response/apiResponse.js';
import { defectService } from './defect.service.js';

export const defectController = {
  list: asyncHandler(async (req, res) => {
    const data = await defectService.list(req.user, req.query);
    return successResponse(res, 'Defects retrieved', data);
  }),

  create: asyncHandler(async (req, res) => {
    const data = await defectService.create(req.user, req.body, req.files || []);
    return successResponse(res, 'Defect reported successfully', data, 201);
  }),

  getById: asyncHandler(async (req, res) => {
    const data = await defectService.getById(req.user, req.params.id);
    return successResponse(res, 'Defect retrieved', data);
  }),

  update: asyncHandler(async (req, res) => {
    const data = await defectService.update(req.user, req.params.id, req.body);
    return successResponse(res, 'Defect updated successfully', data);
  }),

  remove: asyncHandler(async (req, res) => {
    const data = await defectService.remove(req.user, req.params.id);
    return successResponse(res, 'Defect deleted', data);
  }),

  assign: asyncHandler(async (req, res) => {
    const data = await defectService.assign(req.user, req.params.id, req.body);
    return successResponse(res, 'Defect assigned successfully', data);
  }),

  start: asyncHandler(async (req, res) => {
    const data = await defectService.start(req.user, req.params.id, req.body || {});
    return successResponse(res, 'Defect correction started', data);
  }),

  submitForVerification: asyncHandler(async (req, res) => {
    const data = await defectService.submitForVerification(
      req.user,
      req.params.id,
      req.body || {},
      req.files || []
    );
    return successResponse(res, 'Defect correction submitted for verification', data);
  }),

  verify: asyncHandler(async (req, res) => {
    const data = await defectService.verify(req.user, req.params.id, req.body || {});
    return successResponse(res, 'Defect correction verified', data);
  }),

  reject: asyncHandler(async (req, res) => {
    const data = await defectService.reject(req.user, req.params.id, req.body);
    return successResponse(res, 'Defect correction rejected', data);
  }),

  close: asyncHandler(async (req, res) => {
    const data = await defectService.close(req.user, req.params.id, req.body || {});
    return successResponse(res, 'Defect closed', data);
  }),

  cancel: asyncHandler(async (req, res) => {
    const data = await defectService.cancel(req.user, req.params.id, req.body);
    return successResponse(res, 'Defect cancelled', data);
  }),

  history: asyncHandler(async (req, res) => {
    const data = await defectService.getHistory(req.user, req.params.id);
    return successResponse(res, 'Defect history retrieved', data);
  }),

  getComments: asyncHandler(async (req, res) => {
    const data = await defectService.getComments(req.user, req.params.id);
    return successResponse(res, 'Defect comments retrieved', data);
  }),

  addComment: asyncHandler(async (req, res) => {
    const data = await defectService.addComment(req.user, req.params.id, req.body, req.file || null);
    return successResponse(res, 'Comment added', data, 201);
  }),

  uploadEvidence: asyncHandler(async (req, res) => {
    const evidenceType = req.body.evidenceType || 'CORRECTION';
    const data = await defectService.uploadEvidence(
      req.user,
      req.params.id,
      evidenceType,
      req.files || []
    );
    return successResponse(res, 'Defect evidence uploaded', data, 201);
  }),
};
