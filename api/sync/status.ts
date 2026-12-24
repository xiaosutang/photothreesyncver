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
    const rows = await sql`
      select revision, updated_at, updated_by_device, data->'levelingData' as leveling_data
      from libraries
      where user_id = ${auth.userId}::uuid
      limit 1
    `;
    const row = rows[0] as {
      revision: string | number;
      updated_at: string;
      updated_by_device: string | null;
      leveling_data: unknown;
    } | undefined;
    const revision = row ? Number(row.revision) : 0;
    return sendJson(res, 200, {
      revision,
      updatedAt: row?.updated_at ?? null,
      updatedByDevice: row?.updated_by_device ?? null,
      hasData: revision > 0,
      levelingData: revision > 0 ? row?.leveling_data ?? null : null,
    });
  } catch (error) {
    console.error('sync status failed', error);
    return sendError(res, 500, '检查云端状态失败');
  }
}
