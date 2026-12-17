import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { peladaService } from '../../services/peladaService';
import { Button } from '../common/Button';
import { PlayerPosition } from '../../types';
import {
  Ticket,
  PlusCircle,
  Clock,
  Check,
  X,
  Users,
  Sparkles,
} from 'lucide-react';

export const NoPeladaScreen: React.FC = () => {
  const { pendingInvites, pendingPeladas, refreshPeladas } = useAuth();

  const [inviteCode, setInviteCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [requireApproval, setRequireApproval] = useState(false);
  const [myPosition, setMyPosition] = useState<PlayerPosition>('FIELD');

  const [isJoining, setIsJoining] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      setIsJoining(true);
      const res = await peladaService.joinByCode(inviteCode);
      setInviteCode('');
      setFeedback({ type: 'ok', text: res.message });
      await refreshPeladas(res.status === 'ACTIVE' ? res.peladaId : undefined);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message || 'Erro ao entrar com código.' });
    } finally {
      setIsJoining(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      setIsCreating(true);
      const created = await peladaService.create({
        name: newName,
        description: newDescription,
        requireApproval,
        createOwnPlayer: true,
        position: myPosition,
      });
      setNewName('');
      setNewDescription('');
      await refreshPeladas(created.id);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message || 'Erro ao criar pelada.' });
    } finally {
      setIsCreating(false);
    }
  };

  const handleRespondInvite = async (inviteId: string, accept: boolean) => {
    setFeedback(null);
    try {
      setRespondingId(inviteId);
      const res = await peladaService.respondInvite(inviteId, accept);
      setFeedback({ type: 'ok', text: res.message });
      await refreshPeladas(accept ? res.peladaId : undefined);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message || 'Erro ao responder convite.' });
    } finally {
      setRespondingId(null);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 pb-16 space-y-5">
      <div className="glass-panel rounded-3xl p-5 sm:p-6 border border-slate-800 text-center space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 mx-auto flex items-center justify-center">
          <Users className="w-6 h-6" />
        </div>
        <h2 className="text-lg sm:text-xl font-black text-white">
          Entre em uma Pelada ou Crie a Sua
        </h2>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          Como cada pelada é privada, você precisa aceitar um convite, colar o link/código do grupo ou criar uma nova pelada para começar.
        </p>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-2xl border text-xs flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
          }`}
        >
          <span>{feedback.type === 'ok' ? '✅' : '⚠️'}</span>
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Convites Diretos Recebidos */}
      {pendingInvites.length > 0 && (
        <div className="glass-panel rounded-3xl p-4 sm:p-5 border border-amber-500/40 space-y-3">
          <h3 className="text-sm font-bold text-amber-300 flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            <span>Convites Recebidos ({pendingInvites.length})</span>
          </h3>
          <div className="space-y-2.5">
            {pendingInvites.map((inv) => (
              <div
                key={inv.id}
                className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-bold text-white">{inv.peladaName}</p>
                  <p className="text-[11px] text-slate-400">
                    Convidado por <strong className="text-slate-200">@{inv.invitedByUsername}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={respondingId === inv.id}
                    onClick={() => handleRespondInvite(inv.id, false)}
                    leftIcon={<X className="w-3.5 h-3.5" />}
                  >
                    Recusar
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    isLoading={respondingId === inv.id}
                    onClick={() => handleRespondInvite(inv.id, true)}
                    leftIcon={<Check className="w-3.5 h-3.5" />}
                  >
                    Aceitar e Entrar
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Solicitações Pendentes de Aprovação */}
      {pendingPeladas.length > 0 && (
        <div className="glass-panel rounded-3xl p-4 border border-slate-800 space-y-2">
          <h3 className="text-xs font-bold text-slate-300 flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-400" />
            <span>Aguardando Aprovação do Administrador</span>
          </h3>
          {pendingPeladas.map((p) => (
            <div
              key={p.id}
              className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between text-xs"
            >
              <span className="font-semibold text-white">{p.name}</span>
              <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-bold">
                Pendente
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Entrar com Código / Link */}
        <form
          onSubmit={handleJoin}
          className="glass-panel rounded-3xl p-5 border border-slate-800 space-y-3"
        >
          <div className="flex items-center gap-2 text-sky-400 font-bold text-sm">
            <Ticket className="w-4 h-4" />
            <span>Entrar com Código ou Link</span>
          </div>
          <p className="text-[11px] text-slate-400">
            Cole o código (ex: <span className="font-mono text-slate-300">A7K9M2PQ</span>) ou o link de convite enviado pelo organizador.
          </p>
          <input
            type="text"
            required
            placeholder="Código ou link do convite..."
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value)}
            className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-400"
          />
          <Button
            type="submit"
            variant="primary"
            className="w-full rounded-xl"
            isLoading={isJoining}
          >
            Entrar na Pelada
          </Button>
        </form>

        {/* Criar Nova Pelada */}
        <form
          onSubmit={handleCreate}
          className="glass-panel rounded-3xl p-5 border border-slate-800 space-y-3"
        >
          <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
            <PlusCircle className="w-4 h-4" />
            <span>Criar Nova Pelada</span>
          </div>
          <input
            type="text"
            required
            minLength={2}
            placeholder="Nome da pelada (ex: Quinta dos Amigos)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
          <input
            type="text"
            placeholder="Descrição opcional (local, horário...)"
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMyPosition('FIELD')}
              className={`py-2 rounded-xl text-xs font-bold border ${
                myPosition === 'FIELD'
                  ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              🏃 Jogo na Linha
            </button>
            <button
              type="button"
              onClick={() => setMyPosition('GOALKEEPER')}
              className={`py-2 rounded-xl text-xs font-bold border ${
                myPosition === 'GOALKEEPER'
                  ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
            >
              🧤 Sou Goleiro
            </button>
          </div>

          <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={requireApproval}
              onChange={(e) => setRequireApproval(e.target.checked)}
              className="rounded accent-emerald-500"
            />
            <span>Exigir minha aprovação quando alguém usar o link de convite</span>
          </label>

          <Button
            type="submit"
            variant="glow"
            className="w-full rounded-xl"
            isLoading={isCreating}
          >
            Criar e Ser Administrador
          </Button>
        </form>
      </div>
    </div>
  );
};
