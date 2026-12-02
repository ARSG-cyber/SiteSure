import { asyncHandler, successResponse } from '../../common/response/apiResponse.js';
import { notificationService } from './notification.service.js';

export const notificationController = {
  list: asyncHandler(async (req, res) => {
    const data = await notificationService.listForUser(req.user, req.query);
    return successResponse(res, 'Notifications retrieved', data);
  }),

  markRead: asyncHandler(async (req, res) => {
    const data = await notificationService.markRead(req.user, req.params.id);
    return successResponse(res, 'Notification marked as read', data);
  }),

  markAllRead: asyncHandler(async (req, res) => {
    const data = await notificationService.markAllRead(req.user);
    return successResponse(res, 'All notifications marked as read', data);
  }),
};
