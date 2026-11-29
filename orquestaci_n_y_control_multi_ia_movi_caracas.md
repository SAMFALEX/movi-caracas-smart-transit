# Orquestación y Control de Agentes — Movi-Caracas (`movi-unc-piloto`)

Documento maestro para coordinar **Claude Code**, **OpenAI Codex** y **GitHub Copilot (VS Code)** sobre el repositorio `movi-unc-piloto` con un único objetivo prioritario: **máxima eficiencia de tokens y cero colisiones entre instancias**.

---

## 1. Desglose de Operaciones por Agente

| Módulo / Operación en Movi-Caracas | Claude Code (`Sonnet` / `Opus`) | OpenAI Codex (`gpt-6.2-sol` / `luna`) | GitHub Copilot (VS Code) | Flujo Híbrido (Claude + Codex) |
| :--- | :--- | :--- | :--- | :--- |
| **Plan inicial del proyecto y hoja de ruta** | **Dueño principal:** define arquitectura, prioridades, fases, contratos y reparto exacto. | *No planifica desde cero;* espera el plan aprobado para ejecutar. | *No aplica.* | **Claude** genera el plan inicial (máx. 20 líneas) $\rightarrow$ **Codex** ejecuta la verificación y desarrollo. |
| **Auditoría técnica y pruebas de compatibilidad** | Diagnostica conflictos de arquitectura o versiones críticas detectados por Codex. | **Ejecutor:** corre linters, builds y suites de compatibilidad en terminal según el plan de Claude. | Revisa tipos/imports en el archivo abierto. | **Codex** ejecuta pruebas y recolecta errores $\rightarrow$ **Claude** solo interviene si hay fallo estructural. |
| **Frontend / UI (Pantallas, mapas, semáforo de ocupación)** | Solo diseño de flujos complejos de estado o UX crítica. | Implementación de pantallas completas, estados y consumo de APIs. | Autocompletado, CSS/Tailwind, componentes simples, props. | **Copilot** maqueta micro-componentes $\rightarrow$ **Codex** conecta lógica y rutas. |
| **Backend / APIs (Rutas, GPS, usuarios, tarifas)** | Diseño de esquemas de BD y contratos de API en el plan. | Endpoints CRUD, migraciones, controladores y pruebas unitarias. | Interfaces, DTOs, validaciones de campos simples. | **Claude** define contratos de API $\rightarrow$ **Codex** programa y testea todos los endpoints. |
| **Módulo crítico (Billetera Bs, Tickets QR offline, sincronización)** | **Dueño principal:** arquitectura, criptografía/HMAC, prevención de doble gasto y concurrencia. | Escribe tests automatizados y mocks de prueba. | *No usar para lógica crítica.* | **Claude** diseña y audita la lógica central $\rightarrow$ **Codex** genera cobertura de pruebas y scripts de estrés. |
| **Corrección de bugs** | Bugs donde Codex falló **2 intentos** seguidos. | Bugs de 2 a 5 archivos y errores de ejecución en terminal. | Errores de sintaxis o tipado en 1 archivo (`Ctrl + I`). | **Codex** aísla el trace mínimo $\rightarrow$ **Claude** da el parche exacto si hay bloqueo. |
| **Documentación y limpieza** | *No gastar cuota aquí.* | Scripts de formato, JSON/CSV, actualización de `README` (`gpt-6-luna`). | Docstrings y comentarios puntuales. | 100% **Copilot + Codex (`luna`)**. |

---

## 2. Integración Híbrida: Claude + Codex (Máxima Eficiencia de Tokens)

Opera siempre bajo el patrón **Planificador/Arquitecto (Claude) $\rightarrow$ Constructor/Tester (Codex) $\rightarrow$ Pulidor (Copilot)**:

1. **Fase 0 — Plan Inicial y Diseño (Claude Code — ~10% del gasto):**
   * **Claude siempre arranca primero.** Analiza únicamente la estructura base y archivos manifiesto para entregar el plan inicial: módulos prioritarios, lista de archivos a tocar, contratos de datos/API (máx. 15 líneas) y reparto de tareas.
   * **Regla:** Nunca pidas a Claude que escriba código repetitivo o *boilerplate* después de entregar el plan.
2. **Fase 1 — Auditoría de Compatibilidad y Ejecución Masiva (Codex — ~70% del gasto):**
   * Pásale a Codex (`gpt-6.2-sol`, `reasoning: medium`) el plan inicial generado por Claude.
   * Codex corre los builds/tests de compatibilidad, crea los archivos y desarrolla los módulos aprovechando que su cuota rinde ~55–60% más en volumen.
