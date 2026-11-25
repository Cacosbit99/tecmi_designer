# MCP local de Tecmilenio Designer

Este adaptador permite que un cliente MCP traduzca lenguaje natural a operaciones estructuradas sobre Tecmilenio Designer: consultar proyectos, revisar capas y páginas, buscar elementos, cambiar textos o formatos, insertar elementos, agrupar, alinear y crear respaldos. El servidor MCP no interpreta por sí mismo frases ni llama a Gemini/OpenAI; esa traducción la hace el cliente que lo conecta.

La comunicación es **stdio**, mediante el SDK oficial MCP v2. El adaptador usa únicamente el HTTP de una instancia local abierta de Tecmilenio Designer. No abre SQLite, no ejecuta JavaScript generado y no modifica archivos de configuración de Codex ni cuentas externas.

## Preparar el adaptador

Requiere Node 24 o posterior. Desde la raíz del repositorio:

```powershell
npm ci --prefix mcp
npm test --prefix mcp
```

Abre una versión de UNES que incluya `server/automation.cjs`. En el repositorio se inicia con `npm start`; en Windows se abre la aplicación. Para la aplicación de escritorio consulta `port` en `%APPDATA%\Tecmilenio Designer\desktop-settings.json`. Para el servidor web el puerto habitual es 8765, salvo configuración distinta.

El origen se proporciona explícitamente. Ejemplo para el servidor web:

```powershell
node mcp/server.mjs --url http://127.0.0.1:8765
```

O mediante la variable de entorno que utiliza un cliente MCP:

```powershell
$env:TECMI_MCP_URL = 'http://127.0.0.1:8765'
node mcp/server.mjs
```

Que el proceso permanezca esperando entrada es normal: el cliente debe iniciar el intercambio MCP por stdin. Los mensajes MCP salen por stdout y los errores de configuración por stderr. No uses `npm start` como comando del cliente porque el encabezado de npm también sale por stdout. Usa `node` con la ruta absoluta de `mcp/server.mjs`.

El adaptador rechaza orígenes remotos, HTTPS, credenciales en URL, rutas y puertos implícitos. Obtiene la sesión efímera de UNES mediante `/api/session` y usa `X-UNES-Token`; no debes copiar ese token ni una clave de IA al archivo del cliente. Si el backend se reinicia y rechaza la sesión con 403, el adaptador renueva la sesión una sola vez. No repite automáticamente una mutación ante un fallo de red ambiguo.

## Conectar desde la interfaz

Abre **Herramientas → Generales → Conectar MCP**, o pulsa **MCP local** en la cabecera si el ancho de la ventana lo permite. Allí puedes comprobar el backend y descargar el JSON del cliente. Una compilación de escritorio con este paquete detecta el motor Node y el adaptador incluidos; en ese caso no pide una carpeta ni instalar dependencias. En una versión web o un escritorio anterior vinculado al código fuente, indica la carpeta del repositorio y usa Node 24 con las dependencias de `mcp/` instaladas.

Para habilitar estos cambios desde la instalación 1.1.1 existente sin reconstruirla: abre **Contenido local y familias → Modo local para trabajar desde Codex → Vincular repositorio local…**, selecciona el repositorio actualizado y cierra y vuelve a abrir Tecmilenio Designer. El reinicio carga el backend nuevo y conserva el perfil y la biblioteca. **Guardar y recargar cambios** sirve para cambios visuales posteriores; el backend requiere cerrar y abrir. **Usar versión instalada** permite volver al código del instalador. No fuerces el cierre si hay guardados pendientes.

La pantalla confirma la disponibilidad del backend, no que otro asistente haya conectado todavía. Importa el JSON en un cliente que admita `mcpServers`, o usa el ejemplo TOML para Codex. El modelo y sus límites dependen del cliente que elijas; el MCP local no activa facturación.

## Herramientas

