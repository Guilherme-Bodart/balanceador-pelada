import { prisma } from '../config/prisma';
import { AppError, resolveUserAvatar } from '../utils/security';
import {
  PlayerInternal,
  PublicPlayerDTO,
  CreatePlayerDTO,
  UpdatePlayerDTO,
  AddRatingDTO,
  PlayerPosition,
} from '../types';

const playerWithUserInclude = {
  ratings: true,
  user: {
    select: {
      id: true,
      username: true,
      avatarUrl: true,
      avatarVersion: true,
      avatar: { select: { id: true } },
    },
  },
} as const;

export class PlayerService {
  /**
   * Formata os dados públicos do jogador calculando Skill (60%), Físico (40%), Média Composta e Meu Voto.
   */
  public toPublicPlayer(
    player: any,
    totalPlayersCount: number = 1,
    currentUserId?: string
  ): PublicPlayerDTO {
    const ratings = player.ratings || [];
    const skillRatings = ratings.filter((r: any) => r.type === 'SKILL' || !r.type);
    const physicalRatings = ratings.filter((r: any) => r.type === 'PHYSICAL');

    const skillRatingCount = skillRatings.length;
    const physicalRatingCount = physicalRatings.length;
    const ratingCount = Math.max(skillRatingCount, physicalRatingCount);

    const baseSkillRating = Number(player.baseSkillRating ?? 0.0);
    const basePhysicalRating = Number(player.basePhysicalRating ?? player.physicalRating ?? 0.0);

    let skillRating = baseSkillRating;
    if (skillRatingCount > 0) {
      const sum = skillRatings.reduce((acc: number, curr: any) => acc + curr.value, 0);
      skillRating = Math.round((sum / skillRatingCount) * 10) / 10;
    }

    let physicalRating = basePhysicalRating;
    if (physicalRatingCount > 0) {
      const sum = physicalRatings.reduce((acc: number, curr: any) => acc + curr.value, 0);
      physicalRating = Math.round((sum / physicalRatingCount) * 10) / 10;
    }

    // Nota Composta: 60% Peso Técnico (Skill) + 40% Peso Físico (ou 100% se apenas um tiver nota)
    let overallRating = 0.0;
    if (skillRating > 0 && physicalRating > 0) {
      overallRating = Math.round((skillRating * 0.6 + physicalRating * 0.4) * 10) / 10;
    } else if (skillRating > 0) {
      overallRating = skillRating;
    } else if (physicalRating > 0) {
      overallRating = physicalRating;
    }

    let resolvedPhotoUrl: string | null = player.photoUrl ?? null;
    let isCustomPhoto = false;
    if (player.user) {
      const resolved = resolveUserAvatar(player.user);
      resolvedPhotoUrl = resolved.photoUrl;
      isCustomPhoto = resolved.isCustomPhoto;
    }

    const mySkillVote = currentUserId
      ? (skillRatings.find((r: any) => r.raterUserId === currentUserId)?.value ?? null)
      : null;
    const myPhysicalVote = currentUserId
      ? (physicalRatings.find((r: any) => r.raterUserId === currentUserId)?.value ?? null)
      : null;

    return {
      id: player.id,
      peladaId: player.peladaId ?? null,
      userId: player.userId ?? null,
      claimedByUsername: player.user?.username ?? null,
      isCurrentUser: Boolean(currentUserId && player.userId === currentUserId),
      isCustomPhoto,
      name: player.name,
      photoUrl: resolvedPhotoUrl,
      position: player.position as PlayerPosition,
      physicalRating,
      basePhysicalRating,
      baseSkillRating,
      skillRating,
      overallRating,
      skillRatingCount,
      physicalRatingCount,
      ratingCount,
      maxRatingsAllowed: Math.max(totalPlayersCount, 1),
      mySkillVote,
      myPhysicalVote,
      createdAt: player.createdAt,
      updatedAt: player.updatedAt,
    };
  }

  /**
   * Formata dados internos com notas e médias para execução do algoritmo de sorteio.
   */
  public formatInternalPlayer(
    player: any,
    totalPlayersCount: number = 1,
    currentUserId?: string
  ): PlayerInternal {
    const publicData = this.toPublicPlayer(player, totalPlayersCount, currentUserId);
    const ratings = player.ratings || [];

    return {
      ...publicData,
      ratings: ratings.map((r: any) => ({
        id: r.id,
        value: r.value,
        type: (r.type || 'SKILL') as any,
        playerId: r.playerId,
        raterUserId: r.raterUserId ?? null,
        createdAt: r.createdAt,
      })),
    };
  }