3. **Fase 2 — Micro-edición (GitHub Copilot — ~20% del trabajo, 0 tokens de Codex/Claude):**
   * Todos los ajustes de texto, estilos, tipos e imports menores se hacen directamente en VS Code con `Tab` y `Ctrl + I`.
4. **Fase 3 — Verificación Final (Codex $\rightarrow$ Claude solo si hay riesgo):**
   * Codex valida que todo compile y pase pruebas. Solo si el cambio toca **pagos, QR offline o seguridad**, Claude revisa el `git diff` final.

---

## 3. Reglas de No Colisión (Trabajo en Paralelo)

* **Bloqueo por carpeta:** Nunca ejecutes Codex y Claude modificando el **mismo archivo** a la vez.
  * *Ejemplo seguro:* Instancia de Codex trabajando en `frontend/` o `tests/`, mientras Claude planifica o audita `backend/core/`.
* **Ramas separadas (recomendado):** Si corres dos agentes en paralelo sobre el piloto, usa ramas distintas o valida con `git status` antes de cambiar de agente.
* **Transferencia de contexto (Handoff):** Al pasar el plan o una tarea de un agente a otro, **nunca copies chats completos**; pega únicamente el plan compacto o el resumen de 6 viñetas (ver `RECURSOS_Y_PROMPTS.md`).

---

## 4. Tablero de Control de Trabajo (Actualizar al cerrar cada bloque)

Usa esta tabla como única fuente de verdad para saber exactamente qué está haciendo cada agente y evitar trabajo duplicado:

| ID | Módulo / Tarea | Agente Asignado | Modelo / Modo | Carpeta / Archivos Bloqueados | Estado (`Pendiente` / `En curso` / `Pruebas` / `Listo`) | Último Handoff / Notas |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `T-00` | **Setup: Integración Codex + OpenAI API Key** | **Claude Code** | Manual | `.env`, `scripts/validate-openai-key.cjs` | `✅ Listo` | 2026-11-24: API Key guardada, validación OK, ver `INTEGRACION_CLAUDE_CODEX.md` |
| `T-01` | **Plan inicial del proyecto, contratos y hoja de ruta** | **Claude Code** | `Opus 5.5` (sin *Thinking*) | Raíz (solo árbol y manifiestos) | `🔄 En curso` | **Iniciando ahora:** definir fases y reparto exacto |
| `T-02` | Auditoría técnica y pruebas de compatibilidad | Codex | `gpt-6.2-sol` (`medium`) | `package.json` / `requirements.txt` / `tests/` | `Pendiente` | Ejecutar tras aprobar `T-01` |
| `T-03` | Implementación de endpoints y servicios | Codex | `gpt-6.2-sol` (`medium`) | `backend/routes/` | `Pendiente` | Seguir contratos definidos en `T-01` |
| `T-04` | Ajustes de UI, estilos y tipos | GitHub Copilot | Inline (`Ctrl + I`) | `frontend/components/` | `Pendiente` | Descargar ediciones rápidas de Codex |
| `T-05` | Seguridad QR offline / Billetera Bs | Claude Code | `Sonnet` / `Opus` | `backend/services/qr*` | `Pendiente` | Revisión estricta de doble gasto |
| `T-06` | Pruebas finales de integración y compatibilidad | Codex | `gpt-6.2-sol` (`medium`) | `tests/` | `Pendiente` | Validar compatibilidad entre módulos |
## Registro documental — 26 de noviembre de 2026

- Codex: creado PLAN_PILOTO_UNC.md en la raíz con el texto adjunto íntegro. Estado: Listo. Verificación: SHA-256 idéntico al original. No se ejecutaron fases ni se modificó código de la app.


- Fase 0 · Codex · En curso. Archivos de interfaz: src/app.jsx, src/styles.css, src/ui.jsx y limpieza de GPS en src/unit.jsx. Se regenera la demo.

- Fase 0 · Codex · Listo. Barra inferior en su propia fila, mapa ajustado al espacio disponible y limpieza de observadores, animaciones y GPS al cambiar de vista. Verificado en navegador a 320 × 568, 390 × 844 y 1280 × 800. Compilación, comprobación del paquete y 23 pruebas correctas. Falta validación en Android 15 físico.

- Fase 2 · Codex · En curso. Vista Estudiante, estilos y campo de aforo en la telemetría existente.


