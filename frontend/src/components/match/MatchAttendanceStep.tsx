import React, { useState } from 'react';
import { MatchDetail, Player } from '../../types';
import { Button } from '../common/Button';
import { PlayerAvatar } from '../common/PlayerAvatar';
import { buildWhatsAppShareUrl } from '../../utils/pixPayload';
import {
  Check,
  X,
  Clock,
  MapPin,
  Calendar,
  Users,
  UserPlus,
  Share2,
  ExternalLink,
  ShieldAlert,
  ArrowRight,
} from 'lucide-react';

interface MatchAttendanceStepProps {
  match: MatchDetail;
  peladaName: string;
  whatsappGroupUrl: string | null;
  allPlayers: Player[];
  onRsvp: (status: 'CONFIRMED' | 'DECLINED') => Promise<void>;
  onAdminSetAttendance: (
    playerId: string,
    status: 'CONFIRMED' | 'WAITLIST' | 'DECLINED',
    forceConfirm?: boolean
  ) => Promise<void>;
  onGoToDraw: () => void;
}

export const MatchAttendanceStep: React.FC<MatchAttendanceStepProps> = ({
  match,
  peladaName,
  whatsappGroupUrl,
  allPlayers,
  onRsvp,
  onAdminSetAttendance,
  onGoToDraw,
}) => {
  const [isBusy, setIsBusy] = useState(false);
  const [showAddPlayers, setShowAddPlayers] = useState(false);

  const myConfirmed = match.confirmed.find((a) => a.player.isCurrentUser);
  const myWaitlistIndex = match.waitlist.findIndex((a) => a.player.isCurrentUser);
  const myDeclined = match.declined.find((a) => a.player.isCurrentUser);
  const hasMyPlayer = allPlayers.some((p) => p.isCurrentUser);

  const confirmedIds = new Set(match.confirmed.map((a) => a.playerId));
  const waitlistIds = new Set(match.waitlist.map((a) => a.playerId));
  const availableToAdd = allPlayers.filter(
    (p) => !confirmedIds.has(p.id) && !waitlistIds.has(p.id)
  );

  const isFull = match.confirmed.length >= match.maxPlayers;
  const reachedMin = match.confirmed.length >= match.minPlayers;

  const handleRsvp = async (status: 'CONFIRMED' | 'DECLINED') => {
    try {
      setIsBusy(true);
      await onRsvp(status);
    } catch (err: any) {
      alert(err.message || 'Erro ao atualizar presença.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleAdminAction = async (
    playerId: string,
    status: 'CONFIRMED' | 'WAITLIST' | 'DECLINED',
    forceConfirm = false
  ) => {
    try {
      setIsBusy(true);
      await onAdminSetAttendance(playerId, status, forceConfirm);
    } catch (err: any) {
      alert(err.message || 'Erro ao atualizar lista.');
    } finally {
      setIsBusy(false);
    }
  };

  const buildAttendanceShareText = () => {
    let text = `⚽ *LISTA DA PELADA - ${peladaName.toUpperCase()}*\n`;
    text += `📌 ${match.title}\n`;
    if (match.scheduledAt) {
      text += `🗓️ ${new Date(match.scheduledAt).toLocaleString('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
      })}\n`;
    }
    if (match.location) text += `📍 ${match.location}\n`;
    text += `\n✅ *Confirmados (${match.confirmed.length}/${match.maxPlayers}):*\n`;
    match.confirmed.forEach((a, i) => {
      text += `${i + 1}. ${a.player.name}${a.player.position === 'GOALKEEPER' ? ' 🧤' : ''}\n`;
    });
    if (match.waitlist.length > 0) {
      text += `\n⏳ *Lista de Espera (${match.waitlist.length}):*\n`;
      match.waitlist.forEach((a, i) => {
        text += `${i + 1}. ${a.player.name}\n`;
      });
    }
    return text.trim();
  };

  const handleShareList = async () => {
    const text = buildAttendanceShareText();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore clipboard errors
    }
    window.open(buildWhatsAppShareUrl(text), '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-4">
      {/* Resumo & Ação RSVP do Usuário */}
      <div className="glass-panel rounded-3xl p-4 sm:p-5 border border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                  reachedMin
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                }`}
              >
                {match.confirmed.length} / {match.maxPlayers} Confirmados
              </span>
              <span className="text-[11px] text-slate-400">
                Mín: {match.minPlayers} • Espera: {match.waitlist.length}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 pt-1">
              {match.scheduledAt && (
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                  {new Date(match.scheduledAt).toLocaleString('pt-BR', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  })}
                </span>
              )}
              {match.location && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-sky-400" />
                  {match.location}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleShareList}
              leftIcon={<Share2 className="w-3.5 h-3.5" />}
            >
              Mandar Lista no Whats
            </Button>
            {whatsappGroupUrl && (
              <a
                href={whatsappGroupUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-bold transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Abrir Grupo</span>
              </a>
            )}
          </div>
        </div>

        {/* Botão de Confirmação do Jogador Logado */}
        {hasMyPlayer ? (
          <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs">
              {myConfirmed ? (
                <span className="text-emerald-300 font-bold flex items-center gap-1.5">
                  <Check className="w-4 h-4" />
                  Sua vaga está confirmada nesta pelada!
                </span>
              ) : myWaitlistIndex >= 0 ? (
                <span className="text-amber-300 font-bold flex items-center gap-1.5">
                  <Clock className="w-4 h-4" />
                  Você está em #{myWaitlistIndex + 1} na Lista de Espera (sobe automático se alguém sair).
                </span>
              ) : myDeclined ? (
                <span className="text-slate-400">
                  Você marcou que não vai nesta rodada.
                </span>
              ) : (
                <span className="text-slate-200 font-semibold">
                  {isFull
                    ? 'Vagas preenchidas! Você pode entrar na Lista de Espera.'
                    : 'Você vai jogar esta pelada? Confirme sua presença:'}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!myConfirmed && myWaitlistIndex < 0 && (
                <Button
                  type="button"
                  variant="glow"
                  size="sm"
                  isLoading={isBusy}
                  onClick={() => handleRsvp('CONFIRMED')}
                  leftIcon={<Check className="w-4 h-4" />}
                >
                  {isFull ? 'Entrar na Espera' : 'Eu Vou ✓'}
                </Button>
              )}

              {(myConfirmed || myWaitlistIndex >= 0) && (
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  isLoading={isBusy}
                  onClick={() => handleRsvp('DECLINED')}
                  leftIcon={<X className="w-3.5 h-3.5" />}
                >
                  Desistir
                </Button>
              )}

              {!myConfirmed && myWaitlistIndex < 0 && !myDeclined && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  isLoading={isBusy}
                  onClick={() => handleRsvp('DECLINED')}
                >
                  Não vou
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300">
            Crie ou vincule seu perfil de jogador na aba "Jogadores" para confirmar presença.
          </div>
        )}
      </div>

      {/* Confirmados */}
      <div className="glass-panel rounded-3xl p-4 sm:p-5 border border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-400" />
            <span>Confirmados ({match.confirmed.length})</span>
          </h3>

          <div className="flex items-center gap-2">
            {match.canManageMatch && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowAddPlayers((v) => !v)}
                leftIcon={<UserPlus className="w-3.5 h-3.5" />}
              >
                {showAddPlayers ? 'Fechar Lista' : 'Incluir Avulso / Colega'}
              </Button>
            )}
            {match.confirmed.length >= 2 && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={onGoToDraw}
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                Montar Times
              </Button>
            )}
          </div>
        </div>

        {/* Painel Admin para incluir jogadores/avulsos */}
        {match.canManageMatch && showAddPlayers && (
          <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2">
            <span className="text-[11px] font-bold text-slate-300 block">
              Adicionar jogador do elenco na partida ({availableToAdd.length} disponíveis):
            </span>
            {availableToAdd.length === 0 ? (
              <p className="text-[11px] text-slate-500">Todos os atletas do elenco já estão na lista.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
                {availableToAdd.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleAdminAction(p.id, 'CONFIRMED', false)}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-emerald-500/20 border border-slate-700 hover:border-emerald-500/50 text-xs text-slate-200 flex items-center gap-1.5 transition-colors"
                  >
                    <PlayerAvatar
                      name={p.name}
                      photoUrl={p.photoUrl}
                      size="xs"
                      isGoalkeeper={p.position === 'GOALKEEPER'}
                    />
                    <span>{p.name}</span>
                    <span className="text-emerald-400 font-bold">+</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {match.confirmed.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">
            Ninguém confirmou presença ainda. Seja o primeiro clicando em "Eu Vou"!
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {match.confirmed.map((item, idx) => (
              <div
                key={item.id}
                className={`p-2.5 rounded-2xl border flex items-center justify-between gap-2 ${
                  item.player.isCurrentUser
                    ? 'bg-emerald-500/10 border-emerald-500/40'
                    : 'bg-slate-900/80 border-slate-800'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-[11px] font-mono font-bold text-slate-500 w-5 text-center">
                    {idx + 1}.
                  </span>
                  <PlayerAvatar
                    name={item.player.name}
                    photoUrl={item.player.photoUrl}
                    size="sm"
                    isGoalkeeper={item.player.position === 'GOALKEEPER'}
                  />
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-white truncate block">
                      {item.player.name}
                      {item.player.isCurrentUser && (
                        <span className="ml-1.5 text-[10px] text-emerald-400">(Você)</span>
                      )}
                    </span>
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      {item.player.position === 'GOALKEEPER' ? (
                        <>
                          <ShieldAlert className="w-3 h-3 text-amber-400" />
                          <span>Goleiro</span>
                        </>
                      ) : (
                        <span>Linha</span>
                      )}
                    </span>
                  </div>
                </div>

                {match.canManageMatch && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleAdminAction(item.playerId, 'DECLINED')}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                    title="Retirar da lista de confirmados"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Lista de Espera */}
      {match.waitlist.length > 0 && (
        <div className="glass-panel rounded-3xl p-4 sm:p-5 border border-amber-500/30 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-amber-300 flex items-center gap-2">
              <Clock className="w-4 h-4" />
              <span>Lista de Espera ({match.waitlist.length})</span>
            </h3>
            <p className="text-[11px] text-slate-400">
              Se algum confirmado desistir, o 1º da fila entra automaticamente.
            </p>
          </div>

          <div className="space-y-2">
            {match.waitlist.map((item, idx) => (
              <div
                key={item.id}
                className="p-2.5 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 font-mono text-[11px] font-bold">
                    #{idx + 1}
                  </span>
                  <PlayerAvatar
                    name={item.player.name}
                    photoUrl={item.player.photoUrl}
                    size="sm"
                    isGoalkeeper={item.player.position === 'GOALKEEPER'}
                  />
                  <span className="text-xs font-bold text-white truncate">
                    {item.player.name}
                  </span>
                </div>

                {match.canManageMatch && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleAdminAction(item.playerId, 'CONFIRMED', true)}
                      className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold"
                    >
                      Subir Vaga
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleAdminAction(item.playerId, 'DECLINED')}
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-400"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
