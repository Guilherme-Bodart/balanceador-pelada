import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError, resolveUserAvatar } from '../utils/security';
import { PeladaService } from './pelada.service';
import { PlayerService } from './player.service';
import { DrawService } from './draw.service';

export type MatchStatus = 'OPEN' | 'DRAWN' | 'FINISHED';
export type AttendanceStatus = 'CONFIRMED' | 'WAITLIST' | 'DECLINED';
export type PaymentStatus = 'PENDING' | 'CLAIMED_PAID' | 'CONFIRMED_PAID';

export class MatchService {
  private peladaService: PeladaService;
  private playerService: PlayerService;
  private drawService: DrawService;

  constructor(
    peladaService: PeladaService = new PeladaService(),
    playerService: PlayerService = new PlayerService(),
    drawService: DrawService = new DrawService()
  ) {
    this.peladaService = peladaService;
    this.playerService = playerService;
    this.drawService = drawService;
  }

  public async listMatches(peladaId: string, userId: string) {
    await this.peladaService.requireMembership(peladaId, userId);

    const [myPlayer, matches] = await Promise.all([
      prisma.player.findFirst({
        where: { peladaId, userId },
        select: { id: true },
      }),
      prisma.match.findMany({
        where: { peladaId },
        include: {
          attendances: {
            select: {
              playerId: true,
              attendanceStatus: true,
              isExempt: true,
              paymentStatus: true,
            },
          },
        },
        orderBy: [{ createdAt: 'desc' }],
        take: 25,
      }),
    ]);

    return matches.map((m) => {
      const confirmed = m.attendances.filter((a) => a.attendanceStatus === 'CONFIRMED');
      const waitlist = m.attendances.filter((a) => a.attendanceStatus === 'WAITLIST');
      const paying = confirmed.filter((a) => !a.isExempt);
      const paid = paying.filter((a) => a.paymentStatus === 'CONFIRMED_PAID');
      const claimed = paying.filter((a) => a.paymentStatus === 'CLAIMED_PAID');
      const mine = myPlayer
        ? m.attendances.find((a) => a.playerId === myPlayer.id) || null
        : null;

      const perPlayerCents =
        paying.length > 0 && m.totalCostCents > 0
          ? Math.ceil(m.totalCostCents / paying.length)
          : 0;

      return {
        id: m.id,
        peladaId: m.peladaId,
        title: m.title,
        scheduledAt: m.scheduledAt,
        location: m.location,
        minPlayers: m.minPlayers,
        maxPlayers: m.maxPlayers,
        status: m.status as MatchStatus,
        totalCostCents: m.totalCostCents,
        exemptGoalkeepers: m.exemptGoalkeepers,
        treasurerUserId: m.treasurerUserId,
        treasurerName: m.treasurerName,
        confirmedCount: confirmed.length,
        waitlistCount: waitlist.length,
        payingCount: paying.length,
        paidCount: paid.length,
        claimedCount: claimed.length,
        perPlayerCents,
        hasDrawnTeams: Boolean(m.drawnTeamsJson),
        myAttendanceStatus: (mine?.attendanceStatus as AttendanceStatus) || null,
        myPaymentStatus: (mine?.paymentStatus as PaymentStatus) || null,
        myIsExempt: mine?.isExempt ?? false,
        createdAt: m.createdAt,
        updatedAt: m.updatedAt,
      };
    });
  }

