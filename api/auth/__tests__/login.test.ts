import { beforeEach, describe, expect, it, vi } from 'vitest';

const verifyPasswordSpy = vi.hoisted(() => vi.fn());

vi.mock('../../../server/db', () => ({
  getSql: vi.fn(() => {
    throw new Error('database should not be reached');
  }),
}));

vi.mock('../../../server/auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../server/auth')>();
  return {
    ...actual,
    verifyPassword: verifyPasswordSpy,
  };
});

import loginHandler from '../login';
import { resetRateLimitsForTests } from '../../../server/rateLimit';

const createResponse = () => {
  const res: any = {
    statusCode: 200,
    body: null,
    headers: {} as Record<string, string>,
    setHeader(key: string, value: string) {
      this.headers[key] = value;
      return this;
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(body: unknown) {
      this.body = body;
      return this;
    },
    end() {
      return this;
    },
  };
  return res;
};

beforeEach(() => {
  resetRateLimitsForTests();
  verifyPasswordSpy.mockReset();
});

describe('login handler validation', () => {
  it('rejects oversized passwords before hashing or querying the database', async () => {
    const req: any = {
      method: 'POST',
      headers: { 'x-real-ip': '1.2.3.4' },
      body: { username: 'alice', password: 'x'.repeat(200000) },
    };
    const res = createResponse();
    await loginHandler(req, res);
    expect(res.statusCode).toBe(400);
    expect(verifyPasswordSpy).not.toHaveBeenCalled();
  });
});
