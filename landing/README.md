# Landing de Tecmilenio Designer

Página estática (HTML + CSS + JS, sin dependencias ni build) en español, mobile first, con la paleta verde institucional del editor.

| Archivo | Contenido |
| --- | --- |
| `index.html` | Presentación, funciones, capturas, novedades 1.7.0, descargas, creadores |
| `styles.css` | Estilos (paleta en `:root`) |
| `app.js` | Lee la API pública de GitHub Releases: enlaces de descarga y contador |
| `assets/` | Capturas reales del editor 1.7.0 e icono |
| `assets/creadores/` | Aquí van las fotos de los creadores (ver más abajo) |

## Publicar con GitHub Pages
1. En GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions** (solo una vez).
2. El flujo `.github/workflows/landing-pages.yml` despliega `landing/` en cada push a `main` que toque `landing/**`, o a mano desde **Actions → Landing (GitHub Pages) → Run workflow**.
3. La URL será `https://cacosbit99.github.io/tecmi_designer/`.

Mientras Pages no esté activado, el flujo termina en verde sin desplegar.

Para verla en local: `python3 -m http.server -d landing 8080` y abre `http://localhost:8080`.

## Descargas y contador
`app.js` consulta `https://api.github.com/repos/Cacosbit99/tecmi_designer/releases` (sin token, 60 consultas/h por IP; la respuesta se guarda 10 min en `localStorage`).

- **Windows:** enlaza el `*Windows*Setup.exe` del release estable más reciente. Respaldo sin JS o sin API: `/releases/latest`.
- **Android:** la tarjeta dice «Próximamente» hasta que algún release tenga un `.apk`; entonces aparece el botón solo.
- **macOS:** la tarjeta dice «En preparación» hasta que haya un `*macOS*.dmg`; entonces aparecen los botones Apple Silicon e Intel.
- **Contador:** suma `download_count` de los instaladores (`.exe .apk .dmg .zip …`). No cuenta `release-manifest.json` ni los checksums. Si la API falla, se oculta la cifra y se muestra un enlace a Releases.

## Fotos de los creadores
1. Guarda cada foto cuadrada (mínimo 400×400) como `assets/creadores/creador-1.jpg`, `creador-2.jpg`, etc.
2. En `index.html`, sección `#creadores`, cada tarjeta tiene un comentario `<!-- FOTO n → … -->`. Sustituye el `<div class="avatar-placeholder">…</div>` por:
   `<img class="avatar" src="assets/creadores/creador-1.jpg" width="400" height="400" alt="Foto de NOMBRE">`
3. Cambia «Nombre del creador» y «Rol en el proyecto» por los datos reales.

`tests/landing.test.cjs` comprueba los enlaces, el contador, la degradación y que cada tarjeta tenga su marcador de foto.