| Herramienta | Uso |
|---|---|
| `unes_status` | Comprueba capacidades y contextos de los editores abiertos, y las versiones del adaptador (`adapterVersion`) y de la app (`serverVersion`). |
| `unes_render_preview` | Devuelve una imagen PNG de una página guardada (`pageId` opcional, `maxSize` hasta 2048 px) para revisar el diseño. Usa el motor de exportación de la app. |
| `unes_export` | Exporta la revisión guardada a PNG, JPEG, PDF o SVG (varias páginas en ZIP), con `pageIds`, `scale` 1–3 y `quality` para JPEG. Con `directory` (ruta absoluta existente) guarda el archivo sin sobrescribir. |
| `unes_get_process` | Consulta una exportación por `processId`; con `directory` guarda el archivo terminado (si ya estaba guardado, devuelve el mismo, `alreadySaved: true`). |
| `unes_list_projects` | Lista proyectos y revisiones. |
| `unes_get_project` | Lee un documento con su revisión y propiedades. |
| `unes_list_pages` | Obtiene IDs, nombres, dimensiones y cantidades de capas. |
| `unes_list_layers` | Consulta las capas de la página activa o un `pageId` concreto. |
| `unes_search_elements` | Busca familias y elementos del catálogo nativo. |
| `unes_list_content_packs` | Lista familias de elementos y plantillas con sus categorías, sin imágenes embebidas. |
| `unes_import_content_pack` | Instala un paquete editable validado de hasta 32 MB; conserva el historial al reemplazarlo y no modifica proyectos. |
| `unes_apply_operations` | Simula o aplica un lote estructurado con revisión e idempotencia. |
| `unes_get_command` | Consulta un lote previo por `requestId`. |
| `unes_create_project` | Crea un documento vacío con sus dimensiones. |
| `unes_create_backup` | Crea un respaldo local etiquetado; no sube la biblioteca. Con `requestId` (UUID) un reintento devuelve el mismo respaldo (`replayed: true`). |

Las lecturas omiten por defecto imágenes y tipografías embebidas y devuelven campos `srcMetadata`, `originalSrcMetadata` y `fontSourceMetadata`. `includeMedia: true` permite pedirlos explícitamente en proyecto/capas; el resultado sigue limitado a 4 MB para no saturar el canal. Para trasladar proyectos grandes usa los archivos `.unes` de la aplicación.

La importación recibe `{pack}` con el formato `unes-content-pack`, esquema 1. El backend valida cada documento, exige media embebida y conserva la versión anterior del paquete en su historial. El transporte stdio admite un sobre acotado de 40 MB para un paquete de hasta 32 MB. No lee rutas de archivos proporcionadas por el cliente ni repite automáticamente una importación ambigua. Consulta después `unes_list_content_packs` para comprobar la familia instalada. La familia **Miniatura de YouTube** incluye siete ejemplos editables; consulta `docs/YOUTUBE-TEMPLATES.md`.

## Flujo de edición

1. Consulta `unes_status` y el proyecto que quieres cambiar. No deduzcas el proyecto solo de su nombre si existen copias.
2. Lee las capas y las páginas para obtener los IDs reales y la revisión actual.
3. Prepara un UUID `requestId`. Consérvalo durante los reintentos de ese mismo lote.
4. Ejecuta primero `dryRun: true` si necesitas revisar la propuesta. Para aplicar el lote definitivo usa otro UUID, porque una simulación y una escritura son solicitudes diferentes.
5. Envía la revisión leída como `expectedRevision`. Un 409 pide volver a leer y preparar los cambios; no se fuerza una sobrescritura.
6. Si la respuesta indica `queued` o `processing`, consulta `unes_get_command`. El adaptador espera como máximo diez segundos de polling; **pendiente no significa completado**. No cambies el UUID para reintentar una orden cuyo resultado todavía no conoces.

Ejemplo de argumentos para cambiar un título:

