# Conectar y comprobar

Localiza el repositorio de Tecmilenio Designer por su `mcp/package.json`,
`desktop/main.cjs` y `server/automation.cjs`. En este equipo está en
`C:\Users\yorja\Documents\Codex\Tecmilenio Designer-repo`.

Desde su raíz ejecuta `scripts/setup-codex.ps1`. Este script instala las tres
skills personales y registra solo `tecmi-designer` con `codex mcp add`.
Usa el runtime Node incluido si está instalado, o Node 24+ del sistema.
La aplicación debe estar abierta; el MCP no arranca ni cierra UNES.

El perfil normal es `%APPDATA%\Tecmilenio Designer`. El script registra su ruta,
no un puerto fijo. Para una prueba usa `-Profile` con el perfil aislado.
`codex mcp get tecmi-designer` muestra la entrada local. Reinicia la conexión
MCP o abre un nuevo chat de Codex para descubrir herramientas recién añadidas.

Prueba `unes_status` y `unes_describe_operations`. Si no hay editor activo,
puedes consultar la biblioteca, pero no deduzcas cuál es el diseño elegido.
Si el backend no anuncia una operación nueva, reinicia UNES por su cierre
normal si usa el repositorio vinculado. Si usa recursos instalados antiguos,
se necesita una actualización que incluya el backend, o vincular el repositorio
cuando sea parte del trabajo autorizado.

Ante conexión rechazada: revisa que UNES esté abierto y el perfil correcto.
Ante 403: el adaptador renueva sesión una vez; no extraigas secretos.
Ante 409: vuelve a leer revisión y prepara el cambio.
Ante timeout de escritura: consulta el requestId; no dupliques la orden.
No uses `npm start` como comando stdio: su encabezado contamina stdout.

Pruebas: `npm test --prefix mcp`, `node --test tests/automation.test.cjs
tests/automation-ui.test.cjs tests/mcp-desktop.test.cjs`.
