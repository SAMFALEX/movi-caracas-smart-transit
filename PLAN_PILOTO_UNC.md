# PROMPT MAESTRO — MOVI-CARACAS (PILOTO UNC)
**Modo de ejecución:** Trabaja ESTRICTAMENTE UNA FASE A LA VEZ. Al terminar cada fase, detente, entrega el resumen de archivos modificados y los comandos de verificación, y espera mi confirmación ("Aprobado, pasa a Fase X") antes de continuar.

## Reglas Globales de Arquitectura y Eficiencia
- Actúa como Arquitecto de Software Senior, Ingeniero Android (Kotlin / Android 15) y Especialista en Visión Artificial en el borde (Edge AI).
- Respeta el stack existente del repositorio; no reescribas archivos completos si solo se requiere un parche puntual.
- Ignora `node_modules/`, `.gradle/`, `build/`, `dist/`, `.git/` y archivos binarios pesados.
- Toda nueva funcionalidad debe manejar estados de carga, error y desconexión (Offline-First).

---

## FASE 0: Auditoría Rápida y Corrección de Bugs de Interfaz (UI/UX)
**Objetivo:** Estabilizar la base actual antes de agregar módulos nuevos.
1. **Bug del Mapa vs. Barra de Navegación Inferior:**
   - Localiza el componente del mapa y la barra de navegación inferior (*Bottom Navigation Bar*).
   - Corrige la superposición/recorte aplicando manejo correcto de `WindowInsets` / `safeArea` / `paddingBottom` dinámico (tanto para botones de navegación del sistema como para gestos en Android 15), asegurando que los controles del mapa (botón de centrar GPS, zoom, leyenda) nunca queden ocultos detrás de la barra inferior.
2. **Limpieza de errores de UI y navegación:**
   - Identifica y corrige errores de consola, pantallas que desbordan en resoluciones pequeñas/tablets, fugas de listeners de GPS/mapa al cambiar de vista y estados rotos.
3. **Verificación:** Comprobar que el mapa ocupa exactamente el espacio visible sobre la barra inferior sin tapar controles ni generar scroll fantasma.

---

## FASE 1: Splash Screen Animado, Autenticación Obligatoria y Separación de Roles
**Objetivo:** Blindar el acceso a la app y aislar completamente los 3 flujos de usuario.
1. **Animación de Inicio (Splash Screen):**
   - Implementa una pantalla de inicio animada con el **logo oficial de Movi Caracas** (transición fluida de entrada/escala + *fade-in* de máx. 1.8s–2.2s mientras valida en segundo plano si existe una sesión activa).
2. **Registro e Inicio de Sesión Obligatorio:**
   - Bloquea el acceso a cualquier pantalla interna si el usuario no está autenticado.
   - Implementa flujo de **Login y Registro** con validación de campos (nombre, cédula/carnet UNC, correo, contraseña) y persistencia segura de sesión (JWT/Token en almacenamiento seguro).
   - Agrega opción de cierre de sesión limpio que limpie caché sensible y redirija al Login.
3. **Enrutamiento Estricto por Rol (RBAC):**
   - Al autenticarse, redirige automáticamente según el rol asignado en el perfil:
     - `STUDENT` -> Interfaz de Estudiante (vertical).
     - `DRIVER` -> Interfaz de Conductor (bloqueada en horizontal / Landscape).
     - `ADMIN` -> Panel de Administración.
   - Impide que un rol acceda a vistas o endpoints de otro rol.

---

## FASE 2: Interfaz de Estudiante (Minimalista y Ligera)
**Objetivo:** Experiencia ultra limpia, rápida y sin sobrecarga visual para el usuario final.
1. **Navegación simple (máx. 2–3 pestañas):**
   - **Mapa:** Vista limpia con ubicación en tiempo real de las unidades activas, ruta/paradas de la UNC y **semáforo de ocupación** (Verde: disponible, Amarillo: medio, Rojo: lleno) alimentado por el conteo real del autobús.
   - **Mi Pase QR:** Genera el código **QR personal** del estudiante (con payload estructurado/firmado listo para validación rápida) junto a sus **datos personales básicos** (Nombre, Cédula/ID UNC, estado de cuenta). Incluye aumento automático de brillo de pantalla al abrir el QR para facilitar lectura.
2. **Restricción de diseño:** Cero menús complejos, cero métricas técnicas innecesarias; priorizar legibilidad bajo luz solar y tiempos de carga mínimos.

---

## FASE 3: Panel de Administración (Control Operativo y Telemetría)
**Objetivo:** Centro de mando para monitorear el piloto de la UNC en tiempo real.
1. **Dashboard de Métricas y Flujo de Usuarios:**
   - KPIs en tiempo real: total de usuarios registrados, pasajeros movilizados hoy (subidas vs. bajadas acumuladas), ocupación promedio por ruta y horas pico.
   - Gráfica simple de flujo de pasajeros por franja horaria.
