import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '../../../server/supabase';

export const runtime = 'nodejs';

export async function GET(request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  if (code) {
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) return NextResponse.redirect(new URL(url.searchParams.get('reset') === '1' ? '/#reset' : '/#study', url.origin));
    } catch (error) { console.error('Auth callback failed', error); }
  }
  return NextResponse.redirect(new URL(url.searchParams.has('reset') ? '/#expired' : '/#login', url.origin));
}
