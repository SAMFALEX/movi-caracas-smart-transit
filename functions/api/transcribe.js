// Cloudflare Pages Function: /api/transcribe
// Modo respaldo de alta precisión con Cloudflare Workers AI (Whisper) para navegadores sin Web Speech API
const CARACAS_PROMPT =
  'Destinos y paradas en Caracas y Altos de Pipe, Venezuela: UNC Universidad Nacional de las Ciencias, IVIC, ' +
  'Biblioteca Marcel Roche, Parque Científico y Tecnológico, Ciencias Ambientales, Centro de Física, Ingeniería 3, ' +
  'Plaza Venezuela, UCV Ciudad Universitaria, Sabana Grande, Chacaíto, Chacao, Altamira, Centro Sambil, CCCT Chuao, ' +
  'Las Mercedes, Petare, La California, Los Cortijos, Parque del Este, Baruta, El Hatillo, Libertador, Capitolio, ' +
  'La Hoyada, Bellas Artes, El Valle, Los Próceres, Catia, Propatria, Bello Monte, Santa Mónica, Panamericana.';

export async function onRequestPost(context) {
  const { request, env } = context;

  if (!env || !env.AI) {
    return Response.json(
      {
        error:
          'Workers AI no está habilitado en este entorno. Agrega el binding [ai] en wrangler.toml para usar /api/transcribe.'
      },
      { status: 501 }
    );
  }

  try {
    const formData = await request.formData();
    const audioFile = formData.get('audio');
    if (!audioFile || typeof audioFile.arrayBuffer !== 'function') {
      return Response.json({ error: 'No se recibió archivo de audio.' }, { status: 400 });
    }

    const buffer = await audioFile.arrayBuffer();
    if (!buffer.byteLength) {
      return Response.json({ error: 'El audio está vacío. Intenta de nuevo.' }, { status: 400 });
    }
    if (buffer.byteLength > 10 * 1024 * 1024) {
      return Response.json({ error: 'Audio demasiado largo (máximo 10 MB).' }, { status: 413 });
    }

    const bytes = [...new Uint8Array(buffer)];
    let result = null;
    let usedModel = '@cf/openai/whisper-large-v3-turbo';

    try {
      result = await env.AI.run(usedModel, {
        audio: bytes,
        language: 'es',
        initial_prompt: CARACAS_PROMPT
      });
    } catch {
      usedModel = '@cf/openai/whisper';
      result = await env.AI.run(usedModel, {
        audio: bytes,
        language: 'es',
        initial_prompt: CARACAS_PROMPT
      });
    }

    const text = String(result?.text || '').trim();
    return Response.json({ text, model: usedModel });
  } catch (err) {
    return Response.json(
      { error: 'Error al transcribir audio en Cloudflare Workers AI.', detail: err?.message || '' },
      { status: 500 }
    );
  }
}
