import { api } from './api';
import {
  ApiResponse,
  AttendanceStatus,
  DrawResponse,
  MatchDetail,
  MatchStatus,
  MatchSummary,
} from '../types';

export interface CreateMatchPayload {
  title: string;
  scheduledAt?: string | null;
  location?: string | null;
  minPlayers?: number;
  maxPlayers?: number;
  exemptGoalkeepers?: boolean;
  totalCostCents?: number;
  treasurerUserId?: string | null;
}

export interface UpdateMatchPayload {
  title?: string;
  scheduledAt?: string | null;
  location?: string | null;
  minPlayers?: number;
  maxPlayers?: number;
  status?: MatchStatus;
  exemptGoalkeepers?: boolean;
  totalCostCents?: number;
  treasurerUserId?: string | null;
  treasurerPixKey?: string | null;
  treasurerName?: string | null;
  treasurerCity?: string | null;
  treasurerWhatsapp?: string | null;
  applyTreasurerProfile?: boolean;
}

export const matchService = {
  async list(peladaId: string): Promise<MatchSummary[]> {
    const res = await api.get<ApiResponse<MatchSummary[]>>(`/peladas/${peladaId}/matches`);
    return res.data.data || [];
  },

  async getById(peladaId: string, matchId: string): Promise<MatchDetail> {
    const res = await api.get<ApiResponse<MatchDetail>>(
      `/peladas/${peladaId}/matches/${matchId}`
    );
    return res.data.data;
  },

  async create(peladaId: string, payload: CreateMatchPayload): Promise<{ id: string }> {
    const res = await api.post<ApiResponse<{ id: string }>>(
      `/peladas/${peladaId}/matches`,
      payload
    );
    return res.data.data;
  },

  async update(
    peladaId: string,
    matchId: string,
    payload: UpdateMatchPayload
  ): Promise<MatchDetail> {
    const res = await api.put<ApiResponse<MatchDetail>>(
      `/peladas/${peladaId}/matches/${matchId}`,
      payload
    );
    return res.data.data;
  },

  async delete(peladaId: string, matchId: string): Promise<void> {
    await api.delete(`/peladas/${peladaId}/matches/${matchId}`);
  },

  async rsvp(
    peladaId: string,
    matchId: string,
    status: 'CONFIRMED' | 'DECLINED'
  ): Promise<{ status: AttendanceStatus; message: string }> {
    const res = await api.post<ApiResponse<{ status: AttendanceStatus; message: string }>>(
      `/peladas/${peladaId}/matches/${matchId}/rsvp`,
      { status }
    );
    return res.data.data;
  },

  async adminSetAttendance(
    peladaId: string,
    matchId: string,
    payload: { playerId: string; status: AttendanceStatus; forceConfirm?: boolean }
  ): Promise<MatchDetail> {
    const res = await api.post<ApiResponse<MatchDetail>>(
      `/peladas/${peladaId}/matches/${matchId}/attendances`,
      payload
    );
    return res.data.data;
  },

  async drawTeams(
    peladaId: string,
    matchId: string,
    payload: { playerIds?: string[]; goalkeeperIds?: string[] }
  ): Promise<DrawResponse> {
    const res = await api.post<ApiResponse<DrawResponse>>(
      `/peladas/${peladaId}/matches/${matchId}/draw`,
      payload
    );
    return res.data.data;
  },

  async toggleExempt(
    peladaId: string,
    matchId: string,
    playerId: string,
    isExempt: boolean
  ): Promise<MatchDetail> {
    const res = await api.put<ApiResponse<MatchDetail>>(
      `/peladas/${peladaId}/matches/${matchId}/attendances/${playerId}/exempt`,
      { isExempt }
    );
    return res.data.data;
  },

  async claimPayment(peladaId: string, matchId: string): Promise<{ message: string }> {
    const res = await api.post<ApiResponse<{ message: string }>>(
      `/peladas/${peladaId}/matches/${matchId}/payments/claim`
    );
    return res.data.data;
  },

  async updatePaymentStatus(
    peladaId: string,
    matchId: string,
    playerId: string,
    paymentStatus: 'PENDING' | 'CONFIRMED_PAID'
  ): Promise<MatchDetail> {
    const res = await api.put<ApiResponse<MatchDetail>>(
      `/peladas/${peladaId}/matches/${matchId}/attendances/${playerId}/payment`,
      { paymentStatus }
    );
    return res.data.data;
  },
};
