import { NextResponse } from 'next/server';
import { authenticatedClient } from '../../../server/supabase';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const { supabase, user } = await authenticatedClient();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { data, error } = await supabase.from('furai_user_stats')
      .select('total_sprints, avg_score, active_days').eq('user_id', user.id).maybeSingle();
    if (error) throw error;
    return NextResponse.json({
      total_sprints: data?.total_sprints || 0,
      avg_score: data?.avg_score || 0,
      streak_days: data?.active_days || 0,
    });
  } catch (error) {
    console.error('Stats lookup failed', error);
    return NextResponse.json({ error: 'Stats unavailable' }, { status: 503 });
  }
}
