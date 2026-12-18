import { NextResponse } from 'next/server';
import { currentUser, sameOrigin } from '../../../server/auth';
import { sql } from '../../../server/db';

export const runtime = 'nodejs';

export async function PUT(request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
  try {
    const user = await currentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json();
    const sound = body.soundEnabled !== false;
    const sensitivity = ['low', 'medium', 'high'].includes(body.sensitivity) ? body.sensitivity : 'medium';
    const potato = body.potatoMode === true;
    await sql()`INSERT INTO furai_preferences (user_id, sound_enabled, sensitivity, potato_mode)
      VALUES (${user.id}, ${sound}, ${sensitivity}, ${potato})
      ON CONFLICT (user_id) DO UPDATE SET sound_enabled = EXCLUDED.sound_enabled,
      sensitivity = EXCLUDED.sensitivity, potato_mode = EXCLUDED.potato_mode, updated_at = NOW()`;
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Preferences update failed', error);
    return NextResponse.json({ error: 'Preferences unavailable' }, { status: 503 });
  }
}
