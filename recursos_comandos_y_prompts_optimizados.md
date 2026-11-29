# Recursos, Inicialización y Prompts — `movi-unc-piloto`

Guía práctica con archivos auxiliares, comandos para abrir instancias en el repositorio, conexión híbrida **Claude + Codex** y biblioteca de prompts de mínimo consumo de tokens.

## 1. Archivo `.claudeignore` (Obligatorio en la raíz del repo)

Guarda este contenido en un archivo llamado `.claudeignore` en la raíz de `movi-unc-piloto`:

```text
node_modules/
.venv/
venv/
__pycache__/
dist/
build/
.next/
.expo/
coverage/
*.log
*.lock
package-lock.json
yarn.lock
pnpm-lock.yaml
poetry.lock
*.png
*.jpg
*.jpeg
*.svg
*.mp4
*.zip
*.pdf
```

## 2. Script Rápido de Verificación / Creación de Carpetas (PowerShell)

Ejecuta esto en la raíz de `movi-unc-piloto` para asegurar que la carpeta `.github/` y `.claudeignore` existan antes de copiar los archivos `.md`:

```powershell
New-Item -ItemType Directory -Force -Path ".github" | Out-Null
"node_modules/`n.venv/`nvenv/`n__pycache__/`ndist/`nbuild/`n.next/`n.expo/`ncoverage/`n*.log`n*.lock`npackage-lock.json`nyarn.lock`npnpm-lock.yaml`n*.png`n*.jpg`n*.svg`n*.zip" | Out-File -Encoding utf8 .claudeignore
```

## 3. Comandos para Abrir Instancias de IA en el Repositorio

Abre terminales divididas en VS Code (`Ctrl + Shift + 5`) desde la raíz de `movi-unc-piloto`:

```powershell
# Instancia 1 — Claude Code CLI (Paso 1: Plan Inicial y Arquitectura)
claude

# Instancia 2 — Codex CLI (Paso 2: Auditoría de compatibilidad e implementación)
codex --model gpt-6.2-sol

# Instancia 3 — Codex CLI (Tareas mecánicas / formateo rápido)
codex --model gpt-6-luna

# Instancia 4 — VS Code con GitHub Copilot activo (Micro-ediciones)
code .
```

### Cómo integrar Codex dentro del flujo de Claude Code (Modo Híbrido)

* **Opción A (Terminal paralela — la más estable y sin consumo extra):** Arranca con **Claude** en la terminal izquierda para generar el plan inicial; pega ese plan compacto en **Codex** en la terminal derecha para que ejecute pruebas de compatibilidad e implemente.
* **Opción B (Delegación vía CLI desde Claude):** Si ambos CLI están instalados globalmente (`claude` y `codex`), puedes pedirle a Claude Code que delegue tareas de ejecución en modo no interactivo ejecutando:

  ```powershell
  codex exec --model gpt-6.2-sol "Ejecuta las pruebas de compatibilidad del módulo @backend/services/tarifas.py siguiendo AGENTS.md"
  ```

  Esto ejecuta el volumen pesado con la cuota de OpenAI y devuelve solo el resultado corto a Claude.

## 4. Biblioteca de Prompts Optimizados (Copiar y Pegar)

### Prompt 1: Plan Inicial del Proyecto y Reparto de Tareas (Usar PRIMERO en **Claude Code**)

```text
Modo Planificación Inicial (NO escribas ni modifiques código todavía):
Objetivo: Crear el plan inicial de trabajo y compatibilidad para `movi-unc-piloto` (Movi-Caracas).
Alcance de lectura estricto: Revisa SOLO el árbol de directorios (nivel 2) y los archivos manifiesto (@package.json / @requirements.txt / @README.md según existan). NO leas archivos de código completos ni carpetas ignoradas.
Entregable ultra conciso (máx. 25 líneas):
1. Stack detectado y módulos existentes vs. faltantes.
2. Orden de fases prioritarias para avanzar el piloto.
3. Contratos de datos / API críticos que deben respetarse entre módulos.
4. División exacta de tareas:
   - Qué debe auditar e implementar Codex (`gpt-6.2-sol`).
   - Qué micro-ediciones hará GitHub Copilot en VS Code.
   - Qué módulos críticos se reserva Claude Code.
