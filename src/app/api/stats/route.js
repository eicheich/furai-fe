import { NextResponse } from 'next/server';
import { currentUser } from '../../../server/auth';
import { sql } from '../../../server/db';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const user = await currentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rows = await sql()`SELECT
      COUNT(*) FILTER (WHERE mode = 'focus' AND status = 'completed' AND actual_duration_sec >= planned_duration_sec) AS total_sprints,
      ROUND(AVG(upright_score)) AS avg_score,
      COUNT(DISTINCT created_at::date) FILTER (WHERE mode = 'focus' AND status = 'completed') AS active_days
      FROM furai_study_sessions WHERE user_id = ${user.id}`;
    return NextResponse.json({ ...rows[0], streak_days: rows[0].active_days });
  } catch (error) {
    console.error('Stats lookup failed', error);
    return NextResponse.json({ error: 'Stats unavailable' }, { status: 503 });
  }
}