2. **Mapa de Flota en Vivo:**
   - Mapa interactivo mostrando todas las unidades activas, su velocidad/última actualización GPS, conductor asignado y ocupación actual (`IN - OUT`).
3. **Gestión de Conductores y Usuarios:**
   - Listado buscable de **personas registradas** (con rol, estado activo/inactivo y fecha de registro).
   - Módulo de **Conductores**: cantidad total, datos del chofer, unidad asignada, estado de conexión de la tablet/cámara y botón para asignar/desasignar unidad o rol.
4. **Herramientas de Piloto / Desarrollo:**
   - Vista de logs recientes de sincronización de telemetría (últimos JSON recibidos de las tablets) y botón de exportación rápida de métricas a **CSV** para reportes académicos/institucionales de la UNC.

---

## FASE 4: Interfaz de Conductor (Horizontal / Tablet TAB14)
**Objetivo:** Cabina de conducción optimizada para la Tablet TAB14 (12 GB RAM, Android 15) en modo horizontal.
1. **Bloqueo Horizontal y Modo Cabina:**
   - Fuerza orientación `SENSOR_LANDSCAPE` (`horizontal`) y activa `FLAG_KEEP_SCREEN_ON` durante el turno activo.
   - Diseño en pantalla dividida (Split View) optimizado para toque rápido sin distraer al chofer:
     - **Panel Izquierdo (65%):** Mapa en tiempo real con posición GPS de la unidad, ruta destacada y próximas paradas.
     - **Panel Derecho (35%):** Tarjeta grande de **Aforo Actual** (`Pasajeros a bordo`, `Subidas hoy`, `Bajadas hoy`), indicador de estado de cámara (`RTSP Conectada / Reconectando / Modo IR Nocturno`), estado de red (`4G Sync OK / Cola Offline: N pendientes`) y vista previa compacta del video con la línea de conteo.
2. **Controles Operativos Clave (Optimizaciones de Campo):**
   - **Botón "Iniciar / Finalizar Ruta"** (inicia o detiene el servicio de conteo y telemetría).
   - **Botón "Reiniciar Aforo a 0"** (con confirmación rápida) para corregir cualquier deriva acumulada al llegar a la terminal/parada final.
   - **Modo Calibración (oculto tras pulsación larga o ícono de ajustes):** Permite al técnico/admin arrastrar sobre un `Canvas` los dos puntos de la línea virtual de cruce (`0.0 - 1.0`) e invertir dirección `IN/OUT` según cómo esté montada la cámara en el techo del autobús.

---

## FASE 5: Módulo Edge AI y Captura RTSP Offline (Kotlin / Android 15)
**Objetivo:** Integrar captura de video local y conteo de pasajeros 100% offline en la Tablet TAB14 con la cámara **EZVIZ H6c Pro 3K**.

### Especificaciones de Hardware y Red
- **Tablet:** TAB14 (12 GB RAM, Android 15) actuando como **Hotspot Wi-Fi local** (la intranet del bus NO consume datos de la SIM 4G).
- **Cámara:** EZVIZ H6c Pro 3K (`CS-H6c (5MP,W2)` / SKU `EZH6C5W` / `R105-1J5WF(4mm)`).
  - Sensor CMOS 1/2.7", lente 4mm @ F1.6, FOV 104°D / 87°H / 53°V.
  - Video: hasta 3K (2880×1620), H.265/H.264, máx. ~25 fps.
  - Visión Nocturna: Filtro IR automático (hasta 10 m) + modo color inteligente.
  - Red: Wi-Fi 2.4/5 GHz + RJ45. **RTSP local puerto 554**: `rtsp://admin:<CODIGO_VERIFICACION>@<IP_LOCAL_CAMARA>:554/h264` (priorizar sub-stream si está disponible o downscale a `640x360`).
  - **Nota operativa PTZ:** La cámara tiene PTZ 340°. El módulo debe incluir una advertencia en la pantalla de calibración para mantener desactivado el *Auto-Tracking/Patrulla* en EZVIZ y que la línea virtual de conteo permanezca fija.
- **Restricción crítica:** Inferencia y video 100% offline en la tablet. La red celular 4G se usa exclusivamente para enviar JSON ligeros al backend.

