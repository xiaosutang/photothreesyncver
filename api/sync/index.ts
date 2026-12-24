import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  handlePreflight,
  methodNotAllowed,
  readJsonBody,
  sendError,
  sendJson,
} from '../../server/http.js';
import { HISTORY_LIMIT, getSql, type Sql } from '../../server/db.js';
import { authenticate } from '../../server/auth.js';

const MAX_PAYLOAD_BYTES = 4 * 1024 * 1024;

const cleanupHistory = async (sql: Sql, userId: string): Promise<void> => {
  try {
    await sql`
      delete from library_history
      where user_id = ${userId}::uuid
        and revision not in (
          select revision from library_history
          where user_id = ${userId}::uuid
          order by revision desc
          limit ${HISTORY_LIMIT}
        )
    `;
  } catch (error) {
    console.error('sync history cleanup failed', error);
  }
};

interface LibraryRow {
  revision: string | number;
  updated_at: string;
  updated_by_device: string | null;
  data: unknown;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handlePreflight(req, res)) return;
  if (req.method !== 'GET' && req.method !== 'PUT') {
    return methodNotAllowed(res, ['GET', 'PUT']);
  }

  const auth = authenticate(req);
  if (!auth) return sendError(res, 401, '未登录或登录已过期', 'UNAUTHORIZED');

  const sql = getSql();

  if (req.method === 'GET') {
    try {
      const rows = await sql`
        select revision, updated_at, updated_by_device, data
        from libraries
        where user_id = ${auth.userId}::uuid
        limit 1
      `;
      const row = rows[0] as LibraryRow | undefined;
      if (!row) {
        return sendJson(res, 200, {
          revision: 0,
          updatedAt: null,
          updatedByDevice: null,
          data: null,
        });
      }
      return sendJson(res, 200, {
        revision: Number(row.revision),
        updatedAt: row.updated_at,
        updatedByDevice: row.updated_by_device,
        data: Number(row.revision) > 0 ? row.data : null,
      });
    } catch (error) {
      console.error('sync get failed', error);
      return sendError(res, 500, '读取云端数据失败');
    }
  }

  const body = readJsonBody(req);
  const baseRevision = body.baseRevision;
  const data = body.data;
  const deviceId = typeof body.deviceId === 'string' ? body.deviceId.slice(0, 128) : null;

  if (typeof baseRevision !== 'number' || !Number.isInteger(baseRevision) || baseRevision < 0) {
    return sendError(res, 400, 'baseRevision 必须是非负整数');
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return sendError(res, 400, 'data 必须是对象');
  }

  const serialized = JSON.stringify(data);
  if (Buffer.byteLength(serialized, 'utf8') > MAX_PAYLOAD_BYTES) {
    return sendError(res, 413, '数据体积超过 4MB 限制，请精简后再同步', 'PAYLOAD_TOO_LARGE');
  }

  try {
    const rows = await sql`
      with updated as (
        update libraries
        set data = ${serialized}::jsonb,
            revision = revision + 1,
            updated_at = now(),
            updated_by_device = ${deviceId}
        where user_id = ${auth.userId}::uuid and revision = ${baseRevision}
        returning user_id, revision, data, updated_at
      ),
      history as (
        insert into library_history (user_id, revision, data)
        select user_id, revision, data from updated
        returning id
      )
      select revision, updated_at from updated
    `;
    const updated = rows[0] as { revision: string | number; updated_at: string } | undefined;

    if (!updated) {
      const currentRows = await sql`
        select revision, updated_at, updated_by_device, data
        from libraries
        where user_id = ${auth.userId}::uuid
        limit 1
      `;
      let current = currentRows[0] as LibraryRow | undefined;

      if (!current && baseRevision === 0) {
        const createdRows = await sql`
          with created as (
            insert into libraries (user_id, data, revision, updated_at, updated_by_device)
            values (${auth.userId}::uuid, ${serialized}::jsonb, 1, now(), ${deviceId})
            on conflict (user_id) do nothing
            returning user_id, revision, data, updated_at
          ),
          history as (
            insert into library_history (user_id, revision, data)
            select user_id, revision, data from created
            returning id
          )
          select revision, updated_at from created
        `;
        const created = createdRows[0] as { revision: string | number; updated_at: string } | undefined;
        if (created) {
          await cleanupHistory(sql, auth.userId);
          return sendJson(res, 200, {
            revision: Number(created.revision),
            updatedAt: created.updated_at,
          });
        }
        const retryRows = await sql`
          select revision, updated_at, updated_by_device, data
          from libraries
          where user_id = ${auth.userId}::uuid
          limit 1
        `;
        current = retryRows[0] as LibraryRow | undefined;
      }

      return sendJson(res, 409, {
        error: '云端数据已被其他设备更新',
        code: 'CONFLICT',
        serverRevision: current ? Number(current.revision) : 0,
        serverUpdatedAt: current?.updated_at ?? null,
        serverUpdatedByDevice: current?.updated_by_device ?? null,
        serverData: current && Number(current.revision) > 0 ? current.data : null,
      });
    }

    await cleanupHistory(sql, auth.userId);

    return sendJson(res, 200, {
      revision: Number(updated.revision),
      updatedAt: updated.updated_at,
    });
  } catch (error) {
    console.error('sync put failed', error);
    return sendError(res, 500, '上传云端数据失败');
  }
}
