import { describe, expect, it, vi } from 'vitest';
import { handleProxyRequest, isPrivateHost } from '../proxyCore';

const publicResolver = async () => ['93.184.216.34'];

describe('proxy core security', () => {
  it('blocks IPv6 special ranges and private IPv4-mapped addresses', () => {
    expect(isPrivateHost('fec0::1')).toBe(true);
    expect(isPrivateHost('ff02::1')).toBe(true);
    expect(isPrivateHost('::ffff:127.0.0.1')).toBe(true);
    expect(isPrivateHost('2001:db8::1')).toBe(true);
    expect(isPrivateHost('2606:4700:4700::1111')).toBe(false);
  });

  it('requires an allowlist and rejects private DNS results before fetching', async () => {
    const fetchImpl = vi.fn();
    const missingAllowlist = await handleProxyRequest(
      new Request('https://app.example/api/proxy?url=https%3A%2F%2Fexample.com%2Fx'),
      { allowedHosts: [], fetchImpl: fetchImpl as unknown as typeof fetch }
    );
    expect(missingAllowlist.status).toBe(403);
    expect(await missingAllowlist.text()).toBe('Proxy allowlist is not configured.');

    const dnsResult = await handleProxyRequest(
      new Request('https://app.example/api/proxy?url=https%3A%2F%2Flocaltest.me%2Fx'),
      {
        allowedHosts: ['localtest.me'],
        resolveHost: async () => ['127.0.0.1'],
        fetchImpl: fetchImpl as unknown as typeof fetch,
      }
    );
    expect(dnsResult.status).toBe(403);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('filters set-cookie and does not expose wildcard CORS headers', async () => {
    const fetchImpl = vi.fn(async () => new Response('ok', {
      status: 200,
      headers: {
        'content-type': 'text/plain',
        'set-cookie': 'sid=evil; Path=/',
      },
    }));
    const request = new Request('https://app.example/api/proxy?url=https%3A%2F%2Fdav.example.com%2Fa', {
      headers: { origin: 'https://app.example' },
    });
    const response = await handleProxyRequest(request, {
      allowedHosts: ['dav.example.com'],
      resolveHost: publicResolver,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(response.headers.get('access-control-allow-origin')).toBe('https://app.example');
    expect(response.headers.get('access-control-allow-origin')).not.toBe('*');
  });

  it('strips Authorization when a redirect downgrades https to http', async () => {
    const seenHeaders: Array<Headers> = [];
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      seenHeaders.push(new Headers(init?.headers));
      const url = String(input);
      if (url === 'https://dav.example.com/a') {
        return new Response(null, { status: 302, headers: { location: 'http://dav.example.com/b' } });
      }
      return new Response('done', { status: 200 });
    });
    const request = new Request('https://app.example/api/proxy?url=https%3A%2F%2Fdav.example.com%2Fa', {
      headers: { authorization: 'Bearer secret-token' },
    });
    const response = await handleProxyRequest(request, {
      allowedHosts: ['dav.example.com'],
      resolveHost: publicResolver,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(response.status).toBe(200);
    expect(seenHeaders).toHaveLength(2);
    expect(seenHeaders[0].get('authorization')).toBe('Bearer secret-token');
    expect(seenHeaders[1].get('authorization')).toBeNull();
  });

  it('rejects cross-origin preflight requests and allows same-origin preflight', async () => {
    const evil = await handleProxyRequest(
      new Request('https://app.example/api/proxy', {
        method: 'OPTIONS',
        headers: { origin: 'https://evil.example' },
      }),
      { allowedHosts: ['dav.example.com'] }
    );
    expect(evil.status).toBe(403);
    expect(evil.headers.get('access-control-allow-origin')).toBeNull();

    const sameOrigin = await handleProxyRequest(
      new Request('https://app.example/api/proxy', {
        method: 'OPTIONS',
        headers: { origin: 'https://app.example' },
      }),
      { allowedHosts: ['dav.example.com'] }
    );
    expect(sameOrigin.status).toBe(204);
    expect(sameOrigin.headers.get('access-control-allow-origin')).toBe('https://app.example');
  });
});
