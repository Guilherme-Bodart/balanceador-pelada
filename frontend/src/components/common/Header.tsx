import React, { useState, useRef, useEffect } from 'react';
import {
  Trophy,
  ChevronDown,
  User as UserIcon,
  Settings,
  LogOut,
  Users,
  Shield,
  Check,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { PlayerAvatar } from './PlayerAvatar';

interface HeaderProps {
  onOpenProfile: () => void;
  onOpenPeladasHub: () => void;
  onOpenManagePelada: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenProfile,
  onOpenPeladasHub,
  onOpenManagePelada,
}) => {
  const {
    user,
    activePeladas,
    activePelada,
    setActivePeladaId,
    pendingInvites,
    logout,
  } = useAuth();

  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [isPeladaMenuOpen, setIsPeladaMenuOpen] = useState(false);

  const accountRef = useRef<HTMLDivElement>(null);
  const peladaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setIsAccountMenuOpen(false);
      }
      if (peladaRef.current && !peladaRef.current.contains(e.target as Node)) {
        setIsPeladaMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const hasNotifications =
    pendingInvites.length > 0 || (activePelada?.pendingApprovalsCount || 0) > 0;

  return (
    <header className="sticky top-0 z-40 w-full glass-panel border-b border-slate-800/80 px-3 sm:px-4 py-2.5 sm:py-3 transition-all shadow-sm">
      <div className="max-w-5xl mx-auto flex items-center justify-between gap-2">
        {/* Logo */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-gradient-to-tr from-emerald-600 to-lime-400 p-0.5 shadow-[0_0_15px_rgba(16,185,129,0.3)] flex items-center justify-center shrink-0">
            <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center">
              <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400" />
            </div>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="font-black text-sm sm:text-lg tracking-tight text-white font-sans uppercase truncate">
                SORTEADOR <span className="text-emerald-400">PRO</span>
              </h1>
              {activePelada && activePeladas.length <= 1 && (
                <span className="hidden sm:inline-block text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 truncate max-w-[140px]">
                  {activePelada.name}
                </span>
              )}
            </div>
            <p className="text-[10px] sm:text-[11px] text-slate-400 font-medium truncate">
              {activePelada ? activePelada.name : 'Equilíbrio e Snake Draft'}
            </p>
          </div>
        </div>

        {/* Topo Direita: Seletor de Peladas (apenas se > 1) + Botão da Conta */}
        <div className="flex items-center gap-2 shrink-0">
          {activePeladas.length > 1 && activePelada && (
            <div className="relative" ref={peladaRef}>
              <button
                type="button"
                onClick={() => {
                  setIsPeladaMenuOpen((v) => !v);
                  setIsAccountMenuOpen(false);
                }}
                className="flex items-center gap-1.5 bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 rounded-full px-2.5 sm:px-3 py-1.5 text-xs font-bold text-emerald-300 transition-colors max-w-[140px] sm:max-w-[190px]"
                title="Trocar de Pelada"
              >
                <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">{activePelada.name}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>

              {isPeladaMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-slate-900 border border-slate-700/90 shadow-2xl py-1.5 z-50">
                  <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800">
                    Suas Peladas ({activePeladas.length})
                  </div>
                  <div className="max-h-60 overflow-y-auto py-1">
                    {activePeladas.map((p) => {
                      const isSelected = p.id === activePelada.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setActivePeladaId(p.id);
                            setIsPeladaMenuOpen(false);
                          }}
                          className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                            isSelected
                              ? 'bg-emerald-500/15 text-emerald-300 font-bold'
                              : 'text-slate-200 hover:bg-slate-800'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="block truncate">{p.name}</span>
                            <span className="text-[10px] text-slate-400 font-normal">
                              {p.myRole === 'ADMIN' ? 'Administrador' : 'Membro'} • {p.totalPlayersCount} atletas
                            </span>
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {user && (
            <div className="relative" ref={accountRef}>
              <button
                type="button"
                onClick={() => {
                  setIsAccountMenuOpen((v) => !v);
                  setIsPeladaMenuOpen(false);
                }}
                className="group relative flex items-center gap-2.5 rounded-full py-0.5 pl-2 pr-0.5 transition-opacity hover:opacity-95 focus:outline-none"
                title="Abrir menu da conta"
              >
                <div className="text-right leading-tight min-w-0">
                  <span className="block text-xs sm:text-sm font-bold text-white group-hover:text-emerald-300 transition-colors truncate max-w-[110px] sm:max-w-[150px]">
                    {user.displayName}
                  </span>
                  <span className="block text-[10px] sm:text-[11px] text-slate-400 font-mono truncate max-w-[110px] sm:max-w-[150px]">
                    @{user.username}
                  </span>
                </div>

                <div className="relative shrink-0">
                  <PlayerAvatar
                    name={user.displayName}
                    photoUrl={user.photoUrl}
                    size="header"
                    shape="circle"
                    className="rounded-full ring-2 ring-emerald-500/40 group-hover:ring-emerald-400 transition-all shadow-md"
                  />
                  {hasNotifications && (
                    <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-amber-400 border-2 border-slate-950 animate-pulse" />
                  )}
                </div>
              </button>

              {isAccountMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-slate-900 border border-slate-700/90 shadow-2xl py-1.5 z-50">
                  <div className="px-3.5 py-2 border-b border-slate-800">
                    <p className="text-xs font-bold text-white truncate">{user.displayName}</p>
                    <p className="text-[11px] text-slate-400 font-mono truncate">
                      @{user.username}
                      {user.isSuperAdmin && (
                        <span className="ml-1.5 text-amber-400 font-sans font-bold">• Dono</span>
                      )}
                    </p>
                  </div>

                  <div className="py-1">
                    <button
                      type="button"
                      onClick={() => {
                        setIsAccountMenuOpen(false);
                        onOpenProfile();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs text-slate-200 hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <UserIcon className="w-4 h-4 text-emerald-400" />
                      <span>Meu Perfil & Foto</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsAccountMenuOpen(false);
                        onOpenPeladasHub();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs text-slate-200 hover:bg-slate-800 flex items-center justify-between"
                    >
                      <span className="flex items-center gap-2.5">
                        <Users className="w-4 h-4 text-sky-400" />
                        <span>Minhas Peladas</span>
                      </span>
                      {pendingInvites.length > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-slate-950 font-black text-[10px]">
                          {pendingInvites.length}
                        </span>
                      )}
                    </button>

                    {activePelada?.myRole === 'ADMIN' && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsAccountMenuOpen(false);
                          onOpenManagePelada();
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs text-slate-200 hover:bg-slate-800 flex items-center justify-between"
                      >
                        <span className="flex items-center gap-2.5">
                          <Settings className="w-4 h-4 text-purple-400" />
                          <span>Gerenciar Pelada</span>
                        </span>
                        {activePelada.pendingApprovalsCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-slate-950 font-black text-[10px]">
                            {activePelada.pendingApprovalsCount}
                          </span>
                        )}
                      </button>
                    )}

                    {user.isSuperAdmin && activePelada?.myRole !== 'ADMIN' && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsAccountMenuOpen(false);
                          onOpenManagePelada();
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs text-slate-200 hover:bg-slate-800 flex items-center gap-2.5"
                      >
                        <Shield className="w-4 h-4 text-amber-400" />
                        <span>Suporte Super-Admin</span>
                      </button>
                    )}
                  </div>

                  <div className="border-t border-slate-800 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setIsAccountMenuOpen(false);
                        logout();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs text-rose-400 hover:bg-rose-500/10 flex items-center gap-2.5 font-semibold"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sair da Conta</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
