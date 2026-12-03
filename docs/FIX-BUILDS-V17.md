# Corrección de los flujos de Android y macOS (v1.7.0)

Fecha: 2026-12-03. Los dos flujos manuales fallaron el 2026-12-03 y quedan corregidos en `main`.
**Los relanza Mat** (este cambio no los relanza):

```sh
gh workflow run android-apk.yml -f publish=true
gh workflow run macos-installer.yml -f publish=true
```

---

## Fallo 1 · Instalador de macOS (run 47187543307)

### Línea del log
```
⨯ cannot find specified resource "build/icon.icns", nor relative to ".../build", neither relative to project dir (...)
##[error]Process completed with exit code 1.
```
Ocurrió en el paso `npm run desktop:build:mac`, justo después de `packaging platform=darwin arch=x64` y de la descarga de `icons-bundle.tar.gz`.

### Causa raíz (distinta de la que suponía el brief)
El brief apuntaba a `mac.icon:'build/icon.png'`. **No era eso**: `desktop/prepare.cjs` (línea 86) ya genera `build/icon.png` en darwin antes de llamar a electron-builder. Además, electron-builder nunca reescribe `mac.icon` a `.icns`.

El fallo venía de las **`fileAssociations` globales** de `desktop/builder.cjs`, que declaraban `icon:'build/icon.ico'`:
- `platformPackager.fileAssociations` **concatena** `config.fileAssociations` con las de cada plataforma, así que macOS también recibía la asociación global.
- `electronMac.js:161` resuelve su icono con `getPlatformIconFileName(icon, true)`, que reemplaza `.ico` por `.icns` → `build/icon.icns`.
- Ese archivo no existe y, como el icono se pidió de forma explícita, `getResource` lanza un error en lugar de ignorarlo.

(Efecto secundario: en macOS la asociación `.tecmi` se habría registrado dos veces.)

### Cambio
- `desktop/builder.cjs`: la asociación `.tecmi` con `icon:'build/icon.ico'` pasa del nivel global a `win.fileAssociations`. El nivel global ya no tiene `fileAssociations`. La de `mac` se queda como estaba, sin icono propio: usa el icono de la app. Windows/NSIS sigue recibiendo la misma asociación, porque NSIS también usa `packager.fileAssociations`, que incluye las de `win`.
- `build/icon.png` (512×512, RGBA) queda versionado para que `mac.icon` apunte a un archivo que existe incluso sin `prepare`. Se generó con `desktop/brand-icon.cjs#writePng`, lo mismo que hace `prepare.cjs` en darwin, así que el resultado es idéntico.
  - **Fuente usada:** `dist/assets/tecmi-designer-icon.png`, **420×420**. Es la de mayor resolución del repo; `build/icon.ico` solo tiene un frame de 256×256 y `landing/assets/` es la misma imagen de 420 px.
  - **No se hizo de 1024×1024** porque habría que inventar píxeles. Sí se hizo de 512, que es el mínimo que exige electron-builder para generar el `.icns`. Eso implica un reescalado pequeño (420→~464 px útiles dentro del margen de 232/256). Para un icono nítido de 1024 hace falta una fuente original más grande, por ejemplo un SVG o un PNG ≥1024 de diseño.
- `tests/desktop.test.cjs`: la prueba que leía `c.fileAssociations` ahora comprueba que no hay asociaciones globales, que `win` y `mac` declaran `.tecmi`, que la de mac no usa `.ico` y que `build/icon.png` existe. Así se evita volver a caer en este error.

Comprobación local: simulé la resolución de electron-builder (`getPlatformIconFileName` sobre la concatenación global + plataforma). Para mac el icono queda `undefined`, es decir, usa el de la app. Para win da `build/icon.ico`, que existe.

### Qué debe pasar al relanzar
1. `desktop:prepare` verifica los runtimes de darwin-arm64 y darwin-x64 y regenera `build/icon.png`.
2. electron-builder empaqueta darwin x64 y arm64 sin el error de `icon.icns` y crea el `.icns` a partir de `build/icon.png`.
3. Salen `Tecmilenio-Designer-1.7.0-macOS-{x64,arm64}.{dmg,zip}`. El smoke check del runtime y `codesign --verify` (firma ad-hoc) pasan, y se crea `macos-sha256.txt`.
4. Con `publish=true`, se adjuntan al release `v1.7.0`.

---

## Fallo 2 · APK de Android (run 47187530458)

### Líneas del log
```
Found preinstalled sdkmanager in /usr/local/lib/android/sdk/cmdline-tools/latest ... Pkg.Path=cmdline-tools;20.0
Wrong version in preinstalled sdkmanager
Downloading commandline tools from .../commandlinetools-linux-12266719_latest.zip
[command]/usr/local/lib/android/sdk/cmdline-tools/16.0/bin/sdkmanager --licenses
7 of 8 SDK package licenses not accepted.
Review licenses that have not been accepted (y/N)?
```
→ exit code 1 a los ~27 s. Gradle no llegó a ejecutarse.

### Causa raíz
`android-actions/setup-android@v3` exige su versión fija de cmdline-tools (`12266719`, que corresponde a la 16.0). El runner ya trae la 20.0, así que la acción descargó la 16.0 al lado. Después, su paso de aceptar licencias no respondió al prompt interactivo de esa versión y el job terminó con error.

### Cambio (`.github/workflows/android-apk.yml`)
Se quita `setup-android` y en su lugar va un paso explícito que usa el SDK preinstalado de `ubuntu-latest`:
- Toma el SDK de `$ANDROID_HOME` (o `$ANDROID_SDK_ROOT`, o `/usr/local/lib/android/sdk`) y usa `cmdline-tools/latest/bin/sdkmanager`. Si no lo encuentra, falla con un mensaje claro. Exporta `ANDROID_HOME` y `ANDROID_SDK_ROOT` a `$GITHUB_ENV`.
- Acepta las licencias con `{ yes || :; } | sdkmanager --licenses`. El `|| :` hace falta porque, con `set -o pipefail`, el SIGPIPE de `yes` (exit 141) habría hecho fallar el paso; lo comprobé en local.
- Instala `platform-tools`, `platforms;android-36` y `build-tools;35.0.0`. Los SDK 36 salen de `compileSdk 36` / `targetSdk 36` en `android/app/build.gradle`. El proyecto no fija `buildToolsVersion`, así que AGP 8.13.2 usa sus build-tools por defecto (35.0.0). Si pidiera otros, los descarga él solo porque las licencias ya están aceptadas.
- El resto no cambia: Java 17, `assembleDebug`, renombrar a `Tecmilenio-Designer-<versión>-Android.apk`, `android-sha256.txt`, artefacto y publicación en el release.

### Qué debe pasar al relanzar
1. El paso «Android SDK» termina en pocos segundos sin quedarse esperando el `(y/N)`.
2. Gradle 8.14.4 / AGP 8.13.2 ejecuta `stageStudioTouchAssets`, `stageStudioTouchIcon` y `assembleDebug`.
3. Sale `Tecmilenio-Designer-1.7.0-Android.apk` (debug, porque no hay keystore) con su `android-sha256.txt`.
4. Con `publish=true`, se adjuntan al release `v1.7.0`.

Si algo falla, revisa primero el paso «Android SDK». Si el runner cambiara la ruta del SDK, el `test -x` lo indica de forma explícita.

---

## Pruebas
`npm run test:all` en verde: 423 aprobadas, 1 omitida y 0 fallos en la raíz, más 22/22 en MCP. Las pruebas no cubren el YAML de Android; validé su sintaxis con un parser YAML.
