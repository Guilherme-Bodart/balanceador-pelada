import { prisma } from '../config/prisma';
import { ensureLegacyPeladaMigrated, generateInviteCode } from './bootstrap.service';
import {
  AppError,
  compareSecret,
  hashSecret,
  isValidUsername,
  normalizeSecurityAnswer,
  normalizeUsername,
  resolveUserAvatar,
  signAuthToken,
} from '../utils/security';

export interface RegisterInput {
  username: string;
  displayName: string;
  password: string;
  confirmPassword: string;
  securityQuestion: string;
  securityAnswer: string;
}

export interface LoginInput {
  username: string;
  password: string;
}

export interface ResetPasswordQuestionInput {
  username: string;
  securityAnswer: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export class AuthService {
  private formatAuthUser(user: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    avatarVersion: number;
    securityQuestion: string;
    isSuperAdmin: boolean;
    pixKey?: string | null;
    pixReceiverName?: string | null;
    pixCity?: string | null;
    whatsappNumber?: string | null;
    createdAt: Date;
    avatar?: { id: string } | null;
  }) {
    const { photoUrl, isCustomPhoto } = resolveUserAvatar(user);
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      photoUrl,
      isCustomPhoto,
      avatarUrl: user.avatarUrl,
      securityQuestion: user.securityQuestion,
      isSuperAdmin: user.isSuperAdmin,
      pixKey: user.pixKey ?? null,
      pixReceiverName: user.pixReceiverName ?? null,
      pixCity: user.pixCity ?? null,
      whatsappNumber: user.whatsappNumber ?? null,
      createdAt: user.createdAt,
    };
  }

  public async register(input: RegisterInput) {
    const username = normalizeUsername(input.username);
    const displayName = (input.displayName || '').trim();
    const password = input.password || '';
    const confirmPassword = input.confirmPassword || '';
    const securityQuestion = (input.securityQuestion || '').trim();
    const securityAnswer = normalizeSecurityAnswer(input.securityAnswer || '');

    if (!isValidUsername(username)) {
      throw new AppError(
        'O nome de usuário deve ter de 3 a 24 caracteres (apenas letras minúsculas, números, ".", "_" ou "-").',
        400
      );
    }

    if (displayName.length < 2 || displayName.length > 40) {
      throw new AppError('O nome de exibição deve ter entre 2 e 40 caracteres.', 400);
    }

    if (password.length < 6) {
      throw new AppError('A senha deve ter pelo menos 6 caracteres.', 400);
    }

    if (password !== confirmPassword) {
      throw new AppError('A confirmação de senha não confere.', 400);
    }

    if (securityQuestion.length < 5) {
      throw new AppError('A pergunta secreta deve ter pelo menos 5 caracteres.', 400);
    }

    if (securityAnswer.length < 2) {
      throw new AppError('A resposta secreta deve ter pelo menos 2 caracteres.', 400);
    }

    // Garante que jogadores e notas legados já estejam na Pelada Principal antes do 1º cadastro
    await ensureLegacyPeladaMigrated();

    const passwordHash = await hashSecret(password);
    const securityAnswerHash = await hashSecret(securityAnswer);

    const createdUser = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: { username },
        select: { id: true },
      });

      if (existing) {
        throw new AppError(`O usuário @${username} já está em uso. Escolha outro.`, 409);
      }

      const userCount = await tx.user.count();
      const isFirstUser = userCount === 0;

      const user = await tx.user.create({
        data: {
          username,
          displayName,
          passwordHash,
          securityQuestion,
          securityAnswerHash,
          isSuperAdmin: isFirstUser,
        },
        include: {
          avatar: { select: { id: true } },
        },
      });

      if (isFirstUser) {
        let mainPelada = await tx.pelada.findFirst({
          where: { isLegacyDefault: true },
        });

        if (!mainPelada) {
          mainPelada = await tx.pelada.create({
            data: {
              name: 'Pelada Principal',
              description: 'Pelada principal do grupo.',
              inviteCode: generateInviteCode(),
              requireApproval: false,
              isLegacyDefault: true,
            },
          });
        }

        await tx.peladaMember.upsert({
          where: {
            peladaId_userId: {
              peladaId: mainPelada.id,
              userId: user.id,
            },
          },
          update: {
            role: 'ADMIN',
            status: 'ACTIVE',
          },
          create: {
            peladaId: mainPelada.id,
            userId: user.id,
            role: 'ADMIN',
            status: 'ACTIVE',
          },
        });
      }

      return user;
    });

    const token = signAuthToken({ sub: createdUser.id, username: createdUser.username });

    return {
      token,
      user: this.formatAuthUser(createdUser),
    };
  }

  public async login(input: LoginInput) {
    const username = normalizeUsername(input.username);
    const password = input.password || '';

    if (!username || !password) {
      throw new AppError('Informe usuário e senha para entrar.', 400);
    }

    await ensureLegacyPeladaMigrated();

    const user = await prisma.user.findUnique({
      where: { username },
      include: {
        avatar: { select: { id: true } },
      },
    });

    if (!user) {
      throw new AppError('Usuário ou senha inválidos.', 401);
    }

    const isMatch = await compareSecret(password, user.passwordHash);
    if (!isMatch) {
      throw new AppError('Usuário ou senha inválidos.', 401);
    }

    const token = signAuthToken({ sub: user.id, username: user.username });

    return {
      token,
      user: this.formatAuthUser(user),
    };
  }

  public async getMe(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        avatar: { select: { id: true } },
      },
    });

    if (!user) {
      throw new AppError('Usuário não encontrado.', 404);
    }

    return this.formatAuthUser(user);
  }

  public async getForgotPasswordQuestion(rawUsername: string) {
    const username = normalizeUsername(rawUsername);
    if (!username) {
      throw new AppError('Digite o nome de usuário.', 400);
    }

    const user = await prisma.user.findUnique({
      where: { username },
      select: {
        username: true,
        securityQuestion: true,
      },
    });

    if (!user) {
      throw new AppError(`Usuário @${username} não encontrado.`, 404);
    }

    return user;
  }

  public async resetPasswordWithQuestion(input: ResetPasswordQuestionInput) {
    const username = normalizeUsername(input.username);
    const answer = normalizeSecurityAnswer(input.securityAnswer);
    const newPassword = input.newPassword || '';
    const confirmPassword = input.confirmPassword || '';

    if (!username || !answer) {
      throw new AppError('Informe o usuário e a resposta da pergunta secreta.', 400);
    }

    if (newPassword.length < 6) {
      throw new AppError('A nova senha deve ter pelo menos 6 caracteres.', 400);
    }

    if (newPassword !== confirmPassword) {
      throw new AppError('A confirmação da nova senha não confere.', 400);
    }

    const user = await prisma.user.findUnique({
      where: { username },
      select: { id: true, securityAnswerHash: true },
    });

    if (!user) {
      throw new AppError(`Usuário @${username} não encontrado.`, 404);
    }

    const isCorrect = await compareSecret(answer, user.securityAnswerHash);
    if (!isCorrect) {
      throw new AppError('Resposta secreta incorreta.', 401);
    }

    const passwordHash = await hashSecret(newPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    return { message: 'Senha redefinida com sucesso! Você já pode fazer login.' };
  }

  public async changePassword(userId: string, input: ChangePasswordInput) {
    const currentPassword = input.currentPassword || '';
    const newPassword = input.newPassword || '';
    const confirmPassword = input.confirmPassword || '';

    if (!currentPassword) {
      throw new AppError('Informe sua senha atual.', 400);
    }
    if (newPassword.length < 6) {
      throw new AppError('A nova senha deve ter pelo menos 6 caracteres.', 400);
    }
    if (newPassword !== confirmPassword) {
      throw new AppError('A confirmação da nova senha não confere.', 400);
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true },
    });

    if (!user) {
      throw new AppError('Usuário não encontrado.', 404);
    }

    const matches = await compareSecret(currentPassword, user.passwordHash);
    if (!matches) {
      throw new AppError('Senha atual incorreta.', 401);
    }

    const passwordHash = await hashSecret(newPassword);
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    return { message: 'Senha atualizada com sucesso!' };
  }

  public async adminResetPassword(targetUsername: string, newPassword: string) {
    const username = normalizeUsername(targetUsername);
    if (!username) {
      throw new AppError('Informe o @usuario da conta que deseja redefinir.', 400);
    }
    if (!newPassword || newPassword.length < 6) {
      throw new AppError('A nova senha temporária deve ter pelo menos 6 caracteres.', 400);
    }

    const user = await prisma.user.findUnique({
      where: { username },
      select: { id: true, username: true },
    });

    if (!user) {
      throw new AppError(`Usuário @${username} não encontrado.`, 404);
    }

    const passwordHash = await hashSecret(newPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    return {
      message: `Senha de @${user.username} redefinida com sucesso!`,
    };
  }
}
