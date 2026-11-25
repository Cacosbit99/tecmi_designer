---
name: tecmi-designer-mcp
description: Conectar Codex con Tecmilenio Designer y diagnosticar su MCP stdio, sesiones locales, backend y operaciones disponibles. Usar para configurar o reparar esta integración concreta; no para servidores MCP genéricos.
---

Usa [conexión y diagnóstico](references/conexion.md). El MCP se llama `tecmi-designer`; descubre sus herramientas y prueba `unes_status` antes de editar proyectos.

La conexión admite Node 24+, `mcp/server.mjs --url ORIGEN` o `--desktop-profile RUTA_ABSOLUTA`. El perfil permite leer el puerto actual en cada arranque. Solo se aceptan orígenes HTTP loopback con puerto explícito. El backend debe estar abierto. No copies el token efímero de sesión a la configuración.

Distingue adaptador configurado, intercambio MCP real, backend disponible y operación confirmada. La existencia de una entrada TOML no prueba la conexión. Un cambio en server/ o mcp/ puede requerir reiniciar UNES o la conexión de Codex respectivamente; recargar solo el lienzo no actualiza el backend.

Antes de cambios en el código usa las pruebas del repositorio sobre perfiles temporales. No uses los proyectos del usuario como fixture. No reconstruyas ni instales una nueva versión de Windows salvo que la tarea lo requiera. No conviertas una prueba de diagnóstico en una modificación de diseños.
