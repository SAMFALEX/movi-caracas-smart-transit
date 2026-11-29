# Alcance actual · Web 0.6

Implementado: ADMIN de flota/conductores, QR personal reutilizable, entrada USB HID con Enter, registros locales por unidad y recorrido, mapa GPS de tablet y servidor de telemetría pública. Cámara desactivada. Ruta interna IVIC añadida de forma independiente: ocho paradas, tres fijas y cinco opcionales por solicitud, conservando las rutas previas.

Verificado mediante pruebas automatizadas de credenciales, duplicados, padrón, aislamiento de unidades, captura HID y API con token por unidad. Verificación visual en navegador con datos de ejemplo; el usuario confirmó la lectura física USB en su laptop; falta validar FRM-9300D + OTG + tablet.

Pendiente: otras rutas UNC y validación de la geometría/accesos de la ruta interna, padrón institucional, despliegue HTTPS, cuentas institucionales con autorización en servidor, sincronización durable de abordajes, revocación de QR y APK actualizado. El mapa muestra trayectoria GPS recibida; avance de parada manual.

La versión APK 0.4 disponible anteriormente conserva el comportamiento previo. Las mejoras de esta entrega están en la web/código fuente. No se subieron datos del navegador ni claves Android al repositorio.
