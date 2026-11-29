# Piloto UNC: lector FRM-9300D y GPS de la tablet

## Flujo
1. ADMIN registra conductor y unidad y carga el padrón UNC CSV/JSON.
2. Estudiantes y administrativos obtienen un QR personal estable y descargable. El identificador no contiene sus nombres ni cédula en texto; la firma incluida es exclusivamente de demostración.
3. El conductor entra con PIN local, inicia recorrido y activa el campo del lector. La vista principal muestra el mapa.
4. Cada lectura con Enter se valida contra el padrón (si existe) o los usuarios registrados en esa tablet, registra hora, unidad, recorrido y posición GPS reciente. Lecturas duplicadas del mismo pase en el mismo recorrido no aumentan el aforo.
5. Historial y datos personales se consultan solo en Conductores. ADMIN gestiona unidades/conductores y los pasajeros ven su QR y ubicación pública del bus.

## Escáner físico
La ficha FRM-9300D indica USB Plug & Play con emulación de teclado HID o puerto serie virtual. La demo usa **HID**, sin firmware ni WebUSB. Lee QR desde pantalla o papel. Conectar al USB de la tablet mediante adaptador OTG compatible; verificar alimentación y compatibilidad del modelo real. Configurar el sufijo **Enter** usando el manual del fabricante (la ficha no aporta los códigos de configuración).

Activar lector coloca el foco en el campo USB. Una lectura se recibe como texto y Enter. La escucha continúa al usar controles del mapa, pero no intercepta texto escrito en otros formularios; para leer desde un formulario volver al campo del lector. El pitido del lector solo confirma decodificación: la autorización la determina la app. No funciona con la app suspendida, la pantalla bloqueada ni como servicio del sistema. El guardado ocurre sin abandonar el mapa, con la app abierta. No se probó físicamente la tablet ni el lector.

## GPS entre dispositivos
El proceso Node que sirve la web incluye GET /api/live (sin datos de pasajeros) y POST /api/live/UNC-01 (token por unidad). Configurar **PILOT_UNIT_TOKENS** como JSON de código de unidad a un token aleatorio de al menos 24 caracteres. Generar cada token con node:crypto y compartirlo solo con la tablet asignada. No hay claves predeterminadas. Sin tokens configurados el servidor rechaza los envíos.

Ejemplo de estructura: {"UNC-01":"REEMPLAZAR_POR_UN_TOKEN_ALEATORIO_LARGO"}.

Ejecutar npm run build y npm start. HOST permite cambiar 127.0.0.1 por la interfaz del servidor y PORT cambia 4173. Para tablets y teléfonos publicar mediante HTTPS; el navegador requiere permiso de geolocalización. En el panel del conductor, Conectar esta tablet al servidor GPS configura el origen HTTPS y su token; Usar GPS de la tablet activa watchPosition. El token de unidad queda en sessionStorage hasta cerrar la sesión del navegador. Cerrar sesión de conductor elimina ese token.

Los pasajeros abren la web del mismo servidor y reciben posiciones y nombres de paradas cada 5 segundos. Si frontend y servidor tienen orígenes diferentes, configurar PILOT_ALLOWED_ORIGIN con el origen exacto y el origen del servidor en localStorage mediante el panel de conexión de la demo. No usar permisos CORS abiertos.

La API conserva las últimas 120 posiciones por unidad en memoria; reiniciar el servidor borra telemetría, no los registros locales de la tablet. Después de 30 segundos sin actualización la vista deja de indicar GPS en vivo. La simulación siempre se identifica como tal.

## Rutas y datos pendientes
Se incorporó la Ruta interna IVIC con las ocho paradas entregadas por el usuario: véase RUTA_INTERNA_IVIC.md. No hay navegación vial automática. El conductor puede cargar nombre, horario, paradas ordenadas e indicaciones; el avance de parada es manual. El mapa dibuja la trayectoria GPS recibida. La geometría oficial se incorporará cuando se entregue el documento.

Los QR se pueden leer entre dispositivos si la tablet tiene el mismo padrón (el identificador se deriva de la cédula). El registro y padrón siguen siendo locales: un alta hecha en otro teléfono no se replica automáticamente. Sin padrón/registro conocido la tablet rechaza el pase.

## Límites de esta entrega
Demo, no control de acceso de producción: registro administrativo abierto y PIN local no son autenticación institucional. Antes del piloto con datos reales se requiere servidor de identidad, permisos por rol, firma del QR emitida en servidor, gestión de revocación, auditoría y sincronización durable/cifrada de abordajes. El QR estable puede copiarse; no es prueba de identidad. La cámara está desactivada y sus dependencias/modelos no se incluyen en la compilación actual. El APK anterior 0.4 no contiene estos cambios; esta entrega actualiza la web y el código fuente.

## Preparar varias tablets

Desde ADMIN, Preparar tablet exporta conductor asignado, unidad, rutas y padrón/usuarios a un JSON. En la tablet, Conductores → Preparar esta tablet desde ADMIN importa ese archivo sin borrar historiales ni abrir sesión. El responsable debe transferirlo por un medio privado; contiene datos personales y hashes de PIN de demostración. Este paso sustituye la sincronización institucional que aún está pendiente. Los tokens de envío GPS nunca se incluyen en el archivo.
