import { asyncHandler, successResponse } from '../../common/response/apiResponse.js';
import { reportingService } from './reporting.service.js';

export const reportingController = {
  projects: asyncHandler(async (req, res) => {
    const data = await reportingService.projects(req.user, req.query);
    return successResponse(res, 'Project report generated', data);
  }),

  tasks: asyncHandler(async (req, res) => {
    const data = await reportingService.tasks(req.user, req.query);
    return successResponse(res, 'Task report generated', data);
  }),

  defects: asyncHandler(async (req, res) => {
    const data = await reportingService.defects(req.user, req.query);
    return successResponse(res, 'Defect report generated', data);
  }),

  inspections: asyncHandler(async (req, res) => {
    const data = await reportingService.inspections(req.user, req.query);
    return successResponse(res, 'Inspection report generated', data);
  }),

  team: asyncHandler(async (req, res) => {
    const data = await reportingService.team(req.user, req.query);
    return successResponse(res, 'Team report generated', data);
  }),
};
