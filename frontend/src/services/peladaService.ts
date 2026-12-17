import { api } from './api';
import {
  ApiResponse,
  PeladaDetail,
  PeladaInviteItem,
  PeladaRole,
  PeladaSummary,
  Player,
  PlayerPosition,
} from '../types';

export interface MyPeladasResponse {
  peladas: PeladaSummary[];
  pendingInvites: PeladaInviteItem[];
}

export const peladaService = {
  async listMine(): Promise<MyPeladasResponse> {
    const res = await api.get<ApiResponse<MyPeladasResponse>>('/peladas');
    return res.data.data;
  },

  async create(payload: {
    name: string;
    description?: string;
    requireApproval?: boolean;
    createOwnPlayer?: boolean;
    position?: PlayerPosition;
  }): Promise<{ id: string; name: string }> {
    const res = await api.post<ApiResponse<{ id: string; name: string }>>('/peladas', payload);
    return res.data.data;
  },

  async getDetails(peladaId: string): Promise<PeladaDetail> {
    const res = await api.get<ApiResponse<PeladaDetail>>(`/peladas/${peladaId}`);
    return res.data.data;
  },

  async update(
    peladaId: string,
    payload: {
      name?: string;
      description?: string | null;
      requireApproval?: boolean;
      whatsappGroupUrl?: string | null;
    }
  ): Promise<void> {
    await api.put(`/peladas/${peladaId}`, payload);
  },

  async regenerateCode(peladaId: string): Promise<{ id: string; inviteCode: string }> {
    const res = await api.post<ApiResponse<{ id: string; inviteCode: string }>>(
      `/peladas/${peladaId}/regenerate-code`
    );
    return res.data.data;
  },

  async joinByCode(inviteCode: string): Promise<{
    peladaId: string;
    peladaName: string;
    status: 'ACTIVE' | 'PENDING';
    alreadyMember: boolean;
    message: string;
  }> {
    const res = await api.post<
      ApiResponse<{
        peladaId: string;
        peladaName: string;
        status: 'ACTIVE' | 'PENDING';
        alreadyMember: boolean;
        message: string;
      }>
    >('/peladas/join', { inviteCode });
    return res.data.data;
  },

  async inviteUser(
    peladaId: string,
    username: string
  ): Promise<{ autoActivated: boolean; message: string }> {
    const res = await api.post<ApiResponse<{ autoActivated: boolean; message: string }>>(
      `/peladas/${peladaId}/invites`,
      { username }
    );
    return res.data.data;
  },

  async respondInvite(
    inviteId: string,
    accept: boolean
  ): Promise<{ peladaId: string; accepted: boolean; message: string }> {
    const res = await api.post<ApiResponse<{ peladaId: string; accepted: boolean; message: string }>>(
      `/peladas/invites/${inviteId}/respond`,
      { accept }
    );
    return res.data.data;
  },

  async approveMember(peladaId: string, userId: string, approve: boolean): Promise<string> {
    const res = await api.post<ApiResponse<{ message: string }>>(
      `/peladas/${peladaId}/members/${userId}/approve`,
      { approve }
    );
    return res.data.message || 'Atualizado!';
  },

  async updateMemberRole(peladaId: string, userId: string, role: PeladaRole): Promise<string> {
    const res = await api.put<ApiResponse<{ message: string }>>(
      `/peladas/${peladaId}/members/${userId}/role`,
      { role }
    );
    return res.data.message || 'Permissão atualizada!';
  },

  async removeMember(peladaId: string, userId: string): Promise<string> {
    const res = await api.delete<ApiResponse<{ message: string }>>(
      `/peladas/${peladaId}/members/${userId}`
    );
    return res.data.message || 'Membro removido.';
  },

  async getUnclaimedPlayers(peladaId: string): Promise<Player[]> {
    const res = await api.get<ApiResponse<Player[]>>(`/peladas/${peladaId}/unclaimed-players`);
    return res.data.data || [];
  },

  async claimPlayer(peladaId: string, playerId: string): Promise<{ message: string }> {
    const res = await api.post<ApiResponse<{ message: string }>>(
      `/peladas/${peladaId}/claim-player`,
      { playerId }
    );
    return res.data.data;
  },

  async createMyPlayer(peladaId: string, position: PlayerPosition = 'FIELD'): Promise<{ message: string }> {
    const res = await api.post<ApiResponse<{ message: string }>>(
      `/peladas/${peladaId}/create-my-player`,
      { position }
    );
    return res.data.data;
  },

  async unclaimPlayer(peladaId: string, playerId: string): Promise<{ message: string }> {
    const res = await api.post<ApiResponse<{ message: string }>>(
      `/peladas/${peladaId}/players/${playerId}/unclaim`
    );
    return res.data.data;
  },
};
