import dotenv from 'dotenv';
dotenv.config();

import { prisma } from '../config/prisma';
import { ensureLegacyPeladaMigrated } from '../src/services/bootstrap.service';

async function main() {
  console.log('Iniciando migração idempotente de jogadores e notas legadas...');
  const peladaId = await ensureLegacyPeladaMigrated(true);
  if (!peladaId) {
    console.log('Nenhum jogador órfão encontrado. Nada a migrar.');
    return;
  }

  const totalPlayers = await prisma.player.count({ where: { peladaId } });
  const totalRatings = await prisma.rating.count({ where: { player: { peladaId } } });
  console.log(
    `Migração concluída! Pelada Principal (${peladaId}) possui ${totalPlayers} jogadores e ${totalRatings} notas preservadas.`
  );
}

main()
  .catch((err) => {
    console.error('Erro na migração legada:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
