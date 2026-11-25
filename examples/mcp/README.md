# Ejemplos MCP

Estos archivos son plantillas de configuración, no conexiones activadas.

- `codex.config.toml`: copiar su sección a la configuración del cliente después de sustituir la ruta y el puerto. No reemplazar el archivo completo.
- `local.mcp.json`: conexión stdio desde el mismo equipo que ejecuta UNES.
- `firebase-studio.mcp.json`: ejemplo para `.idx/mcp.json` con UNES y el MCP dentro del mismo workspace remoto; no conecta con Windows por localhost.

Para la aplicación Windows, el puerto real está en `desktop-settings.json` del perfil de UNES. Los ejemplos usan 8765 para el servidor de desarrollo. No incluyen tokens, claves de IA, cuentas ni credenciales de Firebase.

Consulta `docs/MCP.md` para el contrato de herramientas, simulaciones, revisiones y órdenes pendientes.
