import { NextResponse } from 'next/server';
import { authenticatedClient, sameOrigin } from '../../../server/supabase';

export const runtime = 'nodejs';

export async function POST(request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
  try {
    const { supabase, user } = await authenticatedClient();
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
    const { data, error } = await supabase.from('furai_study_sessions').insert({
      user_id: user.id, mode, status, sprint_number: sprint,
      planned_duration_sec: planned, actual_duration_sec: actual,
      upright_seconds: upright, slouch_seconds: slouch,
      upright_score: score, slouch_alert_count: alerts,
    }).select('id').single();
    if (error) throw error;
    return NextResponse.json({ id: data.id });
  } catch (error) {
    console.error('Session save failed', error);
    return NextResponse.json({ error: 'Session unavailable' }, { status: 503 });
  }
}
