import { apiClient, REFRESH_STORAGE_KEY, TOKEN_STORAGE_KEY } from './apiClient';
import { ApiResponse, Organization, User } from '../types';

export interface AuthPayload {
  accessToken: string;
  refreshToken: string;
  user: User;
  organization: Organization;
}

export const authService = {
  async register(payload: {
    fullName: string;
    companyName: string;
    email: string;
    password: string;
    confirmPassword: string;
  }): Promise<AuthPayload> {
    const res = await apiClient.post<ApiResponse<AuthPayload>>('/auth/register', payload);
    const data = res.data.data;
    localStorage.setItem(TOKEN_STORAGE_KEY, data.accessToken);
    localStorage.setItem(REFRESH_STORAGE_KEY, data.refreshToken);
    return data;
  },

  async login(payload: { email: string; password: string }): Promise<AuthPayload> {
    const res = await apiClient.post<ApiResponse<AuthPayload>>('/auth/login', payload);
    const data = res.data.data;
    localStorage.setItem(TOKEN_STORAGE_KEY, data.accessToken);
    localStorage.setItem(REFRESH_STORAGE_KEY, data.refreshToken);
    return data;
  },

  async logout(): Promise<void> {
    const refreshToken = localStorage.getItem(REFRESH_STORAGE_KEY);
    try {
      await apiClient.post('/auth/logout', { refreshToken });
    } finally {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(REFRESH_STORAGE_KEY);
    }
  },

  async me(): Promise<{ user: User; organization: Organization }> {
    const res = await apiClient.get<ApiResponse<{ user: User; organization: Organization }>>('/auth/me');
    return res.data.data;
  },

  async updateMe(payload: {
    fullName?: string;
    phone?: string | null;
    avatarUrl?: string | null;
  }): Promise<{ user: User; organization: Organization }> {
    const res = await apiClient.patch<ApiResponse<{ user: User; organization: Organization }>>('/auth/me', payload);
    return res.data.data;
  },

  async forgotPassword(email: string): Promise<{ message: string; resetToken?: string }> {
    const res = await apiClient.post<ApiResponse<{ message: string; resetToken?: string }>>(
      '/auth/forgot-password',
      { email }
    );
    return res.data.data;
  },

  async resetPassword(payload: {
    token: string;
    password: string;
    confirmPassword: string;
  }): Promise<{ reset: boolean }> {
    const res = await apiClient.post<ApiResponse<{ reset: boolean }>>('/auth/reset-password', payload);
    return res.data.data;
  },
};
