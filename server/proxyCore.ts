export interface ProxyTargetError {
  status: number;
  message: string;
}

export interface ProxyOptions {
  allowedHosts: string[];
  allowedOrigins?: string[];
  resolveHost?: (hostname: string) => Promise<string[]>;
  fetchImpl?: typeof fetch;
}

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const MAX_REDIRECTS = 4;
const FORWARD_REQUEST_HEADERS = [
  'authorization',
  'content-type',
  'depth',
  'if-match',
  'if-none-match',
  'accept-encoding',
  'accept-language',
  'accept',
];
const EXCLUDED_RESPONSE_HEADERS = new Set([
  'content-security-policy',
  'content-encoding',
  'content-length',
  'transfer-encoding',
  'connection',
  'set-cookie',
  'set-cookie2',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'upgrade',
]);
const PREFLIGHT_METHODS = 'GET, POST, PUT, DELETE, OPTIONS, PROPFIND, PROPPATCH, MKCOL, COPY, MOVE, LOCK, UNLOCK';
const PREFLIGHT_HEADERS = 'Authorization, Content-Type, Depth, X-Requested-With, If-Match, If-None-Match';

export const normalizeHost = (host: string): string =>
  host.toLowerCase().replace(/\.$/, '').replace(/^\[|\]$/g, '');

export const getAllowedHosts = (raw: string | null | undefined): string[] =>
  String(raw || '')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);

export const matchesAllowedHost = (host: string, allowedHosts: string[]): boolean => {
  const normalizedHost = normalizeHost(host);
  return allowedHosts.some((pattern) => {
    const normalizedPattern = pattern.toLowerCase().replace(/\.$/, '');
    return normalizedPattern === normalizedHost
      || (normalizedPattern.startsWith('*.') && normalizedHost.endsWith(normalizedPattern.slice(1)));
  });
};