- Fase 2 · Codex · Listo en la web. Mapa y pase QR en dos pestañas, semáforo con aforo de la unidad, QR de alto contraste y estado de cuenta. Compilación, comprobación, 23 pruebas y verificación de aforo correctas. Brillo del sistema pendiente de integración nativa Android.


- Fase 3 · Codex · En curso. ADMIN, mapa compartido, registros de bajada y telemetría operativa.


- Fase 3 · Codex · Listo. Panel ADMIN con flujo por hora, mapa de flota, gestión de conductores y usuarios, descarga CSV y reportes protegidos por PILOT_ADMIN_TOKEN. Compilación, comprobación y 24 pruebas correctas. Búsqueda, navegación y descarga verificadas en navegador. Cambios de usuarios y asignaciones locales. Cámaras sin telemetría.


- Codex · Fase 4 en curso: cabina del conductor (unit/core/styles), Android y demo generada.

- Codex - Fase 4 interrumpida por la siguiente solicitud. Fase 5 en curso: módulo Kotlin independiente en android/edge (RTSP, IA, Room, WorkManager y servicio).

- Codex - Fase 5 compilada con Android SDK 35. APK Edge de depuración firmado, modelo local y 3 pruebas de cruce verificadas. Pendientes las pruebas físicas con TAB14/EZVIZ y el endpoint celular real.

- Codex - Fase 6 en curso: separación de vistas web, pruebas de cruce y sincronización con Room en android/edge.

- Codex - Fase 6 verificada: 27 pruebas web y 5 Android. Corregidos el rebote de cruce, el acceso operativo de perfiles autorregistrados y las dos regresiones HID. Room conservó 20 eventos tras reinicios y pérdida del ACK. APK Edge verificado y vista web local abierta. Validación física pendiente.

- Codex - Acceso interno de administración en curso: navegación, cabina, panel y pruebas de roles.

- Codex - Acceso interno completado. ADMIN retirado de la navegación pública, credencial de demo independiente, pases UNC conservados y 28 pruebas web aprobadas. Verificados acceso y rebloqueo en navegador.

- Codex - Integración LAN EZVIZ en curso: detección en hotspot, vínculo cifrado, visor y pruebas en android/edge.

- Codex - Visor LAN EZVIZ completado en Android Edge 1.1. Compilación API 35, firma, alineación de 16 KB, modelo offline y 9 pruebas verificadas. Pendiente prueba física en TAB14 con la cámara y 4G.

- Codex - Integración en curso: panel de Conductores y empaquetado Android con cámara LAN y configuración aislada por unidad.

- Codex - Movi Caracas Piloto 1.2 listo. Cabina y cámara en el mismo APK, ajustes aislados por unidad. 29 pruebas web y 11 Android aprobadas, APK firmado compatible con Edge 1.1 y verificado para API 35. Prueba física pendiente.

- Codex - Demo web en curso: vinculación y simulación de cámara por unidad en unit.jsx, estilos y pruebas.

- Codex - Demo web de cámara completada. Vinculación local de prueba por unidad; verificados en navegador el conteo, rebote, inversión, IR y recuperación de conexión. 30 pruebas web.

- Codex - En curso: corrección del diálogo Android de cámara EZVIZ, diagnóstico RTSP y versión de prueba (android/edge).

- Codex - Android 1.3: estado visible en horizontal, validación de IP, verificación TCP 554 y diagnóstico de video. 12 pruebas Android aprobadas, incluida la pulsación de Probar y guardar. APK firmada con la misma clave de 1.2. Validación física pendiente.

- Codex - En curso: vínculo EZVIZ con código y detección automática, conservando IP manual como opción avanzada (android/edge).

- Codex - Android 1.4 listo: flujo principal con código y búsqueda en hotspot, selección cuando haga falta e IP manual opcional. 13 pruebas Android, firma de actualización verificada y descarga local activa. Pendiente prueba de video con cámara física.

- Codex - En curso: acceso directo a EZVIZ desde el diálogo de cámara Android y prueba del flujo sin app instalada.

- Codex - Visor RTSP local por hotspot, sin abrir EZVIZ ni iniciar telemetría. Pruebas Android en curso.

- Codex - APK 1.5 compilada y firmada. Visor RTSP local independiente del conteo; 13 pruebas Android aprobadas. Pendiente verificación en hotspot físico.

- Codex - 1.6: búsqueda de cámara al abrir y conexión al completar el código, visor directo por hotspot. Compilación y pruebas Android completadas. Validación física pendiente.

- Codex: multicámara USB web y capacidad por unidad, en curso.
