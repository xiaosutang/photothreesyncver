import type { VercelRequest } from '@vercel/node';
import type { Sql } from './db.js';

let tableEnsured = false;

const ensureUserDevicesTable = async (sql: Sql): Promise<void> => {
  if (tableEnsured) return;
  await sql`
    create table if not exists user_devices (
      user_id uuid not null references users(id) on delete cascade,
      device_id text not null,
      device_name text,
      user_agent text,
      ip text,
      first_seen_at timestamptz not null default now(),
      last_login_at timestamptz not null default now(),
      last_seen_at timestamptz not null default now(),
      login_count integer not null default 1,
      primary key (user_id, device_id)
    )
  `;
  await sql`
    create index if not exists user_devices_user_last_seen_idx
      on user_devices(user_id, last_seen_at desc)
  `;
  tableEnsured = true;
};

export interface DeviceMeta {
  deviceId: string | null;
  deviceName: string | null;
  userAgent: string | null;
  ip: string | null;
}

const firstHeaderValue = (value: string | string[] | undefined): string => {
  if (Array.isArray(value)) return value[0] || '';
  return value || '';
};

export const readDeviceMeta = (req: VercelRequest, body: Record<string, unknown>): DeviceMeta => {
  const rawDeviceId = typeof body.deviceId === 'string' ? body.deviceId.trim() : '';
  const deviceId = rawDeviceId ? rawDeviceId.slice(0, 128) : null;
  const rawDeviceName = typeof body.deviceName === 'string' ? body.deviceName.trim() : '';
  const ua = firstHeaderValue(req.headers?.['user-agent']);
  const forwarded = firstHeaderValue(req.headers?.['x-forwarded-for']);
  const realIp = firstHeaderValue(req.headers?.['x-real-ip']).trim();
  const forwardedIp = forwarded
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
    .pop() || '';
  const ip = (realIp || forwardedIp).slice(0, 64) || null;
  return {
    deviceId,
    deviceName: rawDeviceName ? rawDeviceName.slice(0, 80) : null,
    userAgent: ua ? ua.slice(0, 300) : null,
    ip,
  };
};

export const recordUserDevice = async (
  sql: Sql,
  userId: string,
  meta: DeviceMeta,
  isLogin: boolean
): Promise<void> => {
  if (!meta.deviceId) return;
  try {
    await ensureUserDevicesTable(sql);
    const loginIncrement = isLogin ? 1 : 0;
    const lastLoginAt = isLogin ? new Date().toISOString() : null;
    await sql`
      insert into user_devices (
        user_id, device_id, device_name, user_agent, ip,
        first_seen_at, last_login_at, last_seen_at, login_count
      )
      values (
        ${userId}::uuid, ${meta.deviceId}, ${meta.deviceName}, ${meta.userAgent}, ${meta.ip},
        now(), coalesce(${lastLoginAt}::timestamptz, now()), now(), ${Math.max(1, loginIncrement)}
      )
      on conflict (user_id, device_id) do update set
        device_name = coalesce(excluded.device_name, user_devices.device_name),
        user_agent = coalesce(excluded.user_agent, user_devices.user_agent),
        ip = coalesce(excluded.ip, user_devices.ip),
        last_login_at = case when ${isLogin} then now() else user_devices.last_login_at end,
        last_seen_at = now(),
        login_count = user_devices.login_count + ${loginIncrement}
    `;
  } catch (error) {
    console.error('record device failed', error);
  }
};

export const listUserDevices = async (sql: Sql, userId: string): Promise<Array<{
  deviceId: string;
  deviceName: string;
  userAgent: string;
  ip: string;
  firstSeenAt: string;
  lastLoginAt: string;
  lastSeenAt: string;
  loginCount: number;
}>> => {
  await ensureUserDevicesTable(sql);
  const rows = await sql`
    select device_id, device_name, user_agent, ip,
           first_seen_at, last_login_at, last_seen_at, login_count
    from user_devices
    where user_id = ${userId}::uuid
    order by last_seen_at desc
    limit 50
  `;
  return (rows as Array<{
    device_id: string;
    device_name: string | null;
    user_agent: string | null;
    ip: string | null;
    first_seen_at: string;
    last_login_at: string;
    last_seen_at: string;
    login_count: number | string;
  }>).map((row) => ({
    deviceId: row.device_id,
    deviceName: row.device_name || '未知设备',
    userAgent: row.user_agent || '',
    ip: row.ip || '',
    firstSeenAt: row.first_seen_at,
    lastLoginAt: row.last_login_at,
    lastSeenAt: row.last_seen_at,
    loginCount: Number(row.login_count) || 0,
  }));
};
