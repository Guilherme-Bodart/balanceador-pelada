import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/prisma';
import { AppError, verifyAuthToken } from '../utils/security';

export interface AuthUserContext {
  id: string;
  username: string;
  displayName: string;
  isSuperAdmin: boolean;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthUserContext;
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Sessão não autenticada. Faça login para continuar.', 401);
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Token de autenticação ausente.', 401);
    }

    let payload;
    try {
      payload = verifyAuthToken(token);
    } catch {
      throw new AppError('Sessão expirada ou inválida. Faça login novamente.', 401);
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        username: true,
        displayName: true,
        isSuperAdmin: true,
      },
    });

    if (!user) {
      throw new AppError('Conta não encontrada. Faça login novamente.', 401);
    }

    req.authUser = user;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireSuperAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.authUser?.isSuperAdmin) {
    next(new AppError('Acesso restrito ao administrador principal do sistema.', 403));
    return;
  }
  next();
}
