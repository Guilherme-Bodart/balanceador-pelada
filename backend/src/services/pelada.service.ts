import { prisma } from '../config/prisma';
import { ensureLegacyPeladaMigrated, generateInviteCode } from './bootstrap.service';
import { AppError, normalizeUsername, resolveUserAvatar } from '../utils/security';
import { PlayerPosition, PeladaRole } from '../types';

function extractInviteCode(rawInput: string): string {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) return '';

  // Se o usuário colou a URL completa (ex: https://site.com/?invite=ABCD1234)
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const parsed = new URL(trimmed);
      const fromQuery = parsed.searchParams.get('invite');
      if (fromQuery) return fromQuery.trim().toUpperCase();
    }
  } catch {
    // Segue para parsing manual
  }

  const queryMatch = /[?&]invite=([A-Za-z0-9]+)/i.exec(trimmed);
  if (queryMatch) {
    return queryMatch[1].toUpperCase();
  }

  return trimmed.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

export class PeladaService {
  /**
   * Valida se o usuário é membro ATIVO da pelada (e opcionalmente ADMIN).
   */
  public async requireMembership(
    peladaId: string,
    userId: string,
    options: { requireAdmin?: boolean } = {}
  ) {
    if (!peladaId) {
      throw new AppError('Pelada não informada.', 400);
    }

    const membership = await prisma.peladaMember.findUnique({
      where: {
        peladaId_userId: {
          peladaId,
          userId,
        },
      },
      include: {
        pelada: true,
      },
    });

    if (!membership || membership.status !== 'ACTIVE') {
      throw new AppError('Você não tem acesso ativo a esta pelada.', 403);
    }

    if (options.requireAdmin && membership.role !== 'ADMIN') {
      throw new AppError('Apenas administradores da pelada podem realizar esta ação.', 403);
    }

    return membership;
  }

  /**
   * Gera um código de convite que não colide com nenhuma pelada existente.
   */
  private async createUniqueInviteCode(): Promise<string> {
    for (let attempt = 0; attempt < 8; attempt++) {
      const code = generateInviteCode(8);
      const exists = await prisma.pelada.findUnique({
        where: { inviteCode: code },
        select: { id: true },
      });
      if (!exists) return code;
    }
    return generateInviteCode(10);
  }

