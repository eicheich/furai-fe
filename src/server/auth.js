import 'server-only';
import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies } from 'next/headers';
import { sql } from './db';

const scrypt = promisify(scryptCallback);
const COOKIE = 'furai_session';
const DAYS = 30;

export function publicUser(row) {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    major: row.major,
    archetypeId: row.archetype,
    archetypeJp: row.archetype_jp,
  };
}

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await scrypt(password, salt, 64);
  return `${salt}:${hash.toString('hex')}`;
}

export async function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, digest] = stored.split(':');
  const expected = Buffer.from(digest, 'hex');
  if (expected.length !== 64) return false;
  const actual = await scrypt(password, salt, 64);
  return timingSafeEqual(expected, actual);
}

export async function currentUser() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const hash = createHash('sha256').update(token).digest('hex');
  const rows = await sql()`
    SELECT u.* FROM furai_users u
    JOIN furai_auth_sessions s ON s.user_id = u.id
    WHERE s.token_hash = ${hash} AND s.expires_at > NOW()
    LIMIT 1
  `;
  return rows[0] || null;
}

export async function createSession(userId) {
  const token = randomBytes(32).toString('hex');
  const hash = createHash('sha256').update(token).digest('hex');
  await sql()`INSERT INTO furai_auth_sessions (user_id, token_hash, expires_at)
    VALUES (${userId}, ${hash}, NOW() + INTERVAL '30 days')`;
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: DAYS * 24 * 60 * 60,
  });
}

export async function deleteSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    const hash = createHash('sha256').update(token).digest('hex');
    await sql()`DELETE FROM furai_auth_sessions WHERE token_hash = ${hash}`;
  }
  jar.delete(COOKIE);
}

export function sameOrigin(request) {
  const origin = request.headers.get('origin');
  return !origin || origin === new URL(request.url).origin;
}
