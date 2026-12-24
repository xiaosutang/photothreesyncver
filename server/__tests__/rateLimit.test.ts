import { beforeEach, describe, expect, it } from 'vitest';
import {
  RATE_LIMIT_BLOCK_MS,
  RATE_LIMIT_MAX_FAILURES,
  RATE_LIMIT_WINDOW_MS,
  buildRateLimitKey,
  checkRateLimit,
  clearRateLimit,
  recordRateLimitFailure,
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
});