  /**
   * Lista todas as peladas do usuário (ativas e pendentes) + convites recebidos.
   */
  public async listMyPeladas(userId: string) {
    await ensureLegacyPeladaMigrated();

    const [memberships, pendingInvites] = await Promise.all([
      prisma.peladaMember.findMany({
        where: { userId },
        include: {
          pelada: {
            include: {
              players: {
                select: {
                  id: true,
                  userId: true,
                },
              },
              members: {
                select: {
                  id: true,
                  status: true,
                },
              },
            },
          },
        },
        orderBy: [{ pelada: { isLegacyDefault: 'desc' } }, { joinedAt: 'asc' }],
      }),
      prisma.peladaInvite.findMany({
        where: {
          invitedUserId: userId,
          status: 'PENDING',
        },
        include: {
          pelada: {
            select: {
              id: true,
              name: true,
              description: true,
            },
          },
          invitedByUser: {
            select: {
              id: true,
              username: true,
              displayName: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const peladas = memberships.map((m) => {
      const myPlayer = m.pelada.players.find((p) => p.userId === userId) || null;
      const unclaimedPlayersCount = m.pelada.players.filter((p) => p.userId === null).length;
      const activeMembersCount = m.pelada.members.filter((mb) => mb.status === 'ACTIVE').length;
      const pendingApprovalsCount =
        m.role === 'ADMIN'
          ? m.pelada.members.filter((mb) => mb.status === 'PENDING').length
          : 0;

      return {
        id: m.pelada.id,
        name: m.pelada.name,
        description: m.pelada.description,
        isLegacyDefault: m.pelada.isLegacyDefault,
        requireApproval: m.pelada.requireApproval,
        whatsappGroupUrl: m.pelada.whatsappGroupUrl ?? null,
        inviteCode: m.role === 'ADMIN' ? m.pelada.inviteCode : null,
        myRole: m.role as PeladaRole,
        myStatus: m.status,
        myPlayerId: myPlayer?.id ?? null,
        totalPlayersCount: m.pelada.players.length,
        unclaimedPlayersCount,
        activeMembersCount,
        pendingApprovalsCount,
        joinedAt: m.joinedAt,
      };
    });

    return {
      peladas,
      pendingInvites: pendingInvites.map((inv) => ({
        id: inv.id,
        peladaId: inv.pelada.id,
        peladaName: inv.pelada.name,
        peladaDescription: inv.pelada.description,
        invitedByUsername: inv.invitedByUser.username,
        invitedByDisplayName: inv.invitedByUser.displayName,
        createdAt: inv.createdAt,
      })),
    };
  }

  /**
   * Cria uma nova pelada e torna o criador ADMIN ativo dela.
   */
  public async createPelada(
    userId: string,
    displayName: string,
    input: {
      name: string;
      description?: string;
      requireApproval?: boolean;
      whatsappGroupUrl?: string;
      createOwnPlayer?: boolean;
      position?: PlayerPosition;
    }
  ) {
    const cleanName = (input.name || '').trim();
    if (cleanName.length < 2 || cleanName.length > 50) {
      throw new AppError('O nome da pelada deve ter entre 2 e 50 caracteres.', 400);
    }

    const inviteCode = await this.createUniqueInviteCode();
    const shouldCreatePlayer = input.createOwnPlayer !== false;
    const position: PlayerPosition = input.position === 'GOALKEEPER' ? 'GOALKEEPER' : 'FIELD';

    const pelada = await prisma.$transaction(async (tx) => {
      const created = await tx.pelada.create({
        data: {
          name: cleanName,
          description: input.description?.trim() || null,
          inviteCode,
          requireApproval: Boolean(input.requireApproval),
          whatsappGroupUrl: input.whatsappGroupUrl?.trim() || null,
          isLegacyDefault: false,
        },
      });

      await tx.peladaMember.create({
        data: {
          peladaId: created.id,
          userId,
          role: 'ADMIN',
          status: 'ACTIVE',
        },
      });

      if (shouldCreatePlayer) {
        await tx.player.create({
          data: {
            peladaId: created.id,
            userId,
            name: displayName,
            position,
          },
        });
      }

      return created;
    });

    return pelada;
  }

  /**
   * Retorna detalhes completos de gerenciamento da pelada (membros, pendentes, convites).
   */
  public async getPeladaDetails(peladaId: string, userId: string) {
    const membership = await this.requireMembership(peladaId, userId);
    const isAdmin = membership.role === 'ADMIN';

    const pelada = await prisma.pelada.findUnique({
      where: { id: peladaId },
      include: {
        members: {
          include: {
            user: {
              include: {
                avatar: { select: { id: true } },
              },
            },
          },
          orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
        },
        players: {
          select: {
            id: true,
            name: true,
            userId: true,
            position: true,
          },
        },
        invites: isAdmin
          ? {
              where: { status: 'PENDING' },
              include: {
                invitedUser: {
                  select: {
                    id: true,
                    username: true,
                    displayName: true,
                  },
                },
              },
              orderBy: { createdAt: 'desc' },
            }
          : false,
      },
    });

    if (!pelada) {
      throw new AppError('Pelada não encontrada.', 404);
    }

    const activeMembers = pelada.members
      .filter((m) => m.status === 'ACTIVE')
      .map((m) => {
        const { photoUrl, isCustomPhoto } = resolveUserAvatar(m.user);
        const linkedPlayer = pelada.players.find((p) => p.userId === m.userId) || null;
        return {
          userId: m.userId,
          username: m.user.username,
          displayName: m.user.displayName,
          photoUrl,
          isCustomPhoto,
          role: m.role as PeladaRole,
          joinedAt: m.joinedAt,
          playerId: linkedPlayer?.id ?? null,
          playerName: linkedPlayer?.name ?? null,
        };
      });

    const pendingMembers = isAdmin
      ? pelada.members
          .filter((m) => m.status === 'PENDING')
          .map((m) => {
            const { photoUrl, isCustomPhoto } = resolveUserAvatar(m.user);
            return {
              userId: m.userId,
              username: m.user.username,
              displayName: m.user.displayName,
              photoUrl,
              isCustomPhoto,
              joinedAt: m.joinedAt,
            };
          })
      : [];

    const sentInvites =
      isAdmin && Array.isArray(pelada.invites)
        ? pelada.invites.map((inv: any) => ({
            id: inv.id,
            username: inv.invitedUser.username,
            displayName: inv.invitedUser.displayName,
            createdAt: inv.createdAt,
          }))
        : [];

    return {
      id: pelada.id,
      name: pelada.name,
      description: pelada.description,
      requireApproval: pelada.requireApproval,
      whatsappGroupUrl: pelada.whatsappGroupUrl ?? null,
      isLegacyDefault: pelada.isLegacyDefault,
      inviteCode: isAdmin ? pelada.inviteCode : null,
      myRole: membership.role as PeladaRole,
      members: activeMembers,
      pendingMembers,
      sentInvites,
    };
  }

  public async updatePelada(
    peladaId: string,
    userId: string,
    input: {
      name?: string;
      description?: string | null;
      requireApproval?: boolean;
      whatsappGroupUrl?: string | null;
    }
  ) {
    await this.requireMembership(peladaId, userId, { requireAdmin: true });

    const data: {
      name?: string;
      description?: string | null;
      requireApproval?: boolean;
      whatsappGroupUrl?: string | null;
    } = {};
    if (input.name !== undefined) {
      const clean = input.name.trim();
      if (clean.length < 2 || clean.length > 50) {
        throw new AppError('O nome da pelada deve ter entre 2 e 50 caracteres.', 400);
      }
      data.name = clean;
    }
    if (input.description !== undefined) {
      data.description = input.description ? input.description.trim() : null;
    }
    if (input.requireApproval !== undefined) {
      data.requireApproval = Boolean(input.requireApproval);
    }
    if (input.whatsappGroupUrl !== undefined) {
      const cleanUrl = (input.whatsappGroupUrl || '').trim();
      if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) {
        throw new AppError('O link do grupo do WhatsApp deve começar com https://', 400);
      }
      data.whatsappGroupUrl = cleanUrl || null;
    }

    return prisma.pelada.update({
      where: { id: peladaId },
      data,
    });
  }

  public async regenerateInviteCode(peladaId: string, userId: string) {
    await this.requireMembership(peladaId, userId, { requireAdmin: true });
    const inviteCode = await this.createUniqueInviteCode();
    const updated = await prisma.pelada.update({
      where: { id: peladaId },
      data: { inviteCode },
      select: { id: true, inviteCode: true },
    });
    return updated;
  }

  /**
   * Entra em uma pelada via código ou link de convite.
   */
  public async joinByInviteCode(userId: string, rawCodeOrUrl: string) {
    await ensureLegacyPeladaMigrated();

    const code = extractInviteCode(rawCodeOrUrl);
    if (!code || code.length < 4) {
      throw new AppError('Informe um código ou link de convite válido.', 400);
    }

    const pelada = await prisma.pelada.findUnique({
      where: { inviteCode: code },
    });

    if (!pelada) {
      throw new AppError('Código de convite inválido ou expirado.', 404);
    }

    const existingMember = await prisma.peladaMember.findUnique({
      where: {
        peladaId_userId: {
          peladaId: pelada.id,
          userId,
        },
      },
    });

    if (existingMember) {
      if (existingMember.status === 'ACTIVE') {
        return {
          peladaId: pelada.id,
          peladaName: pelada.name,
          status: 'ACTIVE' as const,
          alreadyMember: true,
          message: `Você já participa da pelada "${pelada.name}".`,
        };
      }
      return {
        peladaId: pelada.id,
        peladaName: pelada.name,
        status: 'PENDING' as const,
        alreadyMember: false,
        message: `Sua solicitação para entrar em "${pelada.name}" já está aguardando aprovação de um administrador.`,
      };
    }

    // Se havia convite direto pendente enviado por um admin, entra direto como ACTIVE
    const directInvite = await prisma.peladaInvite.findUnique({
      where: {
        peladaId_invitedUserId: {
          peladaId: pelada.id,
          invitedUserId: userId,
        },
      },
    });

    const nextStatus =
      directInvite?.status === 'PENDING' || !pelada.requireApproval ? 'ACTIVE' : 'PENDING';

    await prisma.$transaction(async (tx) => {
      await tx.peladaMember.create({
        data: {
          peladaId: pelada.id,
          userId,
          role: 'MEMBER',
          status: nextStatus,
        },
      });

      if (directInvite) {
        await tx.peladaInvite.update({
          where: { id: directInvite.id },
          data: { status: 'ACCEPTED' },
        });
      }
    });

    return {
      peladaId: pelada.id,
      peladaName: pelada.name,
      status: nextStatus,
      alreadyMember: false,
      message:
        nextStatus === 'ACTIVE'
          ? `Você entrou na pelada "${pelada.name}"!`
          : `Solicitação enviada para "${pelada.name}". Aguarde a aprovação de um administrador.`,
    };
  }

  /**
   * Convida um usuário diretamente pelo @username (Admin).
   */
  public async inviteByUsername(peladaId: string, adminUserId: string, rawUsername: string) {
    const membership = await this.requireMembership(peladaId, adminUserId, { requireAdmin: true });
    const username = normalizeUsername(rawUsername);

    if (!username) {
      throw new AppError('Informe o @usuario que deseja convidar.', 400);
    }

    const targetUser = await prisma.user.findUnique({
      where: { username },
      select: { id: true, username: true, displayName: true },
    });

    if (!targetUser) {
      throw new AppError(`Usuário @${username} não encontrado.`, 404);
    }

    const existingMember = await prisma.peladaMember.findUnique({
      where: {
        peladaId_userId: {
          peladaId,
          userId: targetUser.id,
        },
      },
    });

    if (existingMember) {
      if (existingMember.status === 'ACTIVE') {
        throw new AppError(`@${targetUser.username} já faz parte desta pelada.`, 409);
      }

      // Se estava pendente aguardando aprovação, o próprio convite do admin já ativa
      await prisma.peladaMember.update({
        where: { id: existingMember.id },
        data: { status: 'ACTIVE' },
      });

      return {
        autoActivated: true,
        message: `@${targetUser.username} estava aguardando aprovação e já foi ativado na pelada!`,
      };
    }

    await prisma.peladaInvite.upsert({
      where: {
        peladaId_invitedUserId: {
          peladaId,
          invitedUserId: targetUser.id,
        },
      },
      update: {
        invitedByUserId: adminUserId,
        status: 'PENDING',
      },
      create: {
        peladaId,
        invitedUserId: targetUser.id,
        invitedByUserId: adminUserId,
        status: 'PENDING',
      },
    });

    return {
      autoActivated: false,
      message: `Convite enviado para @${targetUser.username} (${membership.pelada.name})!`,
    };
  }

  /**
   * Aceita ou recusa um convite recebido diretamente.
   */
  public async respondToInvite(userId: string, inviteId: string, accept: boolean) {
    const invite = await prisma.peladaInvite.findUnique({
      where: { id: inviteId },
      include: { pelada: true },
    });

    if (!invite || invite.invitedUserId !== userId) {
      throw new AppError('Convite não encontrado.', 404);
    }

    if (invite.status !== 'PENDING') {
      throw new AppError('Este convite já foi respondido.', 400);
    }

    await prisma.$transaction(async (tx) => {
      await tx.peladaInvite.update({
        where: { id: invite.id },
        data: { status: accept ? 'ACCEPTED' : 'DECLINED' },
      });

      if (accept) {
        await tx.peladaMember.upsert({
          where: {
            peladaId_userId: {
              peladaId: invite.peladaId,
              userId,
            },
          },
          update: {
            status: 'ACTIVE',
          },
          create: {
            peladaId: invite.peladaId,
            userId,
            role: 'MEMBER',
            status: 'ACTIVE',
          },
        });
      }
    });

    return {
      peladaId: invite.peladaId,
      accepted: accept,
      message: accept
        ? `Você entrou na pelada "${invite.pelada.name}"!`
        : `Convite para "${invite.pelada.name}" recusado.`,
    };
  }

  /**
   * Aprova ou recusa um pedido pendente de entrada na pelada (Admin).
   */
  public async approveMember(
    peladaId: string,
    adminUserId: string,
    targetUserId: string,
    approve: boolean
  ) {
    await this.requireMembership(peladaId, adminUserId, { requireAdmin: true });

    const target = await prisma.peladaMember.findUnique({
      where: {
        peladaId_userId: {
          peladaId,
          userId: targetUserId,
        },
      },
    });

    if (!target) {
      throw new AppError('Solicitação não encontrada.', 404);
    }

    if (target.status !== 'PENDING') {
      throw new AppError('Este usuário já está ativo na pelada.', 400);
    }

    if (approve) {
      await prisma.peladaMember.update({
        where: { id: target.id },
        data: { status: 'ACTIVE' },
      });
      return { message: 'Membro aprovado com sucesso!' };
    }

    await prisma.peladaMember.delete({
      where: { id: target.id },
    });
    return { message: 'Solicitação recusada.' };
  }

  /**
   * Promove a Admin ou rebaixa para Membro (Admin).
   */
  public async updateMemberRole(
    peladaId: string,
    adminUserId: string,
    targetUserId: string,
    role: PeladaRole
  ) {
    await this.requireMembership(peladaId, adminUserId, { requireAdmin: true });

    if (role !== 'ADMIN' && role !== 'MEMBER') {
      throw new AppError('Papel inválido.', 400);
    }

    const target = await prisma.peladaMember.findUnique({
      where: {
        peladaId_userId: {
          peladaId,
          userId: targetUserId,
        },
      },
    });

    if (!target || target.status !== 'ACTIVE') {
      throw new AppError('Membro ativo não encontrado nesta pelada.', 404);
    }

    if (target.role === 'ADMIN' && role === 'MEMBER') {
      const adminCount = await prisma.peladaMember.count({
        where: { peladaId, status: 'ACTIVE', role: 'ADMIN' },
      });
      if (adminCount <= 1) {
        throw new AppError(
          'A pelada precisa ter pelo menos 1 administrador. Promova outro membro antes.',
          400
        );
      }
    }

    await prisma.peladaMember.update({
      where: { id: target.id },
      data: { role },
    });

    return {
      message:
        role === 'ADMIN'
          ? 'Membro promovido a administrador da pelada!'
          : 'Permissão alterada para membro.',
    };
  }

  /**
   * Remove membro ou permite que o próprio membro saia da pelada.
   * O perfil de Player associado volta a ficar livre (userId: null) preservando notas.
   */
  public async removeMember(peladaId: string, actorUserId: string, targetUserId: string) {
    const actorMembership = await this.requireMembership(peladaId, actorUserId);
    const isSelf = actorUserId === targetUserId;

    if (!isSelf && actorMembership.role !== 'ADMIN') {
      throw new AppError('Apenas administradores podem remover outros membros.', 403);
    }

    const target = await prisma.peladaMember.findUnique({
      where: {
        peladaId_userId: {
          peladaId,
          userId: targetUserId,
        },
      },
    });

    if (!target) {
      throw new AppError('Membro não encontrado nesta pelada.', 404);
    }

    if (target.role === 'ADMIN' && target.status === 'ACTIVE') {
      const otherAdminsCount = await prisma.peladaMember.count({
        where: {
          peladaId,
          status: 'ACTIVE',
          role: 'ADMIN',
          userId: { not: targetUserId },
        },
      });
      const otherActiveMembersCount = await prisma.peladaMember.count({
        where: {
          peladaId,
          status: 'ACTIVE',
          userId: { not: targetUserId },
        },
      });

      if (otherAdminsCount === 0 && otherActiveMembersCount > 0) {
        throw new AppError(
          'Promova outro membro a administrador antes de remover o único administrador da pelada.',
          400
        );
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.player.updateMany({
        where: { peladaId, userId: targetUserId },
        data: { userId: null },
      });

      await tx.peladaMember.delete({
        where: { id: target.id },
      });
    });

    return {
      message: isSelf ? 'Você saiu da pelada.' : 'Membro removido da pelada.',
    };
  }

  /**
   * Reivindica ("pega") um perfil legado livre (userId = null) de forma atômica.
   */
  public async claimPlayer(peladaId: string, userId: string, playerId: string) {
    await this.requireMembership(peladaId, userId);

    if (!playerId) {
      throw new AppError('Selecione um perfil para vincular.', 400);
    }

    const claimed = await prisma.$transaction(async (tx) => {
      const existingOwned = await tx.player.findFirst({
        where: { peladaId, userId },
        select: { id: true, name: true },
      });

      if (existingOwned) {
        throw new AppError(
          `Sua conta já está vinculada ao jogador "${existingOwned.name}" nesta pelada.`,
          409
        );
      }

      const updateResult = await tx.player.updateMany({
        where: {
          id: playerId,
          peladaId,
          userId: null,
        },
        data: {
          userId,
        },
      });

      if (updateResult.count !== 1) {
        throw new AppError(
          'Este perfil já foi pego por outra pessoa ou não está mais disponível.',
          409
        );
      }

      const player = await tx.player.findUnique({
        where: { id: playerId },
      });

      const user = await tx.user.findUnique({
        where: { id: userId },
        include: { avatar: { select: { id: true } } },
      });

      // Se a conta ainda não tem foto nem Pokémon, herda o Pokémon do perfil legado na conta
      if (user && !user.avatar && !user.avatarUrl && player?.photoUrl) {
        await tx.user.update({
          where: { id: userId },
          data: {
            avatarUrl: player.photoUrl,
            avatarVersion: { increment: 1 },
          },
        });
      }

      return player;
    });

    return {
      player: claimed,
      message: `Perfil "${claimed?.name}" vinculado à sua conta!`,
    };
  }

  /**
   * Cria um perfil próprio novo na pelada para quem não estava na lista legada.
   */
  public async createMyPlayer(
    peladaId: string,
    userId: string,
    positionInput?: PlayerPosition
  ) {
    await this.requireMembership(peladaId, userId);

    const existing = await prisma.player.findFirst({
      where: { peladaId, userId },
    });

    if (existing) {
      throw new AppError(`Você já possui o perfil "${existing.name}" nesta pelada.`, 409);
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { displayName: true },
    });

    if (!user) {
      throw new AppError('Usuário não encontrado.', 404);
    }

    const position: PlayerPosition = positionInput === 'GOALKEEPER' ? 'GOALKEEPER' : 'FIELD';

    const created = await prisma.player.create({
      data: {
        peladaId,
        userId,
        name: user.displayName,
        position,
      },
    });

    return {
      player: created,
      message: `Perfil "${created.name}" criado na pelada!`,
    };
  }

  /**
   * Reverte o vínculo de um perfil (Admin only), preservando 100% do nome, foto legada e notas.
   */
  public async unclaimPlayer(peladaId: string, adminUserId: string, playerId: string) {
    await this.requireMembership(peladaId, adminUserId, { requireAdmin: true });

    const player = await prisma.player.findFirst({
      where: { id: playerId, peladaId },
      include: {
        user: { select: { username: true } },
      },
    });

    if (!player) {
      throw new AppError('Jogador não encontrado nesta pelada.', 404);
    }

    if (!player.userId) {
      throw new AppError('Este jogador já está livre (sem conta vinculada).', 400);
    }

    await prisma.player.update({
      where: { id: player.id },
      data: { userId: null },
    });

    return {
      message: `Vínculo com @${player.user?.username || 'usuário'} revertido! "${player.name}" voltou a ficar disponível com todas as notas preservadas.`,
    };
  }
}
