import { apiClient } from './apiClient';
import { ApiResponse, Organization, OrganizationMember, Role } from '../types';

export const organizationService = {
  async getCurrent(): Promise<Organization> {
    const res = await apiClient.get<ApiResponse<Organization>>('/organizations/current');
    return res.data.data;
  },

  async updateCurrent(payload: {
    name?: string;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
    logoUrl?: string | null;
  }): Promise<Organization> {
    const res = await apiClient.patch<ApiResponse<Organization>>('/organizations/current', payload);
    return res.data.data;
  },

  async listMembers(params?: { search?: string; role?: string; isActive?: string }): Promise<OrganizationMember[]> {
    const res = await apiClient.get<ApiResponse<OrganizationMember[]>>('/organizations/current/members', { params });
    return res.data.data;
  },

  async addMember(payload: {
    fullName: string;
    email: string;
    password: string;
    role: Role;
    phone?: string | null;
  }): Promise<OrganizationMember> {
    const res = await apiClient.post<ApiResponse<OrganizationMember>>('/organizations/current/members', payload);
    return res.data.data;
  },

  async updateMember(
    id: string,
    payload: { role?: Role; isActive?: boolean; fullName?: string; phone?: string | null }
  ): Promise<OrganizationMember> {
    const res = await apiClient.patch<ApiResponse<OrganizationMember>>(
      `/organizations/current/members/${id}`,
      payload
    );
    return res.data.data;
  },

  async removeMember(id: string): Promise<void> {
    await apiClient.delete(`/organizations/current/members/${id}`);
  },
};
