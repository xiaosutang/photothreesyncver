import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  handlePreflight,
  methodNotAllowed,
  readJsonBody,
  sendError,
  sendJson,
} from '../../server/http.js';
import { getSql } from '../../server/db.js';
import { hashRefreshToken, issueTokens } from '../../server/auth.js';
import { readDeviceMeta, recordUserDevice } from '../../server/devices.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handlePreflight(req, res)) return;
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);

  const body = readJsonBody(req);
  const refreshToken = typeof body.refreshToken === 'string' ? body.refreshToken.trim() : '';
  const deviceMeta = readDeviceMeta(req, body);

  if (!refreshToken) {
    return sendError(res, 400, '缺少 refreshToken');
  }

  try {
    const sql = getSql();
    const tokenHash = hashRefreshToken(refreshToken);
    const rows = await sql`
      select s.id as session_id, s.user_id, s.revoked_at, s.expires_at, u.username
      from sessions s
      join users u on u.id = s.user_id
      where s.refresh_token_hash = ${tokenHash}
      limit 1
    `;
    const session = rows[0] as {
      session_id: string;
      user_id: string;
      revoked_at: string | null;
      expires_at: string;
      username: string;
    } | undefined;

    if (!session || session.revoked_at || new Date(session.expires_at).getTime() <= Date.now()) {
      return sendError(res, 401, '登录已过期，请重新登录', 'INVALID_REFRESH_TOKEN');
    }

    const revoked = await sql`
      update sessions set revoked_at = now()
      where id = ${session.session_id}::uuid and revoked_at is null
      returning id
    ` as Array<{ id: string }>;
    if (revoked.length === 0) {
      return sendError(res, 401, '登录已过期，请重新登录', 'INVALID_REFRESH_TOKEN');
    }
    const tokens = await issueTokens(sql, session.user_id, deviceMeta.deviceId);
    await recordUserDevice(sql, session.user_id, deviceMeta, false);
    return sendJson(res, 200, {
      user: { id: session.user_id, username: session.username },
      ...tokens,
    });
  } catch (error) {
    console.error('refresh failed', error);
    return sendError(res, 500, '刷新登录状态失败');
  }
}
