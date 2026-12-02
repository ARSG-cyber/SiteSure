import { apiClient } from './apiClient';
import { ApiResponse, Task, TaskStatus } from '../types';
import { Paginated } from './projectService';

export const taskService = {
  async list(params?: Record<string, string | number>): Promise<Paginated<Task>> {
    const res = await apiClient.get<ApiResponse<Paginated<Task>>>('/tasks', { params });
    return res.data.data;
  },

  async create(payload: Record<string, unknown>): Promise<Task> {
    const res = await apiClient.post<ApiResponse<Task>>('/tasks', payload);
    return res.data.data;
  },

  async getById(id: string): Promise<Task> {
    const res = await apiClient.get<ApiResponse<Task>>(`/tasks/${id}`);
    return res.data.data;
  },

  async update(id: string, payload: Record<string, unknown>): Promise<Task> {
    const res = await apiClient.patch<ApiResponse<Task>>(`/tasks/${id}`, payload);
    return res.data.data;
  },

  async updateStatus(id: string, status: TaskStatus): Promise<Task> {
    const res = await apiClient.patch<ApiResponse<Task>>(`/tasks/${id}/status`, { status });
    return res.data.data;
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/tasks/${id}`);
  },
};
