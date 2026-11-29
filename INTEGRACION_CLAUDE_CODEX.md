# Integración Híbrida Claude Code + Codex (OpenAI)

**Fecha:** 2026-11-24  
**Estado:** ✅ Configurado y listo  
**Modelo Principal:** Claude Opus 5.5  
**Asistente Secundario:** OpenAI Codex (GPT-4 Turbo)

---

## 📋 Configuración

### Archivos de Configuración
- **`.env`** ← Contiene `OPENAI_API_KEY` (protegido por `.gitignore`)
- **`.env.example`** ← Plantilla para documentación
- **`scripts/validate-openai-key.cjs`** ← Validador de configuración

### Validar Configuración
```bash
npm run build      # Compila el proyecto
node scripts/validate-openai-key.cjs  # Valida API Key
```

---

## 🔄 Flujo de Trabajo Híbrido

### **Fase 1: Plan Inicial (Claude Code)**
**Responsable:** Claude (Opus 5.5)  
**Duración:** ~10 minutos  
**Entrada:** Especificación del usuario  
**Salida:** Plan técnico ultra-conciso (máx. 20 líneas)

```
1. Archivos a tocar
2. Contrato de datos / API
3. Reparto exacto de tareas (qué hace quién)
4. Criterios de aceptación
```

**Comando:** Proporciona el plan en Claude Code

---

### **Fase 2: Implementación (Codex en ChatGPT)**
**Responsable:** OpenAI Codex (gpt-4-turbo)  
**Duración:** Variable según complejidad  
**Entrada:** Plan de Claude  
**Salida:** Código compilable, testeado

**Pasos:**
1. Abre ChatGPT en tu laptop
2. Ve a la sección "Codex"
3. Pega este prompt:

```
Plan de Movi-Caracas (generado por Claude):
[Pega aquí el plan de Claude]

Archivos a editar: @src/file1 @src/file2

Requisitos:
- Cambios mínimos
- Código compilable
- Tests pasando

Entrega: viñetas de cambios + comando exacto para validar
```

4. Codex implementa los cambios
5. Copia los cambios al proyecto

---

### **Fase 3: Revisión (Claude Code)**
**Responsable:** Claude (Opus 5.5)  
**Duración:** ~5 minutos  
**Entrada:** Cambios de Codex  
**Salida:** Aprobación + crítica de seguridad (si aplica)

```bash
git diff        # Revisa los cambios
npm run check   # Valida compatibilidad
npm test        # Ejecuta pruebas
```

---

### **Fase 4: Micro-ediciones (GitHub Copilot en VS Code)**
**Responsable:** Copilot  
**Duración:** ~2-5 minutos  
**Acción:** Ajustes de CSS, tipos, imports

```
Selecciona el código → Ctrl + I → Describe el cambio
```

---

## 📊 Desglose de Tokens (Estimado)

| Fase | Agente | Costo | Duración |
|---|---|---|---|
| **Plan** | Claude | ~500 tokens | 10 min |
| **Implementación** | Codex | ~3000 tokens | 15-30 min |
| **Revisión** | Claude | ~300 tokens | 5 min |
| **Ediciones** | Copilot | 0 tokens | 2-5 min |
| **TOTAL** | — | ~3800 tokens | 32-50 min |

**Ahorro:** ~60% vs. dejar todo a Claude

---

## 🎯 Checklist de Uso

- [ ] Verificar que `.env` está cargado: `node scripts/validate-openai-key.cjs`
- [ ] Abrir ChatGPT con Codex activo
- [ ] Generar plan en Claude Code (esta sesión)
- [ ] Pegar plan en Codex (tu laptop)
- [ ] Implementar en Codex (tu laptop)
- [ ] Pegar cambios de vuelta en Claude
- [ ] Revisar con `git diff` + `npm run check`
- [ ] Micro-ediciones en VS Code (Ctrl + I)
- [ ] Validar con `npm test`
- [ ] Actualizar tablero de orquestación

---

## 🔐 Seguridad

**NUNCA:**
- ❌ Commits con `.env`
- ❌ Pegar API Key en código
- ❌ Compartir `.env` sin encriptar

**SIEMPRE:**
- ✅ `.env` en `.gitignore`
- ✅ Usar `.env.example` como documentación
- ✅ Rotar la clave si se expone

---

## 📞 Soporte Rápido

| Problema | Solución |
|---|---|
| "API Key inválida" | Verifica `.env` con `node scripts/validate-openai-key.cjs` |
| "Codex no responde" | Abre ChatGPT, confirma que Codex está disponible |
| "No puedo pegar cambios" | Usa `git apply` o copia archivos manualmente |
| "npm run check falla" | Revisa `git diff` para cambios incompletos |

---

## 🚀 Siguiente: Plan Inicial (T-01)

Estamos listos. Genera el **Plan Inicial del Proyecto** en Claude Code ahora.

**Entrada:** Estado actual del proyecto (ya leído)  
**Salida:** Plan de máx. 20 líneas con reparto de tareas

¿Procedeamos con T-01?
