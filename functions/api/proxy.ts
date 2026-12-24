import { getAllowedHosts, handleProxyRequest } from '../../server/proxyCore.js';

export { isPrivateHost, matchesAllowedHost, validateProxyTarget } from '../../server/proxyCore.js';

export const onRequest = async (context: any) => {
  return handleProxyRequest(context.request, {
    allowedHosts: getAllowedHosts(context?.env?.PROXY_ALLOWED_HOSTS),
    allowedOrigins: getAllowedHosts(context?.env?.PROXY_ALLOWED_ORIGINS),
  });
};
