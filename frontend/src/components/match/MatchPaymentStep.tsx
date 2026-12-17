import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { MatchDetail } from '../../types';
import { UpdateMatchPayload } from '../../services/matchService';
import { Button } from '../common/Button';
import { PlayerAvatar } from '../common/PlayerAvatar';
import {
  generatePixPayload,
  formatBrlFromCents,
  buildPaymentDoneWhatsAppText,
  buildPaymentSummaryWhatsAppText,
  buildWhatsAppShareUrl,
} from '../../utils/pixPayload';
import {
  QrCode,
  Copy,
  Check,
  CheckCircle2,
  Clock,
  Send,
  ExternalLink,
  Settings,
  ShieldAlert,
  RotateCcw,
} from 'lucide-react';

interface MatchPaymentStepProps {
  match: MatchDetail;
  peladaName: string;
  whatsappGroupUrl: string | null;
  onUpdateConfig: (payload: UpdateMatchPayload) => Promise<void>;
  onClaimPayment: () => Promise<void>;
  onUpdatePaymentStatus: (playerId: string, status: 'PENDING' | 'CONFIRMED_PAID') => Promise<void>;
  onToggleExempt: (playerId: string, isExempt: boolean) => Promise<void>;
}

export const MatchPaymentStep: React.FC<MatchPaymentStepProps> = ({
  match,
  peladaName,
  whatsappGroupUrl,
  onUpdateConfig,
  onClaimPayment,
  onUpdatePaymentStatus,
  onToggleExempt,
}) => {
  const [showConfig, setShowConfig] = useState(
    match.canManagePayments && (match.totalCostCents === 0 || !match.treasurerPixKey)
  );
  const [costReaisInput, setCostReaisInput] = useState(
    match.totalCostCents > 0 ? (match.totalCostCents / 100).toFixed(2).replace('.', ',') : ''
  );
  const [treasurerUserId, setTreasurerUserId] = useState(match.treasurerUserId || '');
  const [pixKey, setPixKey] = useState(match.treasurerPixKey || '');
  const [pixName, setPixName] = useState(match.treasurerName || '');
  const [pixCity, setPixCity] = useState(match.treasurerCity || '');
  const [whatsapp, setWhatsapp] = useState(match.treasurerWhatsapp || '');
  const [exemptGks, setExemptGks] = useState(match.exemptGoalkeepers);

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedPix, setCopiedPix] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setCostReaisInput(
      match.totalCostCents > 0 ? (match.totalCostCents / 100).toFixed(2).replace('.', ',') : ''
    );
    setTreasurerUserId(match.treasurerUserId || '');
    setPixKey(match.treasurerPixKey || '');
    setPixName(match.treasurerName || '');
    setPixCity(match.treasurerCity || '');
    setWhatsapp(match.treasurerWhatsapp || '');
    setExemptGks(match.exemptGoalkeepers);
  }, [
    match.id,
    match.totalCostCents,
    match.treasurerUserId,
    match.treasurerPixKey,
    match.treasurerName,
    match.treasurerCity,
    match.treasurerWhatsapp,
    match.exemptGoalkeepers,
  ]);

  const pixPayload = match.treasurerPixKey
    ? generatePixPayload({
        pixKey: match.treasurerPixKey,
        receiverName: match.treasurerName || 'Tesoureiro Pelada',
        city: match.treasurerCity,
        amountCents: match.perPlayerCents,
        txid: `PELADA${match.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12)}`,
      })
    : '';

  useEffect(() => {
    if (!pixPayload) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(pixPayload, {
      width: 240,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [pixPayload]);

  const handleSelectTreasurer = (userId: string) => {
    setTreasurerUserId(userId);
    const opt = match.treasurerOptions.find((t) => t.userId === userId);
    if (opt) {
      setPixKey(opt.pixKey || '');
      setPixName(opt.pixReceiverName || opt.displayName);
      setPixCity(opt.pixCity || '');
      setWhatsapp(opt.whatsappNumber || '');
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const normalized = costReaisInput.replace(/[^\d.,]/g, '').replace(',', '.');
    const parsedReais = normalized ? parseFloat(normalized) : 0;
    if (Number.isNaN(parsedReais) || parsedReais < 0) {
      alert('Digite um valor total válido (ex: 240,00).');
      return;
    }

    try {
      setIsBusy(true);
      await onUpdateConfig({
        totalCostCents: Math.round(parsedReais * 100),
        exemptGoalkeepers: exemptGks,
        treasurerUserId: treasurerUserId || null,
        treasurerPixKey: pixKey.trim() || null,
        treasurerName: pixName.trim() || null,
        treasurerCity: pixCity.trim() || null,
        treasurerWhatsapp: whatsapp.trim() || null,
      });
      setFeedback('Rateio e Tesoureiro da rodada atualizados!');
      setShowConfig(false);
    } catch (err: any) {
      alert(err.message || 'Erro ao salvar rateio.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleCopyPix = async () => {
    if (!pixPayload) return;
    try {
      await navigator.clipboard.writeText(pixPayload);
      setCopiedPix(true);
      setTimeout(() => setCopiedPix(false), 2200);
    } catch {
      alert('Não foi possível copiar automaticamente.');
    }
  };

  const myAttendance = match.confirmed.find((a) => a.player.isCurrentUser) || null;
  const payingList = match.confirmed.filter((a) => !a.isExempt);
  const exemptList = match.confirmed.filter((a) => a.isExempt);
  const paidCount = payingList.filter((a) => a.paymentStatus === 'CONFIRMED_PAID').length;
  const claimedCount = payingList.filter((a) => a.paymentStatus === 'CLAIMED_PAID').length;

  const handleNotifyGroupPaid = async () => {
    const myName = myAttendance?.player.name || 'Jogador';
    const text = buildPaymentDoneWhatsAppText(myName, peladaName, match.title);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 2200);
    } catch {
      // ignore
    }
    window.open(buildWhatsAppShareUrl(text), '_blank', 'noopener,noreferrer');
  };

  const handleNotifyTreasurerPaid = () => {
    const myName = myAttendance?.player.name || 'Jogador';
    const text = buildPaymentDoneWhatsAppText(myName, peladaName, match.title);
    window.open(
      buildWhatsAppShareUrl(text, match.treasurerWhatsapp),
      '_blank',
      'noopener,noreferrer'
    );
  };

  const handleClaim = async () => {
    try {
      setIsBusy(true);
      await onClaimPayment();
    } catch (err: any) {
      alert(err.message || 'Erro ao registrar pagamento.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleSharePaymentSummary = async () => {
    const text = buildPaymentSummaryWhatsAppText(match, peladaName);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    window.open(buildWhatsAppShareUrl(text), '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-4">
      {/* Resumo Financeiro */}
      <div className="grid grid-cols-3 gap-2">
        <div className="glass-panel rounded-2xl p-3 border border-slate-800 text-center">
          <span className="text-[10px] text-slate-400 uppercase font-bold block">Total Quadra</span>
          <span className="text-sm sm:text-base font-black text-white font-mono">
            {match.totalCostCents > 0 ? formatBrlFromCents(match.totalCostCents) : '—'}
          </span>
        </div>

        <div className="glass-panel rounded-2xl p-3 border border-emerald-500/30 bg-emerald-950/20 text-center">
          <span className="text-[10px] text-emerald-300 uppercase font-bold block">
            Por Pagante ({match.payingCount})
          </span>
          <span className="text-sm sm:text-base font-black text-emerald-400 font-mono">
            {match.perPlayerCents > 0 ? formatBrlFromCents(match.perPlayerCents) : '—'}
          </span>
        </div>

        <div className="glass-panel rounded-2xl p-3 border border-slate-800 text-center">
          <span className="text-[10px] text-slate-400 uppercase font-bold block">Quitados</span>
          <span className="text-sm sm:text-base font-black text-sky-400 font-mono">
            {paidCount}/{payingList.length}
          </span>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
          ✅ {feedback}
        </div>
      )}

      {/* Botão e Formulário de Configuração (Admin ou Tesoureiro da Rodada) */}
      {match.canManagePayments && (
        <div className="glass-panel rounded-3xl p-4 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-xs">
              <span className="font-bold text-white block">
                Tesoureiro da Rodada:{' '}
                <span className="text-emerald-400">
                  {match.treasurerName || 'Ainda não definido'}
                </span>
              </span>
              <span className="text-[11px] text-slate-400">
                Pode trocar quem recebe o Pix semana a semana.
              </span>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setShowConfig((v) => !v)}
              leftIcon={<Settings className="w-3.5 h-3.5" />}
            >
              {showConfig ? 'Ocultar' : 'Configurar Pix / Valor'}
            </Button>
          </div>

          {showConfig && (
            <form
              onSubmit={handleSaveConfig}
              className="pt-3 border-t border-slate-800 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                    Valor Total da Quadra (R$)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: 240,00"
                    value={costReaisInput}
                    onChange={(e) => setCostReaisInput(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-sm text-white font-mono"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                    Quem é o Tesoureiro desta semana?
                  </label>
                  <select
                    value={treasurerUserId}
                    onChange={(e) => handleSelectTreasurer(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    <option value="">Preencher manualmente abaixo</option>
                    {match.treasurerOptions.map((opt) => (
                      <option key={opt.userId} value={opt.userId}>
                        {opt.displayName} (@{opt.username})
                        {opt.hasPixConfigured ? ' ✓ Pix salvo' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  placeholder="Chave Pix do Tesoureiro *"
                  value={pixKey}
                  onChange={(e) => setPixKey(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  placeholder="Nome do recebedor no Pix"
                  value={pixName}
                  onChange={(e) => setPixName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  placeholder="Cidade (ex: Sao Paulo)"
                  value={pixCity}
                  onChange={(e) => setPixCity(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  placeholder="WhatsApp do Tesoureiro (opcional)"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={exemptGks}
                  onChange={(e) => setExemptGks(e.target.checked)}
                  className="rounded accent-emerald-500"
                />
                <span>Isentar goleiros automaticamente da divisão</span>
              </label>

              <Button type="submit" variant="glow" size="sm" isLoading={isBusy}>
                Salvar Rateio & Gerar Pix
              </Button>
            </form>
          )}
        </div>
      )}

      {/* Card do QR Code Pix + Botão "Já Paguei" do Jogador */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <div className="md:col-span-5 glass-panel rounded-3xl p-5 border border-slate-800 flex flex-col items-center text-center space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400">
            <QrCode className="w-4 h-4" />
            <span>Pix do Tesoureiro da Rodada</span>
          </div>

          {pixPayload && qrDataUrl ? (
            <>
              <div className="p-2.5 bg-white rounded-2xl shadow-lg">
                <img
                  src={qrDataUrl}
                  alt="QR Code Pix"
                  className="w-44 h-44 object-contain"
                />
              </div>
              <div className="text-xs space-y-0.5">
                <p className="font-bold text-white">{match.treasurerName || 'Tesoureiro'}</p>
                <p className="text-[11px] text-slate-400 font-mono break-all">
                  Chave: {match.treasurerPixKey}
                </p>
                {match.perPlayerCents > 0 && (
                  <p className="text-emerald-400 font-black text-sm pt-1">
                    {formatBrlFromCents(match.perPlayerCents)}
                  </p>
                )}
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                className="w-full"
                onClick={handleCopyPix}
                leftIcon={copiedPix ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              >
                {copiedPix ? 'Pix Copia e Cola copiado!' : 'Copiar Pix Copia e Cola'}
              </Button>
            </>
          ) : (
            <div className="py-8 text-xs text-slate-400">
              O administrador ou Tesoureiro ainda não configurou a chave Pix desta rodada.
            </div>
          )}
        </div>

        {/* Coluna Direita: Status do Usuário + Lista de Pagantes */}
        <div className="md:col-span-7 space-y-4">
          {myAttendance && (
            <div className="glass-panel rounded-3xl p-4 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">Seu Pagamento</span>
                {myAttendance.isExempt ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-bold">
                    🧤 Isento nesta rodada
                  </span>
                ) : myAttendance.paymentStatus === 'CONFIRMED_PAID' ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold">
                    ✅ Pago e Confirmado
                  </span>
                ) : myAttendance.paymentStatus === 'CLAIMED_PAID' ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold">
                    🟡 Aguardando confirmação
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[10px] font-bold">
                    ⏳ Pendente
                  </span>
                )}
              </div>

              {!myAttendance.isExempt && (
                <div className="flex flex-wrap items-center gap-2">
                  {myAttendance.paymentStatus === 'PENDING' && (
                    <Button
                      type="button"
                      variant="glow"
                      size="sm"
                      isLoading={isBusy}
                      onClick={handleClaim}
                      leftIcon={<CheckCircle2 className="w-4 h-4" />}
                    >
                      Já Paguei ✓
                    </Button>
                  )}

                  {(myAttendance.paymentStatus === 'CLAIMED_PAID' ||
                    myAttendance.paymentStatus === 'CONFIRMED_PAID') && (
                    <>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={handleNotifyGroupPaid}
                        leftIcon={<Send className="w-3.5 h-3.5" />}
                      >
                        {copiedMsg ? 'Copiado! Abrir Whats' : 'Avisar no Grupo ("Pagamento feito")'}
                      </Button>

                      {match.treasurerWhatsapp && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={handleNotifyTreasurerPaid}
                          leftIcon={<Send className="w-3.5 h-3.5" />}
                        >
                          Avisar Tesoureiro
                        </Button>
                      )}

                      {whatsappGroupUrl && (
                        <a
                          href={whatsappGroupUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Chat do Grupo</span>
                        </a>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Lista Geral de Pagantes */}
          <div className="glass-panel rounded-3xl p-4 border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-white">
                  Lista de Pagamentos ({paidCount}/{payingList.length} confirmados
                  {claimedCount > 0 ? ` • ${claimedCount} aguardando` : ''})
                </h4>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleSharePaymentSummary}
                  leftIcon={<Send className="w-3.5 h-3.5" />}
                >
                  Enviar Resumo no Whats
                </Button>
                {whatsappGroupUrl && (
                  <a
                    href={whatsappGroupUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Grupo</span>
                  </a>
                )}
              </div>
            </div>

            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {payingList.map((item) => (
                <div
                  key={item.id}
                  className="p-2.5 rounded-2xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PlayerAvatar
                      name={item.player.name}
                      photoUrl={item.player.photoUrl}
                      size="sm"
                      isGoalkeeper={item.player.position === 'GOALKEEPER'}
                    />
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-white truncate block">
                        {item.player.name}
                      </span>
                      <span className="text-[10px]">
                        {item.paymentStatus === 'CONFIRMED_PAID' ? (
                          <span className="text-emerald-400 font-bold">✅ Pago</span>
                        ) : item.paymentStatus === 'CLAIMED_PAID' ? (
                          <span className="text-amber-300 font-bold flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            Disse que pagou
                          </span>
                        ) : (
                          <span className="text-slate-400">⏳ Pendente</span>
                        )}
                      </span>
                    </div>
                  </div>

                  {match.canManagePayments && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.paymentStatus !== 'CONFIRMED_PAID' ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onUpdatePaymentStatus(item.playerId, 'CONFIRMED_PAID')}
                          className="px-2.5 py-1 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold"
                        >
                          Confirmar ✅
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onUpdatePaymentStatus(item.playerId, 'PENDING')}
                          className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px]"
                          title="Voltar para pendente"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onToggleExempt(item.playerId, true)}
                        className="px-2 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 text-[10px]"
                        title="Marcar como isento desta cobrança"
                      >
                        Isentar
                      </button>
                    </div>
                  )}
                </div>
              ))}

              {exemptList.length > 0 && (
                <div className="pt-2 border-t border-slate-800 space-y-1.5">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Isentos ({exemptList.length})
                  </span>
                  {exemptList.map((item) => (
                    <div
                      key={item.id}
                      className="p-2 rounded-xl bg-slate-950/70 border border-slate-800/70 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                        <span className="text-slate-300">{item.player.name}</span>
                      </div>
                      {match.canManagePayments && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onToggleExempt(item.playerId, false)}
                          className="text-[10px] text-sky-400 hover:underline font-semibold"
                        >
                          Incluir no rateio
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
