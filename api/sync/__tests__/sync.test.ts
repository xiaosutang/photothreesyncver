import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const calls: string[] = [];
  const state: { onQuery: (text: string) => Promise<any[]> } = {
    onQuery: async () => [],
  };
  const fn = vi.fn((strings: TemplateStringsArray) => {
    const text = strings.join(' ');
    calls.push(text);
    return state.onQuery(text);
  });
  return { calls, state, fn };
});

vi.mock('../../../server/db', () => ({
  HISTORY_LIMIT: 20,
  getSql: () => mocks.fn,
}));

vi.mock('../../../server/auth', () => ({
  authenticate: () => ({ userId: '11111111-1111-1111-1111-111111111111' }),
}));

import syncHandler from '../index';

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

const createPutRequest = () => ({
  method: 'PUT',
  headers: { authorization: 'Bearer test' },
  body: {
    baseRevision: 0,
    data: { albums: [] },
    deviceId: 'device-1',
  },
});

beforeEach(() => {
  mocks.calls.length = 0;
  mocks.state.onQuery = async () => [];
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('sync PUT handler', () => {
  it('creates an initial library row when none exists and baseRevision is 0', async () => {
    mocks.state.onQuery = async (text) => {
      if (text.includes('update libraries')) return [];
      if (text.includes('from libraries')) return [];
      if (text.includes('insert into libraries')) {
        return [{ revision: '1', updated_at: '2026-12-24T00:00:00.000Z' }];
      }
      if (text.includes('delete from library_history')) return [];
      return [];
    };
    const res = createResponse();
    await syncHandler(createPutRequest() as any, res);
    expect(res.statusCode).toBe(200);
    expect(res.body.revision).toBe(1);
    expect(mocks.calls.some((call) => call.includes('insert into libraries'))).toBe(true);
  });

  it('still returns success when history cleanup fails after the data is committed', async () => {
    mocks.state.onQuery = async (text) => {
      if (text.includes('update libraries')) {
        return [{ revision: '2', updated_at: '2026-12-24T00:00:00.000Z' }];
      }
      if (text.includes('delete from library_history')) {
        throw new Error('cleanup failed');
      }
      return [];
    };
    const res = createResponse();
    await syncHandler(createPutRequest() as any, res);
    expect(res.statusCode).toBe(200);
    expect(res.body.revision).toBe(2);
  });
});
