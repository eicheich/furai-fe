import { NextResponse } from 'next/server';
import { authenticatedClient, sameOrigin } from '../../../server/supabase';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const { supabase, user } = await authenticatedClient();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { data, error } = await supabase.from('furai_preferences')
      .select('sound_enabled, sensitivity, potato_mode').eq('user_id', user.id).maybeSingle();
    if (error) throw error;
    return NextResponse.json({ preferences: data }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Preferences lookup failed', error);
    return NextResponse.json({ error: 'Preferences unavailable' }, { status: 503 });
  }
}

export async function PUT(request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
  try {
    const { supabase, user } = await authenticatedClient();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json();
    const sound = body.soundEnabled !== false;
    const sensitivity = ['low', 'medium', 'high'].includes(body.sensitivity) ? body.sensitivity : 'medium';
    const potato = body.potatoMode === true;
    const { error } = await supabase.from('furai_preferences').upsert({
      user_id: user.id, sound_enabled: sound, sensitivity, potato_mode: potato,
    });
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Preferences update failed', error);
    return NextResponse.json({ error: 'Preferences unavailable' }, { status: 503 });
  }
}
