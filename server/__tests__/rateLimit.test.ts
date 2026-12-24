import { beforeEach, describe, expect, it } from 'vitest';
import {
  RATE_LIMIT_BLOCK_MS,
  RATE_LIMIT_MAX_FAILURES,
  RATE_LIMIT_WINDOW_MS,
  buildRateLimitKey,
  buildRateLimitKeys,
  checkRateLimit,
  checkRateLimitShared,
  clearRateLimit,
  clearRateLimitShared,
  recordRateLimitFailure,
  recordRateLimitFailureShared,
  resetRateLimitsForTests,
} from '../rateLimit';

beforeEach(() => {
  resetRateLimitsForTests();
});

describe('login/register rate limit', () => {
  it('blocks after reaching the max failure count and reports retry-after', () => {
    const key = buildRateLimitKey('1.2.3.4', 'Alice');
    const now = 1_000_000;
    for (let i = 0; i < RATE_LIMIT_MAX_FAILURES - 1; i += 1) {
      recordRateLimitFailure(key, now);
    }
    expect(checkRateLimit(key, now).blocked).toBe(false);

    recordRateLimitFailure(key, now);
    const blocked = checkRateLimit(key, now + 1000);
    expect(blocked.blocked).toBe(true);
    expect(blocked.retryAfterSeconds).toBe(Math.ceil((RATE_LIMIT_BLOCK_MS - 1000) / 1000));
  });

  it('expires failures after the window and clears on success', () => {
    const key = buildRateLimitKey(null, 'Bob');
    const now = 2_000_000;
    for (let i = 0; i < RATE_LIMIT_MAX_FAILURES; i += 1) {
      recordRateLimitFailure(key, now);
    }
    expect(checkRateLimit(key, now + RATE_LIMIT_WINDOW_MS + 1).blocked).toBe(false);

    recordRateLimitFailure(key, now + RATE_LIMIT_WINDOW_MS + 2);
    clearRateLimit(key);
    expect(checkRateLimit(key, now + RATE_LIMIT_WINDOW_MS + 2).blocked).toBe(false);
  });

  it('normalizes keys by ip and lowercase username', () => {
    expect(buildRateLimitKey('10.0.0.1', ' Alice ')).toBe('10.0.0.1:alice');
    expect(buildRateLimitKey(null, 'Bob')).toBe('unknown:bob');
  });

  it('shares an IP-only bucket across usernames to prevent username switching bypass', () => {
    const aliceKeys = buildRateLimitKeys('10.0.0.1', 'alice');
    const bobKeys = buildRateLimitKeys('10.0.0.1', 'bob');
    expect(aliceKeys).toContain('10.0.0.1:*');
    expect(bobKeys).toContain('10.0.0.1:*');

    const now = 3_000_000;
    for (let i = 0; i < RATE_LIMIT_MAX_FAILURES; i += 1) {
      aliceKeys.forEach((key) => recordRateLimitFailure(key, now));
    }
    expect(aliceKeys.some((key) => checkRateLimit(key, now).blocked)).toBe(true);
    expect(bobKeys.some((key) => checkRateLimit(key, now).blocked)).toBe(true);
    expect(buildRateLimitKeys('10.0.0.2', 'alice').some((key) => checkRateLimit(key, now).blocked)).toBe(false);
  });

  it('supports a shared database-backed limiter with the same blocked semantics', async () => {
    const calls: string[] = [];
    const now = 4_000_000;
    const sql = (async (strings: TemplateStringsArray) => {
      const text = strings.join(' ');
      calls.push(text);
      if (text.includes('create table')) return [];
      if (text.includes('select failures')) {
        return [{
          failures: 10,
          first_failure_at: new Date(now - 1000).toISOString(),
          blocked_until: new Date(now + 30_000).toISOString(),
        }];
      }
      return [];
    }) as any;

    const status = await checkRateLimitShared(sql, ['10.0.0.1:*'], now);
    expect(status.blocked).toBe(true);
    expect(status.retryAfterSeconds).toBe(30);

    await recordRateLimitFailureShared(sql, ['10.0.0.1:*']);
    await clearRateLimitShared(sql, ['10.0.0.1:*']);
    expect(calls.some((call) => call.includes('insert into auth_rate_limits'))).toBe(true);
    expect(calls.some((call) => call.includes('delete from auth_rate_limits'))).toBe(true);
  });
});
