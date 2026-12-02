import { asyncHandler, successResponse } from '../../common/response/apiResponse.js';
import { dashboardService } from './dashboard.service.js';

export const dashboardController = {
  get: asyncHandler(async (req, res) => {
    const data = await dashboardService.getDashboard(req.user);
    return successResponse(res, 'Dashboard retrieved', data);
  }),
};
