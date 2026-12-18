import { NextResponse } from 'next/server';
import { sql } from '../../../server/db';
import { createSession, currentUser, deleteSession, hashPassword, publicUser, sameOrigin, verifyPassword } from '../../../server/auth';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const user = await currentUser();
    return NextResponse.json({ user: user ? publicUser(user) : null });
  } catch (error) {
    console.error('Session lookup failed', error);
    return NextResponse.json({ error: 'Session unavailable' }, { status: 503 });
  }
}

export async function POST(request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || password.length > 128) {
    return NextResponse.json({ error: 'Use a valid email and a password of at least 12 characters.' }, { status: 400 });
  }
  if (!['register', 'login'].includes(body.mode)) return NextResponse.json({ error: 'Invalid mode' }, { status: 400 });

  try {
    let user;
    if (body.mode === 'register') {
      const name = String(body.name || '').trim().slice(0, 100);
      if (!name) return NextResponse.json({ error: 'Name is required' }, { status: 400 });
      const passwordHash = await hashPassword(password);
      const rows = await sql()`INSERT INTO furai_users (email, name, major, archetype, archetype_jp, password_hash)
        VALUES (${email}, ${name}, ${String(body.major || '').slice(0, 100)}, ${String(body.archetypeId || 'coder').slice(0, 30)}, ${String(body.archetypeJp || '自習').slice(0, 30)}, ${passwordHash})
        ON CONFLICT (email) DO NOTHING RETURNING *`;
      user = rows[0];
      if (!user) return NextResponse.json({ error: 'An account already exists for this email.' }, { status: 409 });
    } else {
      const rows = await sql()`SELECT * FROM furai_users WHERE email = ${email} LIMIT 1`;
      user = rows[0];
      if (!user || !(await verifyPassword(password, user.password_hash))) {
        return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
      }
    }
    await createSession(user.id);
    return NextResponse.json({ user: publicUser(user) });
  } catch (error) {
    console.error('Authentication failed', error);
    return NextResponse.json({ error: 'Authentication unavailable' }, { status: 503 });
  }
}

export async function DELETE(request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
  try {
    await deleteSession();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Logout failed', error);
    return NextResponse.json({ error: 'Logout unavailable' }, { status: 503 });
  }
}
