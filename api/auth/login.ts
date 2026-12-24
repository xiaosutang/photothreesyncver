import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  handlePreflight,
  methodNotAllowed,
  readJsonBody,
  sendError,
  sendJson,
} from '../../server/http.js';
import { getSql } from '../../server/db.js';
import { PASSWORD_MAX_LENGTH, hashPassword, issueTokens, verifyPassword } from '../../server/auth.js';
import { readDeviceMeta, recordUserDevice } from '../../server/devices.js';
import {
  buildRateLimitKeys,
  checkRateLimit,
  checkRateLimitShared,
  clearRateLimit,
  clearRateLimitShared,
  recordRateLimitFailure,
  recordRateLimitFailureShared,
} from '../../server/rateLimit.js';

let dummyPasswordHash: string | null = null;

const getDummyPasswordHash = (): string => {
  if (!dummyPasswordHash) {
    dummyPasswordHash = hashPassword('reverie-invalid-password-placeholder');
  }
  return dummyPasswordHash;
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handlePreflight(req, res)) return;
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);

  const body = readJsonBody(req);
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const deviceMeta = readDeviceMeta(req, body);

  if (!username || !password) {
    return sendError(res, 400, '请输入用户名和密码');
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return sendError(res, 400, `密码长度不能超过 ${PASSWORD_MAX_LENGTH} 位`);
  }

  const rateLimitKeys = buildRateLimitKeys(deviceMeta.ip, username);

  try {
    const sql = getSql();
    const sharedStatus = await checkRateLimitShared(sql, rateLimitKeys);
    const localBlocked = rateLimitKeys
      .map((key) => checkRateLimit(key))
      .find((status) => status.blocked);
    const blocked = sharedStatus.blocked
      ? sharedStatus
      : localBlocked;
    if (blocked) {
      res.setHeader('Retry-After', String(blocked.retryAfterSeconds));
      return sendError(res, 429, `尝试次数过多，请在 ${blocked.retryAfterSeconds} 秒后重试`, 'TOO_MANY_ATTEMPTS');
    }

    const rows = await sql`
      select id, username, password_hash
      from users
      where username_lower = ${username.toLowerCase()}
      limit 1
    `;
    const user = rows[0] as { id: string; username: string; password_hash: string } | undefined;
    const passwordMatches = verifyPassword(password, user ? user.password_hash : getDummyPasswordHash());
    if (!user || !passwordMatches) {
      rateLimitKeys.forEach((key) => recordRateLimitFailure(key));
      await recordRateLimitFailureShared(sql, rateLimitKeys);
      return sendError(res, 401, '用户名或密码错误', 'INVALID_CREDENTIALS');
    }

    rateLimitKeys.forEach((key) => clearRateLimit(key));
    await clearRateLimitShared(sql, rateLimitKeys);
    const tokens = await issueTokens(sql, user.id, deviceMeta.deviceId);
    await recordUserDevice(sql, user.id, deviceMeta, true);
    return sendJson(res, 200, {
      user: { id: user.id, username: user.username },
      ...tokens,
    });
  } catch (error) {
    console.error('login failed', error);
    return sendError(res, 500, '登录失败，请稍后再试');
  }
}
