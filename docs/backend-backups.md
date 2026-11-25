# Respaldos locales de Tecmilenio Designer

El servicio `server/backups.cjs` crea carpetas de respaldo verificables. No copia
la base SQLite en bruto: exporta los documentos nativos y su biblioteca mediante
una lectura transaccional consistente. Así el respaldo puede inspeccionarse con
un editor de texto y no incluye trabajos de IA, credenciales ni archivos `.env`.

## Archivos y control editable

Cada carpeta tiene un identificador `backup-AAAAMMDD-UUID` y contiene:

- `manifest.json`: formato, versión, fechas, catálogo, cantidades, tamaño y SHA-256
  de cada archivo de contenido.
- `control.json`: `label` y `notes` modificables libremente, sin invalidar el
  contenido del respaldo. Las notas tienen hasta 10.000 caracteres.
- `projects/UUID.json`: documentos actuales, con capas, páginas, máscaras,
  fotos originales y animaciones conservadas.
- `versions/UUID/REVISION.json`: historial de revisión disponible en SQLite.
- `assets/UUID.png|jpg|webp|mp4`: recursos originales de la biblioteca.
- `fonts/UnesFont_HASH.json`: familia, nombre y archivo de tipografía embebido.
- `templates/UUID.json` y `components/UUID.json`: documentos editables.
- `library.json`: carpetas y marca; `builtin/` incluye el logotipo distribuido.

Los JSON de proyectos mantienen referencias a los recursos de esta carpeta.
Para abrir uno como documento independiente, la interfaz solicita la copia
portable al endpoint de proyectos del respaldo: devuelve las imágenes y videos
embebidos como `data:` y conserva las tipografías incluidas. Esa copia se puede
editar sin cambiar la instantánea. Cambiar directamente los documentos dentro
de la instantánea hace que la verificación falle: se detecta como una edición
del contenido protegido, no como una actualización silenciosa de un respaldo.

Un respaldo nuevo se publica mediante un renombrado de carpeta únicamente
después de escribir y volver a verificar sus archivos. Las operaciones fallidas
eliminan su carpeta temporal; no tocan los proyectos actuales.

## API local

Todos estos endpoints exigen el token de sesión en `X-UNES-Token`, incluidos los
GET. No admiten rutas de archivos proporcionadas por HTTP.

| Método y ruta | Resultado |
| --- | --- |
| `GET /api/backups` | `{items, directory, busy, lastError, automatic, intervalMs}` |
| `POST /api/backups` | `{label?, notes?}` crea un respaldo y devuelve metadatos |
| `GET /api/backups/:id` | Metadatos y `projects:[{id,name,revision,status}]` |
| `PATCH /api/backups/:id` | `{label,notes?}` actualiza `control.json` |
| `POST /api/backups/:id/verify` | `{valid:true,...metadata}` o error 400 |
| `POST /api/backups/:id/restore` | `{projects,counts,safetyBackupId}` |
| `GET /api/backups/:id/projects/:projectId` | `{id,name,document}` portable |

Los metadatos incluyen `id`, `created`, `reason`, `label`, `notes`, `counts` y
`bytes`. `reason` es `manual`, `automatic`, `before-restore` o `imported`.
`counts` enumera proyectos, revisiones, recursos, fuentes, plantillas y componentes.

## Restauración segura

La restauración valida antes todos los SHA-256, rutas, esquemas de documentos,
referencias a recursos, firmas de medios y tipografías. Rechaza enlaces simbólicos,
rutas absolutas, rutas con `..`, archivos fuera del catálogo, duplicados y tipos
desconocidos. Los límites son 64 MB por archivo, 15 MB por recurso multimedia y
20 GB por instantánea.

Antes de restaurar se crea otro respaldo del estado actual. Después se realiza
una única transacción SQLite. Los proyectos reciben identificadores nuevos y el
sufijo ` · restaurado`; los originales no se sobrescriben ni eliminan. También
se clonan sus revisiones, plantillas y componentes. Las fotos se deduplican por
SHA-256 y las referencias se remapean a sus nuevos identificadores. Las carpetas
se reutilizan por nombre y las fuentes por familia derivada de su contenido.

Una marca ya configurada se conserva. Solo se importa la marca del respaldo si
el destino aún no tiene una propia. Un error de cualquier documento revierte
toda la restauración, incluido cualquier recurso que se hubiera insertado.

## Integración con Electron

`createApp({filename,backupDirectory,autoBackups:true})` devuelve `app.backups`.
Los diálogos nativos pueden llamar directamente a:

```js
app.backups.importDirectory(carpetaElegida); // valida, copia, asigna ID nuevo
app.backups.exportDirectory(id,carpetaDestino); // verifica y copia sin sobrescribir
app.backups.setDirectory(carpetaElegida); // cambia destino sin mover ni borrar los anteriores
```

Estas funciones son para el proceso principal. El renderer no elige rutas
arbitrarias a través del servidor. Las carpetas importadas se verifican antes de
copiar; importarlas por sí solo no restaura ni reemplaza datos.

Con `autoBackups:true` se comprueba el estado después del arranque y cada 24 h.
Solo se genera un respaldo automático cuando hay proyectos o recursos y el
contenido ha cambiado. No se elimina automáticamente ningún respaldo, ni manual
ni automático. `lastError` permite mostrar fallos de almacenamiento en la interfaz.
`close()` detiene los temporizadores antes de cerrar SQLite.

## Verificación interna

```powershell
node --test tests/backups.test.cjs
```

Las pruebas usan únicamente carpetas y bases temporales: cubren originales,
múltiples páginas, fuentes, historial, deduplicación, controles editables, apertura
portable, exportación/importación de carpetas, integridad, rutas maliciosas,
rollback, copias previas y autorización. No restauran la base real del usuario.
