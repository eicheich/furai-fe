import { authenticatedClient, createSupabaseServerClient, sameOrigin } from '../../../server/supabase';

export async function POST(request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const body = await request.json().catch(() => null);
  const email = String(body?.email || '').trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return new Response(null, { status: 400 });
  const client = await createSupabaseServerClient();
  const { error } = await client.auth.resetPasswordForEmail(email, {
    redirectTo: new URL('/auth/callback?reset=1', request.url).href,
  });
  return new Response(null, { status: error ? 400 : 204 });
}

export async function PATCH(request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const { supabase, user } = await authenticatedClient();
  if (!user) return new Response(null, { status: 401 });
  const body = await request.json().catch(() => null);
  const password = body?.password;
  if (typeof password !== 'string' || password.length < 12 || password.length > 128)
    return new Response(null, { status: 400 });
  const { error } = await supabase.auth.updateUser({ password });
  return new Response(null, { status: error ? 400 : 204 });
}
