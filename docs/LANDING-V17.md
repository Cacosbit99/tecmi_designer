# Tecmilenio Designer v1.7.0: fase 2 (corrección, revisión y landing)

**Fecha:** 2026-12-03 · **Ejecutó:** Claude, según `BRIEF-CLAUDE-LANDING-V17.md`.

## 1. Regresión de Home: causa raíz y arreglo

**Causa raíz:** no había un defecto en Home ni en el contenido v1.7. `tests/creative-home.test.cjs` y `tests/home-dashboard.test.cjs` esperaban hasta que se cumpliera `#templateCount === '69'`, un número fijo de plantillas. Home muestra `catalog.length` de `dist/template-gallery/catalog.json` y, con las 10 plantillas nuevas, el valor correcto es **79**. Como la condición de espera nunca se cumplía, `wait()` agotaba sus 100 intentos y lanzaba «Home no llegó al estado esperado». Así fallaban 7 de 9 pruebas: todas las que pasan por esa espera inicial. Codex había actualizado `template-gallery.test.cjs` a 79, pero no estas dos pruebas.

**Arreglo (sin revertir nada de v1.7):** las dos pruebas ahora calculan el valor esperado a partir del propio `catalog.json` y ya no usan un literal. El número exacto de plantillas sigue fijado en un solo lugar, `tests/template-gallery.test.cjs` (79). Así, una plantilla futura ya no rompe Home por un conteo duplicado. Resultado: **9/9**.

Cambios de Codex en `tests/`: revisados. Los tres (versión 1.7.0, 79 plantillas e icono «lapiz-optico») reflejan la entrega y no ocultan ningún problema.

## 2. Revisión del programa

| Comprobación | Resultado |
| --- | --- |
| `dist/icons/catalog.json` | 434 entradas, IDs únicos, 434 PNG existentes y decodificables (512×512) |
| Biblioteca de iconos (jsdom) | Vista «Iconos PNG»: 434 iconos en 17 familias. Filtros por categoría correctos (Finanzas 86, Negocios 63, Internet y tecnología 40, Marketing 30, Oficina 25, Comercio 25). Búsquedas de 4 a 18 ms, sin acentos («lapiz» → lápiz y lápiz óptico) |
| Navegador real (Chromium headless con el servidor local) | Home, galería, editor y biblioteca cargan sin errores de página. Los iconos nuevos se ven bien |
| Galería | Las 79 plantillas pasan `Core.validProject`, con JSON y vista previa SVG presentes. Todas las rutas internas (`/template-gallery`, `/icons`, `/assets`) existen. `resources.json` no tiene archivos faltantes |
| Referencias rotas | Ninguna en `dist/index.html`, en los `url()` de los CSS ni en las rutas literales de los JS |
| Versión | 1.7.0 en `package.json`, la etiqueta del editor, el README y Android |

**Correcciones menores:**
- `android/app/build.gradle`: `versionCode` 10501 → **10700** (esquema mayor·menor·parche, como el 10500 de 1.5.0). Con 10501, Android trataba 1.7.0 casi como 1.5.0.

**Observaciones sin cambio (por diseño, no son defectos):**
- En Elementos → Todo, las tarjetas «Familias de iconos» cuentan solo las **colecciones curadas** (iconos con campo `collection`): Finanzas 46, Negocios 23. Los 200 iconos nuevos usan el esquema pedido en el brief (`{id,name,category,tags,url,style}`, sin `collection`) y aparecen en **Iconos PNG** con los conteos completos (86 y 63). Si se quiere que también cuenten como colección, basta con añadirles `collection`. Es una decisión de contenido.
- Algunas categorías se parecen: «Internet y redes» (15, antigua) e «Internet y tecnología» (40, nueva). No se fusionaron para no renombrar nada.

**MCP (`npm run test:mcp`), corregido:** en esta máquina faltaba `mcp/node_modules` y se instaló con `npm ci --prefix mcp`. Luego, *Official SDK creates and edits real native projects…* fallaba por timeout en `unes_list_content_packs` dentro de `npm run test:all`, aunque sola pasaba. **Causa:** el primer `GET /content-packs` lee, valida y congela los ~90 MB de `dist/packs`. Tardó 31 s en frío y 1–3 s con la caché caliente. El cliente MCP (`mcp/backend.mjs`) le daba el timeout normal de 10 s, mientras que el `POST` del mismo recurso ya usaba el margen de 60 s para operaciones pesadas. No viene de v1.7: `dist/packs` es idéntico al de v1.6.1. Solo aparece cuando la máquina está cargada, por ejemplo justo después de `npm test`. **Arreglo:** todas las rutas `/content-packs` usan el margen de 60 s, como `/backups`.

