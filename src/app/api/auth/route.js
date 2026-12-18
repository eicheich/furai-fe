import { NextResponse } from 'next/server';
import { authenticatedClient, createSupabaseServerClient, loadPublicUser, sameOrigin } from '../../../server/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { supabase, user } = await authenticatedClient();
    return NextResponse.json({ user: user ? await loadPublicUser(supabase, user) : null }, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    console.error('Session lookup failed', error);
    return NextResponse.json({ error: 'Session unavailable' }, { status: 503 });
  }
}

export async function POST(request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || password.length > 128) {
    return NextResponse.json({ error: 'Use a valid email and a password of at least 12 characters.' }, { status: 400 });
  }
  if (!['register', 'login'].includes(body.mode)) return NextResponse.json({ error: 'Invalid mode' }, { status: 400 });

  try {
    const supabase = await createSupabaseServerClient();
    if (body.mode === 'register') {
      const name = String(body.name || '').trim().slice(0, 100);
      if (!name) return NextResponse.json({ error: 'Name is required' }, { status: 400 });
      const { data, error } = await supabase.auth.signUp({
        email, password,
        options: {
          emailRedirectTo: `${new URL(request.url).origin}/auth/callback`,
          data: {
            name,
            major: String(body.major || '').trim().slice(0, 100),
            archetype: String(body.archetypeId || 'coder').slice(0, 30),
            archetype_jp: String(body.archetypeJp || '自習').slice(0, 30),
          },
        },
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      if (!data.session) return NextResponse.json({ pendingVerification: true });
      return NextResponse.json({ user: await loadPublicUser(supabase, data.user) });
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return NextResponse.json({ error: error.message }, { status: 401 });
    return NextResponse.json({ user: await loadPublicUser(supabase, data.user) });
  } catch (error) {
    console.error('Authentication failed', error);
    return NextResponse.json({ error: 'Authentication unavailable' }, { status: 503 });
  }
}

export async function DELETE(request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Logout failed', error);
    return NextResponse.json({ error: 'Logout unavailable' }, { status: 503 });
  }
}
