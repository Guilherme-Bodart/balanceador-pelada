import { prisma } from '../config/prisma';
import {
  AppError,
  hashSecret,
  normalizeSecurityAnswer,
  normalizeUsername,
  resolveUserAvatar,
} from '../utils/security';

const ALLOWED_IMAGE_MIMES = new Set(['image/webp', 'image/jpeg', 'image/png']);
const MAX_COMPRESSED_AVATAR_BYTES = 300 * 1024; // 300 KB após compressão no frontend

export interface UpdateProfileInput {
  displayName?: string;
  securityQuestion?: string;
  securityAnswer?: string;
  pixKey?: string | null;
  pixReceiverName?: string | null;
  pixCity?: string | null;
  whatsappNumber?: string | null;
  avatarMode?: 'KEEP' | 'UPLOAD' | 'POKEMON' | 'NONE';
  imageBase64?: string;
  mimeType?: string;
  avatarUrl?: string | null;
}

function parseImagePayload(rawBase64: string, explicitMime?: string): { buffer: Buffer; mimeType: string } {
  let base64Body = (rawBase64 || '').trim();
  let mime = explicitMime?.trim().toLowerCase() || '';

  const dataUrlMatch = /^data:([^;]+);base64,(.+)$/i.exec(base64Body);
  if (dataUrlMatch) {
    mime = dataUrlMatch[1].toLowerCase();
    base64Body = dataUrlMatch[2];
  }

  if (!ALLOWED_IMAGE_MIMES.has(mime)) {
    throw new AppError('Formato de imagem não suportado. Use WebP, JPEG ou PNG.', 400);
  }

  const buffer = Buffer.from(base64Body, 'base64');
  if (buffer.length === 0) {
    throw new AppError('Arquivo de imagem inválido ou vazio.', 400);
  }

  if (buffer.length > MAX_COMPRESSED_AVATAR_BYTES) {
    throw new AppError(
      `A imagem comprimida excedeu o limite máximo de 300 KB (${Math.round(buffer.length / 1024)} KB).`,
      400
    );
  }

  // Validação básica de magic bytes
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  const isWebp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if (
    (mime === 'image/jpeg' && !isJpeg) ||
    (mime === 'image/png' && !isPng) ||
    (mime === 'image/webp' && !isWebp)
  ) {
    throw new AppError('Conteúdo da imagem não corresponde ao formato informado.', 400);
  }

  return { buffer, mimeType: mime };
}

export class UserService {
  public async getAvatarBinary(userId: string) {
    return prisma.userAvatar.findUnique({
      where: { userId },
      select: {
        data: true,
        mimeType: true,
        sizeBytes: true,
      },
    });
  }