const parseIpv4 = (host: string): number[] | null => {
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return null;
  const parts = host.split('.').map(Number);
  if (parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return null;
  return parts;
};

const isPrivateIpv4 = ([a, b, c]: number[]): boolean =>
  a === 0
  || a === 10
  || a === 127
  || (a === 100 && b >= 64 && b <= 127)
  || (a === 169 && b === 254)
  || (a === 172 && b >= 16 && b <= 31)
  || (a === 192 && b === 0 && (c === 0 || c === 2))
  || (a === 192 && b === 88 && c === 99)
  || (a === 192 && b === 168)
  || (a === 198 && (b === 18 || b === 19))
  || (a === 198 && b === 51 && c === 100)
  || (a === 203 && b === 0 && c === 113)
  || a >= 224;

const expandIpv6 = (input: string): number[] | null => {
  let host = input.toLowerCase().split('%')[0];
  if (host.includes('.')) {
    const lastColon = host.lastIndexOf(':');
    const ipv4 = parseIpv4(host.slice(lastColon + 1));
    if (!ipv4) return null;
    const high = ((ipv4[0] << 8) | ipv4[1]).toString(16);
    const low = ((ipv4[2] << 8) | ipv4[3]).toString(16);
    host = `${host.slice(0, lastColon)}:${high}:${low}`;
  }
  const sections = host.split('::');
  if (sections.length > 2) return null;
  const left = sections[0] ? sections[0].split(':') : [];
  const right = sections.length === 2 && sections[1] ? sections[1].split(':') : [];
  if (left.length + right.length > 8) return null;
  const zeros = sections.length === 2 ? 8 - left.length - right.length : 0;
  const groups = sections.length === 2
    ? [...left, ...Array.from({ length: zeros }, () => '0'), ...right]
    : left;
  if (groups.length !== 8) return null;
  const values = groups.map((group) => Number.parseInt(group, 16));
  if (values.some((value) => !Number.isInteger(value) || value < 0 || value > 0xffff)) return null;
  return values;
};

const ipv4FromGroups = (high: number, low: number): number[] => [
  (high >> 8) & 0xff,
  high & 0xff,
  (low >> 8) & 0xff,
  low & 0xff,
];

export const isPrivateHost = (hostname: string): boolean => {
  const host = normalizeHost(hostname).split('%')[0];

  if (
    host === 'localhost'
    || host.endsWith('.localhost')
    || host.endsWith('.local')
    || host === 'home.arpa'
    || host.endsWith('.home.arpa')
    || host.endsWith('.internal')
  ) {
    return true;
  }

  const ipv4 = parseIpv4(host);
  if (ipv4) return isPrivateIpv4(ipv4);

  if (host.includes(':')) {
    const groups = expandIpv6(host);
    if (!groups) return false;
    if (groups.every((group) => group === 0)) return true;
    if (groups.slice(0, 7).every((group) => group === 0) && groups[7] <= 1) return true;
    const first = groups[0];
    if ((first & 0xfe00) === 0xfc00) return true;
    if ((first & 0xffc0) === 0xfe80) return true;
    if ((first & 0xffc0) === 0xfec0) return true;
    if ((first & 0xff00) === 0xff00) return true;
    if (first === 0x2001 && (groups[1] === 0x0db8 || groups[1] === 0x0000)) return true;
    if (first === 0x0064 && groups[1] === 0xff9b) {
      return isPrivateIpv4(ipv4FromGroups(groups[6], groups[7]));
    }
    const isMapped = groups.slice(0, 5).every((group) => group === 0)
      && (groups[5] === 0xffff || groups[5] === 0);
    if (isMapped) return isPrivateIpv4(ipv4FromGroups(groups[6], groups[7]));
    return false;
  }

  return false;
};

const isIpLiteral = (hostname: string): boolean => {
  const host = normalizeHost(hostname);
  return parseIpv4(host) !== null || host.includes(':');
};

export const validateProxyTarget = (
  target: URL,
  allowedHosts: string[]
): ProxyTargetError | null => {
  if (target.protocol !== 'http:' && target.protocol !== 'https:') {
    return { status: 400, message: 'Only http and https targets are allowed.' };
  }
  const hostname = normalizeHost(target.hostname);
  if (allowedHosts.length > 0 && !matchesAllowedHost(hostname, allowedHosts)) {
    return { status: 403, message: 'Target host is not allowed.' };
  }
  if (isPrivateHost(hostname) && !matchesAllowedHost(hostname, allowedHosts)) {
    return { status: 403, message: 'Private or local targets are not allowed.' };
  }
  if (allowedHosts.length === 0) {
    return { status: 403, message: 'Proxy allowlist is not configured.' };
  }
  return null;
};

export const validateResolvedProxyTarget = async (
  target: URL,
  allowedHosts: string[],
  resolveHost?: (hostname: string) => Promise<string[]>
): Promise<ProxyTargetError | null> => {
  const basicError = validateProxyTarget(target, allowedHosts);
  if (basicError) return basicError;

  const hostname = normalizeHost(target.hostname);
  if (isIpLiteral(hostname) || !resolveHost) return null;

  let addresses: string[];
  try {
    addresses = await resolveHost(hostname);
  } catch {
    return { status: 502, message: 'Failed to resolve target host.' };
  }
  if (!Array.isArray(addresses) || addresses.length === 0) {
    return { status: 502, message: 'Failed to resolve target host.' };
  }
  if (addresses.some((address) => isPrivateHost(address))) {
    return { status: 403, message: 'Private or local targets are not allowed.' };
  }
  return null;
};

export const createDohResolver = (fetchImpl: typeof fetch = fetch) => async (hostname: string): Promise<string[]> => {
  const query = async (endpoint: string): Promise<string[]> => {
    const [aResponse, aaaaResponse] = await Promise.all([
      fetchImpl(`${endpoint}?name=${encodeURIComponent(hostname)}&type=A`, {
        headers: { accept: 'application/dns-json' },
      }),
      fetchImpl(`${endpoint}?name=${encodeURIComponent(hostname)}&type=AAAA`, {
        headers: { accept: 'application/dns-json' },
      }),
    ]);
    if (!aResponse.ok || !aaaaResponse.ok) throw new Error('DNS lookup failed');
    const [aBody, aaaaBody] = await Promise.all([
      aResponse.json() as Promise<{ Answer?: Array<{ type?: number; data?: string }> }>,
      aaaaResponse.json() as Promise<{ Answer?: Array<{ type?: number; data?: string }> }>,
    ]);
    return [...(aBody.Answer || []), ...(aaaaBody.Answer || [])]
      .filter((answer) => (answer.type === 1 || answer.type === 28) && typeof answer.data === 'string')
      .map((answer) => answer.data as string);
  };

  try {
    return await query('https://cloudflare-dns.com/dns-query');
  } catch {
    return await query('https://dns.google/resolve');
  }
};

const resolveAllowedOrigin = (request: Request, allowedOrigins: string[]): string | null => {
  const originHeader = request.headers.get('origin');
  if (!originHeader) return null;
  let normalizedOrigin: string;
  try {
    normalizedOrigin = new URL(originHeader).origin;
  } catch {
    return null;
  }
  try {
    if (normalizedOrigin === new URL(request.url).origin) return normalizedOrigin;
  } catch {
    return null;
  }
  return allowedOrigins.some((origin) => origin.toLowerCase() === normalizedOrigin.toLowerCase())
    ? normalizedOrigin
    : null;
};

const corsHeaders = (request: Request, allowedOrigins: string[]): Record<string, string> => {
  const origin = resolveAllowedOrigin(request, allowedOrigins);
  if (!origin) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    Vary: 'Origin',
  };
};

const textResponse = (
  request: Request,
  status: number,
  message: string,
  allowedOrigins: string[]
): Response => new Response(message, {
  status,
  headers: {
    'Content-Type': 'text/plain; charset=utf-8',
    ...corsHeaders(request, allowedOrigins),
  },
});

