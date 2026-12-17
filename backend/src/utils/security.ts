import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

export interface AuthTokenPayload {
  sub: string;
  username: string;
}

const USERNAME_REGEX = /^[a-z0-9._-]{3,24}$/;

let cachedJwtSecret: string | null = null;
let warnedMissingSecret = false;

function getJwtSecret(): string {
  if (cachedJwtSecret) return cachedJwtSecret;

  const envSecret = process.env.JWT_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    cachedJwtSecret = envSecret;
    return cachedJwtSecret;
  }

  if (!warnedMissingSecret) {
    warnedMissingSecret = true;
    console.warn(
      '[Auth] JWT_SECRET não definido ou curto; derivando chave de fallback a partir de DATABASE_URL. Configure JWT_SECRET no ambiente de produção.'
    );
  }

  const seed = process.env.DATABASE_URL || 'sorteador-pelada-local-dev-seed';
  cachedJwtSecret = crypto.createHash('sha256').update(`${seed}:sorteador-pro-jwt-v1`).digest('hex');
  return cachedJwtSecret;
}

export function normalizeUsername(raw: string): string {
  return (raw || '').trim().toLowerCase().replace(/^@+/, '');
}

export function isValidUsername(username: string): boolean {
  return USERNAME_REGEX.test(username);
}

export function normalizeSecurityAnswer(raw: string): string {
  return (raw || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

export async function hashSecret(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}

export async function compareSecret(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export function signAuthToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '30d' });
}

export function verifyAuthToken(token: string): AuthTokenPayload {
  const decoded = jwt.verify(token, getJwtSecret()) as jwt.JwtPayload;
  if (!decoded || typeof decoded.sub !== 'string' || typeof decoded.username !== 'string') {
    throw new Error('Token inválido.');
  }
  return {
    sub: decoded.sub,
    username: decoded.username,
  };
}

export function resolveUserAvatar(user: {
  id: string;
  avatarUrl: string | null;
  avatarVersion: number;
  avatar?: { id: string } | null;
}): { photoUrl: string | null; isCustomPhoto: boolean } {
  if (user.avatar) {
    return {
      photoUrl: `/api/users/${user.id}/avatar?v=${user.avatarVersion}`,
      isCustomPhoto: true,
    };
  }
  if (user.avatarUrl) {
    return {
      photoUrl: user.avatarUrl,
      isCustomPhoto: false,
    };
  }
  return {
    photoUrl: null,
    isCustomPhoto: false,
  };
}

export class AppError extends Error {
  public statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}
