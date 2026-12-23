import { neon } from '@neondatabase/serverless';

export type Sql = ReturnType<typeof neon>;

let cached: { url: string; sql: Sql } | null = null;

export const getSql = (): Sql => {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is not configured');
  }
  if (!cached || cached.url !== url) {
    cached = { url, sql: neon(url) };
  }
  return cached.sql;
};

export const HISTORY_LIMIT = 20;
