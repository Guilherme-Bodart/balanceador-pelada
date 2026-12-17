import React, { useState } from 'react';
import { Player, PlayerPosition } from '../../types';
import { PlayerShield } from '../players/PlayerShield';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { PlayerAvatar } from '../common/PlayerAvatar';
import { getRankInfo } from '../../constants/ranks';
import { useAuth } from '../../contexts/AuthContext';
import { peladaService } from '../../services/peladaService';
import { UserCheck, UserPlus, AlertTriangle, Search, Sparkles } from 'lucide-react';

interface ClaimPlayerScreenProps {
  peladaId: string;
  peladaName: string;
  unclaimedPlayers: Player[];
  onClaimed: () => Promise<void>;
}

export const ClaimPlayerScreen: React.FC<ClaimPlayerScreenProps> = ({
  peladaId,
  peladaName,
  unclaimedPlayers,
  onClaimed,
}) => {
  const { user, refreshMe, refreshPeladas } = useAuth();
  const [search, setSearch] = useState('');
  const [selectedCandidate, setSelectedCandidate] = useState<Player | null>(null);
  const [isCreateNewOpen, setIsCreateNewOpen] = useState(false);
  const [newPosition, setNewPosition] = useState<PlayerPosition>('FIELD');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filtered = unclaimedPlayers.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleConfirmClaim = async () => {
    if (!selectedCandidate) return;
    setErrorMsg(null);
    try {
      setIsSubmitting(true);
      await peladaService.claimPlayer(peladaId, selectedCandidate.id);
      setSelectedCandidate(null);
      await Promise.all([refreshMe(), refreshPeladas(peladaId)]);
      await onClaimed();
    } catch (err: any) {
      setErrorMsg(err.message || 'Erro ao vincular perfil.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateOwnPlayer = async () => {
    setErrorMsg(null);
    try {
      setIsSubmitting(true);
      await peladaService.createMyPlayer(peladaId, newPosition);
      setIsCreateNewOpen(false);
      await refreshPeladas(peladaId);
      await onClaimed();
    } catch (err: any) {
      setErrorMsg(err.message || 'Erro ao criar perfil.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 pb-20 space-y-4">
      <div className="glass-panel rounded-3xl p-5 border border-emerald-500/30 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 inline-block mb-2">
              {peladaName} • Vincular Perfil
            </span>
            <h2 className="text-lg sm:text-xl font-black text-white">
              Qual destes jogadores é você?
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              Encontramos <strong>{unclaimedPlayers.length}</strong> perfis com notas já salvas que ainda não têm conta vinculada. Escolha o seu para herdar seu histórico — depois disso, ninguém mais poderá pegá-lo.
            </p>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={() => {
              setErrorMsg(null);
              setIsCreateNewOpen(true);
            }}
            leftIcon={<UserPlus className="w-4 h-4" />}
            className="shrink-0 rounded-2xl"
          >
            Não estou na lista
          </Button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="text"
            placeholder="Filtrar por nome do jogador..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-950/90 border border-slate-700/80 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
        {filtered.map((player) => {
          const isGk = player.position === 'GOALKEEPER';
          const rInfo = getRankInfo(player.overallRating);

          return (
            <button
              key={player.id}
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setSelectedCandidate(player);
              }}
              className="group flex flex-col items-center p-2.5 rounded-3xl border bg-slate-900/90 border-slate-800 hover:border-emerald-500/60 hover:scale-[1.02] transition-all text-left shadow-lg"
            >
              <div className="w-full flex justify-center py-1">
                <PlayerShield
                  name={player.name}
                  position={isGk ? 'GOLEIRO' : 'LINHA'}
                  rating={player.overallRating}
                  grade={rInfo.rank}
                  photoUrl={player.photoUrl || undefined}
                  isCustomPhoto={player.isCustomPhoto}
                  accent={rInfo.colorHex}
                  accentAlt={rInfo.borderHex}
                  borderWidth={5}
                  glow={true}
                  effect="glow"
                  shine={true}
                  badge={isGk ? 'GOLEIRO' : undefined}
                  stats={[
                    {
                      label: 'SKL',
                      value:
                        player.skillRatingCount > 0 || player.skillRating > 0
                          ? String(Math.round(player.skillRating * 10))
                          : '—',
                    },
                    {
                      label: 'FIS',
                      value:
                        player.physicalRatingCount > 0 || player.physicalRating > 0
                          ? String(Math.round(player.physicalRating * 10))
                          : '—',
                    },
                  ]}
                  className="w-full max-w-[170px] h-auto"
                />
              </div>

              <div className="w-full mt-2 pt-1.5 border-t border-white/10">
                <span className="w-full py-1.5 px-2 rounded-xl bg-emerald-500/20 group-hover:bg-emerald-500 group-hover:text-slate-950 text-emerald-300 border border-emerald-500/40 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors">
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Esse sou eu</span>
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Modal de Confirmação Obrigatória ao Pegar Perfil */}
      <Modal
        isOpen={!!selectedCandidate}
        onClose={() => setSelectedCandidate(null)}
        title="Confirmar Seu Perfil"
        subtitle="Leia com atenção antes de confirmar"
        maxWidth="sm"
      >
        {selectedCandidate && (
          <div className="space-y-4">
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                ⚠️ {errorMsg}
              </div>
            )}

            <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 flex items-center gap-3">
              <PlayerAvatar
                name={selectedCandidate.name}
                photoUrl={selectedCandidate.photoUrl}
                size="lg"
                isGoalkeeper={selectedCandidate.position === 'GOALKEEPER'}
              />
              <div>
                <h4 className="font-black text-white text-base">{selectedCandidate.name}</h4>
                <p className="text-xs text-slate-400">
                  {selectedCandidate.position === 'GOALKEEPER' ? '🧤 Goleiro' : '🏃 Linha'} • Overall{' '}
                  <strong className="text-emerald-400">
                    {selectedCandidate.overallRating > 0
                      ? Math.round(selectedCandidate.overallRating * 10)
                      : 'Sem nota'}
                  </strong>
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Será vinculado à conta <strong className="text-slate-300">@{user?.username}</strong>
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold text-amber-300">Tem certeza que esse perfil é o seu?</p>
                <p className="text-[11px] leading-relaxed text-slate-300">
                  Ao confirmar, este jogador ficará travado na sua conta e ninguém mais poderá pegá-lo. Se escolher o perfil errado, apenas um <strong>Administrador da pelada</strong> poderá desfazer o vínculo.
                </p>
              </div>
            </div>

            <div className="flex gap-2.5 pt-1">
              <Button
                type="button"
                variant="secondary"
                className="flex-1"
                disabled={isSubmitting}
                onClick={() => setSelectedCandidate(null)}
              >
                Voltar
              </Button>
              <Button
                type="button"
                variant="glow"
                className="flex-1"
                isLoading={isSubmitting}
                onClick={handleConfirmClaim}
                leftIcon={<UserCheck className="w-4 h-4" />}
              >
                Sim, sou eu!
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal para Criar Novo Perfil (quando não está na lista) */}
      <Modal
        isOpen={isCreateNewOpen}
        onClose={() => setIsCreateNewOpen(false)}
        title="Criar Meu Perfil Novo"
        subtitle={`Você entrará em ${peladaName} como "${user?.displayName}"`}
        maxWidth="sm"
      >
        <div className="space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              ⚠️ {errorMsg}
            </div>
          )}

          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-2">
              Qual a sua posição principal?
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setNewPosition('FIELD')}
                className={`p-3 rounded-xl border text-xs font-bold transition-all ${
                  newPosition === 'FIELD'
                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                🏃 Jogador de Linha
              </button>
              <button
                type="button"
                onClick={() => setNewPosition('GOALKEEPER')}
                className={`p-3 rounded-xl border text-xs font-bold transition-all ${
                  newPosition === 'GOALKEEPER'
                    ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                🧤 Goleiro Fixo
              </button>
            </div>
          </div>

          <div className="flex gap-2.5 pt-1">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              disabled={isSubmitting}
              onClick={() => setIsCreateNewOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="primary"
              className="flex-1"
              isLoading={isSubmitting}
              onClick={handleCreateOwnPlayer}
              leftIcon={<Sparkles className="w-4 h-4" />}
            >
              Criar Perfil
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