## 3. Landing

**Ubicación:** `landing/` (`index.html`, `styles.css`, `app.js`, `assets/`, `README.md`). La carpeta `docs/` no se usó porque Pages expondría todos los documentos internos.

**Publicación:** `.github/workflows/landing-pages.yml` despliega `landing/` en GitHub Pages en cada push a `main` que toque `landing/**`, o a mano. **Falta un paso manual:** activar *Settings → Pages → Source: GitHub Actions*. Hoy Pages está desactivado (`has_pages: false`). Mientras siga así, el flujo termina en verde sin desplegar. La URL será `https://cacosbit99.github.io/tecmi_designer/`.

**Contenido:** presentación con 4 capturas reales de la 1.7.0 (inicio, editor, galería de 79 plantillas y los iconos nuevos de Finanzas), cifras, funciones, novedades, descargas, creadores y llamada final. Usa la paleta verde Tecmilenio del editor (#064d38, #08674c, lima #8fdc4f, menta #90dbc8, crema #f8f7f1). Revisada a 390 px y 1440 px, sin desbordes.

**Creadores:** 4 tarjetas con marcador neutro de foto, «Nombre del creador» y «Rol en el proyecto». Cada tarjeta tiene un comentario `<!-- FOTO n → landing/assets/creadores/creador-n.jpg -->` y las instrucciones están en un comentario al inicio de la sección y en `landing/README.md`.

**Pruebas:** `tests/landing.test.cjs` (4) cubre el enlace al último instalador estable (ignora prereleases), la suma del contador sin manifiestos, la activación de Android y macOS al publicarse sus archivos, la degradación si la API falla y los marcadores de foto.

### Estado real de cada descarga (2026-12-03)

| Plataforma | Estado | Detalle |
| --- | --- | --- |
| **Windows** | ✅ Disponible | La landing resuelve por API el `*Windows*Setup.exe` del release estable más reciente. Hoy es **v1.6.1** (779 MB). El push de este trabajo cambia `package.json`, lo que dispara `windows-installer.yml`: compila, hace smoke en x64/ARM64, publica el release **v1.7.0** y lo integra en `Instalador/` vía LFS. Al terminar, la landing enlazará la 1.7.0 sin tocar código. Respaldo sin API: `/releases/latest`. |
| **Android** | ⏳ Próximamente | No hay APK en el repo ni en Releases. Solo existe el proyecto `android/`, que no se pudo compilar aquí porque no hay JDK ni Android SDK. Añadí `.github/workflows/android-apk.yml` (manual) para compilar un **APK de depuración** en un runner Linux y, opcionalmente, adjuntarlo al release. **Falta:** ejecutar el flujo y, para distribución formal, un keystore de firma propio (secretos) y una variante `release`. La tarjeta se activa sola al aparecer un `.apk`. |
| **macOS** | ⏳ En preparación | Proyecto listo. `desktop/builder.cjs` tiene target `mac` (dmg + zip, arm64 + x64, firma ad-hoc `identity:'-'`, sin notarizar). `desktop/prepare.cjs` descarga y verifica por SHA-256 el runtime Node oficial de darwin (`bin/node` del tarball). `desktop/main.cjs` usa `node` o `node.exe` según la plataforma. Script: `npm run desktop:build:mac`. Flujo: `.github/workflows/macos-installer.yml` (manual, `macos-latest`, opción para adjuntar al release). **No se ha probado en un Mac real.** **Falta:** ejecutar el flujo, probar la app y, para que abra sin avisos, un Developer ID de Apple con notarización. Sin eso, la primera vez se abre con clic derecho → Abrir. La tarjeta se activa sola al aparecer un `.dmg`. |

### Contador
La landing suma en vivo `download_count` de los instaladores de todos los releases estables. Excluye `release-manifest.json` y los checksums. Hoy son **33 descargas**: v1.6.1 14, v1.5.0 11, v1.6.0 5 y v1.5.1 3. Las consultas van sin token (60/h por IP) y la respuesta se guarda 10 min en `localStorage`. Si la API falla, se oculta la cifra y se muestra un enlace a Releases, y los botones conservan el enlace a `/releases/latest`.

## 4. Suite y publicación
- `npm run test:all` en verde (exit 0): `npm test` **424 pruebas, 423 pasan, 0 fallan, 1 omitida** (la del worker de exportación exclusivo de Windows, omitida también antes de v1.7). `test:mcp` **22/22**.
- Push a `main`: incluye `f2b809f` (v1.7 de Codex), `16b2f6f` (brief) y los commits de esta fase.
