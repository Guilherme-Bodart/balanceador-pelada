import { api } from './api';
import { ApiResponse, AuthUser } from '../types';

export interface AuthResponsePayload {
  token: string;
  user: AuthUser;
}

export interface RegisterPayload {
  username: string;
  displayName: string;
  password: string;
  confirmPassword: string;
  securityQuestion: string;
  securityAnswer: string;
}

export const authService = {
  async register(payload: RegisterPayload): Promise<AuthResponsePayload> {
    const res = await api.post<ApiResponse<AuthResponsePayload>>('/auth/register', payload);
    return res.data.data;
  },

  async login(username: string, password: string): Promise<AuthResponsePayload> {
    const res = await api.post<ApiResponse<AuthResponsePayload>>('/auth/login', {
      username,
      password,
    });
    return res.data.data;
  },

  async getMe(): Promise<AuthUser> {
    const res = await api.get<ApiResponse<AuthUser>>('/auth/me');
    return res.data.data;
  },

  async getForgotPasswordQuestion(
    username: string
  ): Promise<{ username: string; securityQuestion: string }> {
    const res = await api.post<ApiResponse<{ username: string; securityQuestion: string }>>(
      '/auth/forgot-password/question',
      { username }
    );
    return res.data.data;
  },

  async resetPasswordWithQuestion(payload: {
    username: string;
    securityAnswer: string;
    newPassword: string;
    confirmPassword: string;
  }): Promise<{ message: string }> {
    const res = await api.post<ApiResponse<{ message: string }>>(
      '/auth/forgot-password/reset',
      payload
    );
    return res.data.data;
  },

  async changePassword(payload: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }): Promise<{ message: string }> {
    const res = await api.post<ApiResponse<{ message: string }>>('/auth/change-password', payload);
    return res.data.data;
  },

  async adminResetPassword(username: string, newPassword: string): Promise<{ message: string }> {
    const res = await api.post<ApiResponse<{ message: string }>>('/auth/admin-reset-password', {
      username,
      newPassword,
    });
    return res.data.data;
  },
};