  public async updateMyProfile(userId: string, input: UpdateProfileInput) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        avatar: { select: { id: true } },
        players: {
          select: { id: true, peladaId: true },
        },
      },
    });

    if (!user) {
      throw new AppError('Usuário não encontrado.', 404);
    }

    const updateData: {
      displayName?: string;
      securityQuestion?: string;
      securityAnswerHash?: string;
      pixKey?: string | null;
      pixReceiverName?: string | null;
      pixCity?: string | null;
      whatsappNumber?: string | null;
      avatarUrl?: string | null;
      avatarVersion?: { increment: number };
    } = {};

    if (input.displayName !== undefined) {
      const cleanName = input.displayName.trim();
      if (cleanName.length < 2 || cleanName.length > 40) {
        throw new AppError('O nome de exibição deve ter entre 2 e 40 caracteres.', 400);
      }
      updateData.displayName = cleanName;
    }

    if (input.pixKey !== undefined) {
      updateData.pixKey = input.pixKey ? input.pixKey.trim().slice(0, 120) : null;
    }
    if (input.pixReceiverName !== undefined) {
      updateData.pixReceiverName = input.pixReceiverName
        ? input.pixReceiverName.trim().slice(0, 60)
        : null;
    }
    if (input.pixCity !== undefined) {
      updateData.pixCity = input.pixCity ? input.pixCity.trim().slice(0, 40) : null;
    }
    if (input.whatsappNumber !== undefined) {
      const digits = (input.whatsappNumber || '').replace(/\D/g, '').slice(0, 20);
      updateData.whatsappNumber = digits || null;
    }

    if (input.securityQuestion !== undefined || input.securityAnswer !== undefined) {
      const q = (input.securityQuestion ?? user.securityQuestion).trim();
      if (q.length < 5) {
        throw new AppError('A pergunta secreta deve ter pelo menos 5 caracteres.', 400);
      }
      updateData.securityQuestion = q;

      if (input.securityAnswer && input.securityAnswer.trim().length > 0) {
        const normalizedAns = normalizeSecurityAnswer(input.securityAnswer);
        if (normalizedAns.length < 2) {
          throw new AppError('A resposta secreta deve ter pelo menos 2 caracteres.', 400);
        }
        updateData.securityAnswerHash = await hashSecret(normalizedAns);
      }
    }

    const avatarMode = input.avatarMode || 'KEEP';

    let parsedImage: { buffer: Buffer; mimeType: string } | null = null;
    if (avatarMode === 'UPLOAD') {
      if (!input.imageBase64) {
        throw new AppError('Nenhuma imagem enviada.', 400);
      }
      parsedImage = parseImagePayload(input.imageBase64, input.mimeType);
    }

    let cleanPokemonUrl: string | null = null;
    if (avatarMode === 'POKEMON') {
      cleanPokemonUrl = (input.avatarUrl || '').trim();
      if (!cleanPokemonUrl || !/^https?:\/\//i.test(cleanPokemonUrl)) {
        throw new AppError('URL de Pokémon inválida.', 400);
      }

      // Garante exclusividade do Pokémon dentro das peladas onde o usuário já possui perfil
      const userPeladaIds = user.players
        .map((p) => p.peladaId)
        .filter((pid): pid is string => Boolean(pid));

      if (userPeladaIds.length > 0) {
        const conflictingPlayer = await prisma.player.findFirst({
          where: {
            peladaId: { in: userPeladaIds },
            userId: { not: userId },
            OR: [
              { photoUrl: cleanPokemonUrl, userId: null },
              { user: { avatarUrl: cleanPokemonUrl } },
            ],
          },
          select: { name: true },
        });

        if (conflictingPlayer) {
          throw new AppError(
            `Este Pokémon já está em uso por outro atleta na sua pelada (${conflictingPlayer.name}). Escolha outro exclusivo!`,
            409
          );
        }
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (avatarMode === 'UPLOAD' && parsedImage) {
        await tx.userAvatar.upsert({
          where: { userId },
          update: {
            data: parsedImage.buffer,
            mimeType: parsedImage.mimeType,
            sizeBytes: parsedImage.buffer.length,
          },
          create: {
            userId,
            data: parsedImage.buffer,
            mimeType: parsedImage.mimeType,
            sizeBytes: parsedImage.buffer.length,
          },
        });
        updateData.avatarUrl = null;
        updateData.avatarVersion = { increment: 1 };
      } else if (avatarMode === 'POKEMON' && cleanPokemonUrl) {
        await tx.userAvatar.deleteMany({ where: { userId } });
        updateData.avatarUrl = cleanPokemonUrl;
        updateData.avatarVersion = { increment: 1 };
      } else if (avatarMode === 'NONE') {
        await tx.userAvatar.deleteMany({ where: { userId } });
        updateData.avatarUrl = null;
        updateData.avatarVersion = { increment: 1 };
      }

      return tx.user.update({
        where: { id: userId },
        data: updateData,
        include: {
          avatar: { select: { id: true } },
        },
      });
    });

    const { photoUrl, isCustomPhoto } = resolveUserAvatar(updated);
    return {
      id: updated.id,
      username: updated.username,
      displayName: updated.displayName,
      photoUrl,
      isCustomPhoto,
      avatarUrl: updated.avatarUrl,
      securityQuestion: updated.securityQuestion,
      isSuperAdmin: updated.isSuperAdmin,
      pixKey: updated.pixKey ?? null,
      pixReceiverName: updated.pixReceiverName ?? null,
      pixCity: updated.pixCity ?? null,
      whatsappNumber: updated.whatsappNumber ?? null,
      createdAt: updated.createdAt,
    };
  }

  public async searchUsers(rawQuery: string, excludeUserId: string) {
    const clean = normalizeUsername(rawQuery);
    if (!clean || clean.length < 2) {
      return [];
    }

    const users = await prisma.user.findMany({
      where: {
        id: { not: excludeUserId },
        OR: [
          { username: { contains: clean, mode: 'insensitive' } },
          { displayName: { contains: rawQuery.trim(), mode: 'insensitive' } },
        ],
      },
      include: {
        avatar: { select: { id: true } },
      },
      take: 8,
      orderBy: { username: 'asc' },
    });

    return users.map((u) => {
      const { photoUrl, isCustomPhoto } = resolveUserAvatar(u);
      return {
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        photoUrl,
        isCustomPhoto,
      };
    });
  }
}
