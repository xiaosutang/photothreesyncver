import type { VercelRequest, VercelResponse } from '@vercel/node';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
};

export const applyCors = (res: VercelResponse): void => {
  Object.entries(CORS_HEADERS).forEach(([key, value]) => res.setHeader(key, value));
};

export const handlePreflight = (req: VercelRequest, res: VercelResponse): boolean => {
  applyCors(res);
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return true;
  }
  return false;
};

export const sendJson = (res: VercelResponse, status: number, body: unknown): void => {
  applyCors(res);
  res.status(status).json(body);
};

export const sendError = (res: VercelResponse, status: number, message: string, code?: string): void => {
  sendJson(res, status, { error: message, ...(code ? { code } : {}) });
};

export const readJsonBody = (req: VercelRequest): Record<string, unknown> => {
  const raw = req.body;
  if (raw === undefined || raw === null || raw === '') return {};
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? parsed as Record<string, unknown>
        : {};
    } catch {
      return {};
    }
  }
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  return {};
};

export const getQueryValue = (req: VercelRequest, key: string): string | undefined => {
  const value = req.query?.[key];
  if (Array.isArray(value)) return value[0];
  return typeof value === 'string' ? value : undefined;
};

export const methodNotAllowed = (res: VercelResponse, allowed: string[]): void => {
  res.setHeader('Allow', allowed.join(', '));
  sendError(res, 405, 'Method not allowed');
};

export const isUniqueViolation = (error: unknown): boolean => {
  if (!error || typeof error !== 'object') return false;
  const record = error as Record<string, unknown>;
  return record.code === '23505';
};
