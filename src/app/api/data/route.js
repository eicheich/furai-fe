import { NextResponse } from 'next/server';
import { authenticatedClient, sameOrigin } from '../../../server/supabase';

export const runtime = 'nodejs';

export async function DELETE(request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
  try {
    const { supabase, user } = await authenticatedClient();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { error } = await supabase.rpc('furai_reset_data');
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Data reset failed', error);
    return NextResponse.json({ error: 'Data reset unavailable' }, { status: 503 });
  }
}
