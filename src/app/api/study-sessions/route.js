import { NextResponse } from 'next/server';
import { currentUser, sameOrigin } from '../../../server/auth';
import { sql } from '../../../server/db';

export const runtime = 'nodejs';

export async function POST(request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
  try {
    const user = await currentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json();
    const mode = body.mode === 'break' ? 'break' : 'focus';
    const status = body.status === 'skipped' ? 'skipped' : 'completed';
    const planned = Number(body.plannedDurationSec);
    const actual = Number(body.actualDurationSec);
    const upright = Number(body.uprightSeconds || 0);
    const slouch = Number(body.slouchSeconds || 0);
    const alerts = Number(body.slouchAlertCount || 0);
    const sprint = Number(body.sprintNumber || 1);
    if (![planned, actual, upright, slouch, alerts, sprint].every(Number.isInteger) ||
        planned < 1 || planned > 14400 || actual < 0 || actual > planned ||
        upright < 0 || slouch < 0 || alerts < 0 || sprint < 1 || upright + slouch > actual + 1) {
      return NextResponse.json({ error: 'Invalid session data' }, { status: 400 });
    }
    const score = upright + slouch > 0 ? Math.round(100 * upright / (upright + slouch)) : null;
    const rows = await sql()`INSERT INTO furai_study_sessions
      (user_id, mode, status, sprint_number, planned_duration_sec, actual_duration_sec, upright_seconds, slouch_seconds, upright_score, slouch_alert_count)
      VALUES (${user.id}, ${mode}, ${status}, ${sprint}, ${planned}, ${actual}, ${upright}, ${slouch}, ${score}, ${alerts}) RETURNING id`;
    return NextResponse.json({ id: rows[0].id });
  } catch (error) {
    console.error('Session save failed', error);
    return NextResponse.json({ error: 'Session unavailable' }, { status: 503 });
  }
}
