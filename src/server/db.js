import 'server-only';
import { neon } from '@neondatabase/serverless';

let query;
export function sql() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not configured');
  query ??= neon(process.env.DATABASE_URL);
  return query;
}
