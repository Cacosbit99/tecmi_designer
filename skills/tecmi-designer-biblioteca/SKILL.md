---
name: tecmi-designer-biblioteca
description: Consultar e instalar familias editables de Tecmilenio Designer, buscar elementos y crear o verificar respaldos locales mediante su MCP. Usar para la biblioteca de UNES, sin publicar ni restaurar automáticamente proyectos.
---

Usa el MCP `tecmi-designer` y empieza por `unes_status`. Consulta el catálogo mediante `unes_list_content_packs` y `unes_search_elements`; los IDs devueltos se usan en `insert_element` dentro de un lote con revisión y UUID.

La búsqueda de elementos devuelve elementos insertables, no todas las plantillas de la galería. Los paquetes pueden incluir elementos y plantillas. `unes_import_content_pack` recibe el objeto `pack`, no una ruta de disco. Comprueba el esquema descubierto del tool y el formato `unes-content-pack`, `schemaVersion: 1`, ID estable y versión semántica. Las imágenes y fuentes del paquete deben viajar embebidas y el paquete admite 32 MB. No descargues recursos de origen desconocido ni inventes fotografías.

Antes de reemplazar una familia, revisa la instalada y el alcance solicitado. La importación conserva historial del paquete; no cambia los proyectos existentes. Tras una respuesta ambigua no repitas automáticamente: consulta `unes_list_content_packs` y contrasta versión y contenido antes de decidir.

Para un respaldo solicitado usa `unes_create_backup`, después `unes_verify_backup` con el ID devuelto. `unes_list_backups` permite encontrar respaldos existentes. Crear dos veces genera dos respaldos; conserva el ID tras una respuesta conocida y evita reintentos automáticos ambiguos. Verificar no restaura. La restauración se hace en la interfaz solo cuando el usuario la pide; este MCP no expone una herramienta de restauración.

Confirma familia instalada o respaldo válido con los conteos reales, sin volcar fotografías, fuentes, contenido privado ni tokens al chat. Una copia local no equivale a una publicación en GitHub ni a una copia en la nube.
