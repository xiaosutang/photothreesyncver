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
