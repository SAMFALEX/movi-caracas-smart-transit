# Carpeta compartida

Ubicación principal: C:\Users\elmar\OneDrive\Documentos\MOVI CARACAS PROY

Abrir esta misma carpeta en Claude Code, Codex y Visual Studio Code. No abrir copias independientes del proyecto si se desea trabajar sobre los mismos archivos.

En PowerShell:

    Set-Location -LiteralPath 'C:\Users\elmar\OneDrive\Documentos\MOVI CARACAS PROY'
    code .

Los archivos guardados en disco pueden ser leídos por las tres herramientas. Esto no sincroniza sus conversaciones ni obliga a una IA a releer contenido automáticamente. VS Code normalmente detecta cambios externos; cada agente debe releer los archivos modificados antes de trabajar.

OneDrive sincroniza según su estado y disponibilidad; no es un bloqueo de edición ni garantiza latencia cero. Evitar ediciones simultáneas del mismo archivo. Git registra versiones al hacer commit y se comparte con otros equipos al hacer push/pull.

El proyecto se movió desde la carpeta de sesión preservando Git y las modificaciones pendientes del diseño. Las APK y la clave de firma que estaban fuera de la carpeta base no forman parte del traslado. La clave de firma debe conservarse por separado y no subirse a Git.
