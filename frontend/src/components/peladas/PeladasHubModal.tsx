import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { useAuth } from '../../contexts/AuthContext';
import { peladaService } from '../../services/peladaService';
import { PlayerPosition } from '../../types';
import {
  Users,
  Ticket,
  PlusCircle,
  Check,
  X,
  Clock,
  Sparkles,
  Crown,
} from 'lucide-react';

interface PeladasHubModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PeladasHubModal: React.FC<PeladasHubModalProps> = ({ isOpen, onClose }) => {
  const {
    activePeladas,
    pendingPeladas,
    pendingInvites,
    activePeladaId,
    setActivePeladaId,
    refreshPeladas,
  } = useAuth();

  const [tab, setTab] = useState<'list' | 'join' | 'create'>('list');
  const [inviteCode, setInviteCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [requireApproval, setRequireApproval] = useState(false);
  const [position, setPosition] = useState<PlayerPosition>('FIELD');

  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      setIsBusy(true);
      const res = await peladaService.joinByCode(inviteCode);
      setInviteCode('');
      setFeedback({ type: 'ok', text: res.message });
      await refreshPeladas(res.status === 'ACTIVE' ? res.peladaId : undefined);
      if (res.status === 'ACTIVE') {
        setTab('list');
      }
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message || 'Erro ao entrar na pelada.' });
    } finally {
      setIsBusy(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      setIsBusy(true);
      const created = await peladaService.create({
        name: newName,
        description: newDesc,
        requireApproval,
        createOwnPlayer: true,
        position,
      });
      setNewName('');
      setNewDesc('');
      await refreshPeladas(created.id);
      setTab('list');
      onClose();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message || 'Erro ao criar pelada.' });
    } finally {
      setIsBusy(false);
    }
  };

  const handleRespond = async (inviteId: string, accept: boolean) => {
    setFeedback(null);
    try {
      setIsBusy(true);
      const res = await peladaService.respondInvite(inviteId, accept);
      setFeedback({ type: 'ok', text: res.message });
      await refreshPeladas(accept ? res.peladaId : undefined);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message || 'Erro ao responder convite.' });
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Minhas Peladas"
      subtitle="Alterne entre grupos, aceite convites ou crie uma nova pelada"
      maxWidth="lg"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-950 border border-slate-800">
          <button
            type="button"
            onClick={() => {
              setTab('list');
              setFeedback(null);
            }}
            className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              tab === 'list' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Grupos ({activePeladas.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('join');
              setFeedback(null);
            }}
            className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              tab === 'join' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Ticket className="w-3.5 h-3.5" />
            <span>Entrar</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('create');
              setFeedback(null);
            }}
            className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              tab === 'create' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Nova Pelada</span>
          </button>
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-xl border text-xs ${
              feedback.type === 'ok'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {tab === 'list' && (
          <div className="space-y-4">
            {pendingInvites.length > 0 && (
              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Convites Pendentes ({pendingInvites.length})
                </span>
                {pendingInvites.map((inv) => (
                  <div
                    key={inv.id}
                    className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{inv.peladaName}</p>
                      <p className="text-[11px] text-slate-300">
                        Convite de @{inv.invitedByUsername}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => handleRespond(inv.id, false)}
                      >
                        <X className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        isLoading={isBusy}
                        onClick={() => handleRespond(inv.id, true)}
                        leftIcon={<Check className="w-3.5 h-3.5" />}
                      >
                        Aceitar
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2">
              {activePeladas.map((p) => {
                const isSelected = p.id === activePeladaId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setActivePeladaId(p.id);
                      onClose();
                    }}
                    className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition-all ${
                      isSelected
                        ? 'bg-emerald-500/15 border-emerald-500/60'
                        : 'bg-slate-900/80 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-white truncate">{p.name}</span>
                        {p.myRole === 'ADMIN' && (
                          <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[9px] font-black flex items-center gap-1">
                            <Crown className="w-2.5 h-2.5" />
                            ADMIN
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {p.activeMembersCount} membros • {p.totalPlayersCount} atletas no elenco
                      </p>
                    </div>
                    <span
                      className={`text-xs font-bold shrink-0 ${
                        isSelected ? 'text-emerald-400' : 'text-slate-400'
                      }`}
                    >
                      {isSelected ? 'Ativa ✓' : 'Abrir →'}
                    </span>
                  </button>
                );
              })}
            </div>

            {pendingPeladas.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-slate-800">
                <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-400" />
                  Aguardando aprovação
                </span>
                {pendingPeladas.map((p) => (
                  <div
                    key={p.id}
                    className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-xs"
                  >
                    <span className="text-slate-300">{p.name}</span>
                    <span className="text-amber-400 text-[10px] font-bold">Pendente</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'join' && (
          <form onSubmit={handleJoin} className="space-y-3">
            <p className="text-xs text-slate-300">
              Cole o código de convite ou o link completo da pelada:
            </p>
            <input
              type="text"
              required
              placeholder="Ex: A7K9M2PQ ou https://..."
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-400"
            />
            <Button type="submit" variant="primary" className="w-full" isLoading={isBusy}>
              Entrar na Pelada
            </Button>
          </form>
        )}

        {tab === 'create' && (
          <form onSubmit={handleCreate} className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Nome da Pelada *
              </label>
              <input
                type="text"
                required
                minLength={2}
                placeholder="Ex: Pelada de Quarta"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Descrição (opcional)
              </label>
              <input
                type="text"
                placeholder="Ex: Arena Central às 20h"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPosition('FIELD')}
                className={`py-2 rounded-xl text-xs font-bold border ${
                  position === 'FIELD'
                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                🏃 Jogo na Linha
              </button>
              <button
                type="button"
                onClick={() => setPosition('GOALKEEPER')}
                className={`py-2 rounded-xl text-xs font-bold border ${
                  position === 'GOALKEEPER'
                    ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                🧤 Sou Goleiro
              </button>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={requireApproval}
                onChange={(e) => setRequireApproval(e.target.checked)}
                className="rounded accent-emerald-500"
              />
              <span>Exigir aprovação manual para quem entrar pelo link</span>
            </label>

            <Button type="submit" variant="glow" className="w-full" isLoading={isBusy}>
              Criar Nova Pelada
            </Button>
          </form>
        )}
      </div>
    </Modal>
  );
};
