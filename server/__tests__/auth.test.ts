import { beforeAll, describe, expect, it } from 'vitest';
import {
  generateRefreshToken,
  hashPassword,
  hashRefreshToken,
  signAccessToken,
  verifyAccessToken,
  verifyPassword,
} from '../auth';

beforeAll(() => {
  process.env.AUTH_SECRET = 'test-secret-at-least-16-chars-long';
});

describe('server auth helpers', () => {
  it('hashes and verifies passwords with scrypt', () => {
    const hash = hashPassword('password123');
    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(verifyPassword('password123', hash)).toBe(true);
    expect(verifyPassword('wrong-password', hash)).toBe(false);
    expect(verifyPassword('password123', 'broken')).toBe(false);
  });

  it('signs and verifies access tokens', () => {
    const { token, expiresIn } = signAccessToken('11111111-1111-1111-1111-111111111111');
    expect(expiresIn).toBeGreaterThan(0);
    expect(verifyAccessToken(token)?.userId).toBe('11111111-1111-1111-1111-111111111111');
    expect(verifyAccessToken(`${token}tampered`)).toBeNull();
  });

  it('hashes refresh tokens deterministically', () => {
    const token = generateRefreshToken();
    expect(token).toHaveLength(96);
    expect(hashRefreshToken(token)).toBe(hashRefreshToken(token));
    expect(hashRefreshToken(token)).not.toBe(hashRefreshToken(generateRefreshToken()));
  });
});