### Componentes Técnicos Obligatorios a Implementar (Kotlin)
1. **`CameraDiscoveryManager` (Autodescubrimiento en Hotspot):**
   - Detecta automáticamente la interfaz de red del Hotspot Android (`192.168.43.x`, `192.168.x.x` o subred activa del tether).
   - Escanea dispositivos conectados leyendo la tabla ARP (con fallback a barrido paralelo de sockets TCP con corrutinas en el puerto `554` y timeout corto de ~250ms, compatible con restricciones de Android 15).
   - Devuelve automáticamente la IP dinámica de la cámara EZVIZ y la cachea localmente para reconexiones instantáneas.
2. **`RtspStreamProcessor` (Cliente RTSP Baja Latencia + Watchdog):**
   - Decodifica el stream RTSP usando **Media3 / ExoPlayer** (o **OpenCV / FFmpeg**) con transporte TCP/UDP configurable y buffer mínimo para baja latencia.
   - Fuerza el uso del sub-stream o redimensiona cada frame a **`640x360`** (descartando frames excedentes para procesar a ~10–15 FPS constantes sin saturar CPU/NPU ni calentar la tablet).
   - Implementa un **Watchdog con *exponential backoff*** (iniciando en 500ms, tope < 2s en microcortes y reescaneo de IP si falla 3 veces seguidas) para sobrevivir a fluctuaciones de voltaje 5V/1A o microcortes Wi-Fi del autobús.
3. **`PassengerCounterAnalyzer` (Motor de Conteo IA + IR Nocturno):**
   - Ejecuta inferencia local con **YOLOv8-nano (TFLite o ONNX Runtime con aceleración NNAPI/GPU Delegate)** o **MediaPipe Object Detector** filtrado estrictamente a la clase `person`.
   - **Optimización para Visión Nocturna IR:** Aplica preprocesamiento adaptable (normalización de contraste ligero cuando detecte frames monocromáticos/IR de baja luminosidad) y umbral de confianza ajustable para mantener precisión de noche.
   - Implementa rastreador multi-objeto ligero (**ByteTrack** o **IoU + Centroide con histéresis/zona muerta**) para evitar dobles conteos cuando un pasajero se detiene en la puerta.
   - Evalúa el cruce sobre la **línea virtual configurable** (coordenadas normalizadas `0.0 - 1.0`) calculando el producto cruzado del vector de desplazamiento para clasificar **`IN`** (sube) o **`OUT`** (baja).
4. **Persistencia Offline y Sincronización 4G (`Room` + `WorkManager`):**
   - Guarda cada evento (`id`, `busId`, `direction [IN/OUT]`, `currentOccupancy`, `timestamp`, `latitude`, `longitude`, `synced`) en **Room (SQLite)**.
   - Sincroniza lotes de JSON ligeros por 4G vía **`WorkManager`** (con política de reintento exponencial) cuando haya conectividad celular, sin bloquear el hilo de inferencia ni consumir datos en video.
5. **Ejecución en Segundo Plano (`ForegroundService`):**
   - Encapsula la captura RTSP + inferencia + GPS en un **`ForegroundService`** (Android 15 `foregroundServiceType="connectedDevice|location|dataSync"` según corresponda) con notificación persistente del aforo actual, evitando que el conteo se detenga si la pantalla se apaga o el conductor cambia de app.
6. **Entregables de Fase 5:**
   - Código completo y compilable de `CameraDiscoveryManager`, `RtspStreamProcessor`, `PassengerCounterAnalyzer`, `PassengerTrackingService`, entidades/DAO de `Room` y `OverlayCanvas` de calibración.
   - Dependencias exactas en `build.gradle.kts` y permisos completos en `AndroidManifest.xml` (`INTERNET`, `ACCESS_NETWORK_STATE`, `ACCESS_WIFI_STATE`, `CHANGE_WIFI_STATE`, `ACCESS_FINE_LOCATION`, `FOREGROUND_SERVICE`, `POST_NOTIFICATIONS`, `WAKE_LOCK`).

---

## FASE 6: Pruebas de Compatibilidad, Estrés y Checklist de Piloto
**Objetivo:** Validar el sistema completo antes de subirlo a la unidad de transporte de la UNC.
1. **Pruebas unitarias e integración:**
   - Test de lógica de cruce de línea (`IN`/`OUT` y prevención de rebote/doble conteo).
   - Test de cola offline en `Room` (simular pérdida de 4G, registrar 20 eventos, restaurar red y confirmar sincronización sin duplicados).
   - Test de permisos y separación de vistas entre `STUDENT`, `DRIVER` y `ADMIN`.
2. **Checklist de validación física (Tablet TAB14 + EZVIZ H6c Pro):**
   - Verificar que la tablet mantiene el Hotspot activo + datos 4G simultáneos enviando JSON.
   - Probar reconexión automática desconectando el USB-C de la cámara 5 segundos y reconectándola.
   - Probar detección en oscuridad total con filtro IR activado.