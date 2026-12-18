import { NextResponse } from 'next/server';
import { currentUser, sameOrigin } from '../../../server/auth';
import { sql } from '../../../server/db';

export const runtime = 'nodejs';

export async function DELETE(request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
  try {
    const user = await currentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await sql().transaction([
      sql()`DELETE FROM furai_study_sessions WHERE user_id = ${user.id}`,
      sql()`DELETE FROM furai_calibrations WHERE user_id = ${user.id}`,
      sql()`DELETE FROM furai_preferences WHERE user_id = ${user.id}`,
    ]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Data reset failed', error);
    return NextResponse.json({ error: 'Data reset unavailable' }, { status: 503 });
  }
}
