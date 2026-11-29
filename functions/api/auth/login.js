import {
  createServerSession,
  getSupabaseConfig,
  sanitizeUser,
  sbRest,
  sessionCookieHeader,
  verifyPassword
} from '../../_lib/auth.js';

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!getSupabaseConfig(env)) {
    return Response.json({ error: 'Servidor de autenticación no configurado.' }, { status: 503 });
  }

  let body;
  try { body = await request.json(); } catch { return Response.json({ error: 'Solicitud inválida.' }, { status: 400 }); }

  const correo = String(body?.correo || '').trim().toLowerCase();
  const password = String(body?.password || '');
  if (!correo || !password) {
    return Response.json({ error: 'Completa correo y contraseña.' }, { status: 400 });
  }

  const res = await sbRest(
    env,
    `movi_users?correo=eq.${encodeURIComponent(correo)}&select=id,cedula,correo,nombres,apellidos,rol,carrera,semestre,telefono,activo,password_hash&limit=1`
  );
  if (!res.ok || !Array.isArray(res.data) || !res.data.length) {
    return Response.json({ error: 'Correo o contraseña incorrectos.' }, { status: 401 });
  }

  const user = res.data[0];
  const valid = await verifyPassword(password, user.password_hash);
  if (!valid) {
    return Response.json({ error: 'Correo o contraseña incorrectos.' }, { status: 401 });
  }
  if (!user.activo) {
    return Response.json({ error: 'Tu cuenta se encuentra inactiva.' }, { status: 403 });
  }

  const token = await createServerSession(env, user.id);
  const isHttps = new URL(request.url).protocol === 'https:';

  return Response.json(
    { ok: true, user: sanitizeUser(user) },
    {
      status: 200,
      headers: {
        'Set-Cookie': sessionCookieHeader(token, isHttps),
        'Cache-Control': 'no-store'
      }
    }
  );
}
