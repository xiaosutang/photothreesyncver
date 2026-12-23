import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handlePreflight, methodNotAllowed, sendError, sendJson } from '../../server/http.js';
import { getSql } from '../../server/db.js';
import { authenticate } from '../../server/auth.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handlePreflight(req, res)) return;
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);

  const auth = authenticate(req);
  if (!auth) return sendError(res, 401, '未登录或登录已过期', 'UNAUTHORIZED');

  try {
    const sql = getSql();
    const rows = await sql`select id, username, created_at from users where id = ${auth.userId}::uuid limit 1`;
    const user = rows[0] as { id: string; username: string; created_at: string } | undefined;
    if (!user) return sendError(res, 401, '账号不存在', 'UNAUTHORIZED');
    return sendJson(res, 200, {
      user: { id: user.id, username: user.username, createdAt: user.created_at },
    });
  } catch (error) {
    console.error('me failed', error);
    return sendError(res, 500, '获取账号信息失败');
  }
}
