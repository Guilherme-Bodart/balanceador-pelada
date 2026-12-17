import React, { useState, useEffect, useCallback } from 'react';
import {
  DrawResponse,
  MatchDetail,
  MatchSummary,
  PeladaSummary,
  Player,
} from '../types';
import { matchService, UpdateMatchPayload } from '../services/matchService';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { DrawPage } from './DrawPage';
import { MatchAttendanceStep } from '../components/match/MatchAttendanceStep';
import { MatchDrawStep } from '../components/match/MatchDrawStep';
import { MatchPaymentStep } from '../components/match/MatchPaymentStep';
import { formatBrlFromCents } from '../utils/pixPayload';
import {
  CalendarPlus,
  Users,
  Shuffle,
  QrCode,
  History,
  Zap,
  CalendarCheck,
  Trash2,
} from 'lucide-react';

interface MatchPageProps {
  pelada: PeladaSummary;
  players: Player[];
  selectedPlayerIds: string[];
  onToggleSelect: (id: string) => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  onQuickDraw: (selectedIds: string[], gkIds?: string[]) => Promise<DrawResponse | null>;
  quickDrawResult: DrawResponse | null;
  onResetQuickDraw: () => void;
  isQuickDrawing: boolean;
}

type MatchMode = 'current' | 'quick' | 'history';
type MatchStep = 1 | 2 | 3;

