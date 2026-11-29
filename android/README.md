# APK Android · 0.8-piloto

Paquete ve.movicaracas.unc, versionCode 8, Android 8 o superior. Firma v2/v3 compatible con APK 0.2–0.4 que usen la misma clave. No se necesita desinstalar esas versiones; Android conserva datos al actualizar. La versión 0.1 usaba otra clave y no admite actualización directa.

Incluye registro/login local por correo y contraseña sin verificación de email, QR personalizado por estudiante/administrativo, lector USB HID y ruta interna IVIC con paradas opcionales. No pide permiso de cámara ni incluye los modelos de IA antiguos. El conductor continúa con su PIN por unidad.

## Construcción

1. npm ci y npm run build.
2. Disponer del APK base 0.4, la clave de firma original y herramientas Android 34: aapt2, zipalign, apksigner.jar, android.jar, Java 17 y Python.
3. Definir MOVI_KEYSTORE_PASS en el entorno local; nunca guardar la clave o la contraseña en Git.
4. Ejecutar android/build-apk.ps1 con ScratchpadRoot (carpeta que contiene tools2), BaseApk, KeyStore, PythonExe y OutputApk como rutas absolutas.

El script compila recursos/manifiesto incluidos en android/res, conserva IDs, reutiliza el DEX del contenedor base, sustituye todos los assets/www por dist, alinea y firma. repackage.py comprueba que app.js coincide exactamente y que login, QR y ruta están presentes, sin archivos de cámara/IA. Los archivos de trabajo android/build-* se ignoran en Git.

No se recuperó la fuente Java/Kotlin del contenedor: esta compilación reutiliza el binario base y no es una reconstrucción nativa desde fuente. El contenedor conserva GPS y WebView HTTPS appassets; los antiguos manejadores nativos de cámara quedan sin permiso de manifiesto y sin UI.

## Configuración del servidor

El QR y el registro funcionan localmente. Para compartir la ubicación desde APK, configurar en la vista del conductor un servidor HTTPS y su token de unidad; el servidor debe permitir PILOT_ALLOWED_ORIGIN=https://appassets.androidplatform.net. Los registros/cuentas siguen locales, no hay sincronización de usuarios entre dispositivos.

Verificado: firmas v2/v3, coincidencia con el certificado anterior, alineación, paquete/versión/permisos y SHA-256 de app.js. La web se probó en el navegador; la nueva APK todavía no se instaló en una tablet física. GPS, WebCrypto y OTG requieren prueba en el Android real.

En 0.8 cada lectura identificada muestra el nombre durante un segundo. Las lecturas seguidas se muestran en cola, sin perder registros. VersionCode y VersionName pueden indicarse como parámetros de build-apk.ps1.
