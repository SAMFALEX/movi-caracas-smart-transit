import {
  createServerSession,
  getSupabaseConfig,
  hashPassword,
  normalizePublicRole,
  sanitizeUser,
  sbRest,
  sessionCookieHeader
} from '../../_lib/auth.js';

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!getSupabaseConfig(env)) {
    return Response.json({ error: 'Servidor de autenticación no configurado.' }, { status: 503 });
  }

  let body;
  try { body = await request.json(); } catch { return Response.json({ error: 'Solicitud inválida.' }, { status: 400 }); }

  const cedula = String(body?.cedula || '').replace(/\D/g, '');
  const nombres = String(body?.nombres || '').trim();
  const apellidos = String(body?.apellidos || '').trim();
  const correo = String(body?.correo || '').trim().toLowerCase();
  const password = String(body?.password || '');
  const carrera = String(body?.carrera || '').trim();
  const semestre = String(body?.semestre || '').trim();
  const telefono = String(body?.telefono || '').trim();
  const rol = normalizePublicRole(body?.rol);

  if (cedula.length < 6 || cedula.length > 9) {
    return Response.json({ error: 'Escribe la cédula con 6 a 9 dígitos, sin puntos.' }, { status: 400 });
  }
  if (!nombres || !apellidos) {
    return Response.json({ error: 'Indica tus nombres y apellidos.' }, { status: 400 });
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) {
    return Response.json({ error: 'El correo no tiene un formato válido.' }, { status: 400 });
  }
  if (password.length < 8) {
    return Response.json({ error: 'La contraseña debe tener al menos 8 caracteres.' }, { status: 400 });
  }

  const passwordHash = await hashPassword(password);
  const insertRes = await sbRest(env, 'movi_users', {
    method: 'POST',
    prefer: 'return=representation',
    body: {
      cedula,
      correo,
      nombres,
      apellidos,
      rol,
      carrera,
      semestre,
      telefono,
      password_hash: passwordHash,
      activo: true
    }
  });

  if (!insertRes.ok) {
    const msg = JSON.stringify(insertRes.data || '');
    if (insertRes.status === 409 || msg.includes('duplicate')) {
      return Response.json({ error: 'Ya existe una cuenta registrada con ese correo o cédula.' }, { status: 409 });
    }
    return Response.json({ error: 'No se pudo completar el registro en el servidor.' }, { status: 500 });
  }

  const created = Array.isArray(insertRes.data) ? insertRes.data[0] : insertRes.data;
  const token = await createServerSession(env, created.id);
  const isHttps = new URL(request.url).protocol === 'https:';

  return Response.json(
    { ok: true, user: sanitizeUser(created) },
    {
      status: 201,
      headers: {
        'Set-Cookie': sessionCookieHeader(token, isHttps),
        'Cache-Control': 'no-store'
      }
    }
  );
}
