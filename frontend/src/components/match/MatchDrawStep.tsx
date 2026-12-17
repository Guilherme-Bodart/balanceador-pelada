import React, { useState } from 'react';
import { DrawResponse, MatchDetail, Player } from '../../types';
import { Button } from '../common/Button';
import { PlayerAvatar } from '../common/PlayerAvatar';
import { DrawResultPanel } from '../draw/DrawResultPanel';
import { ShareModal } from '../draw/ShareModal';
import { DrawLoadingOverlay } from '../draw/DrawLoadingOverlay';
import { Shuffle, ShieldAlert, ArrowRight, AlertCircle } from 'lucide-react';

interface MatchDrawStepProps {
  match: MatchDetail;
  onDrawMatch: (goalkeeperIds: string[]) => Promise<DrawResponse | null>;
  onGoToPayment: () => void;
}

export const MatchDrawStep: React.FC<MatchDrawStepProps> = ({
  match,
  onDrawMatch,
  onGoToPayment,
}) => {
  const confirmedPlayers: Player[] = match.confirmed.map((a) => a.player);
  const [gkOverrides, setGkOverrides] = useState<Record<string, boolean>>({});
  const [isDrawing, setIsDrawing] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);

  const isPlayerGk = (p: Player) => {
    if (gkOverrides[p.id] !== undefined) return gkOverrides[p.id];
    return p.position === 'GOALKEEPER';
  };

  const toggleGk = (id: string) => {
    const p = confirmedPlayers.find((item) => item.id === id);
    if (!p) return;
    setGkOverrides((prev) => ({
      ...prev,
      [id]: !isPlayerGk(p),
    }));
  };

  const handleDraw = async () => {
    if (confirmedPlayers.length < 2) {
      alert('São necessários pelo menos 2 jogadores confirmados na etapa 1.');
      return;
    }
    try {
      setIsDrawing(true);
      const gkIds = confirmedPlayers.filter(isPlayerGk).map((p) => p.id);
      await Promise.all([
        onDrawMatch(gkIds),
        new Promise((resolve) => setTimeout(resolve, 1800)),
      ]);
    } catch (err: any) {
      alert(err.message || 'Erro ao sortear times da partida.');
    } finally {
      setIsDrawing(false);
    }
  };

  const gkCount = confirmedPlayers.filter(isPlayerGk).length;

  return (
    <div className="space-y-4">
      {/* Barra superior com confirmados e botão de sortear */}
      <div className="glass-panel rounded-3xl p-4 border border-slate-800 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white">
              Times da Partida ({confirmedPlayers.length} confirmados • {gkCount} gol)
            </h3>
            <p className="text-[11px] text-slate-400">
              Clique em um atleta abaixo caso queira alternar quem vai no gol hoje antes de sortear.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="glow"
              size="md"
              disabled={confirmedPlayers.length < 2 || isDrawing}
              isLoading={isDrawing}
              onClick={handleDraw}
              leftIcon={<Shuffle className="w-4 h-4" />}
            >
              {match.drawnTeams ? 'Sortear Novamente' : 'Sortear Times'}
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={onGoToPayment}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Ir para Pix
            </Button>
          </div>
        </div>

        {confirmedPlayers.length < 2 ? (
          <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>Confirme ao menos 2 jogadores na etapa "1. Montar Pelada" para liberar o sorteio.</span>
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {confirmedPlayers.map((p) => {
              const gk = isPlayerGk(p);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggleGk(p.id)}
                  className={`px-2.5 py-1.5 rounded-xl border text-xs flex items-center gap-1.5 transition-colors ${
                    gk
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 font-bold'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                  title="Clique para alternar Goleiro / Linha neste jogo"
                >
                  <PlayerAvatar name={p.name} photoUrl={p.photoUrl} size="xs" isGoalkeeper={gk} />
                  <span>{p.name}</span>
                  {gk && <ShieldAlert className="w-3 h-3 text-amber-400" />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Resultado Salvo na Partida */}
      {match.drawnTeams && (
        <>
          <DrawResultPanel
            drawResult={match.drawnTeams}
            onDrawAgain={handleDraw}
            onShare={() => setIsShareOpen(true)}
            isLoading={isDrawing}
          />

          <ShareModal
            isOpen={isShareOpen}
            onClose={() => setIsShareOpen(false)}
            drawData={match.drawnTeams}
          />
        </>
      )}

      <DrawLoadingOverlay isOpen={isDrawing} players={confirmedPlayers} />
    </div>
  );
};
