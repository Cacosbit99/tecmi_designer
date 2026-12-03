# Brief — Corregir los flujos de Android y macOS (v1.7.0)

Repo: ~/workspace/tecmi_designer (Cacosbit99/tecmi_designer, rama main). Yorjan ordenó generar la APK de Android y la versión de macOS; ambos flujos manuales fallaron hoy y hay que corregirlos, subir el arreglo y dejarlo listo para relanzar. NO relances los flujos tú: Mat los relanza y verifica.

## Fallo 1 · macOS installer (run 47187543307)
electron-builder murió en el empaquetado darwin:
`cannot find specified resource "build/icon.icns"` — exit code 1.
Causa: `desktop/builder.cjs` (línea 18) declara para mac `icon:'build/icon.png'`, pero en `build/` SOLO existe `icon.ico` (e `installer.nsh`): no hay icon.png ni icon.icns.
Arreglo esperado:
- Busca en el repo la fuente de icono de mayor resolución disponible (revisa `desktop/brand-icon.cjs`, assets, dist/) y genera `build/icon.png` de 1024×1024 (o el mayor tamaño real posible sin inventar: si la mejor fuente es el frame mayor del .ico, extráelo; documenta en el commit qué fuente usaste y su tamaño real). electron-builder genera el .icns desde ese PNG.
- Verifica que builder.cjs quede consistente con el archivo creado.

## Fallo 2 · Android APK (run 47187530458)
`android-actions/setup-android@v3` falló en 27 s: «Wrong version in preinstalled sdkmanager»; instaló cmdline-tools 16.0 y su `sdkmanager --licenses` quedó esperando respuesta interactiva («7 of 8 SDK package licenses not accepted… (y/N)?») → exit code 1. Nunca llegó a Gradle.
Arreglo esperado (elige la vía más robusta y simple):
- Fija una versión conocida de cmdline-tools en el paso setup-android (input `cmdline-tools-version`), o sustituye la aceptación de licencias por un paso explícito `yes | sdkmanager --licenses` y la instalación de los paquetes que pide `android/app/build.gradle` (compileSdk / buildToolsVersion reales del proyecto: léelos del gradle antes de escribir el paso).
- El resto del flujo (assembleDebug, renombrar APK, publish al release) queda igual.

## Cierre obligatorio
- Corre las pruebas del repo si tu cambio las toca (`npm run test:all` debe seguir en verde; los cambios son de CI/iconos, si no aplica dilo).
- Commit y PUSH a main con mensaje claro por arreglo (pueden ser 1 o 2 commits).
- Documenta en `docs/FIX-BUILDS-V17.md`: causa raíz de cada fallo (con la línea del log), el cambio exacto y qué debe pasar al relanzar cada flujo.
- Deja constancia en el mismo doc de que Mat relanza: `gh workflow run android-apk.yml -f publish=true` y `gh workflow run macos-installer.yml -f publish=true`.
