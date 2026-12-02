import { asyncHandler, successResponse } from '../../common/response/apiResponse.js';
import { taskService } from './task.service.js';

export const taskController = {
  list: asyncHandler(async (req, res) => {
    const data = await taskService.list(req.user, req.query);
    return successResponse(res, 'Tasks retrieved', data);
  }),

  create: asyncHandler(async (req, res) => {
    const data = await taskService.create(req.user, req.body);
    return successResponse(res, 'Task created successfully', data, 201);
  }),

  getById: asyncHandler(async (req, res) => {
    const data = await taskService.getById(req.user, req.params.id);
    return successResponse(res, 'Task retrieved', data);
  }),

  update: asyncHandler(async (req, res) => {
    const data = await taskService.update(req.user, req.params.id, req.body);
    return successResponse(res, 'Task updated successfully', data);
  }),

  updateStatus: asyncHandler(async (req, res) => {
    const data = await taskService.updateStatus(req.user, req.params.id, req.body.status);
    return successResponse(res, 'Task status updated', data);
  }),

  remove: asyncHandler(async (req, res) => {
    const data = await taskService.remove(req.user, req.params.id);
    return successResponse(res, 'Task deleted successfully', data);
  }),
};
