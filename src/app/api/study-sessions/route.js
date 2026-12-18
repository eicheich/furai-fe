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
    if (
      ![planned, actual, upright, slouch, alerts, sprint].every(Number.isInteger) ||
      planned < 1 ||
      planned > 14400 ||
      actual < 0 ||
      actual > planned ||
      upright < 0 ||
      slouch < 0 ||
      alerts < 0 ||
      sprint < 1 ||
      upright + slouch > actual + 1
    ) {
      return NextResponse.json({ error: 'Invalid session data' }, { status: 400 });
    }
    const score = upright + slouch > 0 ? Math.round((100 * upright) / (upright + slouch)) : null;
    if (body.id && !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.id))
      return new Response(null, { status: 400 });
    if (body.owner && body.owner !== user.id) return new Response(null, { status: 403 });
    const row = {
      ...(body.id ? { id: body.id } : {}),
      ...(Number.isFinite(body.finishedAt) && body.finishedAt > 0 && body.finishedAt <= Date.now() + 60000
        ? { created_at: new Date(body.finishedAt).toISOString() }
        : {}),
      user_id: user.id,
      mode,
      status,
      sprint_number: sprint,
      planned_duration_sec: planned,
      actual_duration_sec: actual,
      upright_seconds: upright,
      slouch_seconds: slouch,
      upright_score: score,
      slouch_alert_count: alerts,
    };
    const topic = String(body.topic || '')
      .trim()
      .slice(0, 120);
    const insert = (values) => supabase.from('furai_study_sessions').insert(values).select('id').single();
    let { data, error } = await insert(topic ? { ...row, topic } : row);
    const missingJournal = error?.code === 'PGRST204' && !!topic;
    if (missingJournal) ({ data, error } = await insert(row));
    // A retry after a lost response must never overwrite an edited reflection.
    if (error?.code === '23505' && body.id) {
      const existing = await supabase
        .from('furai_study_sessions')
        .select('id')
        .eq('user_id', user.id)
        .eq('id', body.id)
        .maybeSingle();
      if (existing.data) return NextResponse.json({ ...existing.data, missingJournal });
    }
    if (error) throw error;
    if (missingJournal) return NextResponse.json({ ...data, missingJournal: true });
    return NextResponse.json({ id: data.id });
  } catch (error) {
    console.error('Session save failed', error);
    return NextResponse.json({ error: 'Session unavailable' }, { status: 503 });
  }
}

export async function GET(request) {
  const { supabase, user } = await authenticatedClient();
  if (!user) return new Response(null, { status: 401 });
  const page = Number(new URL(request.url).searchParams.get('page'));
  if (!Number.isSafeInteger(page) || page < 0 || page > 100000) return new Response(null, { status: 400 });
  const summary = new URL(request.url).searchParams.has('summary');
  const fields = 'created_at,actual_duration_sec,planned_duration_sec,status';
  const query = (columns) =>
    supabase
      .from('furai_study_sessions')
      .select(columns)
      .eq('user_id', user.id)
      .eq('mode', 'focus')
      .order('created_at', { ascending: false })
      .order('id')
      .range(page * 20, page * 20 + 20);
  let { data, error } = await query(summary ? fields + ',topic' : '*');
  if (summary && error?.code === '42703') ({ data, error } = await query(fields));
  if (error) return new Response(null, { status: 503 });
  return NextResponse.json(
    { sessions: data.slice(0, 20), more: data.length > 20 },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}

export async function PATCH(request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const { supabase, user } = await authenticatedClient();
  if (!user) return new Response(null, { status: 401 });
  const body = await request.json().catch(() => null);
  if (
    !body?.id ||
    typeof body.topic !== 'string' ||
    body.topic.length > 120 ||
    typeof body.reflection !== 'string' ||
    body.reflection.length > 2000 ||
    typeof body.milestone !== 'string' ||
    body.milestone.length > 240
  )
    return new Response(null, { status: 400 });
  const { data, error } = await supabase
    .from('furai_study_sessions')
    .update({
      topic: body.topic.trim(),
      reflection: body.reflection.trim(),
      milestone: body.milestone.trim(),
    })
    .eq('id', body.id)
    .eq('user_id', user.id)
    .eq('mode', 'focus')
    .select('id')
    .maybeSingle();
  if (error || !data) return new Response(null, { status: error ? 503 : 404 });
  return NextResponse.json(data);
}