const buildForwardHeaders = (source: Headers, targetUrl: URL, originalUrl: URL): Headers => {
  const headers = new Headers();
  for (const [key, value] of source.entries()) {
    const lower = key.toLowerCase();
    if (!FORWARD_REQUEST_HEADERS.includes(lower)) continue;
    if (lower === 'authorization') {
      const sameHost = targetUrl.host.toLowerCase() === originalUrl.host.toLowerCase();
      const sameProtocol = targetUrl.protocol === originalUrl.protocol;
      if (!sameHost || !sameProtocol) continue;
    }
    headers.set(key, value);
  }
  return headers;
};

export const handleProxyRequest = async (
  request: Request,
  options: ProxyOptions
): Promise<Response> => {
  const allowedHosts = options.allowedHosts || [];
  const allowedOrigins = options.allowedOrigins || [];
  const fetchImpl = options.fetchImpl ?? fetch;
  const resolveHost = options.resolveHost ?? createDohResolver(fetchImpl);

  if (request.method === 'OPTIONS') {
    const originHeader = request.headers.get('origin');
    const allowedOrigin = resolveAllowedOrigin(request, allowedOrigins);
    if (originHeader && !allowedOrigin) {
      return textResponse(request, 403, 'Origin is not allowed.', allowedOrigins);
    }
    return new Response(null, {
      status: 204,
      headers: {
        ...(allowedOrigin ? { 'Access-Control-Allow-Origin': allowedOrigin, Vary: 'Origin' } : {}),
        'Access-Control-Allow-Methods': PREFLIGHT_METHODS,
        'Access-Control-Allow-Headers': PREFLIGHT_HEADERS,
        'Access-Control-Max-Age': '86400',
      },
    });
  }

  let requestUrl: URL;
  try {
    requestUrl = new URL(request.url);
  } catch {
    return textResponse(request, 400, 'Invalid request URL.', allowedOrigins);
  }
  const targetUrl = requestUrl.searchParams.get('url');
  if (!targetUrl) {
    return textResponse(request, 400, "Missing target 'url' query parameter.", allowedOrigins);
  }

  let target: URL;
  try {
    target = new URL(targetUrl);
  } catch {
    return textResponse(request, 400, "Invalid target 'url'.", allowedOrigins);
  }

  const initialError = await validateResolvedProxyTarget(target, allowedHosts, resolveHost);
  if (initialError) {
    return textResponse(request, initialError.status, initialError.message, allowedOrigins);
  }

  try {
    const method = request.method;
    let bodyBuffer: ArrayBuffer | null = null;
    if (method !== 'GET' && method !== 'HEAD' && request.body) {
      bodyBuffer = await request.arrayBuffer();
    }

    let currentUrl = target;
    let currentMethod = method;
    let response: Response | null = null;

    for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount += 1) {
      const fetchOptions: RequestInit = {
        method: currentMethod,
        headers: buildForwardHeaders(request.headers, currentUrl, target),
        redirect: 'manual',
      };
      if (currentMethod !== 'GET' && currentMethod !== 'HEAD' && bodyBuffer) {
        fetchOptions.body = bodyBuffer;
      }

      const res = await fetchImpl(currentUrl.toString(), fetchOptions);
      if (!REDIRECT_STATUSES.has(res.status)) {
        response = res;
        break;
      }

      const location = res.headers.get('location');
      if (!location) {
        response = res;
        break;
      }
      if (res.body) {
        try { await res.body.cancel(); } catch { /* ignore */ }
      }
      if (redirectCount === MAX_REDIRECTS) {
        return textResponse(request, 502, 'Too many redirects.', allowedOrigins);
      }

      let nextUrl: URL;
      try {
        nextUrl = new URL(location, currentUrl);
      } catch {
        return textResponse(request, 502, 'Invalid redirect location.', allowedOrigins);
      }
      const redirectError = await validateResolvedProxyTarget(nextUrl, allowedHosts, resolveHost);
      if (redirectError) {
        return textResponse(request, redirectError.status, redirectError.message, allowedOrigins);
      }

      if (res.status === 303 || ((res.status === 301 || res.status === 302) && currentMethod === 'POST')) {
        currentMethod = 'GET';
        bodyBuffer = null;
      }
      currentUrl = nextUrl;
    }

    if (!response) {
      return textResponse(request, 502, 'Too many redirects.', allowedOrigins);
    }

    const responseHeaders = new Headers();
    for (const [key, value] of response.headers.entries()) {
      const lower = key.toLowerCase();
      if (lower.startsWith('access-control-')) continue;
      if (EXCLUDED_RESPONSE_HEADERS.has(lower)) continue;
      responseHeaders.set(key, value);
    }
    const responseCors = corsHeaders(request, allowedOrigins);
    Object.entries(responseCors).forEach(([key, value]) => responseHeaders.set(key, value));

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error('Proxy error', error);
    return textResponse(request, 500, 'Proxy error.', allowedOrigins);
  }
};
