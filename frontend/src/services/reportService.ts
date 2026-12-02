import { apiClient } from './apiClient';

export const reportService = {
  async getDashboard() {
    const res = await apiClient.get('/dashboard');
    return res.data.data;
  },

  async getProjectReport(params?: Record<string, string>) {
    const res = await apiClient.get('/reports/projects', { params });
    return res.data.data;
  },

  async getTaskReport(params?: Record<string, string>) {
    const res = await apiClient.get('/reports/tasks', { params });
    return res.data.data;
  },

  async getDefectReport(params?: Record<string, string>) {
    const res = await apiClient.get('/reports/defects', { params });
    return res.data.data;
  },

  async getInspectionReport(params?: Record<string, string>) {
    const res = await apiClient.get('/reports/inspections', { params });
    return res.data.data;
  },

  async getTeamReport(params?: Record<string, string>) {
    const res = await apiClient.get('/reports/team', { params });
    return res.data.data;
  },
};
