import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  handlePreflight,
  methodNotAllowed,
  readJsonBody,
  sendError,
  sendJson,
} from '../../server/http.js';
import { getSql } from '../../server/db.js';
import { hashRefreshToken } from '../../server/auth.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handlePreflight(req, res)) return;
  if (req.method !== 'POST') return methodNotAllowed(res, ['POST']);

  const body = readJsonBody(req);
  const refreshToken = typeof body.refreshToken === 'string' ? body.refreshToken.trim() : '';

  if (!refreshToken) {
    return sendJson(res, 200, { ok: true });
  }

  try {
    const sql = getSql();
    await sql`
      update sessions set revoked_at = now()
      where refresh_token_hash = ${hashRefreshToken(refreshToken)} and revoked_at is null
    `;
    return sendJson(res, 200, { ok: true });
  } catch (error) {
    console.error('logout failed', error);
    return sendError(res, 500, '退出登录失败');
  }
}