```json
{
  "projectId": "11111111-1111-4111-8111-111111111111",
  "requestId": "22222222-2222-4222-8222-222222222222",
  "expectedRevision": 3,
  "dryRun": true,
  "operations": [
    {
      "type": "update_layer",
      "layerId": "id-real-del-titulo",
      "patch": { "text": "Inscripciones abiertas", "color": "#173f65" }
    }
  ]
}
```

Los IDs anteriores son ilustrativos. El cliente debe sustituirlos por los que devuelva UNES.

Operaciones disponibles: `rename_project`, `update_layer`, `add_layer`, `remove_layer`, `duplicate_layer`, `group_layers`, `ungroup_layers`, `set_canvas`, `insert_element`, `add_page` y `arrange_layers`. El lote admite hasta 50 operaciones por llamada MCP. Los esquemas rechazan campos desconocidos; el backend conserva la validación final del documento, revisiones, recursos, bloqueos y límites del lienzo.

Si hay un editor activo, el comando se aplica a través del editor para conservar su guardado y Deshacer. Si no lo hay, el backend guarda directamente una revisión nueva. No se admite alterar por `patch` el origen de una imagen, el ID, el grupo, la animación o el bloqueo total de la capa. Se conservan los originales. Esta integración no incorpora herramientas para ejecutar código, SQL, terminales ni exportar video.

## Ciclo y errores de las órdenes

- **Persistencia.** Las órdenes se guardan en SQLite (`automation_commands`) durante 72 h. `unes_get_command` responde también después de reiniciar Tecmilenio Designer, y un `requestId` ya usado no se vuelve a ejecutar en ese plazo.
- **`dryRun`.** La simulación no se registra: no reserva el `requestId` ni cuenta para el límite de órdenes.
- **Plazos.** Una orden en cola falla a los 45 s si el editor no la toma; si el editor está ocupado (un campo enfocado o un diálogo abierto), el plazo sube a 5 min y la orden muestra `waiting: "editor-busy"`. Si no hay ningún editor abierto en ese proyecto, muestra `waiting: "editor-unavailable"`. Una orden reclamada tiene 45 s desde el claim.
- **Reconciliación.** Si una orden falló por plazo pero su documento aparece guardado después, `unes_get_command` la devuelve como `completed`.
- **Editor recargado.** Una orden en cola de un editor que se recargó o se cerró pasa al siguiente editor abierto del mismo proyecto.
- **Límite.** Hasta 100 órdenes activas (`queued` o `processing`); las terminadas no cuentan.

Los errores incluyen `code`, `retryable` y, si falló una operación concreta, `opIndex` y `opType`:

| Caso | Ejemplos de `code` | Qué hacer |
|---|---|---|
| Rechazo definitivo | `invalid_operation`, `invalid_document`, `revision_conflict` | La orden no se registró. Corrige la operación `opIndex` o vuelve a leer la revisión, y envía el lote con un `requestId` nuevo. |
| Rechazo reintentable (`retryable: true`) | `command_pending`, `too_many_commands` | Espera y reenvía el mismo lote con el mismo `requestId`. |
| `requestId` ya usado | `request_id_conflict` | Consulta la orden anterior o usa un `requestId` nuevo para este lote. |
| Resultado ambiguo (red, timeout, 5xx) | — | Consulta `unes_get_command`. No repitas con otro UUID. |

## Conectar un cliente

