import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { VercelRequest } from '@vercel/node';
import type { Sql } from './db.js';

export const USERNAME_PATTERN = /^[A-Za-z0-9_\-\u4e00-\u9fa5]{2,32}$/;
export const PASSWORD_MIN_LENGTH = 6;
export const PASSWORD_MAX_LENGTH = 128;

const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const REFRESH_TOKEN_REUSE_GRACE_MS = 60 * 1000;

export interface AuthUser {
  id: string;
  username: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

const base64UrlEncode = (value: string | Buffer): string =>
  Buffer.from(value)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

const base64UrlDecode = (value: string): string =>
  Buffer.from(value.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');

const getAuthSecret = (): string => {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('AUTH_SECRET is not configured (must be at least 16 characters)');
  }
  return secret;
};

export const hashPassword = (password: string): string => {
  const salt = randomBytes(16);
  const derived = scryptSync(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${derived.toString('hex')}`;
};

export const verifyPassword = (password: string, stored: string): boolean => {
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const salt = Buffer.from(parts[1], 'hex');
  const expected = Buffer.from(parts[2], 'hex');
  if (salt.length === 0 || expected.length === 0) return false;
  const derived = scryptSync(password, salt, expected.length);
  return derived.length === expected.length && timingSafeEqual(derived, expected);
};

export const generateRefreshToken = (): string => randomBytes(48).toString('hex');

export const hashRefreshToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

export const signAccessToken = (userId: string): { token: string; expiresIn: number } => {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(JSON.stringify({
    sub: userId,
    typ: 'access',
    iat: now,
    exp: now + ACCESS_TOKEN_TTL_SECONDS,
  }));
  const body = `${header}.${payload}`;
  const signature = base64UrlEncode(createHmac('sha256', getAuthSecret()).update(body).digest());
  return { token: `${body}.${signature}`, expiresIn: ACCESS_TOKEN_TTL_SECONDS };
};

export const verifyAccessToken = (token: string): { userId: string } | null => {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;
  const expected = base64UrlEncode(createHmac('sha256', getAuthSecret()).update(`${header}.${payload}`).digest());
  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (actualBuffer.length !== expectedBuffer.length || !timingSafeEqual(actualBuffer, expectedBuffer)) {
    return null;
  }
  try {
    const parsed = JSON.parse(base64UrlDecode(payload)) as Record<string, unknown>;
    if (parsed.typ !== 'access' || typeof parsed.sub !== 'string') return null;
    if (typeof parsed.exp !== 'number' || parsed.exp <= Math.floor(Date.now() / 1000)) return null;
    return { userId: parsed.sub };
  } catch {
    return null;
  }
};

export const getBearerToken = (req: VercelRequest): string | null => {
  const header = req.headers?.authorization;
  const value = Array.isArray(header) ? header[0] : header;
  if (!value) return null;
  const match = /^Bearer\s+(.+)$/i.exec(value.trim());
  return match ? match[1].trim() : null;
};

export const authenticate = (req: VercelRequest): { userId: string } | null => {
  const token = getBearerToken(req);
  if (!token) return null;
  try {
    return verifyAccessToken(token);
  } catch {
    return null;
  }
};

export const issueTokens = async (
  sql: Sql,
  userId: string,
  deviceId?: string | null
): Promise<AuthTokens> => {
  const refreshToken = generateRefreshToken();
  const refreshTokenHash = hashRefreshToken(refreshToken);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS).toISOString();
  await sql`
    insert into sessions (user_id, refresh_token_hash, device_id, expires_at)
    values (${userId}::uuid, ${refreshTokenHash}, ${deviceId || null}, ${expiresAt}::timestamptz)
  `;
  const access = signAccessToken(userId);
  return {
    accessToken: access.token,
    refreshToken,
    expiresIn: access.expiresIn,
  };
};
