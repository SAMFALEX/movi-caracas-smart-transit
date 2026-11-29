import {
  clearSessionCookieHeader,
  getSupabaseConfig,
  parseCookies,
  sbRest,
  sha256Hex
} from '../../_lib/auth.js';

export async function onRequestPost(context) {
  const { request, env } = context;
  const cookies = parseCookies(request);
  const token = cookies.movi_session;
  if (token && getSupabaseConfig(env)) {
    const tokenHash = await sha256Hex(token);
    await sbRest(env, `movi_sessions?token_hash=eq.${encodeURIComponent(tokenHash)}`, {
      method: 'PATCH',
      prefer: 'return=minimal',
      body: { revoked_at: new Date().toISOString() }
    }).catch(() => {});
  }
  const isHttps = new URL(request.url).protocol === 'https:';
  return Response.json(
    { ok: true },
    {
      status: 200,
      headers: {
        'Set-Cookie': clearSessionCookieHeader(isHttps),
        'Cache-Control': 'no-store'
      }
    }
  );
}
