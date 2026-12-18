import { NextResponse } from 'next/server';
import { currentUser, publicUser, sameOrigin } from '../../../server/auth';
import { sql } from '../../../server/db';

export const runtime = 'nodejs';

export async function PATCH(request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
  try {
    const user = await currentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json();
    if (body.email && body.email.trim().toLowerCase() !== user.email) {
      return NextResponse.json({ error: 'Email changes are not supported yet.' }, { status: 400 });
    }
    const name = String(body.name || user.name).trim().slice(0, 100);
    const major = String(body.major ?? user.major ?? '').trim().slice(0, 100);
    const archetype = String(body.archetype ?? user.archetype).slice(0, 30);
    const archetypeJp = String(body.archetypeJp ?? user.archetype_jp).slice(0, 30);
    if (!name) return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    const rows = await sql()`UPDATE furai_users SET name = ${name}, major = ${major}, archetype = ${archetype}, archetype_jp = ${archetypeJp}, updated_at = NOW() WHERE id = ${user.id} RETURNING *`;
    return NextResponse.json({ user: publicUser(rows[0]) });
  } catch (error) {
    console.error('Profile update failed', error);
    return NextResponse.json({ error: 'Profile unavailable' }, { status: 503 });
  }
}
