# Movi UNC Edge · Cámara LAN

APK combinado para la tablet. El paquete `ve.movicaracas.unc.edge` actualiza Movi UNC Edge 1.1 si ambas versiones usan la misma firma. Ahora abre Movi Caracas Piloto UNC y contiene el lector QR, el panel de Conductores y el visor nativo. El paquete histórico `ve.movicaracas.unc` puede instalarse en paralelo. Sus cuentas y su almacenamiento local requieren una migración aparte.

Requiere Node/npm con `npm ci` ejecutado en la raíz del proyecto, JDK 17, Gradle 8.9, Android SDK 35 y Build Tools 34.0.0. Gradle compila y empaqueta la interfaz web desde el mismo proyecto.

```powershell
cd android/edge
gradle :app:assembleDebug :app:testDebugUnitTest
```

## Prueba física con TAB14 y EZVIZ H6c Pro 3K

1. Confirma el modelo y la alimentación en la etiqueta. Para la **CS-H6c-R105-1J5WF**, la ficha de EZVIZ publica **5 V / 2 A** y hasta **8 W**. [Ficha de EZVIZ](https://www.ezviz.com/inter/product/H6c-Pro-3K/58943)
2. Conecta la cámara al hotspot de la tablet. Activa RTSP local si el firmware lo ofrece y selecciona **H.264** en el flujo que vayas a usar. Desactiva el seguimiento automático y la patrulla PTZ y apunta la cámara a la puerta. Media3 admite H.264 sobre RTSP/TCP y sus notas no enumeran H.265 por RTSP. [Formatos RTSP de Media3](https://developer.android.com/media/media3/exoplayer/rtsp)
3. En **Movi Caracas · Piloto UNC**, entra en **Conductores** con el PIN de tu unidad y abre **Mapa en vivo → Conectar cámara → Buscar en el hotspot**. Selecciona tu cámara o escribe su IP privada. Introduce su código de verificación y pulsa **Probar y guardar**. Se prueba `/ch1/sub` primero y luego `/h264` y `/ch1/main`. El guardado requiere un fotograma decodificado.
4. Pulsa **Iniciar conteo**. Autoriza ubicación si deseas coordenadas y notificaciones para ver el aforo del servicio. Comprueba el visor horizontal, la pantalla completa, los FPS y los IDs de seguimiento. Usa **Volver a cabina** para seguir con el mapa y el lector. La miniatura, el estado y el aforo por cámara se actualizan en el panel. Los abordajes QR conservan su propio contador.
5. Pulsa **Calibrar línea**, arrastra ambos extremos sobre la puerta y usa **Invertir IN/OUT** si el primer paso se clasifica al revés. Cruza la puerta, retrocede brevemente dentro de la zona y luego aléjate antes de un cruce en sentido contrario. Contrasta las subidas y bajadas con el conteo manual.
6. Reinicia la cámara durante cinco segundos y comprueba la reconexión. Cambia su IP por DHCP y comprueba que se reidentifica. Si el firmware o Android no exponen una identidad suficiente o hay más de una cámara candidata, selecciona la nueva IP manualmente.
7. Repite con la luz apagada y el IR de la cámara activo. Comprueba en una serie de cruces que la estimación nocturna y el umbral elegido reconocen entradas y salidas.
8. Cierra la pantalla durante un turno y verifica que la notificación sigue mostrando el servicio. Reactiva la pantalla y confirma que los contadores se conservaron. Con la red celular interrumpida, registra eventos y restaura la conexión para confirmar que el backend los acepta.

## Vinculación y tráfico de red

- El código de cámara se cifra con AES-GCM y Android Keystore antes de guardarlo en DataStore. Cada unidad conserva su IP, código, ruta RTSP y calibración mediante claves independientes. Una tablet ejecuta un conteo a la vez. La app intenta usar la vinculación guardada al iniciar el siguiente turno. El descubrimiento no transmite el código.
- El socket RTSP se vincula a una IP de la LAN y usa TCP. La app descarta fotogramas atrasados y procesa a 640 × 360 con un máximo aproximado de 12 FPS de entrada. La tasa real se mide en la cabina. El temporizador de reconexión espera 500, 1000 y hasta 1500 ms, aparte del tiempo de detección del corte y búsqueda.
- Los frames y la inferencia permanecen en la tablet. Quitar la salida a Internet del dispositivo **cámara** en un hotspot que comparte datos requiere una regla de red aplicada fuera de la app. La aplicación acota su propio tráfico de video a la LAN y reserva la red celular para el envío JSON.
- Desde **Acceso interno** se ajustan unidad, umbral IR y destino HTTPS de telemetría. El código de la cámara y el código de administración sirven para accesos distintos.

## Sincronización

WorkManager envía lotes de eventos Room por una red celular validada. El endpoint configurado recibe `POST` JSON y puede requerir `Authorization: Bearer <token>`. El receptor debe deduplicar por `id` y responder HTTP 2xx tras guardar el lote. Ejemplo de cuerpo

```json
{"events":[{"id":"uuid","busId":"UNC-01","direction":"IN","currentOccupancy":1,"timestamp":0,"latitude":null,"longitude":null,"synced":false}]}
```

El modelo offline incluido es EfficientDet-Lite0. SHA-256 `4b59100025bea1235a84c1038879a6cccc9f6c49f5e41144e91e74d99e780993`. El manifiesto desactiva el transporte de métricas de MediaPipe. [Modelo oficial de MediaPipe](https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite).

