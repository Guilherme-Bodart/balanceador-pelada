import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { AuthUser, PeladaInviteItem, PeladaSummary } from '../types';
import { authService, RegisterPayload } from '../services/authService';
import { peladaService } from '../services/peladaService';
import { getStoredToken, setStoredToken, setUnauthorizedHandler } from '../services/api';

const ACTIVE_PELADA_KEY = 'sorteador_pro_active_pelada';
const PENDING_INVITE_KEY = 'sorteador_pro_pending_invite';

interface AuthContextValue {
  user: AuthUser | null;
  peladas: PeladaSummary[];
  activePeladas: PeladaSummary[];
  pendingPeladas: PeladaSummary[];
  pendingInvites: PeladaInviteItem[];
  activePeladaId: string | null;
  activePelada: PeladaSummary | null;
  pendingInviteCode: string | null;
  inviteBannerMessage: string | null;
  clearInviteBanner: () => void;
  isAuthLoading: boolean;
  setActivePeladaId: (id: string | null) => void;
  login: (username: string, password: string) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => void;
  refreshMe: () => Promise<void>;
  refreshPeladas: (preferPeladaId?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [peladas, setPeladas] = useState<PeladaSummary[]>([]);
  const [pendingInvites, setPendingInvites] = useState<PeladaInviteItem[]>([]);
  const [activePeladaId, setActivePeladaIdState] = useState<string | null>(() => {
    try {
      return localStorage.getItem(ACTIVE_PELADA_KEY);
    } catch {
      return null;
    }
  });
  const [pendingInviteCode, setPendingInviteCode] = useState<string | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = params.get('invite')?.trim().toUpperCase();
      if (fromUrl) {
        sessionStorage.setItem(PENDING_INVITE_KEY, fromUrl);
        params.delete('invite');
        const nextQuery = params.toString();
        const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
        return fromUrl;
      }
      return sessionStorage.getItem(PENDING_INVITE_KEY);
    } catch {
      return null;
    }
  });
  const [inviteBannerMessage, setInviteBannerMessage] = useState<string | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);

  const setActivePeladaId = useCallback((id: string | null) => {
    setActivePeladaIdState(id);
    try {
      if (id) {
        localStorage.setItem(ACTIVE_PELADA_KEY, id);
      } else {
        localStorage.removeItem(ACTIVE_PELADA_KEY);
      }
    } catch {
      // ignore
    }
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    setUser(null);
    setPeladas([]);
    setPendingInvites([]);
    setActivePeladaId(null);
    setInviteBannerMessage(null);
  }, [setActivePeladaId]);

  useEffect(() => {
    setUnauthorizedHandler(logout);
  }, [logout]);

  const refreshPeladas = useCallback(
    async (preferPeladaId?: string) => {
      const data = await peladaService.listMine();
      setPeladas(data.peladas);
      setPendingInvites(data.pendingInvites);

      const onlyActive = data.peladas.filter((p) => p.myStatus === 'ACTIVE');
      setActivePeladaIdState((prev) => {
        const target =
          (preferPeladaId && onlyActive.some((p) => p.id === preferPeladaId) && preferPeladaId) ||
          (prev && onlyActive.some((p) => p.id === prev) && prev) ||
          onlyActive[0]?.id ||
          null;
        try {
          if (target) localStorage.setItem(ACTIVE_PELADA_KEY, target);
          else localStorage.removeItem(ACTIVE_PELADA_KEY);
        } catch {
          // ignore
        }
        return target;
      });
    },
    []
  );

  const consumePendingInvite = useCallback(async () => {
    let code: string | null = null;
    try {
      code = sessionStorage.getItem(PENDING_INVITE_KEY);
    } catch {
      code = pendingInviteCode;
    }
    if (!code) return undefined;

    try {
      sessionStorage.removeItem(PENDING_INVITE_KEY);
    } catch {
      // ignore
    }
    setPendingInviteCode(null);

    try {
      const res = await peladaService.joinByCode(code);
      setInviteBannerMessage(res.message);
      return res.status === 'ACTIVE' ? res.peladaId : undefined;
    } catch (err: any) {
      setInviteBannerMessage(err.message || 'Não foi possível usar o convite informado.');
      return undefined;
    }
  }, [pendingInviteCode]);

  const bootstrapSession = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setIsAuthLoading(false);
      return;
    }

    try {
      setIsAuthLoading(true);
      const me = await authService.getMe();
      setUser(me);
      const joinedPeladaId = await consumePendingInvite();
      await refreshPeladas(joinedPeladaId);
    } catch {
      logout();
    } finally {
      setIsAuthLoading(false);
    }
  }, [consumePendingInvite, logout, refreshPeladas]);

  useEffect(() => {
    bootstrapSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = async (username: string, password: string) => {
    const res = await authService.login(username, password);
    setStoredToken(res.token);
    setUser(res.user);
    const joinedPeladaId = await consumePendingInvite();
    await refreshPeladas(joinedPeladaId);
  };

  const register = async (payload: RegisterPayload) => {
    const res = await authService.register(payload);
    setStoredToken(res.token);
    setUser(res.user);
    const joinedPeladaId = await consumePendingInvite();
    await refreshPeladas(joinedPeladaId);
  };

  const refreshMe = async () => {
    const me = await authService.getMe();
    setUser(me);
  };

  const activePeladas = peladas.filter((p) => p.myStatus === 'ACTIVE');
  const pendingPeladas = peladas.filter((p) => p.myStatus === 'PENDING');
  const activePelada = activePeladas.find((p) => p.id === activePeladaId) || null;

  return (
    <AuthContext.Provider
      value={{
        user,
        peladas,
        activePeladas,
        pendingPeladas,
        pendingInvites,
        activePeladaId,
        activePelada,
        pendingInviteCode,
        inviteBannerMessage,
        clearInviteBanner: () => setInviteBannerMessage(null),
        isAuthLoading,
        setActivePeladaId,
        login,
        register,
        logout,
        refreshMe,
        refreshPeladas,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider.');
  }
  return ctx;
}
