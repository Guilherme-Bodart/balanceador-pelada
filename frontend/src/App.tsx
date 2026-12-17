import React, { useState, useEffect, useCallback } from 'react';
import {
  Player,
  CreatePlayerInput,
  UpdatePlayerInput,
  DrawResponse,
  AddRatingInput,
  PlayerPosition,
} from './types';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { playerService } from './services/playerService';
import { drawService } from './services/drawService';
import { peladaService } from './services/peladaService';
import { Header } from './components/common/Header';
import { BottomNav, TabType } from './components/common/BottomNav';
import { StadiumBackground } from './components/ui/StadiumBackground';
import { LandingPage } from './pages/LandingPage';
import { PlayersPage } from './pages/PlayersPage';
import { MatchPage } from './pages/MatchPage';
import { RulesPage } from './pages/RulesPage';
import { NoPeladaScreen } from './components/peladas/NoPeladaScreen';
import { ClaimPlayerScreen } from './components/peladas/ClaimPlayerScreen';
import { PeladasHubModal } from './components/peladas/PeladasHubModal';
import { ManagePeladaModal } from './components/peladas/ManagePeladaModal';
import { ProfileModal } from './components/auth/ProfileModal';

const AuthenticatedApp: React.FC = () => {
  const {
    user,
    activePelada,
    activePeladaId,
    isAuthLoading,
    inviteBannerMessage,
    clearInviteBanner,
    refreshPeladas,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<TabType>('players');
  const [players, setPlayers] = useState<Player[]>([]);
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>([]);
  const [drawResult, setDrawResult] = useState<DrawResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isPeladasHubOpen, setIsPeladasHubOpen] = useState(false);
  const [isManagePeladaOpen, setIsManagePeladaOpen] = useState(false);

  const loadPlayers = useCallback(async () => {
    if (!activePeladaId) {
      setPlayers([]);
      setSelectedPlayerIds([]);
      setDrawResult(null);
      return;
    }

    try {
      setIsLoading(true);
      setErrorMessage(null);
      const data = await playerService.getAll(activePeladaId);
      setPlayers(data);

      setSelectedPlayerIds((prev) => {
        const filtered = prev.filter((id) => data.some((p) => p.id === id));
        if (filtered.length === 0 && data.length > 0) {
          return data.slice(0, 10).map((p) => p.id);
        }
        return filtered;
      });
    } catch (err: any) {
      setErrorMessage(err.message || 'Erro ao carregar atletas.');
    } finally {
      setIsLoading(false);
    }
  }, [activePeladaId]);

  useEffect(() => {
    setDrawResult(null);
    setSelectedPlayerIds([]);
    loadPlayers();
  }, [loadPlayers]);

  if (isAuthLoading) {
    return (
      <StadiumBackground>
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center space-y-2 animate-pulse">
            <div className="w-10 h-10 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin mx-auto" />
            <p className="text-xs text-slate-400 font-semibold">Carregando sua pelada...</p>
          </div>
        </div>
      </StadiumBackground>
    );
  }

  if (!user) {
    return (
      <StadiumBackground>
        <LandingPage />
      </StadiumBackground>
    );
  }

  const handleSavePlayer = async (data: CreatePlayerInput | UpdatePlayerInput, id?: string) => {
    if (!activePeladaId) return;
    if (id) {
      await playerService.update(activePeladaId, id, data as UpdatePlayerInput);
    } else {
      await playerService.create(activePeladaId, data as CreatePlayerInput);
    }
    await loadPlayers();
    await refreshPeladas(activePeladaId);
  };

  const handleDeletePlayer = async (id: string) => {
    if (!activePeladaId) return;
    await playerService.delete(activePeladaId, id);
    setSelectedPlayerIds((prev) => prev.filter((pid) => pid !== id));
    await loadPlayers();
    await refreshPeladas(activePeladaId);
  };

  const handleRatePlayer = async (id: string, rating: AddRatingInput | number) => {
    if (!activePeladaId) return;
    await playerService.addRating(activePeladaId, id, rating);
    await loadPlayers();
  };

  const handleMonthlyReset = async () => {
    if (!activePeladaId) return;
    await playerService.monthlyReset(activePeladaId);
    await loadPlayers();
  };

  const handleUnclaimPlayer = async (playerId: string) => {
    if (!activePeladaId) return;
    await peladaService.unclaimPlayer(activePeladaId, playerId);
    await Promise.all([loadPlayers(), refreshPeladas(activePeladaId)]);
  };

  const handleCreateMyPlayer = async (position: PlayerPosition) => {
    if (!activePeladaId) return;
    await peladaService.createMyPlayer(activePeladaId, position);
    await Promise.all([loadPlayers(), refreshPeladas(activePeladaId)]);
  };

  const handleToggleSelect = (id: string) => {
    setSelectedPlayerIds((prev) =>
      prev.includes(id) ? prev.filter((pid) => pid !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    setSelectedPlayerIds(players.map((p) => p.id));
  };

  const handleDeselectAll = () => {
    setSelectedPlayerIds([]);
  };

  const handleDraw = async (
    selectedIds: string[],
    gkIds: string[] = []
  ): Promise<DrawResponse | null> => {
    if (!activePeladaId) return null;
    try {
      setIsDrawing(true);
      const [res] = await Promise.all([
        drawService.drawTeams({
          peladaId: activePeladaId,
          playerIds: selectedIds,
          playersPerTeam: Math.ceil(selectedIds.length / 2),
          goalkeeperIds: gkIds,
        }),
        new Promise((resolve) => setTimeout(resolve, 2200)),
      ]);
      setDrawResult(res);
      return res;
    } catch (err: any) {
      alert(err.message || 'Erro ao realizar o sorteio.');
      return null;
    } finally {
      setIsDrawing(false);
    }
  };

  const handleResetDraw = () => {
    setDrawResult(null);
  };

  const hasMyPlayer = players.some((p) => p.isCurrentUser);
  const unclaimedPlayers = players.filter((p) => !p.userId);
  const shouldPromptClaim =
    Boolean(activePelada) && !isLoading && !hasMyPlayer && unclaimedPlayers.length > 0;

  return (
    <StadiumBackground>
      <Header
        onOpenProfile={() => setIsProfileOpen(true)}
        onOpenPeladasHub={() => setIsPeladasHubOpen(true)}
        onOpenManagePelada={() => setIsManagePeladaOpen(true)}
      />

      {inviteBannerMessage && (
        <div className="max-w-4xl mx-auto w-full px-4 pt-3">
          <div className="p-3 bg-emerald-500/15 border border-emerald-500/40 rounded-2xl text-xs text-emerald-200 flex items-center justify-between gap-2">
            <span>🎟️ {inviteBannerMessage}</span>
            <button
              type="button"
              onClick={clearInviteBanner}
              className="underline font-bold hover:text-white shrink-0"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {errorMessage && (
        <div className="max-w-4xl mx-auto w-full px-4 pt-3">
          <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-xs text-rose-300 flex items-center justify-between">
            <span>⚠️ {errorMessage}</span>
            <button
              onClick={loadPlayers}
              className="underline font-bold hover:text-white ml-2 shrink-0"
            >
              Recarregar
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 pt-4">
        {!activePelada ? (
          <NoPeladaScreen />
        ) : shouldPromptClaim ? (
          <ClaimPlayerScreen
            peladaId={activePelada.id}
            peladaName={activePelada.name}
            unclaimedPlayers={unclaimedPlayers}
            onClaimed={loadPlayers}
          />
        ) : (
          <>
            {activeTab === 'players' && (
              <PlayersPage
                players={players}
                isPeladaAdmin={activePelada.myRole === 'ADMIN'}
                hasMyPlayer={hasMyPlayer}
                onCreateMyPlayer={handleCreateMyPlayer}
                onOpenProfile={() => setIsProfileOpen(true)}
                onUnclaimPlayer={handleUnclaimPlayer}
                selectedPlayerIds={selectedPlayerIds}
                onToggleSelect={handleToggleSelect}
                onRefresh={loadPlayers}
                onSavePlayer={handleSavePlayer}
                onDeletePlayer={handleDeletePlayer}
                onRatePlayer={handleRatePlayer}
                onMonthlyReset={handleMonthlyReset}
                onGoToDraw={() => setActiveTab('draw')}
                isLoading={isLoading}
              />
            )}

            {activeTab === 'draw' && (
              <MatchPage
                pelada={activePelada}
                players={players}
                selectedPlayerIds={selectedPlayerIds}
                onToggleSelect={handleToggleSelect}
                onSelectAll={handleSelectAll}
                onDeselectAll={handleDeselectAll}
                onQuickDraw={handleDraw}
                quickDrawResult={drawResult}
                onResetQuickDraw={handleResetDraw}
                isQuickDrawing={isDrawing}
              />
            )}

            {activeTab === 'rules' && <RulesPage />}
          </>
        )}
      </main>

      {activePelada && !shouldPromptClaim && (
        <BottomNav
          activeTab={activeTab}
          onTabChange={setActiveTab}
          selectedCount={selectedPlayerIds.length}
        />
      )}

      {/* Modais Globais */}
      <ProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        activePlayers={players}
        onProfileSaved={loadPlayers}
      />

      <PeladasHubModal
        isOpen={isPeladasHubOpen}
        onClose={() => setIsPeladasHubOpen(false)}
      />

      <ManagePeladaModal
        isOpen={isManagePeladaOpen}
        onClose={() => setIsManagePeladaOpen(false)}
        onPlayersUpdated={loadPlayers}
      />
    </StadiumBackground>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <AuthenticatedApp />
    </AuthProvider>
  );
};
