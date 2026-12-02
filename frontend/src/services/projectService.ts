import { apiClient } from './apiClient';
import { ApiResponse, Project, ProjectMember } from '../types';

export interface Paginated<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export const projectService = {
  async list(params?: Record<string, string | number>): Promise<Paginated<Project>> {
    const res = await apiClient.get<ApiResponse<Paginated<Project>>>('/projects', { params });
    return res.data.data;
  },

  async create(payload: Record<string, unknown>): Promise<Project> {
    const res = await apiClient.post<ApiResponse<Project>>('/projects', payload);
    return res.data.data;
  },

  async getById(id: string): Promise<Project> {
    const res = await apiClient.get<ApiResponse<Project>>(`/projects/${id}`);
    return res.data.data;
  },

  async update(id: string, payload: Record<string, unknown>): Promise<Project> {
    const res = await apiClient.patch<ApiResponse<Project>>(`/projects/${id}`, payload);
    return res.data.data;
  },

  async archive(id: string): Promise<Project> {
    const res = await apiClient.delete<ApiResponse<Project>>(`/projects/${id}`);
    return res.data.data;
  },

  async getOverview(id: string): Promise<{
    project: Project;
    progressPercentage: number;
    taskSummary: Record<string, number>;
    defectSummary: Record<string, number>;
    inspectionSummary: Record<string, number>;
    members: ProjectMember[];
    upcomingDeadlines: Array<Record<string, unknown>>;
    recentActivity: Array<Record<string, unknown>>;
  }> {
    const res = await apiClient.get(`/projects/${id}/overview`);
    return res.data.data;
  },

  async listMembers(id: string): Promise<ProjectMember[]> {
    const res = await apiClient.get<ApiResponse<ProjectMember[]>>(`/projects/${id}/members`);
    return res.data.data;
  },

  async addMember(id: string, payload: { userId: string; projectRole: string }): Promise<ProjectMember[]> {
    const res = await apiClient.post<ApiResponse<ProjectMember[]>>(`/projects/${id}/members`, payload);
    return res.data.data;
  },

  async removeMember(id: string, userId: string): Promise<void> {
    await apiClient.delete(`/projects/${id}/members/${userId}`);
  },

  async listAllTeam(): Promise<ProjectMember[]> {
    const res = await apiClient.get<ApiResponse<ProjectMember[]>>('/team');
    return res.data.data;
  },
};
