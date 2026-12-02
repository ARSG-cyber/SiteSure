import { apiClient } from './apiClient';
import { ApiResponse, NotificationItem } from '../types';

export const notificationService = {
  async list(params?: { unreadOnly?: boolean; page?: number; limit?: number }): Promise<{
    items: NotificationItem[];
    unreadCount: number;
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const res = await apiClient.get('/notifications', { params });
    return res.data.data;
  },

  async markRead(id: string): Promise<NotificationItem> {
    const res = await apiClient.patch<ApiResponse<NotificationItem>>(`/notifications/${id}/read`);
    return res.data.data;
  },

  async markAllRead(): Promise<{ updatedCount: number }> {
    const res = await apiClient.patch<ApiResponse<{ updatedCount: number }>>('/notifications/read-all');
    return res.data.data;
  },
};