- **Codex:** adapta `examples/mcp/codex.config.toml` con la ruta absoluta del script y el origen de tu instancia. Es una muestra: no se ha modificado tu configuración global. La [documentación oficial de OpenAI](https://learn.chatgpt.com/docs/extend/mcp) describe los campos `command`, `args` y `env` de los servidores stdio.
- **Cliente con `mcpServers`:** `examples/mcp/local.mcp.json` contiene la misma conexión en JSON. Ajusta la ruta y el puerto.
- **Firebase Studio, opcional:** `examples/mcp/firebase-studio.mcp.json` ilustra `.idx/mcp.json` cuando el MCP y el backend UNES se ejecutan dentro del mismo workspace de Studio. La [documentación de Firebase Studio](https://firebase.google.com/docs/studio/mcp-servers?hl=en) admite herramientas por stdio. El localhost de Studio no es el localhost del equipo Windows. Esta muestra no conecta mágicamente el escritorio desde la nube ni crea proyectos o credenciales de Firebase.

No se añadió Firestore, sincronización cloud ni dependencia de Firebase. La disponibilidad en un instalador de Windows requiere que ese instalador incluya y pruebe el paquete `mcp/` y sus dependencias; una instalación anterior no adquiere este adaptador simplemente por existir en el repositorio.

## Validación

`npm test --prefix mcp` utiliza el cliente oficial `@modelcontextprotocol/client` 2.4.0 para descubrir y llamar las herramientas por stdio. Comprueba esquemas estrictos, sesiones, ausencia de secretos/base64 por defecto, revisiones, órdenes pendientes, errores limpios, bloqueo de redirecciones y ausencia de reintentos ambiguos. También ejecuta un flujo contra `createApp` real con SQLite temporal: crear proyecto, añadir una capa, cambiar texto, consultar, simular y rechazar revisiones obsoletas. No usa la biblioteca real del usuario ni proveedores de IA.

SDK y protocolo: [servidor stdio oficial MCP v2](https://ts.sdk.modelcontextprotocol.io/v2/serving/stdio).

## Adaptador 1.1.0 y skills de Codex

Consulta [CODEX-SKILLS.md](CODEX-SKILLS.md) para instalar las tres skills y
registrar el MCP. `--desktop-profile RUTA_ABSOLUTA` lee el puerto del perfil
en cada arranque, evitando fijarlo en la configuración de Codex.

Herramientas añadidas: `unes_describe_operations` devuelve el esquema real de
operaciones y las capacidades del backend; `unes_list_backups` lista respaldos;
`unes_verify_backup` verifica uno sin restaurarlo. Hay 15 herramientas en total.

Operaciones nuevas dentro de `unes_apply_operations`:

```json
{"type":"resize_canvas","width":1080,"height":1920,"mode":"fit","scope":"all"}
```

`mode` admite `fit`, `fill` o `keep`; `scope` admite `current` o `all`.
`pageId` opcional permite dirigir la página actual sin cambiar la página visible.
Usa las mismas transformaciones de formato que el editor, incluidos fondos
bloqueados como parte del redimensionamiento global.

```json
{"type":"layer_action","layerIds":["id-real"],"action":"front"}
```

Acciones: `front`, `back`, `forward`, `backward`, `lock`, `unlock`, `hide`,
`show`, `position-lock`, `position-unlock` y `align-left/center/right/top/middle/bottom`.
Orden y alineación respetan bloqueos. Visibilidad y bloqueo son independientes.
Un lote puede desbloquear y después cambiar una capa de forma atómica.
El backend conserva revisiones, UUID, validación y Deshacer del editor.

La versión instalada de Windows no cambia por editar estos archivos. Si el
backend abierto no anuncia las operaciones, actualízalo o reinicia la aplicación
que usa el repositorio vinculado antes de utilizarlas.

Respaldos e importaciones admiten hasta 60 segundos por petición HTTP, sin reintentos de red automáticos. Cancelar el polling conserva el requestId. El cliente MCP puede imponer un límite menor. Para probar sin editar: node mcp/scripts/check-connection.mjs --desktop-profile RUTA_ABSOLUTA.

## Puerto de la app y reconexión

Con `--desktop-profile RUTA` o `UNES_MCP_PROFILE=RUTA`, el adaptador vuelve a leer `desktop-settings.json` si la conexión se rechaza: cuando Tecmilenio Designer se reinicia en otro puerto, el MCP lo encuentra sin reiniciarse. Solo se reintenta una conexión rechazada (la petición no llegó al servidor). Si la app está cerrada, el error dice «Tecmilenio Designer no está abierto» con `code: app_unavailable` y `retryable: true`.
