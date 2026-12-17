import crypto from 'crypto';
import { prisma } from '../config/prisma';

const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Gera um código de convite legível de 8 caracteres (sem 0/O/1/I para evitar confusão).
 */
export function generateInviteCode(length = 8): string {
  const bytes = crypto.randomBytes(length);
  let code = '';
  for (let i = 0; i < length; i++) {
    code += INVITE_ALPHABET[bytes[i] % INVITE_ALPHABET.length];
  }
  return code;
}

let legacyMigrationPromise: Promise<string | null> | null = null;

/**
 * Garante de forma idempotente que todos os jogadores legados (peladaId = null)
 * sejam vinculados à "Pelada Principal" sem perder nenhuma nota ou histórico.
 */
export async function ensureLegacyPeladaMigrated(force = false): Promise<string | null> {
  if (legacyMigrationPromise && !force) {
    return legacyMigrationPromise;
  }

  legacyMigrationPromise = (async () => {
    const legacyPelada = await prisma.$transaction(async (tx) => {
      const orphanCount = await tx.player.count({
        where: { peladaId: null },
      });

      let mainPelada = await tx.pelada.findFirst({
        where: { isLegacyDefault: true },
      });

      if (orphanCount > 0 && !mainPelada) {
        mainPelada = await tx.pelada.create({
          data: {
            name: 'Pelada Principal',
            description: 'Pelada principal com o elenco e as notas históricas migradas.',
            inviteCode: generateInviteCode(),
            requireApproval: false,
            isLegacyDefault: true,
          },
        });
      }

      if (mainPelada && orphanCount > 0) {
        await tx.player.updateMany({
          where: { peladaId: null },
          data: { peladaId: mainPelada.id },
        });
      }

      return mainPelada;
    });

    return legacyPelada?.id ?? null;
  })().catch((err) => {
    legacyMigrationPromise = null;
    throw err;
  });

  return legacyMigrationPromise;
}
