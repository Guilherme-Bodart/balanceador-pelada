import { api } from './api';
import { Player, CreatePlayerInput, UpdatePlayerInput, AddRatingInput, ApiResponse } from '../types';

export const playerService = {
  async getAll(peladaId: string): Promise<Player[]> {
    const response = await api.get<ApiResponse<Player[]>>(`/peladas/${peladaId}/players`);
    return response.data?.data || [];
  },

  async getById(peladaId: string, id: string): Promise<Player> {
    const response = await api.get<ApiResponse<Player>>(`/peladas/${peladaId}/players/${id}`);
    return response.data.data;
  },

  async create(peladaId: string, data: CreatePlayerInput): Promise<Player> {
    const response = await api.post<ApiResponse<Player>>(`/peladas/${peladaId}/players`, data);
    return response.data.data;
  },

  async update(peladaId: string, id: string, data: UpdatePlayerInput): Promise<Player> {
    const response = await api.put<ApiResponse<Player>>(`/peladas/${peladaId}/players/${id}`, data);
    return response.data.data;
  },

  async delete(peladaId: string, id: string): Promise<void> {
    await api.delete(`/peladas/${peladaId}/players/${id}`);
  },

  async addRating(peladaId: string, id: string, payload: AddRatingInput | number): Promise<void> {
    const data = typeof payload === 'number' ? { skill: payload } : payload;
    await api.post(`/peladas/${peladaId}/players/${id}/ratings`, data);
  },

  async monthlyReset(peladaId: string): Promise<{ message: string; consolidatedCount: number }> {
    const response = await api.post<ApiResponse<{ message: string; consolidatedCount: number }>>(
      `/peladas/${peladaId}/players/monthly-reset`
    );
    return response.data.data;
  },
};
