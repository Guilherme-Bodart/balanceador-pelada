export interface CompressedImageResult {
  dataUrl: string;
  base64: string;
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
}

const MAX_INPUT_BYTES = 5 * 1024 * 1024; // 5 MB antes da compressão
const MAX_DIMENSION = 400; // 400x400px suficiente para avatar/escudo
const TARGET_MAX_OUTPUT_BYTES = 200 * 1024; // ~200 KB alvo (limite servidor: 300 KB)

function loadImage(objectUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
    img.src = objectUrl;
  });
}

function estimateBase64Bytes(dataUrl: string): number {
  const base64Part = dataUrl.split(',')[1] || '';
  const padding = (base64Part.match(/=+$/) || [''])[0].length;
  return Math.floor((base64Part.length * 3) / 4) - padding;
}

/**
 * Redimensiona (crop quadrado centralizado até 400x400) e comprime a imagem no navegador
 * para WebP/JPEG leve (~30-80 KB), evitando estourar banco ou payload.
 */
export async function compressProfileImage(file: File): Promise<CompressedImageResult> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Selecione uma imagem JPG, PNG ou WebP.');
  }

  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('A imagem original deve ter no máximo 5 MB.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const minSide = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const sx = Math.floor(((img.naturalWidth || img.width) - minSide) / 2);
    const sy = Math.floor(((img.naturalHeight || img.height) - minSide) / 2);
    const targetSize = Math.min(minSide, MAX_DIMENSION);

    const canvas = document.createElement('canvas');
    canvas.width = targetSize;
    canvas.height = targetSize;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Seu navegador não suporta processamento de imagem.');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, targetSize, targetSize);

    let mimeType = 'image/webp';
    let dataUrl = canvas.toDataURL(mimeType, 0.82);

    // Fallback para JPEG caso o browser não suporte encoding WebP
    if (!dataUrl.startsWith('data:image/webp')) {
      mimeType = 'image/jpeg';
      dataUrl = canvas.toDataURL(mimeType, 0.82);
    }

    // Reduz qualidade progressivamente caso ainda passe do alvo de 200 KB
    let quality = 0.72;
    let sizeBytes = estimateBase64Bytes(dataUrl);
    while (sizeBytes > TARGET_MAX_OUTPUT_BYTES && quality >= 0.4) {
      dataUrl = canvas.toDataURL(mimeType, quality);
      sizeBytes = estimateBase64Bytes(dataUrl);
      quality -= 0.12;
    }

    const base64 = dataUrl.split(',')[1] || '';

    return {
      dataUrl,
      base64,
      mimeType,
      sizeBytes,
      width: targetSize,
      height: targetSize,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
