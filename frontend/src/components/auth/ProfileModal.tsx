import React, { useState, useEffect, useRef } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { PlayerAvatar } from '../common/PlayerAvatar';
import { useAuth } from '../../contexts/AuthContext';
import { userService, UpdateProfilePayload } from '../../services/userService';
import { playerService } from '../../services/playerService';
import { authService } from '../../services/authService';
import { compressProfileImage } from '../../utils/imageCompressor';
import {
  PokemonItem,
  POPULAR_POKEMONS,
  getFullPokemonList,
  filterPokemons,
} from '../../services/pokemonService';
import { Player, PlayerPosition } from '../../types';
import {
  Upload,
  Sparkles,
  Trash2,
  Search,
  Lock,
  ShieldAlert,
  KeyRound,
  User as UserIcon,
  QrCode,
} from 'lucide-react';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  activePlayers: Player[];
  onProfileSaved: () => Promise<void>;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  activePlayers,
  onProfileSaved,
}) => {
  const { user, activePelada, refreshMe } = useAuth();
  const myPlayer = activePlayers.find((p) => p.isCurrentUser) || null;

  const [tab, setTab] = useState<'profile' | 'security'>('profile');

  // Dados básicos
  const [displayName, setDisplayName] = useState('');
  const [position, setPosition] = useState<PlayerPosition>('FIELD');

  // Pix & WhatsApp (opcional para Tesoureiro da Rodada)
  const [pixKey, setPixKey] = useState('');
  const [pixReceiverName, setPixReceiverName] = useState('');
  const [pixCity, setPixCity] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');

  // Avatar
  const [avatarMode, setAvatarMode] = useState<'KEEP' | 'UPLOAD' | 'POKEMON' | 'NONE'>('KEEP');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadedBase64, setUploadedBase64] = useState<string | null>(null);
  const [uploadedMime, setUploadedMime] = useState<string | null>(null);
  const [compressedInfo, setCompressedInfo] = useState<string | null>(null);
  const [selectedPokemonUrl, setSelectedPokemonUrl] = useState<string | null>(null);

  // Pokémons
  const [allPokemons, setAllPokemons] = useState<PokemonItem[]>(POPULAR_POKEMONS);
  const [pokemonSearch, setPokemonSearch] = useState('');

  // Segurança
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen && user) {
      setTab('profile');
      setDisplayName(user.displayName);
      setPosition(myPlayer?.position || 'FIELD');
      setPixKey(user.pixKey || '');
      setPixReceiverName(user.pixReceiverName || '');
      setPixCity(user.pixCity || '');
      setWhatsappNumber(user.whatsappNumber || '');
      setAvatarMode('KEEP');
      setPreviewUrl(user.photoUrl);
      setUploadedBase64(null);
      setUploadedMime(null);
      setCompressedInfo(null);
      setSelectedPokemonUrl(user.avatarUrl);
      setPokemonSearch('');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setErrorMsg(null);
      setSuccessMsg(null);

      getFullPokemonList().then((list) => setAllPokemons(list));
    }
  }, [isOpen, user, myPlayer?.position]);

  if (!user) return null;

  const usedPokemonByOthers = new Set(
    activePlayers
      .filter((p) => !p.isCurrentUser && p.photoUrl && !p.isCustomPhoto)
      .map((p) => p.photoUrl!)
  );

  const displayedPokemons = filterPokemons(allPokemons, pokemonSearch, 32);

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      setIsCompressing(true);
      const compressed = await compressProfileImage(file);
      setAvatarMode('UPLOAD');
      setPreviewUrl(compressed.dataUrl);
      setUploadedBase64(compressed.base64);
      setUploadedMime(compressed.mimeType);
      setSelectedPokemonUrl(null);
      setCompressedInfo(
        `${compressed.width}×${compressed.height}px • ${Math.max(1, Math.round(compressed.sizeBytes / 1024))} KB`
      );
    } catch (err: any) {
      setErrorMsg(err.message || 'Erro ao processar imagem.');
    } finally {
      setIsCompressing(false);
    }
  };

  const handleSelectPokemon = (pokemon: PokemonItem) => {
    if (usedPokemonByOthers.has(pokemon.photoUrl)) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setAvatarMode('POKEMON');
    setSelectedPokemonUrl(pokemon.photoUrl);
    setPreviewUrl(pokemon.photoUrl);
    setUploadedBase64(null);
    setUploadedMime(null);
    setCompressedInfo(null);
  };

  const handleRemoveAvatar = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setAvatarMode('NONE');
    setPreviewUrl(null);
    setSelectedPokemonUrl(null);
    setUploadedBase64(null);
    setUploadedMime(null);
    setCompressedInfo(null);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      setIsSaving(true);
      const payload: UpdateProfilePayload = {
        displayName: displayName.trim(),
        pixKey: pixKey.trim() || null,
        pixReceiverName: pixReceiverName.trim() || null,
        pixCity: pixCity.trim() || null,
        whatsappNumber: whatsappNumber.trim() || null,
        avatarMode,
      };

      if (avatarMode === 'UPLOAD' && uploadedBase64 && uploadedMime) {
        payload.imageBase64 = uploadedBase64;
        payload.mimeType = uploadedMime;
      } else if (avatarMode === 'POKEMON' && selectedPokemonUrl) {
        payload.avatarUrl = selectedPokemonUrl;
      }

      await userService.updateMyProfile(payload);

      if (activePelada && myPlayer && myPlayer.position !== position) {
        await playerService.update(activePelada.id, myPlayer.id, { position });
      }

      await refreshMe();
      await onProfileSaved();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Erro ao salvar perfil.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (newPassword !== confirmNewPassword) {
      setErrorMsg('A confirmação da nova senha não confere.');
      return;
    }

    try {
      setIsSaving(true);
      const res = await authService.changePassword({
        currentPassword,
        newPassword,
        confirmPassword: confirmNewPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setSuccessMsg(res.message);
    } catch (err: any) {
      setErrorMsg(err.message || 'Erro ao alterar senha.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Meu Perfil"
      subtitle={`Conta @${user.username}`}
      maxWidth="md"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-950 border border-slate-800">
          <button
            type="button"
            onClick={() => {
              setTab('profile');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
              tab === 'profile' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <UserIcon className="w-3.5 h-3.5" />
            <span>Foto & Dados</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('security');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
              tab === 'security' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Trocar Senha</span>
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
            ⚠️ {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs">
            ✅ {successMsg}
          </div>
        )}

        {tab === 'profile' && (
          <form onSubmit={handleSaveProfile} className="space-y-4">
            {/* Nome de Exibição */}
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Nome de Exibição
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* Posição na Pelada Atual */}
            {myPlayer && activePelada && (
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Sua Posição em "{activePelada.name}"
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPosition('FIELD')}
                    className={`py-2.5 rounded-xl border text-xs font-bold ${
                      position === 'FIELD'
                        ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    🏃 Linha
                  </button>
                  <button
                    type="button"
                    onClick={() => setPosition('GOALKEEPER')}
                    className={`py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                      position === 'GOALKEEPER'
                        ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Goleiro Fixo</span>
                  </button>
                </div>
              </div>
            )}

            {/* Upload de Foto (1 por conta, com compressão) */}
            <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3">
              <div className="flex items-center gap-3">
                <PlayerAvatar
                  name={displayName || user.displayName}
                  photoUrl={previewUrl}
                  size="lg"
                  isGoalkeeper={position === 'GOALKEEPER'}
                />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileSelected}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      isLoading={isCompressing}
                      onClick={() => fileInputRef.current?.click()}
                      leftIcon={<Upload className="w-3.5 h-3.5" />}
                    >
                      Enviar Foto
                    </Button>

                    {previewUrl && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleRemoveAvatar}
                        leftIcon={<Trash2 className="w-3.5 h-3.5 text-rose-400" />}
                      >
                        Remover
                      </Button>
                    )}
                  </div>

                  <p className="text-[10px] text-slate-400 leading-snug">
                    Máx. 1 imagem no banco (até 5 MB; comprimida automaticamente para ~400×400px). Ao enviar outra ou escolher um Pokémon, a anterior é apagada do banco.
                  </p>
                  {compressedInfo && (
                    <span className="inline-block text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                      Comprimida: {compressedInfo}
                    </span>
                  )}
                </div>
              </div>

              {/* Aviso ao trocar foto salva por Pokémon */}
              {user.isCustomPhoto && avatarMode === 'POKEMON' && (
                <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300">
                  Ao salvar com este Pokémon, sua foto enviada anteriormente será removida do banco de dados.
                </div>
              )}

              {/* Seletor de Pokémon */}
              <div className="pt-2 border-t border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    Ou escolha um Pokémon Oficial
                  </span>
                  <span className="text-[10px] text-slate-400">1.025 disponíveis</span>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Buscar Pokémon por nome ou nº..."
                    value={pokemonSearch}
                    onChange={(e) => setPokemonSearch(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div className="flex items-center gap-2 overflow-x-auto pb-1.5 pt-1">
                  {displayedPokemons.map((pokemon) => {
                    const isSelected = previewUrl === pokemon.photoUrl && avatarMode !== 'NONE';
                    const isTaken = usedPokemonByOthers.has(pokemon.photoUrl);

                    return (
                      <button
                        type="button"
                        key={pokemon.id}
                        disabled={isTaken}
                        onClick={() => handleSelectPokemon(pokemon)}
                        title={
                          isTaken
                            ? `${pokemon.displayName} (Já em uso na pelada)`
                            : `#${pokemon.id} ${pokemon.displayName}`
                        }
                        className={`relative flex flex-col items-center shrink-0 p-1.5 rounded-xl border transition-all ${
                          isSelected
                            ? 'bg-amber-500/20 border-amber-400 scale-105'
                            : isTaken
                              ? 'bg-slate-900/30 border-slate-800/40 opacity-30 cursor-not-allowed grayscale'
                              : 'bg-slate-950 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <img
                          src={pokemon.photoUrl}
                          alt={pokemon.displayName}
                          className="w-11 h-11 object-contain"
                          loading="lazy"
                        />
                        <span className="text-[9px] text-slate-300 font-bold truncate max-w-[54px]">
                          {pokemon.displayName}
                        </span>
                        {isTaken && (
                          <div className="absolute inset-0 bg-slate-950/75 rounded-xl flex items-center justify-center">
                            <Lock className="w-3 h-3 text-rose-400" />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Dados de Pix & WhatsApp (para quando for Tesoureiro da Rodada) */}
            <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                <QrCode className="w-3.5 h-3.5" />
                <span>Pix & WhatsApp (Opcional — Tesoureiro da Rodada)</span>
              </div>
              <p className="text-[10px] text-slate-400 leading-snug">
                Preencha caso você às vezes receba o rateio da quadra. Quando for escolhido como Tesoureiro da semana, o QR Code Pix e o link do WhatsApp já saem prontos.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Chave Pix (CPF, telefone, e-mail ou aleatória)"
                  value={pixKey}
                  onChange={(e) => setPixKey(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="text"
                  placeholder="WhatsApp (ex: 11999999999)"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="text"
                  placeholder="Nome no Pix (opcional)"
                  value={pixReceiverName}
                  onChange={(e) => setPixReceiverName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="text"
                  placeholder="Cidade (ex: Sao Paulo)"
                  value={pixCity}
                  onChange={(e) => setPixCity(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex gap-2.5 pt-1">
              <Button type="button" variant="secondary" className="flex-1" onClick={onClose}>
                Cancelar
              </Button>
              <Button type="submit" variant="glow" className="flex-1" isLoading={isSaving}>
                Salvar Perfil
              </Button>
            </div>
          </form>
        )}

        {tab === 'security' && (
          <form onSubmit={handleChangePassword} className="space-y-3.5">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Senha Atual
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Nova Senha (mín. 6 caracteres)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">
                Confirmar Nova Senha
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-sm text-white"
              />
            </div>
            <Button type="submit" variant="primary" className="w-full" isLoading={isSaving}>
              Atualizar Senha
            </Button>
          </form>
        )}
      </div>
    </Modal>
  );
};
