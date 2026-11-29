# Movi UNC Piloto

Demo de transporte UNC / IVIC con ADMIN de unidades y conductores, pases QR personales, lectura USB HID FRM-9300D y GPS de la tablet.

## Ejecutar

Requiere Node 18 o superior.

```sh
npm ci
npm run build
npm test
npm run check
npm start
```

Abrir http://localhost:4173. Conductor demo: PIN **2468**. ADMIN: **admin@demo.unc** / **MoviUNC2026!**. Registro y acceso por correo sin verificación para estudiantes y administrativos.

[Guía del lector, GPS y límites del piloto](docs/LECTOR_Y_GPS_PILOTO.md).

[Ruta interna IVIC y solicitudes de paradas](docs/RUTA_INTERNA_IVIC.md).

Los datos personales/ingresos se guardan localmente en la tablet. El servidor incluido comparte solamente posición y recorrido, con token de envío por unidad. Para ubicación entre teléfonos se debe desplegar mediante HTTPS. No hay despliegue público. APK Android 0.8 disponible con estos cambios; consulta android/README.md. Se incluye la Ruta interna IVIC proporcionada por el usuario, con paradas opcionales por solicitud y trazado orientativo pendiente de validar en campo.

La cámara se retiró temporalmente del runtime; los antiguos modelos se conservan como fuente histórica pero no se distribuyen en dist. No subir datos reales, claves ni firmas al repositorio. Los accesos locales son de demostración y requieren autenticación institucional antes de producción.

[Acceso por correo y QR personal](docs/LOGIN_CORREO.md).

[Avisos de un segundo para el conductor](docs/AVISO_ABORDAJE.md).