  /**
   * Lista todos os jogadores de uma pelada específica.
   */
  public async getAllPlayers(peladaId: string, currentUserId?: string): Promise<PublicPlayerDTO[]> {
    const totalPlayersCount = await prisma.player.count({ where: { peladaId } });
    const players = await prisma.player.findMany({
      where: { peladaId },
      include: playerWithUserInclude,
      orderBy: { name: 'asc' },
    });

    return players.map((p) => this.toPublicPlayer(p, totalPlayersCount, currentUserId));
  }

  /**
   * Lista jogadores ainda não vinculados a nenhuma conta (disponíveis para "pegar").
   */
  public async getUnclaimedPlayers(
    peladaId: string,
    currentUserId?: string
  ): Promise<PublicPlayerDTO[]> {
    const totalPlayersCount = await prisma.player.count({ where: { peladaId } });
    const players = await prisma.player.findMany({
      where: { peladaId, userId: null },
      include: playerWithUserInclude,
      orderBy: { name: 'asc' },
    });

    return players.map((p) => this.toPublicPlayer(p, totalPlayersCount, currentUserId));
  }

  /**
   * Busca um jogador por ID dentro da pelada.
   */
  public async getPlayerById(
    peladaId: string,
    id: string,
    currentUserId?: string
  ): Promise<PublicPlayerDTO | null> {
    const totalPlayersCount = await prisma.player.count({ where: { peladaId } });
    const player = await prisma.player.findFirst({
      where: { id, peladaId },
      include: playerWithUserInclude,
    });

    if (!player) return null;
    return this.toPublicPlayer(player, totalPlayersCount, currentUserId);
  }

  /**
   * Busca jogadores internos da pelada com suas notas para o algoritmo de sorteio.
   */
  public async getInternalPlayersByIds(
    peladaId: string,
    ids: string[],
    currentUserId?: string
  ): Promise<PlayerInternal[]> {
    const idList = Array.isArray(ids) ? ids : [ids];
    const totalPlayersCount = await prisma.player.count({ where: { peladaId } });

    const players = await prisma.player.findMany({
      where: {
        peladaId,
        id: {
          in: idList,
        },
      },
      include: playerWithUserInclude,
    });

    return players.map((p) => this.formatInternalPlayer(p, totalPlayersCount, currentUserId));
  }

  private async ensurePokemonAvailableInPelada(
    peladaId: string,
    photoUrl: string,
    excludePlayerId?: string
  ) {
    const cleanUrl = photoUrl.trim();
    if (!cleanUrl) return;

    const existingWithPhoto = await prisma.player.findFirst({
      where: {
        peladaId,
        ...(excludePlayerId ? { id: { not: excludePlayerId } } : {}),
        OR: [{ photoUrl: cleanUrl, userId: null }, { user: { avatarUrl: cleanUrl } }],
      },
      select: { id: true },
    });

    if (existingWithPhoto) {
      throw new AppError(
        'Este avatar/Pokémon já está em uso por outro atleta nesta pelada. Escolha outro exclusivo!',
        409
      );
    }
  }

  /**
   * Cria um novo jogador avulso na pelada (Admin only).
   */
  public async createPlayer(
    peladaId: string,
    dto: CreatePlayerDTO,
    currentUserId?: string
  ): Promise<PublicPlayerDTO> {
    const {
      name,
      photoUrl,
      position = 'FIELD',
      physicalRating,
      basePhysicalRating,
      baseSkillRating,
    } = dto;

    if (!name || name.trim().length < 2) {
      throw new AppError('O nome do jogador deve ter pelo menos 2 caracteres.', 400);
    }

    if (photoUrl && photoUrl.trim().length > 0) {
      await this.ensurePokemonAvailableInPelada(peladaId, photoUrl);
    }

    const initialPhysical = Number(basePhysicalRating ?? physicalRating ?? 0.0);
    const initialSkill = Number(baseSkillRating ?? 0.0);

    const created = await prisma.player.create({
      data: {
        peladaId,
        name: name.trim(),
        photoUrl: photoUrl && photoUrl.trim().length > 0 ? photoUrl.trim() : null,
        position: position === 'GOALKEEPER' ? 'GOALKEEPER' : 'FIELD',
        physicalRating: Math.min(Math.max(initialPhysical, 0.0), 10.0),
        basePhysicalRating: Math.min(Math.max(initialPhysical, 0.0), 10.0),
        baseSkillRating: Math.min(Math.max(initialSkill, 0.0), 10.0),
      },
      include: playerWithUserInclude,
    });

    const totalPlayersCount = await prisma.player.count({ where: { peladaId } });
    return this.toPublicPlayer(created, totalPlayersCount, currentUserId);
  }

