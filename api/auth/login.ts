import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  handlePreflight,
  methodNotAllowed,
  readJsonBody,
  sendError,
  sendJson,
} from '../../server/http.js';
import { getSql } from '../../server/db.js';
import { issueTokens, verifyPassword } from '../../server/auth.js';
import { readDeviceMeta, recordUserDevice } from '../../server/devices.js';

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

  try {
    const sql = getSql();
    const rows = await sql`
      select id, username, password_hash
      from users
      where username_lower = ${username.toLowerCase()}
      limit 1
    `;
    const user = rows[0] as { id: string; username: string; password_hash: string } | undefined;
    if (!user || !verifyPassword(password, user.password_hash)) {
      return sendError(res, 401, '用户名或密码错误', 'INVALID_CREDENTIALS');
    }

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
