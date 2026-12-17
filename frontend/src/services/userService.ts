import { api } from './api';
import { ApiResponse, AuthUser, UserSearchResult } from '../types';

export interface UpdateProfilePayload {
  displayName?: string;
  securityQuestion?: string;
  securityAnswer?: string;
  pixKey?: string | null;
  pixReceiverName?: string | null;
  pixCity?: string | null;
  whatsappNumber?: string | null;
  avatarMode?: 'KEEP' | 'UPLOAD' | 'POKEMON' | 'NONE';
  imageBase64?: string;
  mimeType?: string;
  avatarUrl?: string | null;
}

export const userService = {
  async updateMyProfile(payload: UpdateProfilePayload): Promise<AuthUser> {
    const res = await api.put<ApiResponse<AuthUser>>('/users/me/profile', payload);
    return res.data.data;
  },

  async searchUsers(query: string): Promise<UserSearchResult[]> {
    const res = await api.get<ApiResponse<UserSearchResult[]>>('/users/search', {
      params: { q: query },
    });
    return res.data.data || [];
  },
};
