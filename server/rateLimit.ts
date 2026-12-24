import type { Sql } from './db.js';

interface AttemptRecord {
  failures: number;
  firstFailureAt: number;
  blockedUntil: number;
}

export const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
export const RATE_LIMIT_BLOCK_MS = 15 * 60 * 1000;
export const RATE_LIMIT_MAX_FAILURES = 10;
const MAX_TRACKED_KEYS = 5000;

const attempts = new Map<string, AttemptRecord>();

const pruneAttempts = (now: number): void => {
  if (attempts.size <= MAX_TRACKED_KEYS) return;
  attempts.forEach((record, key) => {
    if (record.blockedUntil <= now && now - record.firstFailureAt > RATE_LIMIT_WINDOW_MS) {
      attempts.delete(key);
    }
  });
};

export const buildRateLimitKey = (ip: string | null, username: string): string =>
  `${ip || 'unknown'}:${username.trim().toLowerCase()}`;

export const buildRateLimitKeys = (ip: string | null, username: string): string[] => {
  const ipBucket = `${ip || 'unknown'}:*`;
  const userBucket = buildRateLimitKey(ip, username);
  return userBucket === ipBucket ? [userBucket] : [userBucket, ipBucket];
};

export const checkRateLimit = (
  key: string,
  now = Date.now()
): { blocked: boolean; retryAfterSeconds: number } => {
  const record = attempts.get(key);
  if (!record) return { blocked: false, retryAfterSeconds: 0 };
  if (now - record.firstFailureAt > RATE_LIMIT_WINDOW_MS) {
    attempts.delete(key);
    return { blocked: false, retryAfterSeconds: 0 };
  }
  if (record.blockedUntil > now) {
    return {
      blocked: true,
      retryAfterSeconds: Math.max(1, Math.ceil((record.blockedUntil - now) / 1000)),
    };
  }
  return { blocked: false, retryAfterSeconds: 0 };
};

export const recordRateLimitFailure = (key: string, now = Date.now()): void => {
  const record = attempts.get(key);
  if (!record || now - record.firstFailureAt > RATE_LIMIT_WINDOW_MS) {
    attempts.set(key, { failures: 1, firstFailureAt: now, blockedUntil: 0 });
  } else {
    record.failures += 1;
    if (record.failures >= RATE_LIMIT_MAX_FAILURES) {
      record.blockedUntil = now + RATE_LIMIT_BLOCK_MS;
    }
  }
  pruneAttempts(now);
};

export const clearRateLimit = (key: string): void => {
  attempts.delete(key);
};

export const resetRateLimitsForTests = (): void => {
  attempts.clear();
};

let sharedTableEnsured = false;

const ensureRateLimitTable = async (sql: Sql): Promise<void> => {
  if (sharedTableEnsured) return;
  await sql`
    create table if not exists auth_rate_limits (
      rate_key text primary key,
      failures integer not null default 0,
      first_failure_at timestamptz not null default now(),
      blocked_until timestamptz
    )
  `;
  sharedTableEnsured = true;
};

export interface SharedRateLimitResult {
  blocked: boolean;
  retryAfterSeconds: number;
  available: boolean;
}

export const checkRateLimitShared = async (
  sql: Sql,
  keys: string[],
  now = Date.now()
): Promise<SharedRateLimitResult> => {
  try {
    await ensureRateLimitTable(sql);
    let maxRetryAfter = 0;
    for (const key of keys) {
      const rows = await sql`
        select failures, first_failure_at, blocked_until
        from auth_rate_limits
        where rate_key = ${key}
        limit 1
      `;
      const row = rows[0] as {
        failures: number | string;
        first_failure_at: string;
        blocked_until: string | null;
      } | undefined;
      if (!row) continue;
      const firstFailureAt = new Date(row.first_failure_at).getTime();
      if (!Number.isFinite(firstFailureAt) || now - firstFailureAt > RATE_LIMIT_WINDOW_MS) continue;
      const blockedUntil = row.blocked_until ? new Date(row.blocked_until).getTime() : 0;
      if (Number.isFinite(blockedUntil) && blockedUntil > now) {
        maxRetryAfter = Math.max(maxRetryAfter, Math.ceil((blockedUntil - now) / 1000));
      }
    }
    if (maxRetryAfter > 0) {
      return { blocked: true, retryAfterSeconds: Math.max(1, maxRetryAfter), available: true };
    }
    return { blocked: false, retryAfterSeconds: 0, available: true };
  } catch (error) {
    console.error('shared rate limit check failed', error);
    return { blocked: false, retryAfterSeconds: 0, available: false };
  }
};

export const recordRateLimitFailureShared = async (
  sql: Sql,
  keys: string[]
): Promise<void> => {
  try {
    await ensureRateLimitTable(sql);
    for (const key of keys) {
      await sql`
        insert into auth_rate_limits (rate_key, failures, first_failure_at, blocked_until)
        values (${key}, 1, now(), null)
        on conflict (rate_key) do update set
          failures = case
            when auth_rate_limits.first_failure_at < now() - (${RATE_LIMIT_WINDOW_MS}::int * interval '1 millisecond')
              then 1
            else auth_rate_limits.failures + 1
          end,
          first_failure_at = case
            when auth_rate_limits.first_failure_at < now() - (${RATE_LIMIT_WINDOW_MS}::int * interval '1 millisecond')
              then now()
            else auth_rate_limits.first_failure_at
          end,
          blocked_until = case
            when (
              case
                when auth_rate_limits.first_failure_at < now() - (${RATE_LIMIT_WINDOW_MS}::int * interval '1 millisecond')
                  then 1
                else auth_rate_limits.failures + 1
              end
            ) >= ${RATE_LIMIT_MAX_FAILURES}
              then now() + (${RATE_LIMIT_BLOCK_MS}::int * interval '1 millisecond')
            else auth_rate_limits.blocked_until
          end
      `;
    }
  } catch (error) {
    console.error('shared rate limit record failed', error);
  }
};

export const clearRateLimitShared = async (sql: Sql, keys: string[]): Promise<void> => {
  try {
    await ensureRateLimitTable(sql);
    for (const key of keys) {
      await sql`delete from auth_rate_limits where rate_key = ${key}`;
    }
  } catch (error) {
    console.error('shared rate limit clear failed', error);
  }
};