export const MatchPage: React.FC<MatchPageProps> = ({
  pelada,
  players,
  selectedPlayerIds,
  onToggleSelect,
  onSelectAll,
  onDeselectAll,
  onQuickDraw,
  quickDrawResult,
  onResetQuickDraw,
  isQuickDrawing,
}) => {
  const isAdmin = pelada.myRole === 'ADMIN';

  const [mode, setMode] = useState<MatchMode>('current');
  const [step, setStep] = useState<MatchStep>(1);

  const [matches, setMatches] = useState<MatchSummary[]>([]);
  const [activeMatchId, setActiveMatchId] = useState<string | null>(null);
  const [activeMatch, setActiveMatch] = useState<MatchDetail | null>(null);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  // Modal Criar Partida
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('Pelada da Semana');
  const [newDate, setNewDate] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newMin, setNewMin] = useState(10);
  const [newMax, setNewMax] = useState(14);
  const [newCost, setNewCost] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const loadMatches = useCallback(
    async (preferId?: string) => {
      try {
        setIsLoadingList(true);
        const list = await matchService.list(pelada.id);
        setMatches(list);
        setActiveMatchId((prev) => {
          if (preferId && list.some((m) => m.id === preferId)) return preferId;
          if (prev && list.some((m) => m.id === prev)) return prev;
          const openOrDrawn = list.find((m) => m.status !== 'FINISHED');
          return openOrDrawn?.id || list[0]?.id || null;
        });
      } finally {
        setIsLoadingList(false);
      }
    },
    [pelada.id]
  );

  const loadActiveMatch = useCallback(async () => {
    if (!activeMatchId) {
      setActiveMatch(null);
      return;
    }
    try {
      setIsLoadingDetail(true);
      const detail = await matchService.getById(pelada.id, activeMatchId);
      setActiveMatch(detail);
    } finally {
      setIsLoadingDetail(false);
    }
  }, [pelada.id, activeMatchId]);

  useEffect(() => {
    setActiveMatchId(null);
    setActiveMatch(null);
    loadMatches();
  }, [loadMatches]);

  useEffect(() => {
    loadActiveMatch();
  }, [loadActiveMatch]);

  const handleCreateMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = newCost.replace(/[^\d.,]/g, '').replace(',', '.');
    const parsedReais = normalized ? parseFloat(normalized) : 0;

    try {
      setIsCreating(true);
      const created = await matchService.create(pelada.id, {
        title: newTitle,
        scheduledAt: newDate ? new Date(newDate).toISOString() : null,
        location: newLocation.trim() || null,
        minPlayers: Number(newMin),
        maxPlayers: Number(newMax),
        totalCostCents: Number.isNaN(parsedReais) ? 0 : Math.round(parsedReais * 100),
      });
      setIsCreateOpen(false);
      setMode('current');
      setStep(1);
      await loadMatches(created.id);
    } catch (err: any) {
      alert(err.message || 'Erro ao criar partida.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteMatch = async (matchId: string) => {
    if (!window.confirm('Excluir esta partida permanentemente?')) return;
    await matchService.delete(pelada.id, matchId);
    await loadMatches();
  };

  const handleRsvp = async (status: 'CONFIRMED' | 'DECLINED') => {
    if (!activeMatch) return;
    await matchService.rsvp(pelada.id, activeMatch.id, status);
    await Promise.all([loadActiveMatch(), loadMatches(activeMatch.id)]);
  };

  const handleAdminSetAttendance = async (
    playerId: string,
    status: 'CONFIRMED' | 'WAITLIST' | 'DECLINED',
    forceConfirm?: boolean
  ) => {
    if (!activeMatch) return;
    const updated = await matchService.adminSetAttendance(pelada.id, activeMatch.id, {
      playerId,
      status,
      forceConfirm,
    });
    setActiveMatch(updated);
    await loadMatches(activeMatch.id);
  };

  const handleDrawMatch = async (goalkeeperIds: string[]) => {
    if (!activeMatch) return null;
    const res = await matchService.drawTeams(pelada.id, activeMatch.id, { goalkeeperIds });
    await Promise.all([loadActiveMatch(), loadMatches(activeMatch.id)]);
    return res;
  };

  const handleUpdateConfig = async (payload: UpdateMatchPayload) => {
    if (!activeMatch) return;
    const updated = await matchService.update(pelada.id, activeMatch.id, payload);
    setActiveMatch(updated);
    await loadMatches(activeMatch.id);
  };

  const handleClaimPayment = async () => {
    if (!activeMatch) return;
    await matchService.claimPayment(pelada.id, activeMatch.id);
    await Promise.all([loadActiveMatch(), loadMatches(activeMatch.id)]);
  };

  const handleUpdatePaymentStatus = async (
    playerId: string,
    status: 'PENDING' | 'CONFIRMED_PAID'
  ) => {
    if (!activeMatch) return;
    const updated = await matchService.updatePaymentStatus(
      pelada.id,
      activeMatch.id,
      playerId,
      status
    );
    setActiveMatch(updated);
    await loadMatches(activeMatch.id);
  };

  const handleToggleExempt = async (playerId: string, isExempt: boolean) => {
    if (!activeMatch) return;
    const updated = await matchService.toggleExempt(
      pelada.id,
      activeMatch.id,
      playerId,
      isExempt
    );
    setActiveMatch(updated);
    await loadMatches(activeMatch.id);
  };

  return (
    <div className="space-y-4 max-w-5xl mx-auto px-3 sm:px-6 pb-28">
      {/* Navegação Superior da Aba Partida */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-900/90 border border-slate-800">
          <button
            type="button"
            onClick={() => setMode('current')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
              mode === 'current'
                ? 'bg-emerald-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            <span>Partida</span>
          </button>

          <button
            type="button"
            onClick={() => setMode('quick')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
              mode === 'quick'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Sorteio Rápido</span>
          </button>

          <button
            type="button"
            onClick={() => setMode('history')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
              mode === 'history'
                ? 'bg-sky-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Histórico ({matches.length})</span>
          </button>
        </div>

        {isAdmin && (
          <Button
            type="button"
            variant="glow"
            size="sm"
            onClick={() => setIsCreateOpen(true)}
            leftIcon={<CalendarPlus className="w-4 h-4" />}
          >
            Nova Partida
          </Button>
        )}
      </div>

      {/* MODO: SORTEIO RÁPIDO AVULSO */}
      {mode === 'quick' && (
        <DrawPage
          players={players}
          selectedPlayerIds={selectedPlayerIds}
          onToggleSelect={onToggleSelect}
          onSelectAll={onSelectAll}
          onDeselectAll={onDeselectAll}
          onDraw={onQuickDraw}
          drawResult={quickDrawResult}
          onResetDraw={onResetQuickDraw}
          isLoading={isQuickDrawing}
        />
      )}

      {/* MODO: HISTÓRICO DE PARTIDAS */}
      {mode === 'history' && (
        <div className="space-y-2.5">
          {matches.length === 0 ? (
            <div className="glass-panel rounded-3xl p-8 border border-slate-800 text-center text-xs text-slate-400">
              Nenhuma partida registrada nesta pelada ainda.
            </div>
          ) : (
            matches.map((m) => (
              <div
                key={m.id}
                className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
                  m.id === activeMatchId
                    ? 'bg-emerald-950/25 border-emerald-500/40'
                    : 'bg-slate-900/90 border-slate-800'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-white">{m.title}</span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 text-[10px] font-bold">
                      {m.confirmedCount}/{m.maxPlayers} jog.
                    </span>
                    {m.totalCostCents > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] font-bold">
                        {m.paidCount}/{m.payingCount} pagos ({formatBrlFromCents(m.totalCostCents)})
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {m.scheduledAt
                      ? new Date(m.scheduledAt).toLocaleString('pt-BR', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })
                      : 'Sem data marcada'}
                    {m.location ? ` • ${m.location}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setActiveMatchId(m.id);
                      setMode('current');
                    }}
                  >
                    Abrir
                  </Button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDeleteMatch(m.id)}
                      className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30"
                      title="Excluir partida"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* MODO: PARTIDA ATUAL (3 ETAPAS) */}
      {mode === 'current' && (
        <>
          {isLoadingList || (isLoadingDetail && !activeMatch) ? (
            <div className="py-16 text-center text-xs text-slate-400 animate-pulse">
              Carregando partida...
            </div>
          ) : !activeMatch ? (
            <div className="glass-panel rounded-3xl p-8 border border-slate-800 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 mx-auto flex items-center justify-center">
                <CalendarCheck className="w-6 h-6" />
              </div>
              <h3 className="text-base font-black text-white">Nenhuma partida aberta</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                {isAdmin
                  ? 'Clique em "Nova Partida" para abrir a lista de presença com mínimo/máximo de vagas, sortear os times e controlar o Pix da quadra.'
                  : 'Aguarde um administrador abrir a lista da próxima partida, ou use o "Sorteio Rápido" acima para montar times avulsos.'}
              </p>
              {isAdmin && (
                <Button
                  type="button"
                  variant="glow"
                  size="md"
                  onClick={() => setIsCreateOpen(true)}
                  leftIcon={<CalendarPlus className="w-4 h-4" />}
                >
                  Criar Nova Partida
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Título + Stepper 1 -> 2 -> 3 */}
              <div className="glass-panel rounded-3xl p-3.5 sm:p-4 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-black text-sm sm:text-base text-white truncate">
                    {activeMatch.title}
                  </h2>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 shrink-0">
                    {activeMatch.status === 'OPEN'
                      ? 'Lista Aberta'
                      : activeMatch.status === 'DRAWN'
                        ? 'Times Sorteados'
                        : 'Encerrada'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className={`p-2 rounded-2xl border text-left transition-all ${
                      step === 1
                        ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                        : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-bold">
                      <Users className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">1. Montar Pelada</span>
                    </div>
                    <span className="text-[10px] opacity-80 block mt-0.5">
                      {activeMatch.confirmed.length}/{activeMatch.maxPlayers} vagas
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className={`p-2 rounded-2xl border text-left transition-all ${
                      step === 2
                        ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                        : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-bold">
                      <Shuffle className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">2. Montar Times</span>
                    </div>
                    <span className="text-[10px] opacity-80 block mt-0.5">
                      {activeMatch.drawnTeams ? 'Definidos ✓' : 'Aguardando'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className={`p-2 rounded-2xl border text-left transition-all ${
                      step === 3
                        ? 'bg-sky-500/20 border-sky-500 text-sky-300'
                        : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-bold">
                      <QrCode className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">3. Pagamento / Pix</span>
                    </div>
                    <span className="text-[10px] opacity-80 block mt-0.5">
                      {activeMatch.perPlayerCents > 0
                        ? formatBrlFromCents(activeMatch.perPlayerCents)
                        : 'Configurar'}
                    </span>
                  </button>
                </div>
              </div>

              {step === 1 && (
                <MatchAttendanceStep
                  match={activeMatch}
                  peladaName={pelada.name}
                  whatsappGroupUrl={pelada.whatsappGroupUrl}
                  allPlayers={players}
                  onRsvp={handleRsvp}
                  onAdminSetAttendance={handleAdminSetAttendance}
                  onGoToDraw={() => setStep(2)}
                />
              )}

              {step === 2 && (
                <MatchDrawStep
                  match={activeMatch}
                  onDrawMatch={handleDrawMatch}
                  onGoToPayment={() => setStep(3)}
                />
              )}

              {step === 3 && (
                <MatchPaymentStep
                  match={activeMatch}
                  peladaName={pelada.name}
                  whatsappGroupUrl={pelada.whatsappGroupUrl}
                  onUpdateConfig={handleUpdateConfig}
                  onClaimPayment={handleClaimPayment}
                  onUpdatePaymentStatus={handleUpdatePaymentStatus}
                  onToggleExempt={handleToggleExempt}
                />
              )}
            </div>
          )}
        </>
      )}

      {/* Modal Criar Nova Partida */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Nova Partida"
        subtitle="Defina vagas mínimas/máximas e abra a lista de presença"
        maxWidth="md"
      >
        <form onSubmit={handleCreateMatch} className="space-y-3.5">
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">
              Título da Partida *
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Ex: Pelada de Quinta"
              className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-sm text-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Data e Hora (opcional)
              </label>
              <input
                type="datetime-local"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Local / Quadra (opcional)
              </label>
              <input
                type="text"
                value={newLocation}
                onChange={(e) => setNewLocation(e.target.value)}
                placeholder="Ex: Arena Central"
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                Mín. Jogadores
              </label>
              <input
                type="number"
                min={2}
                max={40}
                required
                value={newMin}
                onChange={(e) => setNewMin(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-sm text-white font-mono"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                Máx. Jogadores
              </label>
              <input
                type="number"
                min={newMin}
                max={60}
                required
                value={newMax}
                onChange={(e) => setNewMax(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-sm text-white font-mono"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                Valor Quadra (R$)
              </label>
              <input
                type="text"
                placeholder="Opcional"
                value={newCost}
                onChange={(e) => setNewCost(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-sm text-white font-mono"
              />
            </div>
          </div>

          <div className="flex gap-2.5 pt-2">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => setIsCreateOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="glow" className="flex-1" isLoading={isCreating}>
              Abrir Lista da Pelada
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
