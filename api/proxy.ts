import { getAllowedHosts, handleProxyRequest } from '../server/proxyCore.js';

export const config = {
  runtime: 'edge',
};

export { isPrivateHost, matchesAllowedHost, validateProxyTarget } from '../server/proxyCore.js';

export default async function handler(request: Request) {
  return handleProxyRequest(request, {
    allowedHosts: getAllowedHosts(typeof process !== 'undefined' ? process.env.PROXY_ALLOWED_HOSTS : ''),
    allowedOrigins: getAllowedHosts(typeof process !== 'undefined' ? process.env.PROXY_ALLOWED_ORIGINS : ''),
  });
}
