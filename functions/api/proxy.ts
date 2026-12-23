const getAllowedHosts = (context: any): string[] => {
  const raw = context?.env?.PROXY_ALLOWED_HOSTS;
  return String(raw || '')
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

export const onRequest = async (context: any) => {
  const { request } = context;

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

  // Get WebDAV URL from query parameters or headers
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

  const hostname = target.hostname.toLowerCase();
  const allowedHosts = getAllowedHosts(context);
  if (allowedHosts.length > 0 && !matchesAllowedHost(hostname, allowedHosts)) {
    return new Response("Target host is not allowed.", {
      status: 403,
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  }

  if (isPrivateHost(hostname) && !matchesAllowedHost(hostname, allowedHosts)) {
    return new Response("Private or local targets are not allowed.", {
      status: 403,
      headers: { "Access-Control-Allow-Origin": "*" },
    });
  }

  try {
    // Clone headers to avoid modifying original request headers
    const newHeaders = new Headers();
    
    // Copy allowlisted headers
    const headersToForward = [
      "authorization",
      "content-type",
      "depth",
      "if-match",
      "if-none-match",
      "accept-encoding",
      "accept-language",
      "accept"
    ];

    for (const [key, value] of request.headers.entries()) {
      if (headersToForward.includes(key.toLowerCase())) {
        newHeaders.set(key, value);
      }
    }

    // Set origin header if needed or let fetch handle it
    const fetchOptions: RequestInit = {
      method: request.method,
      headers: newHeaders,
      redirect: "follow",
    };

    // Forward request body for writing/uploading (PUT / POST)
    if (request.method !== "GET" && request.method !== "HEAD" && request.body) {
      fetchOptions.body = request.body;
    }

    const response = await fetch(targetUrl, fetchOptions);

    // Copy response headers and apply CORS
    const responseHeaders = new Headers();
    for (const [key, value] of response.headers.entries()) {
      // Avoid copying strict security headers that may conflict
      if (!["content-security-policy", "access-control-allow-origin", "content-encoding", "content-length", "transfer-encoding", "connection"].includes(key.toLowerCase())) {
        responseHeaders.set(key, value);
      }
    }
    
    // Ensure CORS headers are present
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
};

