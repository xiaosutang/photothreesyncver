export const config = {
  runtime: 'edge',
};

const getAllowedHosts = (): string[] => {
  const raw = typeof process !== 'undefined' ? process.env.PROXY_ALLOWED_HOSTS : '';
  return (raw || '')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
};

const normalizeHost = (host: string): string =>
  host.toLowerCase().replace(/\.$/, '').replace(/^\[|\]$/g, '');

export const matchesAllowedHost = (host: string, allowedHosts: string[]): boolean => {
  const normalizedHost = normalizeHost(host);
  return allowedHosts.some((pattern) => {
    const normalizedPattern = pattern.toLowerCase().replace(/\.$/, '');
    return normalizedPattern === normalizedHost
      || (normalizedPattern.startsWith('*.') && normalizedHost.endsWith(normalizedPattern.slice(1)));
  });
};

export const isPrivateHost = (hostname: string): boolean => {
  const host = normalizeHost(hostname);

  if (host === 'localhost' || host.endsWith('.localhost') || host === '0.0.0.0') {
    return true;
  }

  if (host.includes(':')) {
    return host === '::'
      || host === '::1'
      || host === '0:0:0:0:0:0:0:1'
      || host.startsWith('::ffff:')
      || host.startsWith('fc')
      || host.startsWith('fd')
      || host.startsWith('fe80:');
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    const [a, b] = host.split('.').map(Number);
    return a === 10
      || a === 127
      || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 168)
      || (a === 100 && b >= 64 && b <= 127);
  }

  return false;
};

export const validateProxyTarget = (
  target: URL,
  allowedHosts: string[]
): { status: number; message: string } | null => {
  if (target.protocol !== "http:" && target.protocol !== "https:") {
    return { status: 400, message: "Only http and https targets are allowed." };
  }
  const hostname = target.hostname.toLowerCase();
  if (allowedHosts.length > 0 && !matchesAllowedHost(hostname, allowedHosts)) {
    return { status: 403, message: "Target host is not allowed." };
  }
  if (isPrivateHost(hostname) && !matchesAllowedHost(hostname, allowedHosts)) {
    return { status: 403, message: "Private or local targets are not allowed." };
  }
  return null;
};

const CORS_ERROR_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Content-Type": "text/plain; charset=utf-8",
};

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const MAX_REDIRECTS = 4;
const FORWARD_REQUEST_HEADERS = [
  "authorization",
  "content-type",
  "depth",
  "if-match",
  "if-none-match",
  "accept-encoding",
  "accept-language",
  "accept",
];

const buildForwardHeaders = (source: Headers, targetUrl: URL, originalHost: string): Headers => {
  const headers = new Headers();
  for (const [key, value] of source.entries()) {
    const lower = key.toLowerCase();
    if (!FORWARD_REQUEST_HEADERS.includes(lower)) continue;
    if (lower === "authorization" && targetUrl.host.toLowerCase() !== originalHost) continue;
    headers.set(key, value);
  }
  return headers;
};

export default async function handler(request: Request) {
  // Handle preflight OPTIONS request
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS, PROPFIND, PROPPATCH, MKCOL, COPY, MOVE, LOCK, UNLOCK",
        "Access-Control-Allow-Headers": "Authorization, Content-Type, Depth, X-Requested-With, If-Match, If-None-Match",
        "Access-Control-Max-Age": "86400",
      },
    });
  }

  // Get WebDAV URL from query parameters
  const urlObj = new URL(request.url);
  const targetUrl = urlObj.searchParams.get("url");

  if (!targetUrl) {
    return new Response("Missing target 'url' query parameter.", {
      status: 400,
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  }

  let target: URL;
  try {
    target = new URL(targetUrl);
  } catch {
    return new Response("Invalid target 'url'.", {
      status: 400,
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  }

  if (target.protocol !== "http:" && target.protocol !== "https:") {
    return new Response("Only http and https targets are allowed.", {
      status: 400,
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  }

  const allowedHosts = getAllowedHosts();
  const initialError = validateProxyTarget(target, allowedHosts);
  if (initialError) {
    return new Response(initialError.message, {
      status: initialError.status,
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  }

  try {
    const method = request.method;
    let bodyBuffer: ArrayBuffer | null = null;
    if (method !== "GET" && method !== "HEAD" && request.body) {
      bodyBuffer = await request.arrayBuffer();
    }

    let currentUrl = target;
    let currentMethod = method;
    let response: Response | null = null;

    for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount += 1) {
      const fetchOptions: RequestInit = {
        method: currentMethod,
        headers: buildForwardHeaders(request.headers, currentUrl, target.host.toLowerCase()),
        redirect: "manual",
      };
      if (currentMethod !== "GET" && currentMethod !== "HEAD" && bodyBuffer) {
        fetchOptions.body = bodyBuffer;
      }

      const res = await fetch(currentUrl.toString(), fetchOptions);
      if (!REDIRECT_STATUSES.has(res.status)) {
        response = res;
        break;
      }

      const location = res.headers.get("location");
      if (!location) {
        response = res;
        break;
      }
      if (res.body) {
        try { await res.body.cancel(); } catch { /* ignore */ }
      }
      if (redirectCount === MAX_REDIRECTS) {
        return new Response("Too many redirects.", { status: 502, headers: CORS_ERROR_HEADERS });
      }

      let nextUrl: URL;
      try {
        nextUrl = new URL(location, currentUrl);
      } catch {
        return new Response("Invalid redirect location.", { status: 502, headers: CORS_ERROR_HEADERS });
      }
      const redirectError = validateProxyTarget(nextUrl, allowedHosts);
      if (redirectError) {
        return new Response(redirectError.message, { status: redirectError.status, headers: CORS_ERROR_HEADERS });
      }

      if (res.status === 303 || ((res.status === 301 || res.status === 302) && currentMethod === "POST")) {
        currentMethod = "GET";
        bodyBuffer = null;
      }
      currentUrl = nextUrl;
    }

    if (!response) {
      return new Response("Too many redirects.", { status: 502, headers: CORS_ERROR_HEADERS });
    }

    // Copy response headers and apply CORS
    const responseHeaders = new Headers();
    for (const [key, value] of response.headers.entries()) {
      if (!["content-security-policy", "access-control-allow-origin", "content-encoding", "content-length", "transfer-encoding", "connection"].includes(key.toLowerCase())) {
        responseHeaders.set(key, value);
      }
    }

    responseHeaders.set("Access-Control-Allow-Origin", "*");
    responseHeaders.set("Access-Control-Allow-Headers", "*");
    responseHeaders.set("Access-Control-Allow-Methods", "*");

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    });
  } catch (err: any) {
    return new Response(`Proxy error: ${err.message || err}`, {
      status: 500,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Content-Type": "text/plain; charset=utf-8"
      },
    });
  }
}