  /**
   * Atualiza os dados de um jogador existente na pelada.
   * Admin pode editar qualquer jogador; membro comum só pode editar seu próprio nome/posição.
   */
  public async updatePlayer(
    peladaId: string,
    id: string,
    actorUserId: string,
    isAdmin: boolean,
    dto: UpdatePlayerDTO
  ): Promise<PublicPlayerDTO> {
    const existing = await prisma.player.findFirst({
      where: { id, peladaId },
    });

    if (!existing) {
      throw new AppError('Jogador não encontrado nesta pelada.', 404);
    }

    if (!isAdmin && existing.userId !== actorUserId) {
      throw new AppError(
        'Você só pode editar o seu próprio perfil ou precisa ser administrador da pelada.',
        403
      );
    }

    const { name, photoUrl, position, physicalRating, basePhysicalRating, baseSkillRating } = dto;

    if (name !== undefined && name.trim().length < 2) {
      throw new AppError('O nome do jogador deve ter pelo menos 2 caracteres.', 400);
    }

    // Somente admin pode alterar photoUrl de jogador avulso (sem conta vinculada)
    let nextPhotoUrl: string | null | undefined = undefined;
    if (isAdmin && !existing.userId && photoUrl !== undefined) {
      const clean = photoUrl.trim();
      if (clean.length > 0 && clean !== existing.photoUrl) {
        await this.ensurePokemonAvailableInPelada(peladaId, clean, id);
      }
      nextPhotoUrl = clean.length > 0 ? clean : null;
    }

    const newPhysical =
      isAdmin && (physicalRating !== undefined || basePhysicalRating !== undefined)
        ? Number(basePhysicalRating ?? physicalRating)
        : undefined;
    const newBasePhysical =
      isAdmin && (basePhysicalRating !== undefined || physicalRating !== undefined)
        ? Number(basePhysicalRating ?? physicalRating)
        : undefined;
    const newBaseSkill =
      isAdmin && baseSkillRating !== undefined ? Number(baseSkillRating) : undefined;

    const updated = await prisma.player.update({
      where: { id },
      data: {
        name: name ? name.trim() : undefined,
        photoUrl: nextPhotoUrl,
        position: position ? (position === 'GOALKEEPER' ? 'GOALKEEPER' : 'FIELD') : undefined,
        physicalRating:
          newPhysical !== undefined ? Math.min(Math.max(newPhysical, 0.0), 10.0) : undefined,
        basePhysicalRating:
          newBasePhysical !== undefined
            ? Math.min(Math.max(newBasePhysical, 0.0), 10.0)
            : undefined,
        baseSkillRating:
          newBaseSkill !== undefined ? Math.min(Math.max(newBaseSkill, 0.0), 10.0) : undefined,
      },
      include: playerWithUserInclude,
    });

    const totalPlayersCount = await prisma.player.count({ where: { peladaId } });
    return this.toPublicPlayer(updated, totalPlayersCount, actorUserId);
  }