```

### Prompt 2: Auditoría Técnica y Pruebas de Compatibilidad (Usar en **Codex** tras el Plan de Claude)

```text
Modo Auditoría y Compatibilidad (Máxima eficiencia de tokens):
Plan de referencia (generado por Claude):
[Pega aquí las viñetas clave del Prompt 1]
Alcance: @[carpeta_o_archivo_1] @[carpeta_o_archivo_2]
Objetivo:
1. Verifica qué está implementado y funcionando vs. incompleto o roto según el plan.
2. Comprueba compatibilidad de dependencias, versiones, contratos de API y tipos de datos.
3. Ejecuta los comandos mínimos de build/lint/test para validar compatibilidad real.
Reglas:
- NO leas archivos ignorados ni carpetas fuera del alcance.
- NO modifiques código todavía.
- Entrega SOLO una tabla: [Archivo/Módulo | Estado | Problema de compatibilidad | Acción mínima requerida].
```

### Prompt 3: Implementación Diaria de Funcionalidad (Usar en **Codex**)

```text
Tarea: [Descripción en 1 línea]
Archivos: @[ruta/archivo1] @[ruta/archivo2]
Plan / Especificación:
- [Requisito 1]
- [Requisito 2]
Reglas:
- Edita SOLO los archivos listados (crea únicamente [archivo_nuevo] si es indispensable).
- Cambios mínimos en diff; no refactorices código existente que funciona.
- Entrega final: viñetas de cambios + comando exacto para probar.
```

### Prompt 4: Corrección de Bugs sin Escanear el Repo (Usar en **Codex**, o en **Claude** si hubo 2 fallos)

```text
Bug: [Qué falla exactamente]
Archivo origen: @[ruta/archivo_con_error]
Trace (últimas 8-12 líneas):
[Pegar solo el bloque relevante del error]
Reglas:
- Ve directo a la causa raíz sin leer carpetas completas.
- Aplica el parche mínimo y dime el comando exacto para verificar.
```

### Prompt 5: Micro-edición en VS Code (Usar en **GitHub Copilot `Ctrl + I`**)

```text
Aplica solo este cambio en el bloque seleccionado sin alterar el resto del archivo: [indicación puntual, ej. tipar respuesta, agregar try/catch, ajustar clase CSS].
```

### Prompt 6: Handoff entre Agentes y Cierre de Sesión (Ejecutar antes de `/new` o `/clear`)

```text
Genera un handoff técnico de máximo 6 viñetas para otro agente:
1) Archivos modificados.
2) Qué quedó funcionando y validado.
3) Qué falta pendiente exacto y qué archivo abrir primero.
Sin saludos ni texto adicional.
```

## 5. Checklist de Higiene de Tokens (Recordatorio Rápido)

* [ ] ¿Vas a arrancar el proyecto o una fase nueva? $\rightarrow$ Empieza siempre con **Claude Code (Prompt 1)** antes de abrir Codex.
* [ ] ¿Es edición en 1 solo archivo? $\rightarrow$ Usa **Copilot (`Ctrl + I`)**, no abras Codex ni Claude.
* [ ] ¿Terminaste un módulo o tarea? $\rightarrow$ Ejecuta `/new` (Codex) o `/clear` (Claude).
* [ ] ¿Superaste 8 turnos en el mismo hilo? $\rightarrow$ Ejecuta `/compact`.
* [ ] ¿Codex falló 2 veces el mismo bug? $\rightarrow$ Pasa el **Prompt 6** (handoff) a **Claude Code**.
* [ ] Actualiza la fila correspondiente en `ORQUESTACION_MOVI_CSC.md`.