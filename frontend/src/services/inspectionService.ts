import { apiClient } from './apiClient';
import { ApiResponse, Defect, Inspection, InspectionFinding } from '../types';
import { Paginated } from './projectService';

export const inspectionService = {
  async list(params?: Record<string, string | number>): Promise<Paginated<Inspection>> {
    const res = await apiClient.get<ApiResponse<Paginated<Inspection>>>('/inspections', { params });
    return res.data.data;
  },

  async create(formData: FormData): Promise<Inspection> {
    const res = await apiClient.post<ApiResponse<Inspection>>('/inspections', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data;
  },

  async getById(id: string): Promise<Inspection> {
    const res = await apiClient.get<ApiResponse<Inspection>>(`/inspections/${id}`);
    return res.data.data;
  },

  async complete(id: string): Promise<Inspection> {
    const res = await apiClient.post<ApiResponse<Inspection>>(`/inspections/${id}/complete`);
    return res.data.data;
  },

  async addFinding(id: string, formData: FormData): Promise<InspectionFinding> {
    const res = await apiClient.post<ApiResponse<InspectionFinding>>(
      `/inspections/${id}/findings`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return res.data.data;
  },

  async convertFindingToDefect(
    findingId: string,
    payload?: { assignedTo?: string | null; correctionDeadline?: string | null }
  ): Promise<Defect> {
    const res = await apiClient.post<ApiResponse<Defect>>(
      `/inspections/findings/${findingId}/convert-to-defect`,
      payload || {}
    );
    return res.data.data;
  },
};