  /**
   * Adiciona ou atualiza o voto único do usuário para Skill (1.0 a 10.0) e/ou Físico (1.0 a 10.0).
   * Bloqueia votar em si mesmo.
   */
  public async addRating(
    peladaId: string,
    id: string,
    raterUserId: string,
    dto: AddRatingDTO
  ): Promise<{ message: string; addedSkill: boolean; addedPhysical: boolean }> {
    const skillVal =
      dto.skill !== undefined ? Number(dto.skill) : dto.value !== undefined ? Number(dto.value) : 0;
    const physicalVal = dto.physical !== undefined ? Number(dto.physical) : 0;

    const hasSkillVote = skillVal > 0;
    const hasPhysicalVote = physicalVal > 0;

    if (!hasSkillVote && !hasPhysicalVote) {
      throw new AppError(
        'Selecione uma nota maior que 0 para Skill ou Físico para registrar a avaliação.',
        400
      );
    }

    if (hasSkillVote && (skillVal < 1.0 || skillVal > 10.0)) {
      throw new AppError('A nota de Skill deve ser entre 1.0 e 10.0 (10 a 100) ou 0 para não votar.', 400);
    }

    if (hasPhysicalVote && (physicalVal < 1.0 || physicalVal > 10.0)) {
      throw new AppError('A nota de Físico deve ser entre 1.0 e 10.0 (10 a 100) ou 0 para não votar.', 400);
    }

    const player = await prisma.player.findFirst({
      where: { id, peladaId },
      select: { id: true, userId: true, name: true },
    });

    if (!player) {
      throw new AppError('Jogador não encontrado nesta pelada.', 404);
    }

    if (player.userId === raterUserId) {
      throw new AppError('Você não pode votar na sua própria nota!', 403);
    }

    const ops: any[] = [];
    if (hasSkillVote) {
      ops.push(
        prisma.rating.upsert({
          where: {
            playerId_type_raterUserId: {
              playerId: id,
              type: 'SKILL',
              raterUserId,
            },
          },
          update: {
            value: Number(skillVal),
          },
          create: {
            value: Number(skillVal),
            type: 'SKILL',
            playerId: id,
            raterUserId,
          },
        })
      );
    }

    if (hasPhysicalVote) {
      ops.push(
        prisma.rating.upsert({
          where: {
            playerId_type_raterUserId: {
              playerId: id,
              type: 'PHYSICAL',
              raterUserId,
            },
          },
          update: {
            value: Number(physicalVal),
          },
          create: {
            value: Number(physicalVal),
            type: 'PHYSICAL',
            playerId: id,
            raterUserId,
          },
        })
      );
    }

    await prisma.$transaction(ops);

    let message = 'Avaliação registrada com sucesso!';
    if (hasSkillVote && hasPhysicalVote) {
      message = `Avaliações de Skill (${Math.round(skillVal * 10)}) e Físico (${Math.round(physicalVal * 10)}) salvas com sucesso!`;
    } else if (hasSkillVote) {
      message = `Avaliação de Skill (${Math.round(skillVal * 10)}) salva com sucesso!`;
    } else if (hasPhysicalVote) {
      message = `Avaliação de Físico (${Math.round(physicalVal * 10)}) salva com sucesso!`;
    }

    return {
      message,
      addedSkill: hasSkillVote,
      addedPhysical: hasPhysicalVote,
    };
  }

  /**
   * Executa a Virada de Mês / Reset Mensal APENAS para a pelada informada (Admin only).
   */
  public async performMonthlyReset(
    peladaId: string
  ): Promise<{ message: string; consolidatedCount: number }> {
    const players = await prisma.player.findMany({
      where: { peladaId },
      include: {
        ratings: true,
      },
    });

    let consolidatedCount = 0;

    await prisma.$transaction(async (tx) => {
      for (const player of players) {
        const skillRatings = player.ratings.filter((r) => r.type === 'SKILL' || !r.type);
        const physicalRatings = player.ratings.filter((r) => r.type === 'PHYSICAL');

        let newBaseSkill = player.baseSkillRating;
        let newBasePhysical = player.basePhysicalRating ?? player.physicalRating ?? 0.0;
        let hasChanges = false;

        if (skillRatings.length > 0) {
          const sumSkill = skillRatings.reduce((acc, r) => acc + r.value, 0);
          newBaseSkill = Math.round((sumSkill / skillRatings.length) * 10) / 10;
          hasChanges = true;
        }

        if (physicalRatings.length > 0) {
          const sumPhysical = physicalRatings.reduce((acc, r) => acc + r.value, 0);
          newBasePhysical = Math.round((sumPhysical / physicalRatings.length) * 10) / 10;
          hasChanges = true;
        }

        if (hasChanges) {
          await tx.player.update({
            where: { id: player.id },
            data: {
              baseSkillRating: newBaseSkill,
              basePhysicalRating: newBasePhysical,
              physicalRating: newBasePhysical,
            },
          });
          consolidatedCount++;
        }
      }

      // Limpar votos do ciclo anterior SOMENTE dos jogadores desta pelada
      await tx.rating.deleteMany({
        where: {
          player: {
            peladaId,
          },
        },
      });
    });

    return {
      message: `Virada de mês realizada com sucesso! ${consolidatedCount} médias foram consolidadas como nova base inicial.`,
      consolidatedCount,
    };
  }

  /**
   * Exclui um jogador e suas notas associadas da pelada (Admin only).
   */
  public async deletePlayer(
    peladaId: string,
    id: string
  ): Promise<{ success: boolean; message: string }> {
    const player = await prisma.player.findFirst({
      where: { id, peladaId },
    });

    if (!player) {
      throw new AppError('Jogador não encontrado nesta pelada.', 404);
    }

    await prisma.player.delete({
      where: { id },
    });

    return {
      success: true,
      message: 'Jogador excluído com sucesso!',
    };
  }
}