  public async getMatchDetails(peladaId: string, matchId: string, userId: string) {
    const membership = await this.peladaService.requireMembership(peladaId, userId);

    const [match, totalPlayersCount, activeMembers] = await Promise.all([
      prisma.match.findFirst({
        where: { id: matchId, peladaId },
        include: {
          attendances: {
            include: {
              player: {
                include: {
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
                },
              },
            },
          },
        },
      }),
      prisma.player.count({ where: { peladaId } }),
      prisma.peladaMember.findMany({
        where: { peladaId, status: 'ACTIVE' },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              displayName: true,
              avatarUrl: true,
              avatarVersion: true,
              avatar: { select: { id: true } },
              pixKey: true,
              pixReceiverName: true,
              pixCity: true,
              whatsappNumber: true,
            },
          },
        },
        orderBy: { joinedAt: 'asc' },
      }),
    ]);

    if (!match) {
      throw new AppError('Partida não encontrada.', 404);
    }

    const formattedAttendances = match.attendances.map((a) => ({
      id: a.id,
      playerId: a.playerId,
      attendanceStatus: a.attendanceStatus as AttendanceStatus,
      confirmedAt: a.confirmedAt,
      isExempt: a.isExempt,
      paymentStatus: a.paymentStatus as PaymentStatus,
      paidAt: a.paidAt,
      confirmedByUserId: a.confirmedByUserId,
      player: this.playerService.toPublicPlayer(a.player, totalPlayersCount, userId),
    }));

    const sortByConfirmedAt = (a: (typeof formattedAttendances)[0], b: (typeof formattedAttendances)[0]) => {
      const tA = a.confirmedAt ? new Date(a.confirmedAt).getTime() : 0;
      const tB = b.confirmedAt ? new Date(b.confirmedAt).getTime() : 0;
      return tA - tB;
    };

    const confirmed = formattedAttendances
      .filter((a) => a.attendanceStatus === 'CONFIRMED')
      .sort(sortByConfirmedAt);
    const waitlist = formattedAttendances
      .filter((a) => a.attendanceStatus === 'WAITLIST')
      .sort(sortByConfirmedAt);
    const declined = formattedAttendances.filter((a) => a.attendanceStatus === 'DECLINED');

    const paying = confirmed.filter((a) => !a.isExempt);
    const payingCount = paying.length;
    const perPlayerCents =
      payingCount > 0 && match.totalCostCents > 0
        ? Math.ceil(match.totalCostCents / payingCount)
        : 0;

    const treasurerOptions = activeMembers.map((m) => {
      const { photoUrl, isCustomPhoto } = resolveUserAvatar(m.user);
      return {
        userId: m.user.id,
        username: m.user.username,
        displayName: m.user.displayName,
        photoUrl,
        isCustomPhoto,
        hasPixConfigured: Boolean(m.user.pixKey),
        pixKey: m.user.pixKey ?? null,
        pixReceiverName: m.user.pixReceiverName || m.user.displayName,
        pixCity: m.user.pixCity ?? null,
        whatsappNumber: m.user.whatsappNumber ?? null,
      };
    });

    const isAdmin = membership.role === 'ADMIN';
    const isTreasurer = Boolean(match.treasurerUserId && match.treasurerUserId === userId);

    return {
      id: match.id,
      peladaId: match.peladaId,
      title: match.title,
      scheduledAt: match.scheduledAt,
      location: match.location,
      minPlayers: match.minPlayers,
      maxPlayers: match.maxPlayers,
      status: match.status as MatchStatus,
      drawnTeams: match.drawnTeamsJson ?? null,
      totalCostCents: match.totalCostCents,
      exemptGoalkeepers: match.exemptGoalkeepers,
      treasurerUserId: match.treasurerUserId,
      treasurerPixKey: match.treasurerPixKey,
      treasurerName: match.treasurerName,
      treasurerCity: match.treasurerCity,
      treasurerWhatsapp: match.treasurerWhatsapp,
      payingCount,
      perPlayerCents,
      confirmed,
      waitlist,
      declined,
      treasurerOptions,
      canManageMatch: isAdmin,
      canManagePayments: isAdmin || isTreasurer,
      createdAt: match.createdAt,
      updatedAt: match.updatedAt,
    };
  }

  public async createMatch(
    peladaId: string,
    adminUserId: string,
    input: {
      title: string;
      scheduledAt?: string | null;
      location?: string | null;
      minPlayers?: number;
      maxPlayers?: number;
      exemptGoalkeepers?: boolean;
      totalCostCents?: number;
      treasurerUserId?: string | null;
    }
  ) {
    await this.peladaService.requireMembership(peladaId, adminUserId, { requireAdmin: true });

    const title = (input.title || '').trim();
    if (title.length < 2 || title.length > 80) {
      throw new AppError('O título da partida deve ter entre 2 e 80 caracteres.', 400);
    }

    const minPlayers = Math.max(2, Number(input.minPlayers ?? 10));
    const maxPlayers = Math.max(minPlayers, Number(input.maxPlayers ?? 14));
    const totalCostCents = Math.max(0, Math.round(Number(input.totalCostCents ?? 0)));

    let treasurerData: {
      treasurerUserId?: string | null;
      treasurerPixKey?: string | null;
      treasurerName?: string | null;
      treasurerCity?: string | null;
      treasurerWhatsapp?: string | null;
    } = {};

    const chosenTreasurerId = input.treasurerUserId || adminUserId;
    if (chosenTreasurerId) {
      const tUser = await prisma.user.findUnique({
        where: { id: chosenTreasurerId },
        select: {
          id: true,
          displayName: true,
          pixKey: true,
          pixReceiverName: true,
          pixCity: true,
          whatsappNumber: true,
        },
      });
      if (tUser) {
        treasurerData = {
          treasurerUserId: tUser.id,
          treasurerPixKey: tUser.pixKey ?? null,
          treasurerName: tUser.pixReceiverName || tUser.displayName,
          treasurerCity: tUser.pixCity ?? null,
          treasurerWhatsapp: tUser.whatsappNumber ?? null,
        };
      }
    }

    const created = await prisma.match.create({
      data: {
        peladaId,
        title,
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
        location: input.location?.trim() || null,
        minPlayers,
        maxPlayers,
        exemptGoalkeepers: input.exemptGoalkeepers !== false,
        totalCostCents,
        createdByUserId: adminUserId,
        ...treasurerData,
      },
    });

    return created;
  }

  public async updateMatch(
    peladaId: string,
    matchId: string,
    actorUserId: string,
    input: {
      title?: string;
      scheduledAt?: string | null;
      location?: string | null;
      minPlayers?: number;
      maxPlayers?: number;
      status?: MatchStatus;
      exemptGoalkeepers?: boolean;
      totalCostCents?: number;
      treasurerUserId?: string | null;
      treasurerPixKey?: string | null;
      treasurerName?: string | null;
      treasurerCity?: string | null;
      treasurerWhatsapp?: string | null;
      applyTreasurerProfile?: boolean;
    }
  ) {
    const membership = await this.peladaService.requireMembership(peladaId, actorUserId);
    const existing = await prisma.match.findFirst({
      where: { id: matchId, peladaId },
    });

    if (!existing) {
      throw new AppError('Partida não encontrada.', 404);
    }

    const isAdmin = membership.role === 'ADMIN';
    const isTreasurer = Boolean(existing.treasurerUserId && existing.treasurerUserId === actorUserId);

    // Tesoureiro da rodada pode atualizar configurações financeiras/Pix mesmo não sendo Admin
    const hasMatchStructureChange =
      input.title !== undefined ||
      input.scheduledAt !== undefined ||
      input.location !== undefined ||
      input.minPlayers !== undefined ||
      input.maxPlayers !== undefined ||
      input.status !== undefined;

    if (hasMatchStructureChange && !isAdmin) {
      throw new AppError('Apenas administradores da pelada podem editar a partida.', 403);
    }
    if (!isAdmin && !isTreasurer) {
      throw new AppError('Sem permissão para atualizar esta partida.', 403);
    }

    const nextMin =
      input.minPlayers !== undefined ? Math.max(2, Number(input.minPlayers)) : existing.minPlayers;
    const nextMax =
      input.maxPlayers !== undefined
        ? Math.max(nextMin, Number(input.maxPlayers))
        : Math.max(nextMin, existing.maxPlayers);

    const data: Prisma.MatchUncheckedUpdateInput = {
      minPlayers: nextMin,
      maxPlayers: nextMax,
    };

    if (input.title !== undefined) {
      const clean = input.title.trim();
      if (clean.length < 2 || clean.length > 80) {
        throw new AppError('O título da partida deve ter entre 2 e 80 caracteres.', 400);
      }
      data.title = clean;
    }
    if (input.scheduledAt !== undefined) {
      data.scheduledAt = input.scheduledAt ? new Date(input.scheduledAt) : null;
    }
    if (input.location !== undefined) {
      data.location = input.location ? input.location.trim() : null;
    }
    if (input.status !== undefined && ['OPEN', 'DRAWN', 'FINISHED'].includes(input.status)) {
      data.status = input.status;
    }
    if (input.totalCostCents !== undefined) {
      data.totalCostCents = Math.max(0, Math.round(Number(input.totalCostCents)));
    }
    if (input.exemptGoalkeepers !== undefined) {
      data.exemptGoalkeepers = Boolean(input.exemptGoalkeepers);
    }

    if (input.treasurerUserId !== undefined) {
      data.treasurerUserId = input.treasurerUserId || null;
      if (input.treasurerUserId && (input.applyTreasurerProfile || input.treasurerPixKey === undefined)) {
        const tUser = await prisma.user.findUnique({
          where: { id: input.treasurerUserId },
          select: {
            displayName: true,
            pixKey: true,
            pixReceiverName: true,
            pixCity: true,
            whatsappNumber: true,
          },
        });
        if (tUser) {
          data.treasurerPixKey = tUser.pixKey ?? null;
          data.treasurerName = tUser.pixReceiverName || tUser.displayName;
          data.treasurerCity = tUser.pixCity ?? null;
          data.treasurerWhatsapp = tUser.whatsappNumber ?? null;
        }
      }
    }

    if (input.treasurerPixKey !== undefined) {
      data.treasurerPixKey = input.treasurerPixKey ? input.treasurerPixKey.trim() : null;
    }
    if (input.treasurerName !== undefined) {
      data.treasurerName = input.treasurerName ? input.treasurerName.trim() : null;
    }
    if (input.treasurerCity !== undefined) {
      data.treasurerCity = input.treasurerCity ? input.treasurerCity.trim() : null;
    }
    if (input.treasurerWhatsapp !== undefined) {
      const digits = (input.treasurerWhatsapp || '').replace(/\D/g, '').slice(0, 20);
      data.treasurerWhatsapp = digits || null;
    }

    await prisma.$transaction(async (tx) => {
      await tx.match.update({
        where: { id: matchId },
        data,
      });

      // Se maxPlayers aumentou, promove da fila de espera automaticamente
      if (nextMax > existing.maxPlayers) {
        const currentConfirmed = await tx.matchAttendance.count({
          where: { matchId, attendanceStatus: 'CONFIRMED' },
        });
        const slotsToFill = Math.max(0, nextMax - currentConfirmed);
        if (slotsToFill > 0) {
          const toPromote = await tx.matchAttendance.findMany({
            where: { matchId, attendanceStatus: 'WAITLIST' },
            orderBy: [{ confirmedAt: 'asc' }, { createdAt: 'asc' }],
            take: slotsToFill,
            select: { id: true },
          });
          if (toPromote.length > 0) {
            await tx.matchAttendance.updateMany({
              where: { id: { in: toPromote.map((p) => p.id) } },
              data: { attendanceStatus: 'CONFIRMED' },
            });
          }
        }
      }

      // Se exemptGoalkeepers mudou, atualiza goleiros ainda pendentes
      if (
        input.exemptGoalkeepers !== undefined &&
        input.exemptGoalkeepers !== existing.exemptGoalkeepers
      ) {
        await tx.matchAttendance.updateMany({
          where: {
            matchId,
            paymentStatus: 'PENDING',
            player: { position: 'GOALKEEPER' },
          },
          data: {
            isExempt: Boolean(input.exemptGoalkeepers),
          },
        });
      }
    });

    return this.getMatchDetails(peladaId, matchId, actorUserId);
  }

  public async deleteMatch(peladaId: string, matchId: string, adminUserId: string) {
    await this.peladaService.requireMembership(peladaId, adminUserId, { requireAdmin: true });
    const match = await prisma.match.findFirst({ where: { id: matchId, peladaId } });
    if (!match) {
      throw new AppError('Partida não encontrada.', 404);
    }
    await prisma.match.delete({ where: { id: matchId } });
    return { message: 'Partida removida com sucesso.' };
  }

  /**
   * Promove o 1º da fila de espera para CONFIRMED caso haja vaga abaixo de maxPlayers.
   */
  private async promoteNextFromWaitlist(
    tx: Prisma.TransactionClient,
    matchId: string,
    maxPlayers: number
  ) {
    const confirmedCount = await tx.matchAttendance.count({
      where: { matchId, attendanceStatus: 'CONFIRMED' },
    });
    if (confirmedCount >= maxPlayers) return;

    const nextInLine = await tx.matchAttendance.findFirst({
      where: { matchId, attendanceStatus: 'WAITLIST' },
      orderBy: [{ confirmedAt: 'asc' }, { createdAt: 'asc' }],
    });

    if (nextInLine) {
      await tx.matchAttendance.update({
        where: { id: nextInLine.id },
        data: { attendanceStatus: 'CONFIRMED' },
      });
    }
  }

  public async rsvp(
    peladaId: string,
    matchId: string,
    userId: string,
    desiredStatus: 'CONFIRMED' | 'DECLINED'
  ) {
    await this.peladaService.requireMembership(peladaId, userId);

    const player = await prisma.player.findFirst({
      where: { peladaId, userId },
      select: { id: true, position: true, name: true },
    });

    if (!player) {
      throw new AppError('Você precisa ter um perfil de jogador nesta pelada para confirmar presença.', 400);
    }

    const resultStatus = await prisma.$transaction(async (tx) => {
      const match = await tx.match.findFirst({
        where: { id: matchId, peladaId },
      });
      if (!match) {
        throw new AppError('Partida não encontrada.', 404);
      }

      const existing = await tx.matchAttendance.findUnique({
        where: { matchId_playerId: { matchId, playerId: player.id } },
      });

      if (desiredStatus === 'CONFIRMED') {
        const otherConfirmed = await tx.matchAttendance.count({
          where: {
            matchId,
            attendanceStatus: 'CONFIRMED',
            playerId: { not: player.id },
          },
        });

        const nextStatus: AttendanceStatus =
          otherConfirmed < match.maxPlayers ? 'CONFIRMED' : 'WAITLIST';
        const confirmedAt =
          existing && existing.attendanceStatus !== 'DECLINED' && existing.confirmedAt
            ? existing.confirmedAt
            : new Date();
        const isExempt = existing
          ? existing.isExempt
          : match.exemptGoalkeepers && player.position === 'GOALKEEPER';

        await tx.matchAttendance.upsert({
          where: { matchId_playerId: { matchId, playerId: player.id } },
          update: {
            attendanceStatus: nextStatus,
            confirmedAt,
          },
          create: {
            matchId,
            playerId: player.id,
            attendanceStatus: nextStatus,
            confirmedAt,
            isExempt,
          },
        });

        return nextStatus;
      }

      // DECLINED
      const wasConfirmed = existing?.attendanceStatus === 'CONFIRMED';
      await tx.matchAttendance.upsert({
        where: { matchId_playerId: { matchId, playerId: player.id } },
        update: {
          attendanceStatus: 'DECLINED',
        },
        create: {
          matchId,
          playerId: player.id,
          attendanceStatus: 'DECLINED',
          isExempt: match.exemptGoalkeepers && player.position === 'GOALKEEPER',
        },
      });

      if (wasConfirmed) {
        await this.promoteNextFromWaitlist(tx, matchId, match.maxPlayers);
      }

      return 'DECLINED' as AttendanceStatus;
    });

    const msg =
      resultStatus === 'CONFIRMED'
        ? 'Presença confirmada na partida!'
        : resultStatus === 'WAITLIST'
          ? 'Limite atingido! Você entrou na Lista de Espera por ordem de chegada.'
          : 'Você saiu da lista desta partida.';

    return { status: resultStatus, message: msg };
  }

  /**
   * Admin adiciona ou altera presença de qualquer jogador (inclusive avulso sem conta).
   */
  public async adminSetAttendance(
    peladaId: string,
    matchId: string,
    adminUserId: string,
    input: { playerId: string; status: AttendanceStatus; forceConfirm?: boolean }
  ) {
    await this.peladaService.requireMembership(peladaId, adminUserId, { requireAdmin: true });

    const player = await prisma.player.findFirst({
      where: { id: input.playerId, peladaId },
      select: { id: true, position: true, name: true },
    });

    if (!player) {
      throw new AppError('Jogador não encontrado nesta pelada.', 404);
    }

    await prisma.$transaction(async (tx) => {
      const match = await tx.match.findFirst({ where: { id: matchId, peladaId } });
      if (!match) {
        throw new AppError('Partida não encontrada.', 404);
      }

      const existing = await tx.matchAttendance.findUnique({
        where: { matchId_playerId: { matchId, playerId: player.id } },
      });

      const wasConfirmed = existing?.attendanceStatus === 'CONFIRMED';

      let targetStatus = input.status;
      if (targetStatus === 'CONFIRMED' && !input.forceConfirm) {
        const otherConfirmed = await tx.matchAttendance.count({
          where: {
            matchId,
            attendanceStatus: 'CONFIRMED',
            playerId: { not: player.id },
          },
        });
        if (otherConfirmed >= match.maxPlayers) {
          targetStatus = 'WAITLIST';
        }
      }

      await tx.matchAttendance.upsert({
        where: { matchId_playerId: { matchId, playerId: player.id } },
        update: {
          attendanceStatus: targetStatus,
          confirmedAt:
            targetStatus === 'DECLINED'
              ? existing?.confirmedAt
              : existing?.confirmedAt ?? new Date(),
        },
        create: {
          matchId,
          playerId: player.id,
          attendanceStatus: targetStatus,
          confirmedAt: targetStatus === 'DECLINED' ? null : new Date(),
          isExempt: match.exemptGoalkeepers && player.position === 'GOALKEEPER',
        },
      });

      if (wasConfirmed && targetStatus !== 'CONFIRMED') {
        await this.promoteNextFromWaitlist(tx, matchId, match.maxPlayers);
      }
    });

    return this.getMatchDetails(peladaId, matchId, adminUserId);
  }

  public async drawMatchTeams(
    peladaId: string,
    matchId: string,
    userId: string,
    input: { playerIds?: string[]; goalkeeperIds?: string[] }
  ) {
    await this.peladaService.requireMembership(peladaId, userId);

    const match = await prisma.match.findFirst({
      where: { id: matchId, peladaId },
      include: {
        attendances: {
          where: { attendanceStatus: 'CONFIRMED' },
          select: { playerId: true },
        },
      },
    });

    if (!match) {
      throw new AppError('Partida não encontrada.', 404);
    }

    const confirmedIds = match.attendances.map((a) => a.playerId);
    const selectedIds =
      input.playerIds && input.playerIds.length > 0
        ? input.playerIds.filter((id) => confirmedIds.includes(id))
        : confirmedIds;

    if (selectedIds.length < 2) {
      throw new AppError('São necessários pelo menos 2 jogadores confirmados para sortear os times.', 400);
    }

    const result = await this.drawService.drawTeams(
      {
        peladaId,
        playerIds: selectedIds,
        playersPerTeam: Math.ceil(selectedIds.length / 2),
        goalkeeperIds: input.goalkeeperIds,
      },
      userId
    );

    await prisma.match.update({
      where: { id: matchId },
      data: {
        drawnTeamsJson: result as unknown as Prisma.InputJsonValue,
        status: match.status === 'OPEN' ? 'DRAWN' : match.status,
      },
    });

    return result;
  }

  public async toggleExempt(
    peladaId: string,
    matchId: string,
    actorUserId: string,
    playerId: string,
    isExempt: boolean
  ) {
    const membership = await this.peladaService.requireMembership(peladaId, actorUserId);
    const match = await prisma.match.findFirst({ where: { id: matchId, peladaId } });
    if (!match) throw new AppError('Partida não encontrada.', 404);

    const isAdmin = membership.role === 'ADMIN';
    const isTreasurer = Boolean(match.treasurerUserId && match.treasurerUserId === actorUserId);
    if (!isAdmin && !isTreasurer) {
      throw new AppError('Apenas o administrador ou o Tesoureiro da rodada pode alterar isenção.', 403);
    }

    await prisma.matchAttendance.update({
      where: { matchId_playerId: { matchId, playerId } },
      data: { isExempt: Boolean(isExempt) },
    });

    return this.getMatchDetails(peladaId, matchId, actorUserId);
  }

  public async claimPayment(peladaId: string, matchId: string, userId: string) {
    await this.peladaService.requireMembership(peladaId, userId);

    const player = await prisma.player.findFirst({
      where: { peladaId, userId },
      select: { id: true, name: true },
    });
    if (!player) {
      throw new AppError('Você não possui jogador vinculado nesta pelada.', 400);
    }

    const attendance = await prisma.matchAttendance.findUnique({
      where: { matchId_playerId: { matchId, playerId: player.id } },
    });

    if (!attendance || attendance.attendanceStatus !== 'CONFIRMED') {
      throw new AppError('Você não está na lista de confirmados desta partida.', 400);
    }
    if (attendance.isExempt) {
      throw new AppError('Você está marcado como isento nesta rodada.', 400);
    }

    if (attendance.paymentStatus === 'CONFIRMED_PAID') {
      return { message: 'Seu pagamento já foi confirmado pelo Tesoureiro!' };
    }

    await prisma.matchAttendance.update({
      where: { id: attendance.id },
      data: {
        paymentStatus: 'CLAIMED_PAID',
        paidAt: attendance.paidAt ?? new Date(),
      },
    });

    return {
      message: 'Marcado como pago! Agora é só aguardar a confirmação do Tesoureiro.',
    };
  }

  public async updatePaymentStatus(
    peladaId: string,
    matchId: string,
    actorUserId: string,
    playerId: string,
    paymentStatus: 'PENDING' | 'CONFIRMED_PAID'
  ) {
    const membership = await this.peladaService.requireMembership(peladaId, actorUserId);
    const match = await prisma.match.findFirst({ where: { id: matchId, peladaId } });
    if (!match) throw new AppError('Partida não encontrada.', 404);

    const isAdmin = membership.role === 'ADMIN';
    const isTreasurer = Boolean(match.treasurerUserId && match.treasurerUserId === actorUserId);
    if (!isAdmin && !isTreasurer) {
      throw new AppError(
        'Apenas o administrador ou o Tesoureiro da rodada pode confirmar pagamentos.',
        403
      );
    }

    if (paymentStatus !== 'PENDING' && paymentStatus !== 'CONFIRMED_PAID') {
      throw new AppError('Status de pagamento inválido.', 400);
    }

    const existing = await prisma.matchAttendance.findUnique({
      where: { matchId_playerId: { matchId, playerId } },
    });
    if (!existing) {
      throw new AppError('Registro de presença não encontrado.', 404);
    }

    await prisma.matchAttendance.update({
      where: { id: existing.id },
      data: {
        paymentStatus,
        paidAt: paymentStatus === 'CONFIRMED_PAID' ? existing.paidAt ?? new Date() : null,
        confirmedByUserId: paymentStatus === 'CONFIRMED_PAID' ? actorUserId : null,
      },
    });

    return this.getMatchDetails(peladaId, matchId, actorUserId);
  }
}
