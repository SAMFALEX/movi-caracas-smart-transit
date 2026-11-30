# Movi-Caracas Smart Transit (Piloto UNC / IVIC)

Aplicación web progresiva (PWA) y kit a bordo para transporte inteligente en **Caracas / Altos de Pipe (UNC · IVIC)**:

- **Despliegue en vivo (Cloudflare Pages)**: https://movi-caracas-smart-transit-dav.pages.dev/
- **Autenticación en servidor (Supabase PostgreSQL)**: registro, inicio de sesión, hashes `PBKDF2-SHA256` y sesiones `HttpOnly` en `functions/api/auth/*` (`movi_users`, `movi_sessions`).
- **Aforo transaccional determinístico (sin cámaras 3D)**: suma `+1` al validar QR/NFC, simulación gráfica de asientos + usuarios parados (`P > C`), teclado de bajada rápida `1–9` con **Deshacer (5 s)** y bajada acumulativa por parada.
- **Mapa Azul UNC (`#004AAD`) y línea de tiempo sincronizada**: Leaflet optimizado (`React.memo`), GPS del usuario (`watchPosition`), GPS de la unidad condicionado a la tablet del conductor, ETA en tiempo real y validación sin rutas.
- **Dictado por voz inteligente (`es-VE`)**: búsqueda de destinos por voz en el panel superior (Web Speech API + respaldo Cloudflare Whisper `/api/transcribe`).

## Ejecutar localmente

Requiere Node 18 o superior.

```sh
npm ci
npm run build
npm run check
npm test
npm start
```

Abrir `http://localhost:4173`. Conductor demo: PIN **`2468`**.

## Despliegue en Cloudflare Pages

- **Build command**: `npm run build`
- **Build output directory**: `dist`
- **Secretos requeridos**: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`

[Guía del lector, GPS y límites del piloto](docs/LECTOR_Y_GPS_PILOTO.md) · [Ruta interna IVIC y solicitudes de paradas](docs/RUTA_INTERNA_IVIC.md) · [Acceso por correo y QR personal](docs/LOGIN_CORREO.md)
