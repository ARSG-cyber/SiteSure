import { AppError } from '../../common/errors/AppError.js';
import { notificationRepository } from './notification.repository.js';

export const notificationService = {
  async notify(payload, dbClient = null) {
    if (!payload.recipientId) return null;
    return notificationRepository.create(payload, dbClient);
  },

  async listForUser(user, queryParams) {
    const unreadOnly = queryParams.unreadOnly === 'true';
    const limit = Math.min(100, Math.max(1, Number.parseInt(queryParams.limit, 10) || 30));
    const page = Math.max(1, Number.parseInt(queryParams.page, 10) || 1);
    const offset = (page - 1) * limit;

    const result = await notificationRepository.listByRecipient(user.organizationId, user.id, {
      unreadOnly,
      limit,
      offset,
    });

    return {
      items: result.items,
      unreadCount: result.unreadCount,
      pagination: {
        page,
        limit,
        total: result.total,
        totalPages: Math.max(1, Math.ceil(result.total / limit)),
      },
    };
  },

  async markRead(user, notificationId) {
    const updated = await notificationRepository.markAsRead(
      notificationId,
      user.organizationId,
      user.id
    );
    if (!updated) {
      throw AppError.notFound('Notification not found');
    }
    return updated;
  },

  async markAllRead(user) {
    const updatedCount = await notificationRepository.markAllAsRead(user.organizationId, user.id);
    return { updatedCount };
  },
};
