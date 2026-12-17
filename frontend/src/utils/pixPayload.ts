import { MatchDetail } from '../types';

function formatEmvField(id: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

function sanitizeAscii(text: string, maxLength: number, fallback: string): string {
  const cleaned = (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9 .\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase()
    .slice(0, maxLength);

  return cleaned || fallback;
}

function computeCrc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export interface PixPayloadParams {
  pixKey: string;
  receiverName: string;
  city?: string | null;
  amountCents?: number;
  txid?: string;
}

/**
 * Gera payload oficial BR Code / EMVCo do Pix (Banco Central do Brasil).
 */
export function generatePixPayload({
  pixKey,
  receiverName,
  city,
  amountCents = 0,
  txid = 'PELADAPRO',
}: PixPayloadParams): string {
  const cleanKey = (pixKey || '').trim();
  if (!cleanKey) return '';

  const merchantName = sanitizeAscii(receiverName, 25, 'TESOUREIRO PELADA');
  const merchantCity = sanitizeAscii(city || '', 15, 'BRASIL');
  const cleanTxid =
    (txid || '***').replace(/[^a-zA-Z0-9]/g, '').slice(0, 25) || '***';

  const merchantAccountInfo =
    formatEmvField('00', 'br.gov.bcb.pix') + formatEmvField('01', cleanKey);

  const additionalData = formatEmvField('05', cleanTxid);

  let payload = '';
  payload += formatEmvField('00', '01');
  payload += formatEmvField('26', merchantAccountInfo);
  payload += formatEmvField('52', '0000');
  payload += formatEmvField('53', '986');

  if (amountCents > 0) {
    payload += formatEmvField('54', (amountCents / 100).toFixed(2));
  }

  payload += formatEmvField('58', 'BR');
  payload += formatEmvField('59', merchantName);
  payload += formatEmvField('60', merchantCity);
  payload += formatEmvField('62', additionalData);
  payload += '6304';

  const crc = computeCrc16Ccitt(payload);
  return `${payload}${crc}`;
}

export function formatBrlFromCents(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

/**
 * Monta mensagem de pagamento feito para WhatsApp SEM exibir valor monetário.
 */
export function buildPaymentDoneWhatsAppText(
  playerName: string,
  peladaName: string,
  matchTitle: string
): string {
  return `✅ Pagamento feito! — ${playerName} (${peladaName} • ${matchTitle})`;
}

/**
 * Monta resumo de status dos pagamentos da partida para o grupo do WhatsApp (sem valores).
 */
export function buildPaymentSummaryWhatsAppText(
  match: MatchDetail,
  peladaName: string
): string {
  const paying = match.confirmed.filter((a) => !a.isExempt);
  const paid = paying.filter((a) => a.paymentStatus === 'CONFIRMED_PAID');
  const claimed = paying.filter((a) => a.paymentStatus === 'CLAIMED_PAID');
  const pending = paying.filter((a) => a.paymentStatus === 'PENDING');

  let text = `⚽ *PAGAMENTO - ${peladaName.toUpperCase()}*\n`;
  text += `📅 ${match.title}\n\n`;

  if (paid.length > 0) {
    text += `✅ *Pagos (${paid.length}):*\n`;
    paid.forEach((a) => {
      text += `• ${a.player.name}\n`;
    });
    text += '\n';
  }

  if (claimed.length > 0) {
    text += `🟡 *Aguardando confirmação (${claimed.length}):*\n`;
    claimed.forEach((a) => {
      text += `• ${a.player.name}\n`;
    });
    text += '\n';
  }

  if (pending.length > 0) {
    text += `⏳ *Faltam pagar (${pending.length}):*\n`;
    pending.forEach((a) => {
      text += `• ${a.player.name}\n`;
    });
  }

  if (paid.length === paying.length && paying.length > 0) {
    text += `\n🎉 Todos os pagantes estão quitados!`;
  }

  return text.trim();
}

export function buildWhatsAppShareUrl(text: string, rawPhone?: string | null): string {
  const encoded = encodeURIComponent(text);
  const digits = (rawPhone || '').replace(/\D/g, '');
  if (digits.length >= 10) {
    const withCountry = digits.startsWith('55') ? digits : `55${digits}`;
    return `https://wa.me/${withCountry}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}
