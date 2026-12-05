# Instalar Tecmilenio Designer

## Windows

**[Descargar Tecmilenio Designer 1.7.0 para Windows (.exe)](https://github.com/Cacosbit99/tecmi_designer/releases/download/v1.7.0/Tecmilenio-Designer-1.7.0-Windows-Setup.exe)**

El mismo instalador funciona en Windows 10 y 11 de 64 bits. Detecta si el equipo usa x64 (Intel/AMD) o ARM64 (por ejemplo, Snapdragon) e instala los componentes nativos. Incluye Electron, Node.js y SQLite. Una vez descargado, puedes instalarlo sin conexión ni herramientas adicionales.

1. Descarga el instalador desde el enlace anterior.
2. Ejecuta el archivo y sigue las instrucciones.
3. Abre Tecmilenio Designer. Si ya tenías la aplicación, el instalador conserva los proyectos y la configuración.

En **Elementos → Colecciones** puedes explorar los iconos por tema y estilo. Activa **Colocar iconos fuera** para guardarlos en el área de trabajo y arrastrarlos al lienzo cuando los necesites. **Capas** y **Propiedades** tienen pestañas independientes. En **Propiedades → Relleno** puedes elegir un color personalizado o escribir su código hexadecimal.

La edición de escritorio requiere Windows 10 o posterior y un sistema de 64 bits. En Windows de 32 bits o Windows 7, 8 y 8.1 puedes consultar los requisitos de la edición web en el [README del proyecto](../README.md).

La edición de Windows se distribuye sin firma digital. Puedes comprobar su integridad con el [manifiesto SHA-256](https://github.com/Cacosbit99/tecmi_designer/releases/download/v1.7.0/release-manifest.json). Usa la descarga de la versión publicada si el ZIP del repositorio contiene un puntero de Git LFS.

## macOS

- [Descargar el DMG para Mac con Apple Silicon](https://github.com/Cacosbit99/tecmi_designer/releases/download/v1.7.0/Tecmilenio-Designer-1.7.0-macOS-arm64.dmg)
- [Descargar el DMG para Mac con Intel](https://github.com/Cacosbit99/tecmi_designer/releases/download/v1.7.0/Tecmilenio-Designer-1.7.0-macOS-x64.dmg)

Abre el archivo `.dmg` y arrastra **Tecmilenio Designer** a **Aplicaciones**. En la [publicación 1.7.0](https://github.com/Cacosbit99/tecmi_designer/releases/tag/v1.7.0) también están los ZIP y el [manifiesto SHA-256 de macOS](https://github.com/Cacosbit99/tecmi_designer/releases/download/v1.7.0/macos-sha256.txt). La edición de macOS tiene firma ad hoc y la notarización de Apple está pendiente.
