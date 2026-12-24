import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  handlePreflight,
  isUniqueViolation,
  methodNotAllowed,
  readJsonBody,
  sendError,
  sendJson,
} from '../../server/http.js';
import { getSql } from '../../server/db.js';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USERNAME_PATTERN,
  hashPassword,
  issueTokens,
} from '../../server/auth.js';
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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handlePreflight(req, res)) return;
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);

  const body = readJsonBody(req);
  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const deviceMeta = readDeviceMeta(req, body);

  if (!USERNAME_PATTERN.test(username)) {
    return sendError(res, 400, '用户名需为 2-32 位字母、数字、下划线、短横线或中文');
  }
  if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
    return sendError(res, 400, `密码长度需为 ${PASSWORD_MIN_LENGTH}-${PASSWORD_MAX_LENGTH} 位`);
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

    const passwordHash = hashPassword(password);
    const rows = await sql`
      with new_user as (
        insert into users (username, username_lower, password_hash)
        values (${username}, ${username.toLowerCase()}, ${passwordHash})
        returning id, username
      ),
      new_library as (
        insert into libraries (user_id, data, revision)
        select id, '{}'::jsonb, 0 from new_user
      )
      select id, username from new_user
    `;
    const user = rows[0] as { id: string; username: string } | undefined;
    if (!user) throw new Error('Failed to create user');

    clearRateLimit(rateLimitKeys[0]);
    await clearRateLimitShared(sql, rateLimitKeys);
    const tokens = await issueTokens(sql, user.id, deviceMeta.deviceId);
    await recordUserDevice(sql, user.id, deviceMeta, true);
    return sendJson(res, 201, {
      user: { id: user.id, username: user.username },
      ...tokens,
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      rateLimitKeys.forEach((key) => recordRateLimitFailure(key));
      const sql = getSql();
      await recordRateLimitFailureShared(sql, rateLimitKeys);
      return sendError(res, 409, '用户名已被注册', 'USERNAME_TAKEN');
    }
    console.error('register failed', error);
    return sendError(res, 500, '注册失败，请稍后再试');
  }
}
