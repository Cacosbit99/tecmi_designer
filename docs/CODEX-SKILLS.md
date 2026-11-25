# Tecmilenio Designer desde Codex

Tres skills versionadas en `skills/` y un MCP stdio local:

| Skill | Solicitudes |
|---|---|
| `$tecmi-designer` | «Cambia el título de este diseño y adáptalo a historia sin deformarlo». |
| `$tecmi-designer-biblioteca` | «Busca elementos educativos y crea un respaldo verificado». |
| `$tecmi-designer-mcp` | «Comprueba la conexión de Codex con Tecmilenio Designer». |

## Instalación

Con Node 24+ y las dependencias de `mcp/` preparadas:

```powershell
./scripts/setup-codex.ps1
codex mcp get tecmi-designer
```

El script instala en `$CODEX_HOME/skills`, o en `~/.codex/skills` si no existe
esa variable. Conserva una copia de config.toml antes de registrar el servidor
mediante la CLI oficial. Solo cambia la entrada `tecmi-designer`; no copia tokens.
Para otra biblioteca puedes indicar `-Profile RUTA_ABSOLUTA`.
La conexión usa el runtime instalado cuando está disponible y el adaptador del
repositorio: los cambios MCP no requieren reconstruir Electron.

Abre Tecmilenio Designer. En una conexión nueva de Codex, consulta `unes_status` y
`unes_describe_operations`. Si actualizas server/, cierra y vuelve a abrir UNES
mediante su guardado normal cuando esté vinculado al repositorio. Si actualizas
solo mcp/, reinicia la conexión MCP. El chat existente puede conservar un
catálogo de herramientas anterior; configurado no significa ya cargado en ese chat.

## Garantías y límites

La integración funciona por loopback. Usa revisiones, UUID y lotes atómicos;
con un editor activo conserva el guardado normal y Deshacer. No escribe SQL,
ejecuta código del diseño ni envía la biblioteca a proveedores de IA.
Las lecturas omiten base64 por defecto y filtran campos de secretos.
Los nuevos comandos de formatos y capas requieren que `unes_status.operations`
los anuncie. El adaptador 1.1.0 puede leer servidores anteriores; no presupongas
que la versión del adaptador también actualizó el backend o el instalador.

Documentación completa: [funciones](FUNCIONES.md) y [MCP](MCP.md).

Estructura de skills y metadatos basada en la [documentación oficial de OpenAI](https://learn.chatgpt.com/docs/build-skills).
Registro MCP mediante la [CLI oficial](https://learn.chatgpt.com/docs/developer-commands).
