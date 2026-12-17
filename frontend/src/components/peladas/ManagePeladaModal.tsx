import React, { useState, useEffect, useCallback } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { PlayerAvatar } from '../common/PlayerAvatar';
import { useAuth } from '../../contexts/AuthContext';
import { peladaService } from '../../services/peladaService';
import { userService } from '../../services/userService';
import { authService } from '../../services/authService';
import { PeladaDetail, PeladaMemberItem, UserSearchResult } from '../../types';
import {
  Copy,
  Check,
  RefreshCw,
  UserPlus,
  Users,
  Settings,
  Shield,
  Crown,
  Unlink,
  Trash2,
  KeyRound,
  X,
} from 'lucide-react';

interface ManagePeladaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPlayersUpdated: () => Promise<void>;
}

export const ManagePeladaModal: React.FC<ManagePeladaModalProps> = ({
  isOpen,
  onClose,
  onPlayersUpdated,
}) => {
  const { user, activePelada, refreshPeladas } = useAuth();
  const isPeladaAdmin = activePelada?.myRole === 'ADMIN';

  const [tab, setTab] = useState<'invites' | 'members' | 'support'>(
    isPeladaAdmin ? 'invites' : 'support'
  );
  const [details, setDetails] = useState<PeladaDetail | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Config
  const [nameInput, setNameInput] = useState('');
  const [descInput, setDescInput] = useState('');
  const [whatsappGroupInput, setWhatsappGroupInput] = useState('');
  const [requireApproval, setRequireApproval] = useState(false);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  // Convidar usuário
  const [inviteUsername, setInviteUsername] = useState('');
  const [searchResults, setSearchResults] = useState<UserSearchResult[]>([]);

  // Confirmação de desvincular (reverter)
  const [confirmUnclaimMember, setConfirmUnclaimMember] = useState<PeladaMemberItem | null>(null);

  // Suporte Super-Admin
  const [resetUsername, setResetUsername] = useState('');
  const [resetPassword, setResetPassword] = useState('');

  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadDetails = useCallback(async () => {
    if (!activePelada || !isPeladaAdmin) return;
    try {
      setIsLoading(true);
      const data = await peladaService.getDetails(activePelada.id);
      setDetails(data);
      setNameInput(data.name);
      setDescInput(data.description || '');
      setWhatsappGroupInput(data.whatsappGroupUrl || '');
      setRequireApproval(data.requireApproval);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message || 'Erro ao carregar dados da pelada.' });
    } finally {
      setIsLoading(false);
    }
  }, [activePelada, isPeladaAdmin]);

  useEffect(() => {
    if (isOpen) {
      setFeedback(null);
      setConfirmUnclaimMember(null);
      setTab(isPeladaAdmin ? 'invites' : 'support');
      loadDetails();
    }
  }, [isOpen, isPeladaAdmin, loadDetails]);

  useEffect(() => {
    const clean = inviteUsername.trim().replace(/^@+/, '');
    if (clean.length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await userService.searchUsers(clean);
        setSearchResults(res);
      } catch {
        setSearchResults([]);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [inviteUsername]);

  const handleCopy = async (text: string, type: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      setFeedback({ type: 'err', text: 'Não foi possível copiar automaticamente.' });
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePelada) return;
    setFeedback(null);
    try {
      setIsBusy(true);
      await peladaService.update(activePelada.id, {
        name: nameInput,
        description: descInput,
        whatsappGroupUrl: whatsappGroupInput.trim() || null,
        requireApproval,
      });
      setFeedback({ type: 'ok', text: 'Configurações atualizadas!' });
      await Promise.all([loadDetails(), refreshPeladas(activePelada.id)]);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message || 'Erro ao atualizar configurações.' });
    } finally {
      setIsBusy(false);
    }
  };

  const handleRegenerateCode = async () => {
    if (!activePelada) return;
    setFeedback(null);
    try {
      setIsBusy(true);
      await peladaService.regenerateCode(activePelada.id);
      setFeedback({ type: 'ok', text: 'Novo código de convite gerado!' });
      await Promise.all([loadDetails(), refreshPeladas(activePelada.id)]);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setIsBusy(false);
    }
  };

  const handleInviteUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePelada || !inviteUsername.trim()) return;
    setFeedback(null);
    try {
      setIsBusy(true);
      const res = await peladaService.inviteUser(activePelada.id, inviteUsername);
      setInviteUsername('');
      setSearchResults([]);
      setFeedback({ type: 'ok', text: res.message });
      await loadDetails();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setIsBusy(false);
    }
  };

  const handleApprove = async (userId: string, approve: boolean) => {
    if (!activePelada) return;
    setFeedback(null);
    try {
      setIsBusy(true);
      const msg = await peladaService.approveMember(activePelada.id, userId, approve);
      setFeedback({ type: 'ok', text: msg });
      await Promise.all([loadDetails(), refreshPeladas(activePelada.id)]);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setIsBusy(false);
    }
  };

  const handleToggleRole = async (member: PeladaMemberItem) => {
    if (!activePelada) return;
    setFeedback(null);
    const nextRole = member.role === 'ADMIN' ? 'MEMBER' : 'ADMIN';
    try {
      setIsBusy(true);
      const msg = await peladaService.updateMemberRole(activePelada.id, member.userId, nextRole);
      setFeedback({ type: 'ok', text: msg });
      await Promise.all([loadDetails(), refreshPeladas(activePelada.id)]);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmUnclaim = async () => {
    if (!activePelada || !confirmUnclaimMember?.playerId) return;
    setFeedback(null);
    try {
      setIsBusy(true);
      const res = await peladaService.unclaimPlayer(
        activePelada.id,
        confirmUnclaimMember.playerId
      );
      setConfirmUnclaimMember(null);
      setFeedback({ type: 'ok', text: res.message });
      await Promise.all([loadDetails(), refreshPeladas(activePelada.id), onPlayersUpdated()]);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setIsBusy(false);
    }
  };

  const handleRemoveMember = async (member: PeladaMemberItem) => {
    if (!activePelada) return;
    if (!window.confirm(`Remover @${member.username} desta pelada? O perfil de jogador será mantido sem vínculo.`)) {
      return;
    }
    setFeedback(null);
    try {
      setIsBusy(true);
      const msg = await peladaService.removeMember(activePelada.id, member.userId);
      setFeedback({ type: 'ok', text: msg });
      await Promise.all([loadDetails(), refreshPeladas(activePelada.id), onPlayersUpdated()]);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setIsBusy(false);
    }
  };

  const handleSuperAdminReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      setIsBusy(true);
      const res = await authService.adminResetPassword(resetUsername, resetPassword);
      setResetUsername('');
      setResetPassword('');
      setFeedback({ type: 'ok', text: res.message });
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setIsBusy(false);
    }
  };

  const inviteLink =
    details?.inviteCode && typeof window !== 'undefined'
      ? `${window.location.origin}/?invite=${details.inviteCode}`
      : '';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isPeladaAdmin ? `Gerenciar: ${activePelada?.name || ''}` : 'Suporte Super-Admin'}
      subtitle="Convites, permissões, reversão de perfis e configurações"
      maxWidth="lg"
    >
      <div className="space-y-4">
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-950 border border-slate-800">
          {isPeladaAdmin && (
            <>
              <button
                type="button"
                onClick={() => {
                  setTab('invites');
                  setFeedback(null);
                }}
                className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  tab === 'invites'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Convites & Config</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('members');
                  setFeedback(null);
                }}
                className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  tab === 'members'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>
                  Membros
                  {details?.pendingMembers.length ? ` (${details.pendingMembers.length} pend.)` : ''}
                </span>
              </button>
            </>
          )}
          {user?.isSuperAdmin && (
            <button
              type="button"
              onClick={() => {
                setTab('support');
                setFeedback(null);
              }}
              className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                tab === 'support'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Suporte Senhas</span>
            </button>
          )}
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

        {isLoading && isPeladaAdmin && !details ? (
          <div className="py-8 text-center text-xs text-slate-400 animate-pulse">
            Carregando configurações da pelada...
          </div>
        ) : null}

        {/* ABA 1: CONVITES & CONFIG */}
        {tab === 'invites' && details && (
          <div className="space-y-4">
            {/* Link e Código de Convite */}
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">Link & Código de Convite</span>
                <button
                  type="button"
                  onClick={handleRegenerateCode}
                  disabled={isBusy}
                  className="text-[11px] text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Gerar novo código</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 font-mono text-sm font-black tracking-widest text-emerald-400">
                  {details.inviteCode}
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => handleCopy(details.inviteCode || '', 'code')}
                  leftIcon={copiedType === 'code' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                >
                  {copiedType === 'code' ? 'Copiado' : 'Código'}
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => handleCopy(inviteLink, 'link')}
                  leftIcon={copiedType === 'link' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                >
                  {copiedType === 'link' ? 'Copiado!' : 'Copiar Link'}
                </Button>
              </div>
            </div>

            {/* Convidar Diretamente por @username */}
            <form
              onSubmit={handleInviteUser}
              className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2.5"
            >
              <label className="text-xs font-bold text-white flex items-center gap-1.5">
                <UserPlus className="w-3.5 h-3.5 text-sky-400" />
                <span>Convidar Usuário Cadastrado (@usuario)</span>
              </label>

              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Digite o @usuario..."
                  value={inviteUsername}
                  onChange={(e) => setInviteUsername(e.target.value)}
                  className="flex-1 bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-400"
                />
                <Button type="submit" variant="primary" size="sm" isLoading={isBusy}>
                  Convidar
                </Button>
              </div>

              {searchResults.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {searchResults.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        setInviteUsername(u.username);
                        setSearchResults([]);
                      }}
                      className="px-2.5 py-1 rounded-full bg-slate-950 border border-slate-700 hover:border-sky-400 text-[11px] text-slate-200 flex items-center gap-1.5"
                    >
                      <PlayerAvatar name={u.displayName} photoUrl={u.photoUrl} size="xs" />
                      <span>@{u.username}</span>
                    </button>
                  ))}
                </div>
              )}

              {details.sentInvites.length > 0 && (
                <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-400">
                  <span>Convites aguardando resposta: </span>
                  <span className="text-slate-200 font-mono">
                    {details.sentInvites.map((s) => `@${s.username}`).join(', ')}
                  </span>
                </div>
              )}
            </form>

            {/* Configurações da Pelada */}
            <form
              onSubmit={handleSaveConfig}
              className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3"
            >
              <span className="text-xs font-bold text-white block">Dados da Pelada</span>
              <input
                type="text"
                required
                minLength={2}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Nome da pelada"
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-white"
              />
              <input
                type="text"
                value={descInput}
                onChange={(e) => setDescInput(e.target.value)}
                placeholder="Descrição opcional"
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-white"
              />
              <div>
                <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                  Link do Grupo do WhatsApp (opcional)
                </label>
                <input
                  type="url"
                  value={whatsappGroupInput}
                  onChange={(e) => setWhatsappGroupInput(e.target.value)}
                  placeholder="https://chat.whatsapp.com/..."
                  className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireApproval}
                  onChange={(e) => setRequireApproval(e.target.checked)}
                  className="rounded accent-emerald-500"
                />
                <span>Exigir aprovação de um Admin quando entrarem via link/código</span>
              </label>
              <Button type="submit" variant="secondary" size="sm" isLoading={isBusy}>
                Salvar Alterações
              </Button>
            </form>
          </div>
        )}

        {/* ABA 2: MEMBROS & REVERSÃO DE PERFIL */}
        {tab === 'members' && details && (
          <div className="space-y-4">
            {/* Confirmação de Reversão (Desvincular) */}
            {confirmUnclaimMember && (
              <div className="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-500/40 space-y-2.5 text-xs">
                <p className="font-bold text-amber-300">
                  Reverter vínculo de @{confirmUnclaimMember.username} com "{confirmUnclaimMember.playerName}"?
                </p>
                <p className="text-[11px] text-slate-200">
                  O perfil "{confirmUnclaimMember.playerName}" voltará a ficar livre com todas as notas intactas, e @{confirmUnclaimMember.username} poderá escolher outro perfil na tela de resgate.
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setConfirmUnclaimMember(null)}
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    isLoading={isBusy}
                    onClick={handleConfirmUnclaim}
                  >
                    Confirmar Reversão
                  </Button>
                </div>
              </div>
            )}

            {/* Pedidos Pendentes */}
            {details.pendingMembers.length > 0 && (
              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 block">
                  Aguardando Aprovação ({details.pendingMembers.length})
                </span>
                {details.pendingMembers.map((pm) => (
                  <div
                    key={pm.userId}
                    className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <PlayerAvatar name={pm.displayName} photoUrl={pm.photoUrl} size="sm" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">{pm.displayName}</p>
                        <p className="text-[11px] text-slate-400 font-mono">@{pm.username}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => handleApprove(pm.userId, false)}
                      >
                        <X className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => handleApprove(pm.userId, true)}
                        leftIcon={<Check className="w-3.5 h-3.5" />}
                      >
                        Aprovar
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Lista de Membros Ativos */}
            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {details.members.map((m) => (
                <div
                  key={m.userId}
                  className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PlayerAvatar name={m.displayName} photoUrl={m.photoUrl} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-white truncate">{m.displayName}</span>
                        {m.role === 'ADMIN' && (
                          <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[9px] font-black flex items-center gap-0.5">
                            <Crown className="w-2.5 h-2.5" />
                            ADMIN
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 truncate">
                        <span className="font-mono">@{m.username}</span>
                        {' • '}
                        {m.playerName ? (
                          <span className="text-emerald-400">Perfil: {m.playerName}</span>
                        ) : (
                          <span className="text-amber-400">Ainda não pegou perfil</span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {m.playerId && (
                      <button
                        type="button"
                        onClick={() => setConfirmUnclaimMember(m)}
                        disabled={isBusy}
                        title="Desvincular perfil (reverter escolha)"
                        className="px-2 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-[10px] font-bold flex items-center gap-1"
                      >
                        <Unlink className="w-3 h-3" />
                        <span>Desvincular</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleToggleRole(m)}
                      disabled={isBusy}
                      title={m.role === 'ADMIN' ? 'Rebaixar para membro' : 'Promover a administrador'}
                      className={`px-2 py-1.5 rounded-xl border text-[10px] font-bold flex items-center gap-1 ${
                        m.role === 'ADMIN'
                          ? 'bg-purple-500/20 text-purple-300 border-purple-500/40 hover:bg-purple-500/30'
                          : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                      }`}
                    >
                      <Shield className="w-3 h-3" />
                      <span>{m.role === 'ADMIN' ? 'Tirar Admin' : 'Dar Admin'}</span>
                    </button>

                    {m.userId !== user?.id && (
                      <button
                        type="button"
                        onClick={() => handleRemoveMember(m)}
                        disabled={isBusy}
                        title="Remover da pelada"
                        className="p-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ABA 3: SUPORTE SUPER-ADMIN (APENAS DONO DO SISTEMA) */}
        {tab === 'support' && user?.isSuperAdmin && (
          <form
            onSubmit={handleSuperAdminReset}
            className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/30 space-y-3"
          >
            <div className="flex items-center gap-2 text-amber-300 font-bold text-xs">
              <KeyRound className="w-4 h-4" />
              <span>Redefinir Senha de Usuário (Super-Admin)</span>
            </div>
            <p className="text-[11px] text-slate-300">
              Use caso algum jogador tenha esquecido a senha e também a resposta da pergunta secreta.
            </p>
            <input
              type="text"
              required
              placeholder="Nome de usuário (@usuario)"
              value={resetUsername}
              onChange={(e) => setResetUsername(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              minLength={6}
              placeholder="Nova senha temporária (mín. 6 caracteres)"
              value={resetPassword}
              onChange={(e) => setResetPassword(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-white"
            />
            <Button type="submit" variant="primary" size="sm" isLoading={isBusy}>
              Redefinir Senha Agora
            </Button>
          </form>
        )}
      </div>
    </Modal>
  );
};
