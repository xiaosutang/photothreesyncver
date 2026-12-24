import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handlePreflight, methodNotAllowed, sendError, sendJson } from '../../server/http.js';
import { getSql } from '../../server/db.js';
import { authenticate } from '../../server/auth.js';
import { listUserDevices } from '../../server/devices.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handlePreflight(req, res)) return;
  if (req.method !== 'GET') return methodNotAllowed(res, ['GET']);

  const auth = authenticate(req);
  if (!auth) return sendError(res, 401, '未登录或登录已过期', 'UNAUTHORIZED');

  try {
    const sql = getSql();
    const devices = await listUserDevices(sql, auth.userId);
    return sendJson(res, 200, { devices });
  } catch (error) {
    console.error('list devices failed', error);
    return sendError(res, 500, '读取登录设备失败');
  }
}
