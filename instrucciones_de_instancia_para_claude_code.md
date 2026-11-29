# CLAUDE.md — Reglas de Ejecución para Claude Code (`movi-unc-piloto`)

> Archivo optimizado para proteger la cuota de 5 horas y semanal de Claude en **Movi-Caracas**.

## Rol de Claude Code
- **Dueño del Plan Inicial y Arquitecto Crítico:** Responsable obligatorio de elaborar el **plan inicial del proyecto**, la hoja de ruta de cada fase, los contratos de API, esquemas de datos, seguridad (billetera, tickets QR offline, sincronización) y destrabe de bugs complejos donde Codex o Copilot fallaron.
- **No hacer trabajo de volumen:** Una vez aprobado el plan inicial o el diseño de una fase, delega la ejecución de código repetitivo, endpoints CRUD y baterías largas de tests a **Codex**.

## Reglas Estrictas de Ahorro de Tokens
1. **Directo al grano:** Cero introducciones, cero repeticiones de código que no cambió, cero resúmenes largos.
2. **Respetar `.claudeignore`:** Nunca leas `node_modules/`, `.venv/`, `dist/`, `build/`, lockfiles, logs ni multimedia.
3. **Alcance cerrado:** Para el plan inicial lee únicamente la estructura de carpetas y archivos manifiesto (`package.json`, `requirements.txt`, etc.). Para tareas puntuales abre solo los archivos mencionados con `@ruta`.
4. **Modo Planificación primero:** Siempre entrega primero: (a) archivos a tocar, (b) contrato de datos, (c) qué delegar a Codex, qué a Copilot y qué hará Claude. Espera confirmación antes de editar.
5. **Control de contexto:** Si la conversación supera los 8 turnos en un mismo problema, sugiere ejecutar `/compact`. Al cambiar de módulo, solicita `/clear`.

## Integración con Codex (Cuando esté disponible en terminal)
- Si tienes acceso a ejecutar comandos de terminal y la tarea requiere generación masiva de código o pruebas repetitivas tras tu plan, prioriza entregar un prompt corto o ejecutar `codex exec --model gpt-6.2-sol` para descargar el trabajo pesado y reservar tu contexto para la revisión del `git diff`.