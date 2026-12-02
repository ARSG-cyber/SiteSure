import { asyncHandler, successResponse } from '../../common/response/apiResponse.js';
import { projectService } from './project.service.js';

export const projectController = {
  list: asyncHandler(async (req, res) => {
    const data = await projectService.list(req.user, req.query);
    return successResponse(res, 'Projects retrieved', data);
  }),

  create: asyncHandler(async (req, res) => {
    const data = await projectService.create(req.user, req.body);
    return successResponse(res, 'Project created successfully', data, 201);
  }),

  getById: asyncHandler(async (req, res) => {
    const data = await projectService.getById(req.user, req.params.id);
    return successResponse(res, 'Project retrieved', data);
  }),

  update: asyncHandler(async (req, res) => {
    const data = await projectService.update(req.user, req.params.id, req.body);
    return successResponse(res, 'Project updated successfully', data);
  }),

  archive: asyncHandler(async (req, res) => {
    const data = await projectService.archive(req.user, req.params.id);
    return successResponse(res, 'Project archived successfully', data);
  }),

  overview: asyncHandler(async (req, res) => {
    const data = await projectService.getOverview(req.user, req.params.id);
    return successResponse(res, 'Project overview retrieved', data);
  }),

  listMembers: asyncHandler(async (req, res) => {
    const data = await projectService.listMembers(req.user, req.params.id);
    return successResponse(res, 'Project members retrieved', data);
  }),

  addMember: asyncHandler(async (req, res) => {
    const data = await projectService.addMember(req.user, req.params.id, req.body);
    return successResponse(res, 'Project member assigned successfully', data, 201);
  }),

  removeMember: asyncHandler(async (req, res) => {
    const data = await projectService.removeMember(req.user, req.params.id, req.params.userId);
    return successResponse(res, 'Project member removed', data);
  }),
};
