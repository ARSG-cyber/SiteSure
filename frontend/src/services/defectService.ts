import { apiClient } from './apiClient';
import { ApiResponse, Defect, DefectComment, DefectEvidence, DefectHistory } from '../types';
import { Paginated } from './projectService';

export const defectService = {
  async list(params?: Record<string, string | number>): Promise<Paginated<Defect>> {
    const res = await apiClient.get<ApiResponse<Paginated<Defect>>>('/defects', { params });
    return res.data.data;
  },

  async create(formData: FormData): Promise<Defect> {
    const res = await apiClient.post<ApiResponse<Defect>>('/defects', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data;
  },

  async getById(id: string): Promise<Defect> {
    const res = await apiClient.get<ApiResponse<Defect>>(`/defects/${id}`);
    return res.data.data;
  },

  async assign(
    id: string,
    payload: { assignedTo: string; correctionDeadline?: string | null; comment?: string }
  ): Promise<Defect> {
    const res = await apiClient.post<ApiResponse<Defect>>(`/defects/${id}/assign`, payload);
    return res.data.data;
  },

  async start(id: string, comment?: string): Promise<Defect> {
    const res = await apiClient.post<ApiResponse<Defect>>(`/defects/${id}/start`, { comment });
    return res.data.data;
  },

  async submitForVerification(id: string, formData: FormData): Promise<Defect> {
    const res = await apiClient.post<ApiResponse<Defect>>(
      `/defects/${id}/submit-for-verification`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return res.data.data;
  },

  async verify(id: string, comment?: string): Promise<Defect> {
    const res = await apiClient.post<ApiResponse<Defect>>(`/defects/${id}/verify`, { comment });
    return res.data.data;
  },

  async reject(id: string, payload: { reason: string; comment?: string }): Promise<Defect> {
    const res = await apiClient.post<ApiResponse<Defect>>(`/defects/${id}/reject`, payload);
    return res.data.data;
  },

  async close(id: string, comment?: string): Promise<Defect> {
    const res = await apiClient.post<ApiResponse<Defect>>(`/defects/${id}/close`, { comment });
    return res.data.data;
  },

  async cancel(id: string, payload: { reason: string; comment?: string }): Promise<Defect> {
    const res = await apiClient.post<ApiResponse<Defect>>(`/defects/${id}/cancel`, payload);
    return res.data.data;
  },

  async getHistory(id: string): Promise<DefectHistory[]> {
    const res = await apiClient.get<ApiResponse<DefectHistory[]>>(`/defects/${id}/history`);
    return res.data.data;
  },

  async addComment(id: string, formData: FormData): Promise<DefectComment> {
    const res = await apiClient.post<ApiResponse<DefectComment>>(`/defects/${id}/comments`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data;
  },

  async uploadEvidence(id: string, formData: FormData): Promise<DefectEvidence[]> {
    const res = await apiClient.post<ApiResponse<DefectEvidence[]>>(`/defects/${id}/evidence`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data;
  },
};
