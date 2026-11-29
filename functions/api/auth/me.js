import { getAuthenticatedUser, getSupabaseConfig } from '../../_lib/auth.js';

export async function onRequestGet(context) {
  const { request, env } = context;
  if (!getSupabaseConfig(env)) {
    return Response.json({ authenticated: false, user: null }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
  }
  const auth = await getAuthenticatedUser(request, env);
  if (!auth) {
    return Response.json({ authenticated: false, user: null }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
  }
  return Response.json(
    { authenticated: true, user: auth.user },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
