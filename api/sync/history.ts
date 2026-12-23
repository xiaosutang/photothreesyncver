import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getQueryValue, handlePreflight, methodNotAllowed, sendError, sendJson } from '../../server/http.js';
import { getSql } from '../../server/db.js';
import { authenticate } from '../../server/auth.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handlePreflight(req, res)) return;
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);

  const auth = authenticate(req);
  if (!auth) return sendError(res, 401, '未登录或登录已过期', 'UNAUTHORIZED');

  const revisionParam = getQueryValue(req, 'revision');

  try {
    const sql = getSql();
    if (revisionParam !== undefined) {
      const revision = Number(revisionParam);
      if (!Number.isInteger(revision) || revision < 0) {
        return sendError(res, 400, 'revision 必须是非负整数');
      }
      const rows = await sql`
        select revision, data, created_at
        from library_history
        where user_id = ${auth.userId}::uuid and revision = ${revision}
        limit 1
      `;
      const row = rows[0] as { revision: string | number; data: unknown; created_at: string } | undefined;
      if (!row) return sendError(res, 404, '未找到该历史版本');
      return sendJson(res, 200, {
        revision: Number(row.revision),
        createdAt: row.created_at,
        data: row.data,
      });
    }

    const rows = await sql`
      select revision, created_at
      from library_history
      where user_id = ${auth.userId}::uuid
      order by revision desc
      limit 20
    `;
    return sendJson(res, 200, {
      history: (rows as Array<{ revision: string | number; created_at: string }>).map((row) => ({
        revision: Number(row.revision),
        createdAt: row.created_at,
      })),
    });
  } catch (error) {
    console.error('sync history failed', error);
    return sendError(res, 500, '读取历史版本失败');
  }
}
