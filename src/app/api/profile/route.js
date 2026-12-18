import { NextResponse } from 'next/server';
import { authenticatedClient, publicUser, sameOrigin } from '../../../server/supabase';

export const runtime = 'nodejs';

export async function PATCH(request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
  try {
    const { supabase, user } = await authenticatedClient();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json();
    if (body.email && body.email.trim().toLowerCase() !== user.email) {
      return NextResponse.json({ error: 'Email changes are not supported yet.' }, { status: 400 });
    }
    const name = String(body.name || user.user_metadata?.name || '').trim().slice(0, 100);
    const major = String(body.major ?? '').trim().slice(0, 100);
    const archetype = String(body.archetype || 'coder').slice(0, 30);
    const archetypeJp = String(body.archetypeJp || '自習').slice(0, 30);
    if (!name) return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    const { data, error } = await supabase.from('furai_profiles').upsert({
      id: user.id, name, major, archetype, archetype_jp: archetypeJp,
    }).select().single();
    if (error) throw error;
    return NextResponse.json({ user: publicUser(user, data) });
  } catch (error) {
    console.error('Profile update failed', error);
    return NextResponse.json({ error: 'Profile unavailable' }, { status: 503 });
  }
}
