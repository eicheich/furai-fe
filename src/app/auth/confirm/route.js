import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '../../../server/supabase';

export const runtime = 'nodejs';

export async function GET(request) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type');
  if (tokenHash && type === 'email') {
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'email' });
      if (!error) return NextResponse.redirect(new URL('/#study', url.origin));
    } catch (error) { console.error('Email confirmation failed', error); }
  }
  return NextResponse.redirect(new URL('/#login', url.origin));
}
